[CmdletBinding()]
param([string]$ConfigPath = '', [switch]$LibraryOnly)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
function Invoke-RuntimeNative([string]$File, [string[]]$Arguments) {
    $preference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $output = & $File @Arguments 2>&1
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $preference }
    return [pscustomobject]@{ code = $code; output = @($output | ForEach-Object { "$_" }) }
}
function Invoke-RuntimeCheck($Config, [string]$Root) {
    foreach ($marker in @('maintenance.json', 'recovery.json', 'runtime-paused')) {
        if (Test-Path -LiteralPath (Join-Path $Root $marker)) { return @{ status = 'deferred-maintenance-or-pause' } }
    }
    $free = (Get-PSDrive C).Free
    if ($free -lt $Config.minimumFreeGiB * 1GB) { throw 'C: below minimum space; cleanup required' }
    # Do not start Docker when its owner deliberately left it stopped.
    $docker = Invoke-RuntimeNative $Config.dockerExecutable @('--host', 'npipe:////./pipe/dockerDesktopLinuxEngine', 'info', '--format', '{{.ID}}')
    if ($docker.code -ne 0) { return @{ status = 'docker-unavailable'; freeBytes = $free } }
    $wsl = Join-Path $env:SystemRoot 'System32\wsl.exe'
    # No command string interpolation: paths are individual native arguments.
    $result = Invoke-RuntimeNative $wsl @('-d', $Config.distro, '--exec', 'bash', ($Config.repository + '/scripts/storage/runtime-recovery.sh'), 'check', $Config.nodeExecutable, $Config.windowsStorageDirectory)
    if ($result.code -eq 75) { return @{ status = 'deferred-lock-or-maintenance'; freeBytes = $free } }
    if ($result.code -ne 0) { throw ('Runtime check failed: ' + ($result.output | Out-String).Trim()) }
    $resultLine = @($result.output | Where-Object { $_.StartsWith('{') }) | Select-Object -Last 1
    if (-not $resultLine) { throw 'Runtime check did not produce a result' }
    $runtime = $resultLine | ConvertFrom-Json
    if ($runtime.status -notin @('ready', 'recovered', 'paused', 'docker-unavailable', 'stopped-not-recoverable')) { throw 'Unexpected runtime result' }
    return @{ status = $runtime.status; runtime = $runtime; freeBytes = $free }
}
if ($LibraryOnly) { return }
if (-not $ConfigPath) { $ConfigPath = Join-Path $PSScriptRoot 'runtime-config.json' }
$root = Split-Path -Parent $ConfigPath
$report = [ordered]@{ startedAt = (Get-Date).ToString('o'); status = 'checking' }
$mutex = New-Object Threading.Mutex($false, 'Local\SSOO-Storage-Maintenance')
$locked = $false
$exitCode = 0
try {
    $locked = $mutex.WaitOne(0)
    if (-not $locked) { $report.status = 'deferred-maintenance'; return }
    $config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
    $result = Invoke-RuntimeCheck $config $root
    foreach ($key in $result.Keys) { $report[$key] = $result[$key] }
} catch {
    $report.status = 'attention-required'
    $report.error = $_.Exception.Message
    $exitCode = 1
} finally {
    $report.finishedAt = (Get-Date).ToString('o')
    $file = Join-Path $root 'latest-Runtime.json'
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath "$file.tmp" -Encoding UTF8
    Move-Item -LiteralPath "$file.tmp" -Destination $file -Force
    $alert = Join-Path $root 'runtime-alert.json'
    if ($report.status -eq 'attention-required') {
        $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath "$alert.tmp" -Encoding UTF8
        Move-Item -LiteralPath "$alert.tmp" -Destination $alert -Force
    } elseif ($report.status -in @('ready', 'recovered')) {
        'null' | Set-Content -LiteralPath "$alert.tmp" -Encoding UTF8
        Move-Item -LiteralPath "$alert.tmp" -Destination $alert -Force
    }
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
    $report | ConvertTo-Json -Depth 8
}
exit $exitCode
