# Shared settings and helpers for the EduPulse school server scripts.
# Windows PowerShell 5.1 compatible. Keep this file ASCII-only.

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot

$Paths = @{
    Root     = $Root
    Node     = Join-Path $Root 'runtime\node\node.exe'
    PgBin    = Join-Path $Root 'runtime\pgsql\bin'
    VcRedist = Join-Path $Root 'runtime\vcredist_x64.exe'
    Data     = Join-Path $Root 'data'
    PgData   = Join-Path $Root 'data\pgdata'
    Config   = Join-Path $Root 'config\edupulse.env'
    Ports    = Join-Path $Root 'config\ports.txt'
    Logs     = Join-Path $Root 'logs'
    Backups  = Join-Path $Root 'backups'
    RunApp   = Join-Path $Root 'scripts\run-app.js'
}

$Names = @{
    DbService     = 'EduPulseDB'
    AppTask       = 'EduPulse App'
    BackupTask    = 'EduPulse Backup'
    FirewallRule  = 'EduPulse web'
    UsbBackupDir  = 'EduPulse-Backups'
}

function Test-IsAdmin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Re-runs the calling script as administrator (UAC prompt) and exits this copy.
function Request-Admin([string]$ScriptPath, [string]$ExtraArgs = '') {
    if (Test-IsAdmin) { return }
    Write-Host 'Administrator permission is needed. Click "Yes" on the Windows prompt.'
    $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`" $ExtraArgs"
    try {
        Start-Process powershell.exe -Verb RunAs -ArgumentList $argList | Out-Null
    } catch {
        Write-Host 'The administrator prompt was cancelled. Nothing was changed.' -ForegroundColor Yellow
        Read-Host 'Press Enter to close'
    }
    exit
}

function Read-EnvFile([string]$Path) {
    $result = @{}
    foreach ($line in Get-Content -LiteralPath $Path) {
        $trimmed = $line.Trim()
        if ($trimmed -eq '' -or $trimmed.StartsWith('#')) { continue }
        $eq = $trimmed.IndexOf('=')
        if ($eq -lt 1) { continue }
        $result[$trimmed.Substring(0, $eq).Trim()] = $trimmed.Substring($eq + 1).Trim().Trim('"')
    }
    return $result
}

function Get-Config {
    if (-not (Test-Path -LiteralPath $Paths.Config)) {
        throw "EduPulse is not set up yet: $($Paths.Config) is missing. Run the setup first."
    }
    return Read-EnvFile $Paths.Config
}

function Test-PortOpen([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if (-not $async.AsyncWaitHandle.WaitOne(500)) { return $false }
        $client.EndConnect($async)
        return $true
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Wait-Port([int]$Port, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-PortOpen $Port) { return $true }
        Start-Sleep -Seconds 1
    }
    return $false
}

# IPv4 addresses other computers on the network can use to reach this one.
function Get-LanAddresses {
    Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object {
            $_.IPAddress -notlike '127.*' -and
            $_.IPAddress -notlike '169.254.*' -and
            $_.InterfaceAlias -notmatch 'vEthernet|Loopback|VirtualBox|VMware|WSL|Bluetooth'
        } |
        Select-Object -ExpandProperty IPAddress
}

function Get-SiteUrl([string]$Address, [int]$Port) {
    if ($Port -eq 80) { return "http://$Address" }
    return "http://${Address}:$Port"
}

# Stops the supervisor and the API/web processes started from this package's node.exe.
function Stop-EduPulseApp {
    $task = Get-ScheduledTask -TaskName $Names.AppTask -ErrorAction SilentlyContinue
    if ($task) { Stop-ScheduledTask -TaskName $Names.AppTask -ErrorAction SilentlyContinue }

    $nodePath = (Resolve-Path -LiteralPath $Paths.Node).Path
    Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
        Where-Object { $_.ExecutablePath -eq $nodePath } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Start-EduPulseApp {
    Start-ScheduledTask -TaskName $Names.AppTask
}

function Write-Step([string]$Message) {
    Write-Host ''
    Write-Host "== $Message" -ForegroundColor Cyan
}
