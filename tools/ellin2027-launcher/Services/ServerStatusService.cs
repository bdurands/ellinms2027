using System.Net.Sockets;
using Ellin2027Launcher.Models;

namespace Ellin2027Launcher.Services;

public static class ServerStatusService
{
    public static async Task<(ServerStatusKind Status, string Label)> CheckAsync(
        string host, int port, bool maintenance, string maintenanceMessage, CancellationToken ct)
    {
        if (maintenance)
        {
            return (ServerStatusKind.Maintenance,
                string.IsNullOrWhiteSpace(maintenanceMessage) ? "Mantenimiento" : maintenanceMessage);
        }

        try
        {
            using var client = new TcpClient();
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(3));
            await client.ConnectAsync(host, port, timeoutCts.Token);
            return (ServerStatusKind.Online, $"Servidor Online ({host}:{port})");
        }
        catch
        {
            return (ServerStatusKind.Offline, "Servidor Offline");
        }
    }
}
