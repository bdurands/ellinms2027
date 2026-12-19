using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Media;
using Ellin2027Launcher.Models;
using Ellin2027Launcher.Services;

namespace Ellin2027Launcher;

public partial class MainWindow : Window
{
    private readonly string _gameDir;
    private readonly LauncherConfig _config;
    private readonly PatchService _patchService;
    private RemoteManifest? _manifest;
    private CancellationTokenSource? _cts;

    public MainWindow()
    {
        InitializeComponent();
        _gameDir = AppContext.BaseDirectory;
        _config = LoadConfig(_gameDir);
        _patchService = new PatchService(_gameDir, _config);

        Loaded += async (_, _) => await RunCheckAsync(fullRepair: false);
        Closed += (_, _) => _cts?.Cancel();
    }

    private static LauncherConfig LoadConfig(string gameDir)
    {
        var path = Path.Combine(gameDir, "launcher_config.json");
        if (File.Exists(path))
        {
            try
            {
                var cfg = JsonSerializer.Deserialize<LauncherConfig>(File.ReadAllText(path));
                if (cfg != null) return cfg;
            }
            catch
            {
                // Si el archivo local esta danado, usa los valores por defecto.
            }
        }
        return new LauncherConfig();
    }

    private async Task RunCheckAsync(bool fullRepair)
    {
        _cts?.Cancel();
        _cts = new CancellationTokenSource();
        var ct = _cts.Token;

        SetBusy(true);
        RetryButton.Visibility = Visibility.Collapsed;
        VersionBadge.Text = $"v{_patchService.ReadLocalVersion()}";

        var progress = new Progress<PatchProgress>(p =>
        {
            ProgressStatus.Text = p.StatusText;
            ProgressDetail.Text = p.DetailText;
            ProgressBar.IsIndeterminate = p.IsIndeterminate;
            if (!p.IsIndeterminate) ProgressBar.Value = p.Percent;
        });

        try
        {
            ProgressStatus.Text = "Buscando actualizaciones...";
            ProgressDetail.Text = "";
            ProgressBar.IsIndeterminate = true;

            _manifest = await _patchService.FetchManifestAsync(ct);
            RenderNews(_manifest.News);

            // Comprobar estado del servidor en paralelo con el parcheo
            var statusTask = ServerStatusService.CheckAsync(
                _config.ServerHost, _config.ServerPort, _manifest.Maintenance, _manifest.MaintenanceMessage, ct);

            await _patchService.SyncAsync(_manifest, fullRepair, progress, ct);
            VersionBadge.Text = $"v{_manifest.Version}";

            var (statusKind, statusLabel) = await statusTask;
            ApplyServerStatus(statusKind, statusLabel);

            ProgressBar.IsIndeterminate = false;
            ProgressBar.Value = 100;

            PlayButton.IsEnabled = !_manifest.Maintenance;
            RepairButton.IsEnabled = true;
        }
        catch (OperationCanceledException)
        {
            // Ventana cerrada o reinicio de chequeo
        }
        catch (Exception ex)
        {
            ProgressBar.IsIndeterminate = false;
            ProgressBar.Value = 0;
            ProgressStatus.Text = "No se pudo conectar con el servidor de parches.";
            ProgressDetail.Text = ex.Message;
            RetryButton.Visibility = Visibility.Visible;
            RepairButton.IsEnabled = false;

            // Aun si falla el servidor de parches, probamos si el login server responde
            var (statusKind, statusLabel) = await ServerStatusService.CheckAsync(
                _config.ServerHost, _config.ServerPort, false, "", CancellationToken.None);
            ApplyServerStatus(statusKind, statusLabel);

            // Permitir lanzar si el cliente ya existe localmente (util en pruebas locales)
            PlayButton.IsEnabled = File.Exists(Path.Combine(_gameDir, _config.ClientExecutable));
            if (NewsList.ItemsSource == null)
            {
                RenderNews(new List<NewsItem>
                {
                    new()
                    {
                        Tag = "AVISO",
                        Date = DateTime.Now.ToString("yyyy-MM-dd"),
                        Title = "Configura tu servidor de parches",
                        Summary = $"No se pudo leer {_config.ManifestUrl}.",
                        Notes = new List<string>
                        {
                            "Edita launcher_config.json (o LauncherModels.cs) con la URL de tu manifest.json.",
                            "Genera manifest.json usando scripts/build_manifest.py."
                        }
                    }
                });
            }
        }
        finally
        {
            SetBusy(false);
        }
    }

    private void RenderNews(List<NewsItem> news)
    {
        NewsList.ItemsSource = news;
    }

    private void ApplyServerStatus(ServerStatusKind kind, string label)
    {
        StatusLabel.Text = label;
        StatusDot.Fill = kind switch
        {
            ServerStatusKind.Online => (Brush)FindResource("StatusOnline"),
            ServerStatusKind.Maintenance => (Brush)FindResource("StatusMaint"),
            _ => (Brush)FindResource("StatusOffline")
        };
    }

    private void SetBusy(bool busy)
    {
        if (busy)
        {
            PlayButton.IsEnabled = false;
            RepairButton.IsEnabled = false;
        }
    }

    private async void RepairButton_Click(object sender, RoutedEventArgs e)
    {
        await RunCheckAsync(fullRepair: true);
    }

    private async void RetryButton_Click(object sender, RoutedEventArgs e)
    {
        await RunCheckAsync(fullRepair: false);
    }

    private void PlayButton_Click(object sender, RoutedEventArgs e)
    {
        var exePath = Path.Combine(_gameDir, _config.ClientExecutable);
        if (!File.Exists(exePath))
        {
            MessageBox.Show(
                $"No se encontro {_config.ClientExecutable} en la carpeta del juego.\nUsa el boton 'Reparar' para descargarlo.",
                "Ellin 2027", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = exePath,
                WorkingDirectory = _gameDir,
                UseShellExecute = true
            });
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Error al iniciar {_config.ClientExecutable}:\n{ex.Message}",
                "Ellin 2027", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }
}
