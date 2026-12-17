# Replaces the EduPulse database with a backup. Takes a backup of the current
# data first, so a restore can itself be undone.
. (Join-Path $PSScriptRoot 'common.ps1')
Request-Admin $PSCommandPath

try {
    $cfg = Get-Config
    $sources = @($Paths.Backups)
    $sources += @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType = 2' |
        ForEach-Object { Join-Path "$($_.DeviceID)\" $Names.UsbBackupDir } |
        Where-Object { Test-Path -LiteralPath $_ })
    $backups = @($sources | ForEach-Object {
            Get-ChildItem -LiteralPath $_ -Filter 'edupulse_*.dump' -File -ErrorAction SilentlyContinue
        } | Sort-Object LastWriteTime -Descending | Select-Object -First 20)
    if ($backups.Count -eq 0) { throw 'No backups found on this computer or a backup USB drive.' }

    Write-Host 'Available backups (newest first):' -ForegroundColor Cyan
    for ($i = 0; $i -lt $backups.Count; $i++) {
        Write-Host ("  {0,2}. {1:yyyy-MM-dd HH:mm}  {2}" -f ($i + 1), $backups[$i].LastWriteTime, $backups[$i].FullName)
    }
    $choice = Read-Host 'Number of the backup to restore (or press Enter to cancel)'
    if (-not $choice) { throw 'Cancelled. Nothing was changed.' }
    $index = [int]$choice - 1
    if ($index -lt 0 -or $index -ge $backups.Count) { throw 'Not a valid number. Nothing was changed.' }
    $file = $backups[$index].FullName

    Write-Host ''
    Write-Host "This replaces ALL current EduPulse data with the backup from $($backups[$index].LastWriteTime)." -ForegroundColor Yellow
    if ((Read-Host 'Type YES to continue') -ne 'YES') { throw 'Cancelled. Nothing was changed.' }

    Write-Host 'Backing up the current data first...'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'backup.ps1') -Quiet
    if ($LASTEXITCODE -ne 0) { throw 'Could not back up the current data, so the restore was not done. See logs\backup.log.' }

    Write-Host 'Stopping EduPulse...'
    Stop-EduPulseApp

    $env:PGPASSWORD = $cfg.DB_PASSWORD
    $common = @('-h', '127.0.0.1', '-p', $cfg.DB_PORT, '-U', 'postgres')
    & (Join-Path $Paths.PgBin 'psql.exe') @common -d postgres -c 'DROP DATABASE IF EXISTS edupulse WITH (FORCE);'
    if ($LASTEXITCODE -ne 0) { throw 'Could not remove the current database.' }
    & (Join-Path $Paths.PgBin 'createdb.exe') @common edupulse
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the database.' }
    Write-Host 'Restoring...'
    & (Join-Path $Paths.PgBin 'pg_restore.exe') @common -d edupulse --no-owner $file
    if ($LASTEXITCODE -ne 0) { throw 'The restore reported errors. Try another backup, or restore the safety backup just taken.' }

    Write-Host 'Starting EduPulse...'
    Start-EduPulseApp
    if (-not (Wait-Port ([int]$cfg.WEB_PORT) 180)) { throw 'Restored, but EduPulse did not start. Run "Restart EduPulse".' }
    Write-Host "Restored from $file" -ForegroundColor Green
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    # Make sure the site is not left stopped after a failed or cancelled restore.
    $task = Get-ScheduledTask -TaskName $Names.AppTask -ErrorAction SilentlyContinue
    if ($task -and $task.State -ne 'Running') { Start-EduPulseApp }
}
Read-Host 'Press Enter to close'
