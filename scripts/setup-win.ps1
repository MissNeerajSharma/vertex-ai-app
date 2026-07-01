# Bharat Sarthi — Windows Setup Script
# Run in PowerShell as Administrator:
# Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
# .\scripts\setup-win.ps1

$ErrorActionPreference = "Stop"

function Log  { Write-Host "[SARTHI] $args" -ForegroundColor Green }
function Warn { Write-Host "[WARN]   $args" -ForegroundColor Yellow }
function Fail { Write-Host "[FAIL]   $args" -ForegroundColor Red; exit 1 }

Log "=== Bharat Sarthi Windows Setup ==="
Write-Host ""

# ─── Node.js ────────────────────────────────────────────────────────────────
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Warn "Node.js not found."
    Warn "Install from: https://nodejs.org/en/download/ (choose 20 LTS)"
    Warn "After installing, restart PowerShell and re-run this script."
    exit 1
} else {
    $nodeVer = (node -v).TrimStart('v').Split('.')[0]
    if ([int]$nodeVer -lt 18) {
        Warn "Node.js version $nodeVer is too old. Install Node 20 LTS from nodejs.org"
        exit 1
    }
    Log "Node.js $(node -v) OK"
}

# ─── Docker ─────────────────────────────────────────────────────────────────
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Warn "Docker not found."
    Warn "Install Docker Desktop: https://docker.com/products/docker-desktop/"
    Warn "During install, enable WSL2 backend when prompted."
    exit 1
}

try {
    docker info | Out-Null
    Log "Docker OK"
} catch {
    Fail "Docker is installed but not running. Start Docker Desktop first."
}

# ─── Ollama ─────────────────────────────────────────────────────────────────
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
    Warn "Ollama not found."
    Warn "Download installer from: https://ollama.ai/download/windows"
    Warn "After installing, restart PowerShell and re-run this script."
    exit 1
} else {
    Log "Ollama OK"
}

# Check Ollama running
try {
    Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -TimeoutSec 3 | Out-Null
    Log "Ollama service running OK"
} catch {
    Warn "Ollama not responding. Starting it now..."
    Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden
    Start-Sleep -Seconds 5
}

# Pull model
Log "Pulling llama3.2 model (may take minutes on first run)..."
ollama pull llama3.2
Log "LLM model ready OK"

# ─── npm dependencies ───────────────────────────────────────────────────────
Log "Installing npm dependencies..."
npm install
Log "Dependencies installed OK"

# ─── .env files ─────────────────────────────────────────────────────────────
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Log ".env created from template OK"
} else {
    Log ".env already exists OK"
}

if (-not (Test-Path "frontend\.env.local")) {
    Set-Content -Path "frontend\.env.local" -Value "VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here"
    Warn "frontend\.env.local created — add your Google Maps API key!"
} else {
    Log "frontend\.env.local already exists OK"
}

# ─── Start database ─────────────────────────────────────────────────────────
Log "Starting PostgreSQL via Docker..."
docker compose up -d postgres

Log "Waiting for database to be healthy..."
$retries = 20
while ($retries -gt 0) {
    try {
        docker compose exec -T postgres pg_isready -U sarthi -d bharat_sarthi 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { break }
    } catch {}
    $retries--
    Start-Sleep -Seconds 2
}

if ($retries -eq 0) {
    Fail "Database didn't start. Run: docker compose logs postgres"
}

Log "Database ready OK"

# ─── Done ───────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "════════════════════════════════════════" -ForegroundColor Green
Write-Host "  Bharat Sarthi is ready to run!" -ForegroundColor Green
Write-Host "════════════════════════════════════════" -ForegroundColor Green
Write-Host ""
Write-Host "  Next step — add your Google Maps key:"
Write-Host "  Edit:  frontend\.env.local"
Write-Host "  Set:   VITE_GOOGLE_MAPS_API_KEY=your_key_here"
Write-Host ""
Write-Host "  Then start all servers:"
Write-Host "  npm run dev" -ForegroundColor Yellow
Write-Host ""
Write-Host "  URLs:"
Write-Host "  Citizen App     -> http://localhost:3000"
Write-Host "  Govt Dashboard  -> http://localhost:3001"
Write-Host "  Backend API     -> http://localhost:4000/health"
Write-Host ""
