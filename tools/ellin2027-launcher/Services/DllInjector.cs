using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace Ellin2027Launcher.Services;

/// <summary>
/// Lanza un proceso Win32 (MapleStory.exe) suspendido, inyecta ellin.dll antes de ejecutar
/// el punto de entrada del juego y reanuda el hilo principal.
/// Requiere que el launcher este compilado en win-x86 (misma arquitectura que MapleStory.exe).
/// </summary>
public static class DllInjector
{
    private const uint CREATE_SUSPENDED = 0x00000004;
    private const uint MEM_COMMIT = 0x00001000;
    private const uint MEM_RESERVE = 0x00002000;
    private const uint MEM_RELEASE = 0x00008000;
    private const uint PAGE_READWRITE = 0x04;
    private const uint WAIT_OBJECT_0 = 0x00000000;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct STARTUPINFO
    {
        public int cb;
        public string? lpReserved;
        public string? lpDesktop;
        public string? lpTitle;
        public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public short wShowWindow, cbReserved2;
        public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROCESS_INFORMATION
    {
        public IntPtr hProcess;
        public IntPtr hThread;
        public int dwProcessId;
        public int dwThreadId;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool CreateProcessW(
        string? lpApplicationName,
        StringBuilder? lpCommandLine,
        IntPtr lpProcessAttributes,
        IntPtr lpThreadAttributes,
        bool bInheritHandles,
        uint dwCreationFlags,
        IntPtr lpEnvironment,
        string? lpCurrentDirectory,
        ref STARTUPINFO lpStartupInfo,
        out PROCESS_INFORMATION lpProcessInformation);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr VirtualAllocEx(
        IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool VirtualFreeEx(
        IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint dwFreeType);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool WriteProcessMemory(
        IntPtr hProcess, IntPtr lpBaseAddress, byte[] lpBuffer, uint nSize, out UIntPtr lpNumberOfBytesWritten);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr GetModuleHandleW(string lpModuleName);

    [DllImport("kernel32.dll", CharSet = CharSet.Ansi, SetLastError = true)]
    private static extern IntPtr GetProcAddress(IntPtr hModule, string procName);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr CreateRemoteThread(
        IntPtr hProcess, IntPtr lpThreadAttributes, uint dwStackSize,
        IntPtr lpStartAddress, IntPtr lpParameter, uint dwCreationFlags, out uint lpThreadId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern uint WaitForSingleObject(IntPtr hHandle, uint dwMilliseconds);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetExitCodeThread(IntPtr hThread, out uint lpExitCode);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern uint ResumeThread(IntPtr hThread);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool TerminateProcess(IntPtr hProcess, uint uExitCode);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    public static void LaunchWithDll(string exePath, string commandLine, string workingDir, string dllPath)
    {
        string fullExe = Path.GetFullPath(exePath);
        string fullDll = Path.GetFullPath(dllPath);

        if (!File.Exists(fullExe))
            throw new FileNotFoundException($"No se encontro el ejecutable: {fullExe}");
        if (!File.Exists(fullDll))
            throw new FileNotFoundException($"No se encontro la DLL: {fullDll}");

        // Marca heredada por MapleStory.exe para que CIL.dll verifique que se abrio desde el launcher
        Environment.SetEnvironmentVariable("ELLIN2027_LAUNCHED", "1");

        var si = new STARTUPINFO { cb = Marshal.SizeOf<STARTUPINFO>() };
        var cmd = new StringBuilder(commandLine);

        if (!CreateProcessW(fullExe, cmd, IntPtr.Zero, IntPtr.Zero, false,
                CREATE_SUSPENDED, IntPtr.Zero, workingDir, ref si, out var pi))
        {
            throw new Win32Exception(Marshal.GetLastWin32Error(), "No se pudo iniciar MapleStory.exe.");
        }

        IntPtr remoteMem = IntPtr.Zero;
        IntPtr remoteThread = IntPtr.Zero;
        bool resumed = false;

        try
        {
            byte[] dllBytes = Encoding.Unicode.GetBytes(fullDll + "\0");
            remoteMem = VirtualAllocEx(pi.hProcess, IntPtr.Zero, (uint)dllBytes.Length,
                MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            if (remoteMem == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "VirtualAllocEx fallo.");

            if (!WriteProcessMemory(pi.hProcess, remoteMem, dllBytes, (uint)dllBytes.Length, out _))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "WriteProcessMemory fallo.");

            IntPtr hKernel32 = GetModuleHandleW("kernel32.dll");
            IntPtr loadLibraryW = GetProcAddress(hKernel32, "LoadLibraryW");
            if (loadLibraryW == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "No se encontro LoadLibraryW.");

            remoteThread = CreateRemoteThread(pi.hProcess, IntPtr.Zero, 0, loadLibraryW, remoteMem, 0, out _);
            if (remoteThread == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "CreateRemoteThread fallo.");

            uint wait = WaitForSingleObject(remoteThread, 15000);
            if (wait != WAIT_OBJECT_0)
                throw new TimeoutException($"Tiempo agotado esperando la carga de {Path.GetFileName(fullDll)}.");

            if (!GetExitCodeThread(remoteThread, out uint moduleHandle) || moduleHandle == 0)
                throw new InvalidOperationException($"{Path.GetFileName(fullDll)} no se pudo cargar dentro de MapleStory.exe.");

            if (ResumeThread(pi.hThread) == unchecked((uint)-1))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "ResumeThread fallo.");

            resumed = true;
        }
        finally
        {
            if (remoteThread != IntPtr.Zero) CloseHandle(remoteThread);
            if (remoteMem != IntPtr.Zero) VirtualFreeEx(pi.hProcess, remoteMem, 0, MEM_RELEASE);
            if (!resumed) TerminateProcess(pi.hProcess, 1);
            CloseHandle(pi.hThread);
            CloseHandle(pi.hProcess);
        }
    }
}
