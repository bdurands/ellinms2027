using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using Microsoft.Win32;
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
        _config = new LauncherConfig();
        _patchService = new PatchService(_gameDir, _config);

        Loaded += async (_, _) => await RunCheckAsync(fullRepair: false);
        Closed += (_, _) => _cts?.Cancel();
    }

    private async Task RunCheckAsync(bool fullRepair)
    {
        _cts?.Cancel();
        _cts = new CancellationTokenSource();
        var ct = _cts.Token;

        SetBusy(true);
        RetryButton.Visibility = Visibility.Collapsed;
        VersionBadge.Text = $"Cliente v{_patchService.ReadLocalVersion()}";

        var progress = new Progress<PatchProgress>(p =>
        {
            ProgressStatus.Text = p.StatusText;
            ProgressDetail.Text = p.DetailText;
            ProgressBar.IsIndeterminate = p.IsIndeterminate;
            if (!p.IsIndeterminate)
            {
                ProgressBar.Value = p.Percent;
                ProgressPercent.Text = $"{p.Percent:0}%";
            }
            else
            {
                ProgressPercent.Text = "...";
            }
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
            VersionBadge.Text = $"Cliente v{_manifest.Version}";

            var (statusKind, statusLabel) = await statusTask;
            ApplyServerStatus(statusKind, statusLabel);

            ProgressBar.IsIndeterminate = false;
            ProgressBar.Value = 100;
            ProgressPercent.Text = "100%";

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
            ProgressPercent.Text = "0%";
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
                            "Verifica tu conexion a internet o intenta nuevamente en unos minutos."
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

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton == MouseButton.Left)
            DragMove();
    }

    private void MinimizeButton_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

    private void CloseButton_Click(object sender, RoutedEventArgs e) => Close();

    private void WebLink_Click(object sender, RoutedEventArgs e) => OpenUrl(_config.WebsiteUrl);

    private static void OpenUrl(string url)
    {
        if (string.IsNullOrWhiteSpace(url)) return;
        try
        {
            Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
        }
        catch
        {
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
        var clientPath = Path.Combine(_gameDir, _config.ClientExecutable);
        if (!File.Exists(clientPath))
        {
            MessageBox.Show(
                $"No se encontro {_config.ClientExecutable} en la carpeta del juego.\nUsa el boton 'Reparar' para descargarlo.",
                "Ellin 2027", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        var dllPath = Path.Combine(_gameDir, _config.InjectDll);
        if (!File.Exists(dllPath))
        {
            MessageBox.Show(
                $"No se encontro {_config.InjectDll} en la carpeta del juego.\nAsegurate de copiar {_config.InjectDll}, Custom.wz, Gr2D_DX8.dll y Gr2D_DX9.dll.",
                "Ellin 2027", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        try
        {
            EnsureXpSp3Compatibility(clientPath);
            DllInjector.LaunchWithDll(clientPath, $"{_config.ServerHost} {_config.ServerPort}", _gameDir, dllPath);
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Error al iniciar {_config.ClientExecutable} con {_config.InjectDll}:\n{ex.Message}",
                "Ellin 2027", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    /// <summary>
    /// Activa compatibilidad con Windows XP SP3 para el cliente en HKCU (sin requerir administrador),
    /// evitando el error -2147467259 de MapleStory v83 en Windows 10/11.
    /// </summary>
    private static void EnsureXpSp3Compatibility(string exePath)
    {
        try
        {
            const string keyPath = @"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers";
            using var key = Registry.CurrentUser.CreateSubKey(keyPath);
            var current = key?.GetValue(exePath) as string;
            if (string.IsNullOrWhiteSpace(current))
            {
                key?.SetValue(exePath, "~ WINXPSP3", RegistryValueKind.String);
            }
            else if (!current.Contains("WINXPSP3", StringComparison.OrdinalIgnoreCase))
            {
                key?.SetValue(exePath, $"{current.Trim()} WINXPSP3", RegistryValueKind.String);
            }
        }
        catch
        {
            // No bloquear el inicio si el registro no esta disponible.
        }
    }
}
