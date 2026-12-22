using System.Text.Json.Serialization;

namespace Ellin2027Launcher.Models;

public sealed class LauncherConfig
{
    [JsonPropertyName("manifest_url")]
    public string ManifestUrl { get; set; } = "https://patch.ellinms.com/manifest.json";

    [JsonPropertyName("client_exe")]
    public string ClientExecutable { get; set; } = "MapleStory.exe";

    [JsonPropertyName("inject_dll")]
    public string InjectDll { get; set; } = "ellin.dll";

    [JsonPropertyName("server_host")]
    public string ServerHost { get; set; } = "127.0.0.1";

    [JsonPropertyName("server_port")]
    public int ServerPort { get; set; } = 8484;

    [JsonPropertyName("max_parallel_downloads")]
    public int MaxParallelDownloads { get; set; } = 6;

    [JsonPropertyName("website_url")]
    public string WebsiteUrl { get; set; } = "https://ellin.ms";
}

public sealed class LocalState
{
    [JsonPropertyName("version")]
    public int Version { get; set; }
}

public sealed class RemoteManifest
{
    [JsonPropertyName("version")]
    public int Version { get; set; }

    [JsonPropertyName("base_url")]
    public string BaseUrl { get; set; } = "";

    [JsonPropertyName("maintenance")]
    public bool Maintenance { get; set; }

    [JsonPropertyName("maintenance_message")]
    public string MaintenanceMessage { get; set; } = "Servidor en mantenimiento.";

    [JsonPropertyName("news")]
    public List<NewsItem> News { get; set; } = new();

    [JsonPropertyName("files")]
    public Dictionary<string, ManifestFileEntry> Files { get; set; } = new();

    [JsonPropertyName("changes")]
    public Dictionary<string, VersionChange> Changes { get; set; } = new();
}

public sealed class ManifestFileEntry
{
    [JsonPropertyName("sha256")]
    public string Sha256 { get; set; } = "";

    [JsonPropertyName("size")]
    public long Size { get; set; }
}

public sealed class VersionChange
{
    [JsonPropertyName("updated")]
    public List<string> Updated { get; set; } = new();

    [JsonPropertyName("deleted")]
    public List<string> Deleted { get; set; } = new();
}

public sealed class NewsItem
{
    [JsonPropertyName("tag")]
    public string Tag { get; set; } = "PARCHE";

    [JsonPropertyName("date")]
    public string Date { get; set; } = "";

    [JsonPropertyName("title")]
    public string Title { get; set; } = "";

    [JsonPropertyName("summary")]
    public string Summary { get; set; } = "";

    [JsonPropertyName("notes")]
    public List<string> Notes { get; set; } = new();
}

public sealed class PatchProgress
{
    public string StatusText { get; set; } = "";
    public string DetailText { get; set; } = "";
    public double Percent { get; set; }
    public bool IsIndeterminate { get; set; }
}

public enum ServerStatusKind
{
    Checking,
    Online,
    Offline,
    Maintenance
}
