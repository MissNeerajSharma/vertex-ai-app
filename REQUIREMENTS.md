# Bharat Sarthi — Requirements

## Software Required (All Platforms)

| Software | Version | Purpose | Mac | Windows |
|---|---|---|---|---|
| Node.js | 20 LTS | Backend + Frontend runtime | `brew install node@20` | nodejs.org installer |
| npm | 10+ | Package manager (bundled with Node) | included | included |
| Docker Desktop | Latest | PostgreSQL database | docker.com/mac | docker.com/windows |
| Ollama | Latest | Local LLM runtime | ollama.ai | ollama.ai |
| Git | Latest | Version control | `brew install git` | git-scm.com |

## LLM Model Required

After installing Ollama, pull the model:
```
ollama pull llama3.2
```
Model size: ~2GB. Requires minimum 8GB RAM (16GB recommended).

Alternative lighter model if RAM is limited:
```
ollama pull llama3.2:1b
```

## API Keys Required

| Key | Where to Get | Used For |
|---|---|---|
| Google Maps JavaScript API | console.cloud.google.com | Interactive maps in citizen app |

### Google Maps Setup
1. Go to console.cloud.google.com
2. Create project → Enable "Maps JavaScript API"
3. Create credentials → API Key
4. Add key to `frontend/.env.local` as `VITE_GOOGLE_MAPS_API_KEY=your_key`
5. (Optional) Restrict key to your localhost in API key settings

## Ports Used

| Port | Service | App |
|---|---|---|
| 3000 | Citizen frontend (Vite) | React citizen app |
| 3001 | Government dashboard (Vite) | React govt dashboard |
| 4000 | Backend API (Express) | Node.js REST API |
| 5432 | PostgreSQL (Docker) | Database |
| 11434 | Ollama | Local LLM |

All ports must be free before starting. If any are in use, check:
- Mac: `lsof -i :PORT`
- Windows: `netstat -ano | findstr :PORT`

## Minimum Hardware

| Resource | Minimum | Recommended |
|---|---|---|
| RAM | 8 GB | 16 GB |
| Storage | 5 GB free | 10 GB free |
| CPU | Any modern dual-core | Quad-core+ |
| GPU | Not required | Speeds up LLM (optional) |

## Windows-Specific Notes

- Use **PowerShell** or **Git Bash** — not Command Prompt (cmd.exe)
- Docker Desktop requires **WSL2** on Windows — install via: `wsl --install` in PowerShell as Admin
- If Docker is slow on Windows, ensure WSL2 backend is enabled in Docker Desktop settings
- Ollama on Windows runs as a system service — starts automatically after install
- If `npm run dev` fails on Windows CMD, use PowerShell or Git Bash instead

## Mac-Specific Notes

- Apple Silicon (M1/M2/M3): all tools run natively — no Rosetta needed
- Intel Mac: identical setup, slightly slower LLM inference
- If `brew` not installed: `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`
