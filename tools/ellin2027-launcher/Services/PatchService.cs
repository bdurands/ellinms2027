using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using Ellin2027Launcher.Models;

namespace Ellin2027Launcher.Services;

public sealed class PatchService
{
    private const string LocalStateFileName = "local_version.json";
    private readonly HttpClient _http;
    private readonly string _gameDir;
    private readonly LauncherConfig _config;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    public PatchService(string gameDir, LauncherConfig config)
    {
        _gameDir = Path.GetFullPath(gameDir);
        _config = config;
        _http = new HttpClient
        {
            Timeout = TimeSpan.FromMinutes(10)
        };
        _http.DefaultRequestHeaders.UserAgent.ParseAdd("Ellin2027Launcher/1.0");
    }

    public int ReadLocalVersion()
    {
        var path = Path.Combine(_gameDir, LocalStateFileName);
        if (!File.Exists(path)) return 0;
        try
        {
            var state = JsonSerializer.Deserialize<LocalState>(File.ReadAllText(path), JsonOpts);
            return state?.Version ?? 0;
        }
        catch
        {
            return 0;
        }
    }

    public void SaveLocalVersion(int version)
    {
        var path = Path.Combine(_gameDir, LocalStateFileName);
        var json = JsonSerializer.Serialize(new LocalState { Version = version }, JsonOpts);
        File.WriteAllText(path, json);
    }

    public async Task<RemoteManifest> FetchManifestAsync(CancellationToken ct)
    {
        var sep = _config.ManifestUrl.Contains('?') ? "&" : "?";
        var url = $"{_config.ManifestUrl}{sep}t={DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        var json = await _http.GetStringAsync(url, ct);
        return JsonSerializer.Deserialize<RemoteManifest>(json, JsonOpts)
               ?? throw new InvalidOperationException("El manifest.json esta vacio o es invalido.");
    }

    /// <summary>
    /// Actualizacion rapida (por version + verificacion de .exe/.dll raiz) o reparacion completa.
    /// </summary>
    public async Task<(int Downloaded, int Deleted)> SyncAsync(
        RemoteManifest manifest,
        bool fullRepair,
        IProgress<PatchProgress> progress,
        CancellationToken ct)
    {
        int localVersion = ReadLocalVersion();
        var toDownload = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var toDelete = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        if (fullRepair)
        {
            await CollectFullCheckAsync(manifest, toDownload, progress, ct);
        }
        else if (localVersion == manifest.Version && manifest.Version > 0)
        {
            // Check instantaneo: solo valida el .exe del cliente y las .dll en raiz
            progress.Report(new PatchProgress
            {
                StatusText = "Verificando archivos criticos...",
                IsIndeterminate = true
            });
            await CollectCriticalFilesAsync(manifest, toDownload, ct);
        }
        else if (localVersion > 0 && localVersion < manifest.Version && CanUseIncremental(manifest, localVersion))
        {
            // Parche incremental directo: solo los archivos que cambiaron entre localVersion y manifest.Version
            progress.Report(new PatchProgress
            {
                StatusText = $"Preparando parche v{localVersion} -> v{manifest.Version}...",
                IsIndeterminate = true
            });

            for (int v = localVersion + 1; v <= manifest.Version; v++)
            {
                var change = manifest.Changes[v.ToString()];
                foreach (var del in change.Deleted)
                {
                    toDownload.Remove(del);
                    toDelete.Add(del);
                }
                foreach (var upd in change.Updated)
                {
                    toDelete.Remove(upd);
                    if (manifest.Files.ContainsKey(upd))
                        toDownload.Add(upd);
                }
            }

            // Tambien verificamos archivos criticos por seguridad
            await CollectCriticalFilesAsync(manifest, toDownload, ct);
        }
        else
        {
            // Primera instalacion o salto de version sin historial incremental
            await CollectFullCheckAsync(manifest, toDownload, progress, ct);
        }

        // 1. Borrar archivos marcados como eliminados
        int deletedCount = 0;
        foreach (var relPath in toDelete)
        {
            var fullPath = ResolveSafePath(relPath);
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
                deletedCount++;
            }
        }

        // 2. Descargar archivos nuevos/modificados en paralelo
        var queue = toDownload.ToList();
        if (queue.Count > 0)
        {
            long totalBytes = queue.Sum(p => manifest.Files.TryGetValue(p, out var e) ? Math.Max(e.Size, 0) : 0);
            long downloadedBytes = 0;
            int completedFiles = 0;
            int maxParallel = Math.Clamp(_config.MaxParallelDownloads, 1, 16);

            using var sem = new SemaphoreSlim(maxParallel);
            var tasks = queue.Select(async relPath =>
            {
                await sem.WaitAsync(ct);
                try
                {
                    var entry = manifest.Files[relPath];
                    await DownloadAndVerifyAsync(manifest.BaseUrl, relPath, entry, bytesRead =>
                    {
                        var nowBytes = Interlocked.Add(ref downloadedBytes, bytesRead);
                        var pct = totalBytes > 0
                            ? Math.Min(100.0, nowBytes * 100.0 / totalBytes)
                            : completedFiles * 100.0 / queue.Count;
                        progress.Report(new PatchProgress
                        {
                            StatusText = $"Descargando actualizacion ({completedFiles}/{queue.Count})...",
                            DetailText = $"{relPath}  |  {FormatBytes(nowBytes)} / {FormatBytes(totalBytes)}",
                            Percent = pct
                        });
                    }, ct);

                    var done = Interlocked.Increment(ref completedFiles);
                    var pctDone = totalBytes > 0
                        ? Math.Min(100.0, Interlocked.Read(ref downloadedBytes) * 100.0 / totalBytes)
                        : done * 100.0 / queue.Count;
                    progress.Report(new PatchProgress
                    {
                        StatusText = $"Descargando actualizacion ({done}/{queue.Count})...",
                        DetailText = relPath,
                        Percent = pctDone
                    });
                }
                finally
                {
                    sem.Release();
                }
            });

            await Task.WhenAll(tasks);
        }

        SaveLocalVersion(manifest.Version);
        progress.Report(new PatchProgress
        {
            StatusText = $"Cliente actualizado (v{manifest.Version})",
            DetailText = queue.Count == 0 ? "Todo al dia." : $"{queue.Count} archivo(s) actualizado(s).",
            Percent = 100
        });

        return (queue.Count, deletedCount);
    }

    private bool CanUseIncremental(RemoteManifest manifest, int localVersion)
    {
        for (int v = localVersion + 1; v <= manifest.Version; v++)
        {
            if (!manifest.Changes.ContainsKey(v.ToString()))
                return false;
        }
        return true;
    }

    private async Task CollectCriticalFilesAsync(
        RemoteManifest manifest, HashSet<string> toDownload, CancellationToken ct)
    {
        foreach (var (relPath, entry) in manifest.Files)
        {
            ct.ThrowIfCancellationRequested();
            bool isRoot = !relPath.Contains('/') && !relPath.Contains('\\');
            if (!isRoot) continue;
            if (!relPath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) &&
                !relPath.EndsWith(".dll", StringComparison.OrdinalIgnoreCase))
                continue;

            var fullPath = ResolveSafePath(relPath);
            if (!await MatchesEntryAsync(fullPath, entry, ct))
            {
                toDownload.Add(relPath);
            }
        }
    }

    private async Task CollectFullCheckAsync(
        RemoteManifest manifest,
        HashSet<string> toDownload,
        IProgress<PatchProgress> progress,
        CancellationToken ct)
    {
        int total = manifest.Files.Count;
        int checkedCount = 0;

        foreach (var (relPath, entry) in manifest.Files)
        {
            ct.ThrowIfCancellationRequested();
            var fullPath = ResolveSafePath(relPath);
            if (!await MatchesEntryAsync(fullPath, entry, ct))
            {
                toDownload.Add(relPath);
            }

            checkedCount++;
            if (checkedCount % 25 == 0 || checkedCount == total)
            {
                progress.Report(new PatchProgress
                {
                    StatusText = $"Verificando archivos ({checkedCount}/{total})...",
                    DetailText = relPath,
                    Percent = total > 0 ? checkedCount * 100.0 / total : 100
                });
            }
        }
    }

    private static async Task<bool> MatchesEntryAsync(string fullPath, ManifestFileEntry entry, CancellationToken ct)
    {
        var info = new FileInfo(fullPath);
        if (!info.Exists) return false;
        if (entry.Size > 0 && info.Length != entry.Size) return false;
        if (string.IsNullOrWhiteSpace(entry.Sha256)) return true;

        var hash = await ComputeSha256Async(fullPath, ct);
        return hash.Equals(entry.Sha256, StringComparison.OrdinalIgnoreCase);
    }

    private async Task DownloadAndVerifyAsync(
        string baseUrl,
        string relPath,
        ManifestFileEntry entry,
        Action<long> onBytes,
        CancellationToken ct)
    {
        var fullPath = ResolveSafePath(relPath);
        var dir = Path.GetDirectoryName(fullPath);
        if (!string.IsNullOrEmpty(dir))
            Directory.CreateDirectory(dir);

        var urlPath = string.Join("/", relPath.Replace('\\', '/').Split('/').Select(Uri.EscapeDataString));
        var url = $"{baseUrl.TrimEnd('/')}/{urlPath}";
        var tempPath = fullPath + ".part";

        using var response = await _http.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, ct);
        response.EnsureSuccessStatusCode();

        await using (var remoteStream = await response.Content.ReadAsStreamAsync(ct))
        await using (var localStream = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None, 81920, true))
        {
            var buffer = new byte[81920];
            int read;
            while ((read = await remoteStream.ReadAsync(buffer, ct)) > 0)
            {
                await localStream.WriteAsync(buffer.AsMemory(0, read), ct);
                onBytes(read);
            }
        }

        if (!string.IsNullOrWhiteSpace(entry.Sha256))
        {
            var actualHash = await ComputeSha256Async(tempPath, ct);
            if (!actualHash.Equals(entry.Sha256, StringComparison.OrdinalIgnoreCase))
            {
                File.Delete(tempPath);
                throw new InvalidOperationException($"Hash invalido en {relPath}. Intenta nuevamente.");
            }
        }

        File.Move(tempPath, fullPath, overwrite: true);
    }

    private string ResolveSafePath(string relPath)
    {
        var normalized = relPath.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var combined = Path.GetFullPath(Path.Combine(_gameDir, normalized));
        var rootWithSep = _gameDir.EndsWith(Path.DirectorySeparatorChar)
            ? _gameDir
            : _gameDir + Path.DirectorySeparatorChar;
        if (!combined.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"Ruta no permitida en manifest: {relPath}");
        return combined;
    }

    private static async Task<string> ComputeSha256Async(string filePath, CancellationToken ct)
    {
        using var sha = SHA256.Create();
        await using var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true);
        var hash = await sha.ComputeHashAsync(stream, ct);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string FormatBytes(long bytes)
    {
        if (bytes < 1024) return $"{bytes} B";
        if (bytes < 1024 * 1024) return $"{bytes / 1024.0:F1} KB";
        return $"{bytes / (1024.0 * 1024.0):F2} MB";
    }
}
