# NEXUS ∞ — The Living Digital Infrastructure

NEXUS ∞ is an open-source IoT and Industrial IoT simulation platform. It models virtual devices, graph relationships, telemetry streams, operating states, anomaly scenarios and threshold automation, with an interactive 3D graph explorer.

## Architecture
- `frontend/`: React, TypeScript, Vite, Three.js and React Three Fiber.
- `backend/`: FastAPI, reduced-order domain physics simulation engine and WebSocket snapshots.
- `backend/app/messaging/`: optional MQTT telemetry/event publisher.
- `backend/app/storage/`: optional InfluxDB time-series sink and SQLite snapshot persistence.
- `infrastructure/`: Mosquitto, auto-loaded Node-RED flows and Grafana provisioning.
- `docker-compose.yml`: local API + MQTT stack.
- `docker-compose.observability.yml`: optional InfluxDB/Grafana wiring.
- `docs/`: architecture, development and roadmap.

## Quick start — Windows (recommended)
Requirements: Windows 10/11, Docker Desktop with the Docker Engine running, and Git to clone the repository. The one-click launcher starts the complete local stack (frontend, API, MQTT, Node-RED, InfluxDB and Grafana), waits for the website/API, and opens the app.

1. Install and open [Docker Desktop](https://www.docker.com/products/docker-desktop/). Wait until its engine is running.
2. Double-click `START-WINDOWS.bat` in the repository root. On first run, Docker downloads the required images and builds the app; this may take several minutes.
3. Open http://localhost:5173 if the browser does not open automatically.
4. To stop the services without deleting saved data, double-click `STOP-WINDOWS.bat`.

The launcher uses Docker named volumes for persistent application/telemetry data. `docker compose down` preserves those volumes; do not use `-v` unless you intentionally want to erase them. All published ports bind to `127.0.0.1`, so the stack is intended for this computer, not public access.

## Manual development quick start
Requirements: Node.js 22+, Python 3.11+, Git.
Backend:
```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Frontend in another terminal:
```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API docs: http://localhost:8000/docs.

## Optional Docker services
```powershell
docker compose up -d mosquitto
``
Full local observability:
```powershell
docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile observability up --build
``

## Verification
- `cd backend && pytest` — backend unit/API tests.
- `cd frontend && npm install && npm run typecheck && npm run build` — frontend checks.
- `cd frontend && npx playwright install chromium && npm run test:e2e` — Chromium browser E2E suite.
- `bash scripts/verify-integrations.sh` — live Docker MQTT → Node-RED → InfluxDB → Grafana integration check.
- `./scripts/verify-windows.ps1` — equivalent Windows/Docker Desktop live integration check.
- The GitHub Actions workflow runs backend tests and benchmarks, frontend type-check/build, Docker Compose configuration and image builds, live MQTT → Node-RED → InfluxDB → Grafana integration checks, Linux + Windows Chromium E2E, and Windows PowerShell syntax validation. Check the repository Actions tab for the current run result.

## Important limitations
The registry and rolling history can be snapshotted to SQLite when `NEXUS_DB_PATH` is configured. MQTT and InfluxDB are optional sinks. Reduced-order synthetic models cover thermal/occupancy response, energy demand, hydraulic flow, soil-water balance, traffic speed-density-flow, rotating equipment wear and pollutant/ventilation balance; they are educational approximations, not calibrated plant models. The project is a software-only simulator and must not issue commands to physical industrial equipment. Public hosting must apply resource limits; serious fleet benchmarks should run locally.

## Engineering reports
- [Implementation roadmap](docs/ROADMAP.md)
- [Measured simulator benchmarks](docs/BENCHMARKS.md)
- [Public free-tier deployment guide](docs/DEPLOYMENT.md)
- [Beginner-to-expert learning path](docs/LEARNING_PATH.md)
- [REST, WebSocket and MQTT API reference](docs/API_REFERENCE.md)

## License
MIT. See [LICENSE](LICENSE).
