# Membangun HMS-Control-Center.exe (WinForms, .NET Framework 4.x bawaan Windows).
# Tidak perlu Visual Studio / .NET SDK. Jalankan: powershell -File service-manager\build.ps1
param(
  [string]$Output,
  [switch]$AsInvoker  # hanya untuk uji coba tanpa UAC
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
if (-not $Output) { $Output = Join-Path $root 'HMS-Control-Center.exe' }

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "csc.exe tidak ditemukan di $csc" }

$manifest = Join-Path $here 'app.manifest'
if ($AsInvoker) {
  $manifest = Join-Path ([System.IO.Path]::GetTempPath()) 'hms-asinvoker.manifest'
  (Get-Content (Join-Path $here 'app.manifest') -Raw).Replace('requireAdministrator', 'asInvoker') | Set-Content $manifest -Encoding UTF8
}

$cscArgs = @(
  '/nologo', '/target:winexe', '/optimize+',
  "/out:$Output",
  "/win32manifest:$manifest",
  '/reference:System.dll',
  '/reference:System.Windows.Forms.dll',
  '/reference:System.Drawing.dll',
  '/reference:System.ServiceProcess.dll'
)

$icon = Join-Path $root 'public\favicon\favicon.ico'
if (Test-Path $icon) { $cscArgs += "/win32icon:$icon" }
$cscArgs += (Join-Path $here 'ServiceManager.cs')

& $csc @cscArgs
if ($LASTEXITCODE -ne 0) { throw "Build gagal (kode $LASTEXITCODE)" }
Write-Host "Berhasil: $Output"
