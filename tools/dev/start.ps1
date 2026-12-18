# Sobe o MariaDB local (porta 3307) e o site em http://127.0.0.1:8080
# Uso: powershell -ExecutionPolicy Bypass -File tools\dev\start.ps1
$ErrorActionPreference = 'Stop'
$repo = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$tools = Join-Path (Split-Path $repo) '.dev-tools'
$data = Join-Path $tools 'mariadb-data'

if (-not (Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -WindowStyle Hidden (Join-Path $tools 'mariadb\bin\mariadbd.exe') -ArgumentList "--datadir=`"$data`"", '--port=3307', '--bind-address=127.0.0.1'
    Start-Sleep -Seconds 3
}
$env:CONFIG_PATH = Join-Path (Split-Path $repo) 'config.local.php'
& (Join-Path $tools 'php\php.exe') -S 127.0.0.1:8080 -t $repo (Join-Path $repo 'tools\dev\router.php')
