$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\..\..\scripts\storage\windows\runtime-check.ps1" -LibraryOnly
function Assert($Value, [string]$Message) { if (-not $Value) { throw $Message } }
$fixtureRoot = Join-Path $env:TEMP ('ssoo-runtime-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixtureRoot | Out-Null
$config = [pscustomobject]@{ minimumFreeGiB = 8; dockerExecutable = 'docker-fixture'; distro = 'Ubuntu'; repository = '/home/user/repo'; nodeExecutable = '/home/user/node/bin/node'; windowsStorageDirectory = '/mnt/c/Users/Example User/AppData/Local/SSOO/Storage' }
$script:calls = @()
$script:free = 10GB
$script:scenario = 'ready'
function Get-PSDrive($Name) { return [pscustomobject]@{ Free = $script:free } }
function Invoke-RuntimeNative([string]$File, [string[]]$Arguments) {
    $script:calls += ,@($File, $Arguments)
    if ($File -eq 'docker-fixture') { return [pscustomobject]@{ code = $(if ($script:scenario -eq 'docker-off') { 1 } else { 0 }); output = @('engine') } }
    if ($script:scenario -eq 'locked') { return [pscustomobject]@{ code = 75; output = @() } }
    if ($script:scenario -eq 'failed') { return [pscustomobject]@{ code = 1; output = @('readiness failed') } }
    if ($script:scenario -eq 'missing-result') { return [pscustomobject]@{ code = 0; output = @() } }
    return [pscustomobject]@{ code = 0; output = @('{"status":"ready","checks":["platform","admin","bms","pms","dms","sns"]}') }
}
try {
    foreach ($marker in @('maintenance.json', 'recovery.json', 'runtime-paused')) {
        $file = Join-Path $fixtureRoot $marker
        New-Item -ItemType File -Path $file | Out-Null
        Assert ((Invoke-RuntimeCheck $config $fixtureRoot).status -eq 'deferred-maintenance-or-pause') 'Maintenance/pause must block WSL startup'
        Assert ($script:calls.Count -eq 0) 'No external command during maintenance'
        Remove-Item -LiteralPath $file
    }
    $script:free = 1GB
    $failed = $false
    try { Invoke-RuntimeCheck $config $fixtureRoot } catch { $failed = $true }
    Assert $failed 'Low space must block'
    Assert ($script:calls.Count -eq 0) 'Low space must not start WSL'
    $script:free = 10GB
    $script:scenario = 'docker-off'
    Assert ((Invoke-RuntimeCheck $config $fixtureRoot).status -eq 'docker-unavailable') 'Stopped Docker must remain stopped'
    Assert ($script:calls.Count -eq 1) 'Stopped Docker must not start WSL'
    $script:scenario = 'locked'
    Assert ((Invoke-RuntimeCheck $config $fixtureRoot).status -eq 'deferred-lock-or-maintenance') 'Lock contention is deferred'
    foreach ($scenario in @('failed', 'missing-result')) {
        $script:scenario = $scenario
        $failed = $false
        try { Invoke-RuntimeCheck $config $fixtureRoot } catch { $failed = $true }
        Assert $failed 'Failure or missing JSON must not be reported ready'
    }
    $script:scenario = 'ready'
    Assert ((Invoke-RuntimeCheck $config $fixtureRoot).status -eq 'ready') 'Healthy check must pass'
    $arguments = $script:calls[-1][1]
    Assert ($arguments[-1] -eq $config.windowsStorageDirectory) 'Path with spaces must remain one native argument'
    Assert (-not ($arguments -contains '-c')) 'Do not interpolate shell code'
    Write-Output 'Windows runtime maintenance/pause/space/Docker/lock/failure/argument tests passed'
} finally { Remove-Item -LiteralPath $fixtureRoot -Recurse -Force }
