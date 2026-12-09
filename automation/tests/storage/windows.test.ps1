$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\..\..\scripts\storage\windows\maintain.ps1" -LibraryOnly
function Assert($Value, [string]$Message) { if (-not $Value) { throw $Message } }
. "$PSScriptRoot\..\..\..\scripts\storage\windows\install.ps1" -LibraryOnly
$schedule = New-ReclaimTaskSchedule ([Security.Principal.WindowsIdentity]::GetCurrent().Name)
Assert ($schedule.Triggers.Count -eq 2) 'Daily and logon triggers must remain'
Assert ($schedule.Triggers[0].Repetition.Interval -eq 'PT1H') 'Missed maintenance must be reconsidered hourly'
Assert ($schedule.Triggers[0].Repetition.Duration -eq 'P1D') 'Hourly checks must cover each daily trigger period'
Assert (-not $schedule.Settings.RunOnlyIfIdle) 'Scheduler idle detection must not prevent the maintainer from checking input-idle itself'
Assert $schedule.Settings.StartWhenAvailable 'Missed triggers must catch up'
Assert (-not $schedule.Settings.WakeToRun) 'Maintenance must not wake the PC'
Assert $schedule.Settings.DisallowStartIfOnBatteries 'Battery protection must remain'
Assert (Get-MaintenanceDue ([datetime]'2026-10-26T12:00:00') $null) 'First run on Monday must catch up'
Assert (Get-MaintenanceDue ([datetime]'2026-10-26T12:00:00') ([datetime]'2026-10-18T05:00:00')) 'Missed Sunday must catch up'
Assert (-not (Get-MaintenanceDue ([datetime]'2026-10-26T12:00:00') ([datetime]'2026-10-25T05:00:00'))) 'Already completed week must not repeat'
Assert (-not (Get-MaintenanceDue ([datetime]'2026-10-25T03:00:00') ([datetime]'2026-10-18T05:00:00'))) 'Sunday before 04:00 must not run next week early'
Assert (Get-MaintenanceDue ([datetime]'2026-10-25T04:00:00') ([datetime]'2026-10-18T05:00:00')) 'Sunday 04:00 must become due'
Assert ((Convert-ToWslPath 'C:\Users\Example User\state') -eq '/mnt/c/Users/Example User/state') 'Paths with spaces must survive'
$failed = $false
try { Convert-ToWslPath 'D:\unapproved' } catch { $failed = $true }
Assert $failed 'Non-C paths must be rejected'
Add-Type -Path "$PSScriptRoot\..\..\..\scripts\storage\windows\native.cs"
Assert ([SsooStorageNative]::IdleSeconds() -ge 0) 'Idle timer must work'
$failed = $false
try { [SsooStorageNative]::Compact('C:\does-not-exist-ssoo-test.vhdx') } catch { $failed = $true }
Assert $failed 'Native compaction errors must propagate (no actual disk is touched)'
$failed = $false
try { Invoke-Native 'C:\does-not-exist-ssoo-test.exe' @() } catch { $failed = $true }
Assert $failed 'Missing executable must fail closed'
$script:Docker = 'fixture-docker'
$script:Wsl = 'fixture-wsl'
$script:calls = @()
$script:healthy = $true
$script:distroFail = $false
function Start-Sleep([int]$Seconds) { }
function Invoke-Native([string]$File, [string[]]$Arguments) {
    $script:calls += ($Arguments -join ' ')
    if ($File -eq 'fixture-wsl' -and $script:distroFail) { throw 'WSL unavailable' }
    if ($Arguments[0] -eq 'inspect') {
        $status = if ($script:healthy) { 'healthy' } else { 'unhealthy' }
        return '[{"Id":"container","State":{"Running":true,"Health":{"Status":"' + $status + '"}}}]'
    }
    return 'fixture'
}
Invoke-FilesystemTrim 'Ubuntu'
Assert ($script:calls -contains '-d Ubuntu -u root --exec /usr/sbin/fstrim /') 'Trim must work without a login shell PATH'
$script:calls = @()
Restore-Runtime ([pscustomobject]@{ dockerRunning=$true; containers=@('container'); healthyContainers=@('container'); distros=@('Ubuntu') })
Assert ($script:calls -contains 'desktop start') 'Docker must be restored'
Assert ($script:calls -contains 'start container') 'Previously running containers must be restored'
Assert ($script:calls -contains '-d Ubuntu --exec /bin/true') 'Previously running distro must be restored'
Assert ([array]::IndexOf($script:calls, '-d Ubuntu --exec /bin/true') -lt [array]::IndexOf($script:calls, 'desktop start')) 'WSL source distro must be ready before Docker starts'
$script:calls = @()
$script:distroFail = $true
$failed = $false
try { Restore-Runtime ([pscustomobject]@{ dockerRunning=$true; containers=@('container'); healthyContainers=@('container'); distros=@('Ubuntu') }) } catch { $failed = $true }
Assert $failed 'WSL startup failure must fail restoration'
Assert (-not ($script:calls -contains 'desktop start')) 'Do not start Docker before WSL is ready'
$script:distroFail = $false
$script:healthy = $false
$failed = $false
try { Restore-Runtime ([pscustomobject]@{ dockerRunning=$true; containers=@('container'); healthyContainers=@('container'); distros=@() }) } catch { $failed = $true }
Assert $failed 'Unhealthy restoration must not be reported successful'
Write-Output 'Windows schedule/path/native/restore checks passed'

# Regression: scheduled tasks invoke -File, not dot-sourcing or -Command.
$maintainer = Join-Path $PSScriptRoot '..\..\..\scripts\storage\windows\maintain.ps1'
$child = Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File', ('"' + $maintainer + '"'), '-LibraryOnly') -Wait -PassThru
Assert ($child.ExitCode -eq 0) 'The scheduled -File entry must not evaluate an empty PSScriptRoot in parameter defaults'
Write-Output 'Scheduled -File startup regression passed'
