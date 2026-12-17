# Removes EduPulse's service, startup tasks, firewall rule and shortcuts.
# Data, settings and backups are kept unless -DeleteData is given (backups
# are always kept).
param([switch]$DeleteData)

. (Join-Path $PSScriptRoot 'common.ps1')
$extra = ''
if ($DeleteData) { $extra = '-DeleteData' }
Request-Admin $PSCommandPath $extra

try {
    Write-Host 'Stopping EduPulse...'
    if (Test-Path -LiteralPath $Paths.Node) { Stop-EduPulseApp }
    foreach ($task in @($Names.AppTask, $Names.BackupTask)) {
        Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue
    }
    if (Get-Service -Name $Names.DbService -ErrorAction SilentlyContinue) {
        Stop-Service -Name $Names.DbService -Force -ErrorAction SilentlyContinue
        & (Join-Path $Paths.PgBin 'pg_ctl.exe') unregister -N $Names.DbService
    }
    Get-NetFirewallRule -Name 'EduPulseWeb' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    $desktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
    foreach ($name in @('Open EduPulse.url', 'EduPulse status.lnk', 'Restart EduPulse.lnk', 'Back up EduPulse now.lnk')) {
        Remove-Item -LiteralPath (Join-Path $desktop $name) -Force -ErrorAction SilentlyContinue
    }
    if ($DeleteData) {
        foreach ($dir in @($Paths.Data, (Split-Path $Paths.Config), $Paths.Logs)) {
            Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
        }
        Write-Host 'EduPulse removed, including its data. Backups were kept.' -ForegroundColor Green
    } else {
        Write-Host 'EduPulse removed. Its data, settings and backups were kept; running setup again brings it back.' -ForegroundColor Green
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
}
Read-Host 'Press Enter to close'
