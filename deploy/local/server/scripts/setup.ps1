# One-time setup of the EduPulse school server. Safe to run again: each step
# skips what is already done. Run "Set up EduPulse.cmd" rather than this file.
#
#   -SkipPowerSettings   leave the PC's sleep settings alone (for a test run
#                        on a laptop; a real server must not go to sleep)
param([switch]$SkipPowerSettings)

. (Join-Path $PSScriptRoot 'common.ps1')

$extra = ''
if ($SkipPowerSettings) { $extra = '-SkipPowerSettings' }
Request-Admin $PSCommandPath $extra

function New-Secret([int]$Bytes) {
    $buffer = New-Object byte[] $Bytes
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($buffer)
    $rng.Dispose()
    return [Convert]::ToBase64String($buffer).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

function Get-AccountName([string]$Sid) {
    return (New-Object Security.Principal.SecurityIdentifier $Sid).Translate([Security.Principal.NTAccount]).Value
}

function Invoke-Native([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($Exe)) failed with exit code $LASTEXITCODE" }
}

try {
    Write-Host 'EduPulse school server setup' -ForegroundColor Green
    Write-Host "Folder: $Root"

    # ---------------------------------------------------------------- checks
    Write-Step 'Checking this computer'
    if (-not [Environment]::Is64BitOperatingSystem) {
        throw 'EduPulse needs 64-bit Windows.'
    }
    if ($Root -like "$env:SystemDrive\Users\*") {
        throw "This folder is inside a user profile ($Root). Copy the whole EduPulse-Server folder to C:\EduPulse and run setup from there. Background services cannot read files inside user profiles."
    }
    foreach ($required in @($Paths.Node, (Join-Path $Paths.PgBin 'postgres.exe'), $Paths.RunApp)) {
        if (-not (Test-Path -LiteralPath $required)) { throw "Missing file: $required. Copy the complete EduPulse-Server folder." }
    }
    $ramGb = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
    Write-Host "Memory: $ramGb GB"
    if ($ramGb -lt 3.5) { Write-Host 'Warning: less than 4 GB of memory. EduPulse may be slow.' -ForegroundColor Yellow }

    # ------------------------------------------------- Visual C++ runtime
    Write-Step 'Microsoft Visual C++ runtime (needed by PostgreSQL)'
    $sys32 = Join-Path $env:windir 'System32'
    $haveVc = (Test-Path (Join-Path $sys32 'vcruntime140.dll')) -and
              (Test-Path (Join-Path $sys32 'vcruntime140_1.dll')) -and
              (Test-Path (Join-Path $sys32 'msvcp140.dll'))
    if ($haveVc) {
        Write-Host 'Already installed.'
    } else {
        Write-Host 'Installing...'
        $p = Start-Process -FilePath $Paths.VcRedist -ArgumentList '/install', '/quiet', '/norestart' -Wait -PassThru
        # 0 = installed, 1638 = newer version present, 3010 = installed, restart pending
        if (@(0, 1638, 3010) -notcontains $p.ExitCode) { throw "Visual C++ runtime install failed (exit code $($p.ExitCode))." }
        Write-Host 'Installed.'
    }

    # ------------------------------------------------------------- folders
    Write-Step 'Folders and permissions'
    $networkService = '*S-1-5-20'
    $system = '*S-1-5-18'
    $admins = '*S-1-5-32-544'
    foreach ($dir in @($Paths.Data, $Paths.Logs, $Paths.Backups, (Split-Path $Paths.Config))) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    # The database service and the app run as NETWORK SERVICE.
    & icacls $Paths.Data /grant "${networkService}:(OI)(CI)F" /T /Q | Out-Null
    & icacls $Paths.Logs /grant "${networkService}:(OI)(CI)M" /T /Q | Out-Null
    # The web server writes its page cache under .next.
    $nextDir = Join-Path $Root 'app\web\apps\web\.next'
    if (Test-Path -LiteralPath $nextDir) {
        & icacls $nextDir /grant "${networkService}:(OI)(CI)M" /T /Q | Out-Null
    }
    Write-Host 'Done.'

    # -------------------------------------------------------------- config
    Write-Step 'Settings'
    if (Test-Path -LiteralPath $Paths.Config) {
        Write-Host 'Keeping existing settings.'
    } else {
        $webPort = 80
        $busy = Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue
        if ($busy) {
            $webPort = 8080
            Write-Host 'Port 80 is in use by another program, so EduPulse will use port 8080.' -ForegroundColor Yellow
        }
        $dbPassword = New-Secret 24
        $lines = @(
            '# EduPulse school server settings, created by setup. Keep this file private.',
            "WEB_PORT=$webPort",
            'DB_PORT=5544',
            "DB_PASSWORD=$dbPassword",
            "DATABASE_URL=postgresql://postgres:$dbPassword@127.0.0.1:5544/edupulse",
            "JWT_SECRET=$(New-Secret 48)",
            'JWT_EXPIRATION=15m',
            'REFRESH_TOKEN_EXPIRATION=7d',
            'BCRYPT_SALT_ROUNDS=12',
            'CORS_ORIGINS=http://localhost',
            '# The web app forwards every request, so the API sees one address for the whole lab.',
            '# Forwarded addresses are not trusted (students could fake them); instead the',
            '# per-address limit is raised. Wrong-password limits per student still apply.',
            'RATE_LIMIT_PER_IP=600',
            'REFRESH_COOKIE_PATH=/api/auth',
            'COOKIE_SAME_SITE=lax',
            'COOKIE_SECURE=false'
        )
        Set-Content -LiteralPath $Paths.Config -Value $lines -Encoding ASCII
        Write-Host 'Created with new random passwords.'
    }
    # Only administrators, the system and the EduPulse services can read it.
    & icacls $Paths.Config /inheritance:r /grant:r "${admins}:F" "${system}:F" "${networkService}:R" /Q | Out-Null
    $cfg = Get-Config
    # Non-secret copy of the ports, readable by the status shortcut without admin rights.
    Set-Content -LiteralPath $Paths.Ports -Encoding ASCII -Value @("WEB_PORT=$($cfg.WEB_PORT)", "DB_PORT=$($cfg.DB_PORT)")

    # ------------------------------------------------------------ database
    Write-Step 'Database'
    if (Test-Path -LiteralPath (Join-Path $Paths.PgData 'PG_VERSION')) {
        Write-Host 'Database files already exist.'
    } else {
        Write-Host 'Creating database files...'
        $pwFile = Join-Path $Paths.Data 'initdb-pw.tmp'
        Set-Content -LiteralPath $pwFile -Value $cfg.DB_PASSWORD -Encoding ASCII -NoNewline
        try {
            Invoke-Native (Join-Path $Paths.PgBin 'initdb.exe') @(
                '-D', $Paths.PgData, '-U', 'postgres', "--pwfile=$pwFile",
                '-A', 'scram-sha-256', '-E', 'UTF8', '--no-locale')
        } finally {
            Remove-Item -LiteralPath $pwFile -Force -ErrorAction SilentlyContinue
        }
        Add-Content -LiteralPath (Join-Path $Paths.PgData 'postgresql.conf') -Encoding ASCII -Value @(
            '',
            '# EduPulse',
            "port = $($cfg.DB_PORT)",
            "listen_addresses = 'localhost'"
        )
        & icacls $Paths.PgData /grant "${networkService}:(OI)(CI)F" /T /Q | Out-Null
    }

    if (-not (Get-Service -Name $Names.DbService -ErrorAction SilentlyContinue)) {
        Write-Host 'Registering the database as a Windows service...'
        Invoke-Native (Join-Path $Paths.PgBin 'pg_ctl.exe') @(
            'register', '-N', $Names.DbService, '-U', (Get-AccountName 'S-1-5-20'),
            '-D', $Paths.PgData, '-S', 'auto', '-w')
    }
    Start-Service -Name $Names.DbService
    if (-not (Wait-Port ([int]$cfg.DB_PORT) 60)) {
        throw "The database service did not start. Check the Windows Event Viewer (Application log, source $($Names.DbService))."
    }
    $env:PGPASSWORD = $cfg.DB_PASSWORD
    $psql = Join-Path $Paths.PgBin 'psql.exe'
    $exists = & $psql -h 127.0.0.1 -p $cfg.DB_PORT -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'edupulse'"
    if ($exists -ne '1') {
        Invoke-Native (Join-Path $Paths.PgBin 'createdb.exe') @('-h', '127.0.0.1', '-p', $cfg.DB_PORT, '-U', 'postgres', 'edupulse')
        Write-Host 'Created the edupulse database.'
    } else {
        Write-Host 'Database is running.'
    }

    # --------------------------------------------------------------- tasks
    Write-Step 'Automatic start and daily backups'
    $appAction = New-ScheduledTaskAction -Execute $Paths.Node -Argument "`"$($Paths.RunApp)`"" -WorkingDirectory $Root
    $appTrigger = New-ScheduledTaskTrigger -AtStartup
    $appPrincipal = New-ScheduledTaskPrincipal -UserId (Get-AccountName 'S-1-5-20') -LogonType ServiceAccount -RunLevel Limited
    $appSettings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 `
        -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -StartWhenAvailable -MultipleInstances IgnoreNew
    Register-ScheduledTask -TaskName $Names.AppTask -Action $appAction -Trigger $appTrigger `
        -Principal $appPrincipal -Settings $appSettings -Force | Out-Null

    $backupScript = Join-Path $PSScriptRoot 'backup.ps1'
    $backupAction = New-ScheduledTaskAction -Execute 'powershell.exe' `
        -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$backupScript`" -Quiet" -WorkingDirectory $Root
    $backupTrigger = New-ScheduledTaskTrigger -Daily -At '12:30'
    $backupPrincipal = New-ScheduledTaskPrincipal -UserId (Get-AccountName 'S-1-5-18') -LogonType ServiceAccount -RunLevel Highest
    $backupSettings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
        -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
    Register-ScheduledTask -TaskName $Names.BackupTask -Action $backupAction -Trigger $backupTrigger `
        -Principal $backupPrincipal -Settings $backupSettings -Force | Out-Null
    Write-Host 'EduPulse starts when this computer starts, and backs up daily at 12:30 (or as soon as the PC is on after that).'

    # ------------------------------------------------------------ firewall
    Write-Step 'Firewall'
    Get-NetFirewallRule -Name 'EduPulseWeb' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    New-NetFirewallRule -Name 'EduPulseWeb' -DisplayName $Names.FirewallRule -Direction Inbound `
        -Protocol TCP -LocalPort $cfg.WEB_PORT -Action Allow -Profile Any | Out-Null
    Write-Host "Other computers may connect on port $($cfg.WEB_PORT)."

    # --------------------------------------------------------------- power
    Write-Step 'Power settings'
    if ($SkipPowerSettings) {
        Write-Host 'Skipped (test run).'
    } else {
        & powercfg /change standby-timeout-ac 0
        & powercfg /change hibernate-timeout-ac 0
        Write-Host 'This computer will no longer sleep while plugged in, so students do not lose access mid-lesson.'
    }

    # --------------------------------------------------------------- start
    Write-Step 'Starting EduPulse'
    Stop-EduPulseApp
    Start-EduPulseApp
    Write-Host 'Waiting for EduPulse to start (up to 3 minutes)...'
    if (-not (Wait-Port ([int]$cfg.WEB_PORT) 180)) {
        Write-Host 'EduPulse did not start. The last lines of the log:' -ForegroundColor Red
        Get-Content (Join-Path $Paths.Logs 'supervisor.log') -Tail 20 -ErrorAction SilentlyContinue
        throw 'Start-up failed.'
    }

    # ----------------------------------------------------------- shortcuts
    Write-Step 'Desktop shortcuts'
    $desktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
    Set-Content -LiteralPath (Join-Path $desktop 'Open EduPulse.url') -Encoding ASCII -Value @(
        '[InternetShortcut]', "URL=$(Get-SiteUrl 'localhost' ([int]$cfg.WEB_PORT))/")
    $shell = New-Object -ComObject WScript.Shell
    foreach ($name in @('EduPulse status', 'Restart EduPulse', 'Back up EduPulse now')) {
        $link = $shell.CreateShortcut((Join-Path $desktop "$name.lnk"))
        $link.TargetPath = Join-Path $Root "$name.cmd"
        $link.WorkingDirectory = $Root
        $link.Save()
    }
    Write-Host 'Added to the desktop: Open EduPulse, EduPulse status, Restart EduPulse, Back up EduPulse now.'

    # ---------------------------------------------------------------- done
    Write-Host ''
    Write-Host 'EduPulse is running.' -ForegroundColor Green
    Write-Host 'On the other computers, open a browser and go to:'
    $addresses = @(Get-LanAddresses)
    if ($addresses.Count -eq 0) {
        Write-Host '  (this computer is not connected to a network yet)' -ForegroundColor Yellow
    }
    foreach ($address in $addresses) {
        Write-Host "  $(Get-SiteUrl $address ([int]$cfg.WEB_PORT))" -ForegroundColor Green
    }
    Write-Host ''
    Write-Host 'Next: give this computer a fixed address on the router, plug in the backup USB drive,'
    Write-Host 'then register the school on the site. See the School Server Guide.'
} catch {
    Write-Host ''
    Write-Host "Setup stopped: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Fix the problem above and run setup again. Steps already done are skipped.'
}
Read-Host 'Press Enter to close'
