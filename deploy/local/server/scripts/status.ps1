# Shows whether EduPulse is running, the address to open, and the last backup.
. (Join-Path $PSScriptRoot 'common.ps1')

function Write-Check([string]$Label, [bool]$Ok, [string]$Detail) {
    if ($Ok) { Write-Host ("  [ OK ]  {0} {1}" -f $Label, $Detail) -ForegroundColor Green }
    else { Write-Host ("  [FAIL]  {0} {1}" -f $Label, $Detail) -ForegroundColor Red }
}

try {
    Write-Host 'EduPulse status' -ForegroundColor Cyan
    Write-Host ''
    if (-not (Test-Path -LiteralPath $Paths.Config)) { throw 'EduPulse has not been set up yet. Run "Set up EduPulse".' }

    # The settings file is admin-only (it holds passwords); setup keeps a
    # readable copy of the ports in config\ports.txt.
    $webPort = 80; $dbPort = 5544
    if (Test-Path -LiteralPath $Paths.Ports) {
        $ports = Read-EnvFile $Paths.Ports
        $webPort = [int]$ports.WEB_PORT; $dbPort = [int]$ports.DB_PORT
    }

    $service = Get-Service -Name $Names.DbService -ErrorAction SilentlyContinue
    Write-Check 'Database service ' ($service -and $service.Status -eq 'Running') $(if ($service) { "($($service.Status))" } else { '(not installed)' })
    Write-Check 'Database         ' (Test-PortOpen $dbPort) "(port $dbPort)"
    Write-Check 'EduPulse API     ' (Test-PortOpen 4100) '(port 4100)'
    $webUp = Test-PortOpen $webPort
    Write-Check 'EduPulse website ' $webUp "(port $webPort)"

    Write-Host ''
    if ($webUp) {
        Write-Host 'Students open one of these addresses in a browser:'
        foreach ($address in @(Get-LanAddresses)) {
            Write-Host "  $(Get-SiteUrl $address $webPort)" -ForegroundColor Green
        }
    } else {
        Write-Host 'EduPulse is not reachable. Try "Restart EduPulse". If that fails, see logs\supervisor.log.' -ForegroundColor Yellow
    }

    Write-Host ''
    $latest = Get-ChildItem -LiteralPath $Paths.Backups -Filter 'edupulse_*.dump' -File -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latest) {
        $age = (Get-Date) - $latest.LastWriteTime
        $ok = $age.TotalDays -lt 2
        Write-Check 'Last backup      ' $ok ("{0:yyyy-MM-dd HH:mm} ({1:N0} hours ago)" -f $latest.LastWriteTime, $age.TotalHours)
    } else {
        Write-Check 'Last backup      ' $false '(none yet)'
    }
    $usb = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType = 2' |
        Where-Object { Test-Path -LiteralPath (Join-Path "$($_.DeviceID)\" $Names.UsbBackupDir) })
    Write-Check 'Backup USB drive ' ($usb.Count -gt 0) $(if ($usb.Count) { "($($usb[0].DeviceID))" } else { '(not plugged in)' })
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
}
Write-Host ''
Read-Host 'Press Enter to close'
