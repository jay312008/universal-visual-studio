# Universal AI Visual & Animation Studio — Windows 11 Local Launcher
# Optimized for 16 GB RAM CPU-only machines (no Electron memory overhead)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

Write-Host "Starting Universal AI Visual & Animation Studio (Local Mode)..." -ForegroundColor Cyan
Set-Location $Root

$runtime = Start-Process -FilePath "pnpm" -ArgumentList "--filter", "@studio/local-runtime", "dev" -PassThru -NoNewWindow
$web = Start-Process -FilePath "pnpm" -ArgumentList "--filter", "@studio/web", "dev" -PassThru -NoNewWindow

Start-Sleep -Seconds 3
Start-Process "http://127.0.0.1:5173"

Write-Host "Studio running at http://127.0.0.1:5173 (API: http://127.0.0.1:4100)" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop both services."
Wait-Process -Id $runtime.Id, $web.Id
