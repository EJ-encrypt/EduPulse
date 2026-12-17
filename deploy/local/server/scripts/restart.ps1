# Restarts the database and EduPulse. Use when the site stops responding.
. (Join-Path $PSScriptRoot 'common.ps1')
Request-Admin $PSCommandPath

try {
    $cfg = Get-Config
    Write-Host 'Stopping EduPulse...'
    Stop-EduPulseApp
    Write-Host 'Restarting the database...'
    Restart-Service -Name $Names.DbService -Force
    if (-not (Wait-Port ([int]$cfg.DB_PORT) 60)) { throw 'The database did not start.' }
    Write-Host 'Starting EduPulse (this can take a minute)...'
    Start-EduPulseApp
    if (-not (Wait-Port ([int]$cfg.WEB_PORT) 180)) {
        Get-Content (Join-Path $Paths.Logs 'supervisor.log') -Tail 20 -ErrorAction SilentlyContinue
        throw 'EduPulse did not start. See the log lines above.'
    }
    Write-Host 'EduPulse is running again.' -ForegroundColor Green
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
}
Read-Host 'Press Enter to close'
