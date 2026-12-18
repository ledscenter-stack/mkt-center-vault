# Instala PHP 8.3 (NTS x64) e MariaDB 11.4 portáteis em ..\..\..\.dev-tools (fora do repositório).
# Uso: powershell -ExecutionPolicy Bypass -File tools\dev\setup.ps1
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..\..')
$tools = Join-Path $root '.dev-tools'
New-Item -ItemType Directory -Force $tools | Out-Null

# ---- PHP ----
$phpDir = Join-Path $tools 'php'
if (-not (Test-Path (Join-Path $phpDir 'php.exe'))) {
    $rel = Invoke-RestMethod 'https://downloads.php.net/~windows/releases/releases.json'
    $zip = $rel.'8.3'.'nts-vs16-x64'.zip.path
    if (-not $zip) { throw 'PHP 8.3 NTS x64 não encontrado em releases.json' }
    $tmp = Join-Path $tools $zip
    Invoke-WebRequest "https://downloads.php.net/~windows/releases/$zip" -OutFile $tmp
    Expand-Archive $tmp $phpDir -Force
    Remove-Item $tmp
}
$ini = Join-Path $phpDir 'php.ini'
if (-not (Test-Path $ini)) {
    $text = Get-Content (Join-Path $phpDir 'php.ini-development') -Raw
    $text = $text -replace ';extension_dir = "ext"', 'extension_dir = "ext"'
    foreach ($ext in 'curl', 'fileinfo', 'mbstring', 'openssl', 'pdo_mysql', 'sodium', 'zip') {
        $text = $text -replace ";extension=$ext", "extension=$ext"
    }
    $text = $text -replace ';date.timezone =', 'date.timezone = UTC'
    $text = $text -replace 'upload_max_filesize = 2M', 'upload_max_filesize = 64M'
    $text = $text -replace 'post_max_size = 8M', 'post_max_size = 64M'
    Set-Content $ini $text -Encoding ascii
}

# ---- MariaDB ----
$dbDir = Join-Path $tools 'mariadb'
if (-not (Test-Path (Join-Path $dbDir 'bin\mariadbd.exe'))) {
    $info = Invoke-RestMethod 'https://downloads.mariadb.org/rest-api/mariadb/11.4/latest/'
    $file = $info.releases.PSObject.Properties.Value.files | Where-Object { $_.file_name -like '*-winx64.zip' } | Select-Object -First 1
    $tmp = Join-Path $tools $file.file_name
    Invoke-WebRequest ($file.file_download_url -replace '^http:', 'https:') -OutFile $tmp
    Expand-Archive $tmp $tools -Force
    Remove-Item $tmp
    Get-ChildItem $tools -Directory -Filter 'mariadb-*-winx64' | Select-Object -First 1 | Rename-Item -NewName 'mariadb'
}
$data = Join-Path $tools 'mariadb-data'
if (-not (Test-Path $data)) {
    & (Join-Path $dbDir 'bin\mariadb-install-db.exe') "--datadir=$data" '--port=3307' | Out-Host
}

& (Join-Path $phpDir 'php.exe') -v
& (Join-Path $phpDir 'php.exe') -m
Write-Host "Pronto. PHP: $phpDir  MariaDB: $dbDir  dados: $data"
