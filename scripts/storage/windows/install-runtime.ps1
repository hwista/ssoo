[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Distro,
    [Parameter(Mandatory=$true)][string]$Repository,
    [Parameter(Mandatory=$true)][string]$NodeExecutable
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Join-Path $env:LOCALAPPDATA 'SSOO\Storage'
if (-not (Test-Path -LiteralPath (Join-Path $root 'config.json'))) { throw 'Install the existing storage maintenance package first' }
if ($Distro -notmatch '^[A-Za-z0-9._-]+$' -or $Repository -notmatch '^/home/[A-Za-z0-9._/-]+$' -or $NodeExecutable -notmatch '^/home/[A-Za-z0-9._/-]+/node$') { throw 'Invalid WSL installation path' }
$storage = Get-Content -LiteralPath (Join-Path $root 'config.json') -Raw | ConvertFrom-Json
if ($Distro -notin @($storage.distros)) { throw 'Distro is not registered with storage maintenance' }
foreach ($marker in @('maintenance.json', 'recovery.json')) {
    if (Test-Path -LiteralPath (Join-Path $root $marker)) { throw 'Finish pending storage maintenance before installation' }
}
$windowsPath = '/mnt/c/' + $root.Substring(3).Replace('\', '/')
$wsl = Join-Path $env:SystemRoot 'System32\wsl.exe'
# Enrollment is explicit and requires a healthy platform. Never arm from a failed baseline.
& $wsl -d $Distro --exec bash ($Repository + '/scripts/storage/runtime-recovery.sh') enroll $NodeExecutable $windowsPath
if ($LASTEXITCODE -ne 0) { throw 'Healthy runtime enrollment failed; scheduled task was not installed' }
foreach ($file in @('maintain.ps1', 'runtime-check.ps1')) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination (Join-Path $root $file) -Force
}
$policy = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..\policy.json') -Raw | ConvertFrom-Json
$config = [ordered]@{ schemaVersion = 1; installedAt = (Get-Date).ToString('o'); distro = $Distro;
    repository = $Repository; nodeExecutable = $NodeExecutable; windowsStorageDirectory = $windowsPath;
    dockerExecutable = $storage.dockerExecutable; minimumFreeGiB = $policy.minimumFreeGiB }
$config | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'runtime-config.json') -Encoding UTF8
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$action = New-ScheduledTaskAction -Execute $ps -Argument ('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + (Join-Path $root 'runtime-check.ps1') + '"')
$triggers = @((New-ScheduledTaskTrigger -AtLogOn -User $user), (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)))
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName 'SSOO-Runtime-Check' -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Force | Out-Null
& (Join-Path $root 'runtime-check.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Installed runtime check failed; inspect latest-Runtime.json' }
Get-ScheduledTask -TaskName 'SSOO-Runtime-Check' | Select-Object TaskName, State
