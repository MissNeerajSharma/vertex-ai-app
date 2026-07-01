#!/usr/bin/env bash
# Bharat Sarthi — Mac Setup Script
# Run: bash scripts/setup-mac.sh

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${GREEN}[SARTHI]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; exit 1; }

log "=== Bharat Sarthi Mac Setup ==="
echo ""

# ─── Node.js ────────────────────────────────────────────────────────────────
if ! command -v node &>/dev/null; then
  warn "Node.js not found. Installing via brew..."
  if ! command -v brew &>/dev/null; then
    fail "Homebrew not installed. Install from https://brew.sh then re-run."
  fi
  brew install node@20
else
  NODE_VER=$(node -v | cut -d. -f1 | tr -d 'v')
  if [ "$NODE_VER" -lt 18 ]; then
    warn "Node.js version is old ($NODE_VER). Need 20+. Run: brew install node@20"
  else
    log "Node.js $(node -v) ✓"
  fi
fi

# ─── Docker ─────────────────────────────────────────────────────────────────
if ! command -v docker &>/dev/null; then
  warn "Docker not found. Install Docker Desktop from https://docker.com/products/docker-desktop/"
  warn "After installing, come back and re-run this script."
  exit 1
else
  if ! docker info &>/dev/null; then
    fail "Docker is installed but not running. Start Docker Desktop first."
  fi
  log "Docker $(docker --version | cut -d, -f1) ✓"
fi

# ─── Ollama ─────────────────────────────────────────────────────────────────
if ! command -v ollama &>/dev/null; then
  log "Installing Ollama..."
  curl -fsSL https://ollama.ai/install.sh | sh
else
  log "Ollama $(ollama --version 2>/dev/null || echo 'installed') ✓"
fi

# Start Ollama if not running
if ! curl -s http://localhost:11434/api/tags &>/dev/null; then
  log "Starting Ollama..."
  ollama serve &>/dev/null &
  sleep 3
fi

# Pull model
log "Pulling llama3.2 model (this may take a few minutes on first run)..."
ollama pull llama3.2
log "LLM model ready ✓"

# ─── npm dependencies ───────────────────────────────────────────────────────
log "Installing npm dependencies..."
npm install
log "Dependencies installed ✓"

# ─── .env files ─────────────────────────────────────────────────────────────
if [ ! -f ".env" ]; then
  cp .env.example .env
  log ".env created from template ✓"
else
  log ".env already exists ✓"
fi

if [ ! -f "frontend/.env.local" ]; then
  echo "VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here" > frontend/.env.local
  warn "frontend/.env.local created — add your Google Maps API key!"
else
  log "frontend/.env.local already exists ✓"
fi

# ─── Start database ─────────────────────────────────────────────────────────
log "Starting PostgreSQL via Docker..."
docker compose up -d postgres

log "Waiting for database to be healthy..."
RETRIES=20
while [ $RETRIES -gt 0 ]; do
  if docker compose exec -T postgres pg_isready -U sarthi -d bharat_sarthi &>/dev/null; then
    break
  fi
  RETRIES=$((RETRIES-1))
  sleep 2
done

if [ $RETRIES -eq 0 ]; then
  fail "Database didn't start in time. Run: docker compose logs postgres"
fi

log "Database ready ✓"

# ─── Done ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}════════════════════════════════════════${NC}"
echo -e "${GREEN}  Bharat Sarthi is ready to run!${NC}"
echo -e "${GREEN}════════════════════════════════════════${NC}"
echo ""
echo "  Next step — add your Google Maps key:"
echo "  Edit: frontend/.env.local"
echo "  Set:  VITE_GOOGLE_MAPS_API_KEY=your_key_here"
echo ""
echo "  Then start all servers:"
echo -e "  ${YELLOW}npm run dev${NC}"
echo ""
echo "  URLs:"
echo "  Citizen App    → http://localhost:3000"
echo "  Govt Dashboard → http://localhost:3001"
echo "  Backend API    → http://localhost:4000/health"
echo ""
