# Development Guide

## Prerequisites
- Node.js LTS and npm
- Python 3.11 or newer
- Git
- Docker Desktop (for local MQTT broker and container workflows)

## Start locally
Open two terminals.

Terminal A:
```powershell
cd backend
py -m venv .venv
.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Terminal B:
```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API docs are at http://localhost:8000/docs.

## Start MQTT
From the repository root:
```powershell
docker compose up -d mosquitto
```

The development broker currently allows anonymous access on localhost only by convention. Do not expose this configuration to the public internet. Production MQTT requires authentication, TLS, ACLs and broker-side quotas.

## Checks
Backend:
```powershell
cd backend
pytest
```

Frontend:
```powershell
cd frontend
npm run typecheck
npm run build
```

## Current limitations
The first simulation engine is in-memory and resets when the API process restarts. MQTT configuration is present but broker publishing/subscription is the next integration milestone. Do not treat local benchmark results as cloud capacity guarantees.
