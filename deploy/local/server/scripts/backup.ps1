# Backs up the EduPulse database to backups\ and to any USB drive that has an
# "EduPulse-Backups" folder at its top level. Runs daily from Task Scheduler
# (with -Quiet) and from the "Back up EduPulse now" shortcut.
param([switch]$Quiet)

. (Join-Path $PSScriptRoot 'common.ps1')

$KeepOnServer = 30
$KeepOnUsb = 60

function Write-BackupLog([string]$Message) {
    New-Item -ItemType Directory -Force -Path $Paths.Logs | Out-Null
    Add-Content -LiteralPath (Join-Path $Paths.Logs 'backup.log') -Encoding ASCII `
        -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    if (-not $Quiet) { Write-Host $Message }
}

function Remove-OldBackups([string]$Dir, [int]$Keep) {
    Get-ChildItem -LiteralPath $Dir -Filter 'edupulse_*.dump' -File |
        Sort-Object LastWriteTime -Descending |
        Select-Object -Skip $Keep |
        Remove-Item -Force
}

$exitCode = 0
try {
    if (-not $Quiet -and -not (Test-IsAdmin)) { Request-Admin $PSCommandPath }

    $cfg = Get-Config
    New-Item -ItemType Directory -Force -Path $Paths.Backups | Out-Null

    $file = Join-Path $Paths.Backups ("edupulse_{0}.dump" -f (Get-Date -Format 'yyyy-MM-dd_HHmm'))
    $env:PGPASSWORD = $cfg.DB_PASSWORD
    & (Join-Path $Paths.PgBin 'pg_dump.exe') -h 127.0.0.1 -p $cfg.DB_PORT -U postgres -d edupulse -Fc -f $file
    if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit code $LASTEXITCODE). Is the database running?" }
    $sizeKb = [math]::Round((Get-Item -LiteralPath $file).Length / 1KB)
    Write-BackupLog "Backup saved on this computer: $file ($sizeKb KB)"
    Remove-OldBackups $Paths.Backups $KeepOnServer

    # Copy to prepared USB drives.
    $removable = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType = 2' | Select-Object -ExpandProperty DeviceID)
    $copied = $false
    foreach ($drive in $removable) {
        $target = Join-Path "$drive\" $Names.UsbBackupDir
        if (-not (Test-Path -LiteralPath $target) -and -not $Quiet) {
            $answer = Read-Host "Use USB drive $drive for EduPulse backups from now on? (y/n)"
            if ($answer -match '^[yY]') { New-Item -ItemType Directory -Path $target | Out-Null }
        }
        if (Test-Path -LiteralPath $target) {
            Copy-Item -LiteralPath $file -Destination $target -Force
            Remove-OldBackups $target $KeepOnUsb
            Write-BackupLog "Copied to USB drive: $target"
            $copied = $true
        }
    }
    if (-not $copied) {
        Write-BackupLog "WARNING: no backup USB drive found. Plug in the drive with the '$($Names.UsbBackupDir)' folder so a copy is kept off this computer."
    }
} catch {
    Write-BackupLog "BACKUP FAILED: $($_.Exception.Message)"
    $exitCode = 1
}

if (-not $Quiet) { Read-Host 'Press Enter to close' }
exit $exitCode
