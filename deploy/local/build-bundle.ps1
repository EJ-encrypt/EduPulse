# Builds the offline EduPulse school server package on a development PC with
# internet access. Copy the resulting EduPulse-Server folder to the school
# server (for example on a USB drive) and run "Set up EduPulse" there.
#
#   powershell -ExecutionPolicy Bypass -File deploy\local\build-bundle.ps1 [-Zip]
#
# Needs: Node.js and npm, and PostgreSQL 18 installed at -PgHome (its
# binaries and the Visual C++ runtime installer are copied into the package).
param(
    [string]$PgHome = 'C:\Program Files\PostgreSQL\18',
    [string]$OutDir,
    [switch]$Zip
)

$ErrorActionPreference = 'Stop'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $OutDir) { $OutDir = Join-Path $Repo 'release\EduPulse-Server' }

# Must match API_PORT in server\scripts\run-app.js.
$ApiPort = 4100

function Step([string]$Message) { Write-Host "== $Message" -ForegroundColor Cyan }

function Run([string]$Command, [string]$WorkDir) {
    Push-Location $WorkDir
    try {
        & cmd.exe /c "$Command 2>&1" | ForEach-Object { "   $_" }
        if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE): $Command" }
    } finally { Pop-Location }
}

function Copy-Tree([string]$From, [string]$To) {
    New-Item -ItemType Directory -Force -Path $To | Out-Null
    # robocopy exit codes below 8 mean success.
    & robocopy $From $To /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copy failed: $From -> $To" }
}

foreach ($needed in @("$PgHome\bin\postgres.exe", "$PgHome\installer\vcredist_x64.exe")) {
    if (-not (Test-Path $needed)) { throw "Not found: $needed. Pass -PgHome with your PostgreSQL 18 folder." }
}

if (Test-Path $OutDir) {
    if (Test-Path (Join-Path $OutDir 'data\pgdata')) { throw "$OutDir contains a database (data\pgdata). Refusing to overwrite it." }
    Remove-Item $OutDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# ------------------------------------------------------------------ API
Step 'Building the API'
Run 'npx prisma generate --schema apps/api/prisma/schema.prisma' $Repo
Run 'npm run build -w api' $Repo

Step 'Installing the API production dependencies (clean, no dev tools)'
$staging = Join-Path ([IO.Path]::GetTempPath()) 'edupulse-api-prod'
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Force -Path $staging | Out-Null
Copy-Item (Join-Path $Repo 'package.json'), (Join-Path $Repo 'package-lock.json') $staging
foreach ($ws in Get-ChildItem (Join-Path $Repo 'apps') -Directory) {
    $pkg = Join-Path $ws.FullName 'package.json'
    if (Test-Path $pkg) {
        New-Item -ItemType Directory -Force -Path (Join-Path $staging "apps\$($ws.Name)") | Out-Null
        Copy-Item $pkg (Join-Path $staging "apps\$($ws.Name)\package.json")
    }
}
New-Item -ItemType Directory -Force -Path (Join-Path $staging 'apps\api\prisma') | Out-Null
Copy-Item (Join-Path $Repo 'apps\api\prisma\schema.prisma') (Join-Path $staging 'apps\api\prisma\')
Run 'npm ci --omit=dev --workspace=api --include-workspace-root --no-audit --no-fund' $staging
Run 'npx prisma generate --schema apps/api/prisma/schema.prisma' $staging
# Workspace links point back into the staging folder; the package doesn't need them.
foreach ($link in @('api', 'web')) {
    $p = Join-Path $staging "node_modules\$link"
    if (Test-Path $p) { (Get-Item $p).Delete() }
}

$api = Join-Path $OutDir 'app\api'
Copy-Tree (Join-Path $Repo 'apps\api\dist') (Join-Path $api 'dist')
Copy-Tree (Join-Path $Repo 'apps\api\prisma') (Join-Path $api 'prisma')
Remove-Item (Join-Path $api 'prisma\seed*.ts') -Force -ErrorAction SilentlyContinue
Copy-Item (Join-Path $Repo 'apps\api\package.json') $api
Copy-Tree (Join-Path $staging 'node_modules') (Join-Path $api 'node_modules')
Remove-Item $staging -Recurse -Force
# Download caches and half-written engine copies are not needed at run time.
Remove-Item (Join-Path $api 'node_modules\.cache') -Recurse -Force -ErrorAction SilentlyContinue
Get-ChildItem (Join-Path $api 'node_modules\@prisma\engines') -File -Filter '*.node.tmp*' -ErrorAction SilentlyContinue | Remove-Item -Force

# ------------------------------------------------------------------ Web
Step 'Building the web app (standalone)'
$env:NEXT_OUTPUT = 'standalone'
$env:NEXT_PUBLIC_API_URL = '/api'
$env:API_PROXY_TARGET = "http://127.0.0.1:$ApiPort"
$env:NEXT_TELEMETRY_DISABLED = '1'
try {
    Run 'npx next build' (Join-Path $Repo 'apps\web')
} finally {
    foreach ($v in 'NEXT_OUTPUT', 'NEXT_PUBLIC_API_URL', 'API_PROXY_TARGET') { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
}
$web = Join-Path $OutDir 'app\web'
$webSrc = Join-Path $Repo 'apps\web'
Copy-Tree (Join-Path $webSrc '.next\standalone') $web
Copy-Tree (Join-Path $webSrc '.next\static') (Join-Path $web 'apps\web\.next\static')
if (Test-Path (Join-Path $webSrc 'public')) { Copy-Tree (Join-Path $webSrc 'public') (Join-Path $web 'apps\web\public') }
# Local env files may be traced into the standalone output; the package must not carry them.
Get-ChildItem $web -Recurse -Force -File -Filter '.env*' | Remove-Item -Force

# -------------------------------------------------------------- Runtime
Step 'Adding Node.js and PostgreSQL'
$nodeExe = (Get-Command node.exe).Source
New-Item -ItemType Directory -Force -Path (Join-Path $OutDir 'runtime\node') | Out-Null
Copy-Item $nodeExe (Join-Path $OutDir 'runtime\node\node.exe')
foreach ($part in 'bin', 'lib', 'share') {
    Copy-Tree (Join-Path $PgHome $part) (Join-Path $OutDir "runtime\pgsql\$part")
}
Copy-Item (Join-Path $PgHome 'server_license.txt') (Join-Path $OutDir 'runtime\pgsql\LICENSE.txt') -ErrorAction SilentlyContinue
Copy-Item (Join-Path $PgHome 'installer\vcredist_x64.exe') (Join-Path $OutDir 'runtime\vcredist_x64.exe')

# -------------------------------------------------------------- Scripts
Step 'Adding scripts and guide'
Copy-Tree (Join-Path $PSScriptRoot 'server') $OutDir
Copy-Item (Join-Path $PSScriptRoot 'SCHOOL-SERVER-GUIDE.md') (Join-Path $OutDir 'School Server Guide.md')

$commit = (& git -C $Repo rev-parse --short HEAD).Trim()
$dirty = if (& git -C $Repo status --porcelain) { ' (with uncommitted changes)' } else { '' }
Set-Content (Join-Path $OutDir 'VERSION.txt') -Encoding ASCII -Value @(
    "EduPulse school server package",
    "Built:  $(Get-Date -Format 'yyyy-MM-dd HH:mm')",
    "Commit: $commit$dirty",
    "Node:   $(& $nodeExe --version)",
    "PostgreSQL: $((& "$PgHome\bin\postgres.exe" --version).Trim())"
)

$sizeMb = [math]::Round((Get-ChildItem $OutDir -Recurse -File | Measure-Object Length -Sum).Sum / 1MB)
Write-Host "Package ready: $OutDir ($sizeMb MB)" -ForegroundColor Green

if ($Zip) {
    Step 'Zipping'
    $zipPath = "$OutDir.zip"
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    Compress-Archive -Path $OutDir -DestinationPath $zipPath -CompressionLevel Optimal
    Write-Host "Zip ready: $zipPath" -ForegroundColor Green
}
