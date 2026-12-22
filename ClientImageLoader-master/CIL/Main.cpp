#include "APIDummy.h"
#include "CIL.h"
#include <stdio.h>
#include <string.h>
#include <intrin.h>

#pragma comment(lib, "user32.lib")

VOID WINAPI ShowConsole()
{
	AllocConsole();
	AttachConsole(GetCurrentProcessId());

	freopen("CON", "w", stdout);

	char cc[128];
	sprintf_s(cc, "Client: %i", GetCurrentProcessId());
	SetConsoleTitleA(cc);
}

BOOL WINAPI DllMain(HINSTANCE hinstDLL, DWORD fdwReason, LPVOID lpvReserved)
{
	DisableThreadLibraryCalls(hinstDLL);

	if (fdwReason == DLL_PROCESS_ATTACH)
	{
		char launched[8] = { 0 };
		if (GetEnvironmentVariableA("ELLIN2027_LAUNCHED", launched, sizeof(launched)) == 0 || strcmp(launched, "1") != 0) {
			MessageBoxA(NULL, "Por favor, abre el juego desde Ellin2027Launcher.exe.", "Abrir Ellin2027", MB_OK | MB_ICONINFORMATION);
			ExitProcess(0);
		}

		//ShowConsole(); //Uncomment for debugging.

		if (Hook_InitializeResMan(true)) {
			printf("Resman is hooked.\n");
			return TRUE;
		}

		printf("Hook failed.\n");
		return FALSE;
	}
	else if (fdwReason == DLL_PROCESS_DETACH)
	{
		Hook_InitializeResMan(false);
		return TRUE;
	}

	return TRUE;
}

DWORD GetFuncAddress(LPCSTR lpModule, LPCSTR lpFunc)
{
	auto mod = LoadLibraryA(lpModule);

	if (!mod)
	{
		return 0;
	}

	auto address = (DWORD)GetProcAddress(mod, lpFunc);

	printf(__FUNCTION__ " [%s] %s @ %8X\n", lpModule, lpFunc, address);

	return (DWORD)GetProcAddress(mod, lpFunc);
}

APIDummy::APIDummy() {

}