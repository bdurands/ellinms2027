param(
    [string]$ClientDir = "D:\ELLINMS2027",
    [string]$BaseUrl = "https://patch.ellinms.com/client",
    [string]$RcloneRemote = "r2",
    [Parameter(Mandatory = $true)]
    [string]$BucketName,
    [switch]$ForceBump
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LauncherRoot = Split-Path -Parent $ScriptDir
$ManifestPath = Join-Path $LauncherRoot "manifest.json"
$BuildScript = Join-Path $ScriptDir "build_manifest.py"

if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
    Write-Error "No se encontro 'rclone' en el PATH. Instalalo con: winget install Rclone.Rclone"
    exit 1
}

Write-Host "[1/3] Generando manifest.json..." -ForegroundColor Cyan
$pyArgs = @($BuildScript, "--client-dir", $ClientDir, "--base-url", $BaseUrl, "--output", $ManifestPath)
if ($ForceBump) { $pyArgs += "--force-bump" }
& python @pyArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[2/3] Sincronizando archivos del cliente con R2 ($RcloneRemote`:$BucketName/client)..." -ForegroundColor Cyan
& rclone sync $ClientDir "$RcloneRemote`:$BucketName/client" `
    --exclude "manifest.json" `
    --exclude "local_version.json" `
    --exclude "launcher_config.json" `
    --exclude "Ellin2027Launcher.exe" `
    --exclude "desktop.ini" `
    --exclude "Thumbs.db" `
    --exclude "*.part" `
    --exclude "*.tmp" `
    --exclude "*.log" `
    --exclude "*.pdb" `
    --transfers 32 `
    --checkers 32 `
    --fast-list `
    --progress
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[3/3] Subiendo manifest.json a la raiz del bucket..." -ForegroundColor Cyan
& rclone copyto $ManifestPath "$RcloneRemote`:$BucketName/manifest.json" `
    --header-upload "Cache-Control: no-cache, max-age=0" `
    --progress
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Listo! Parche publicado en https://patch.ellinms.com/manifest.json" -ForegroundColor Green
