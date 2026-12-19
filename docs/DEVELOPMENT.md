# Development Guide

## Prerequisites
- Node.js 22 LTS and npm
- Python 3.11+
- Git
- Docker Desktop (Mosquitto, InfluxDB and Grafana)

## Run the API and web client
Open two terminals.

Terminal A — backend:
```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Terminal B — frontend:
```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API documentation is at http://localhost:8000/docs. If the API runs on another host, set `VITE_API_BASE_URL` in `frontend/.env.local`.

## Start the full application with Docker
From the repository root:
```powershell
docker compose up --build
```
Open http://localhost:5173. The stack includes the static frontend, FastAPI, Mosquitto and a named SQLite data volume. The API is at http://localhost:8000.

## Start MQTT separately
From the repository root:
```powershell
docker compose up -d mosquitto
```
The API will publish telemetry when `MQTT_HOST` is configured. The Docker Compose API service configures it automatically.

## Switch to EMQX instead of Mosquitto
```powershell
docker compose -f docker-compose.yml -f docker-compose.emqx.yml --profile emqx up --build
```
- EMQX dashboard: http://localhost:18083 (local default: admin / nexus-local-only-password)
- Host MQTT port: localhost:1884
- The API connects to EMQX over the internal Docker network. The base Mosquitto service also remains available for side-by-side comparison.
- The Node-RED sample flow initially targets Mosquitto; to use EMQX, edit its broker config to host `emqx`, port `1883`.

## Start optional Node-RED integration
```powershell
docker compose --profile integration up -d mosquitto nodered
```
Open http://localhost:1880. The Compose service automatically loads `infrastructure/nodered/nexus-flows.json`; no manual import is required. The flow validates incoming telemetry and forwards normalized samples to `nexus/v1/integration/nodered/telemetry` for downstream integration checks. The broker hostname is `mosquitto`, which resolves inside the Compose network.

## Start the full local observability stack
```powershell
docker compose -f docker-compose.yml -f docker-compose.observability.yml --profile observability up --build
``
- API: http://localhost:8000
- Frontend: run separately at http://localhost:5173
- InfluxDB: http://localhost:8086
- Grafana: http://localhost:3000
- MQTT: localhost:1883

Local default passwords and tokens are for development only. Override them through environment variables before sharing a machine or network. Do not expose the anonymous Mosquitto development broker to the public internet.

## Verification
Backend:
```powershell
cd backend
$env:PYTHONPATH = "."
pytest
```
Frontend:
```powershell
cd frontend
npm install
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```
Full live integration checks (Docker Desktop must be running; services remain running for inspection):
```powershell
Set-ExecutionPolicy -Scope Process Bypass
./scripts/verify-windows.ps1
```
The script verifies API/frontend readiness, MQTT publication, Node-RED forwarding, live InfluxDB writes, the provisioned Grafana dashboard, datasource health and an actual Grafana Flux query returning live telemetry. Linux CI runs `bash scripts/verify-integrations.sh` against a temporary Docker stack. CI also runs the frontend build and four Chromium E2E tests on both Linux and Windows, and syntax-checks the PowerShell integration script on Windows. A full Docker Desktop integration run on a personal Windows machine remains a local verification step.

## Current engineering boundaries
- When `NEXUS_DB_PATH` is configured, the API writes a SQLite snapshot every 10 seconds and during graceful shutdown. The Docker stack uses a named volume. Public Render free storage is ephemeral, so its snapshot is not durable across all service replacements.
- MQTT telemetry/events are published at QoS 0; validated MQTT virtual-device state commands are subscribed at QoS 1. Commands only affect simulated device records, never physical equipment. InfluxDB is an optional time-series sink; SQLite is optional local snapshot persistence.
- The graph currently models virtual devices and directed relationships. Site, zone, gateway and asset node classes are planned.
- The included Mosquitto configuration is localhost development-only. A public broker needs authentication, TLS, ACLs and quotas.
- The public simulator must remain a virtual model and must not connect to real industrial control systems.
- Public free-tier hosting has resource limits. Run high-volume device benchmarks locally and publish measured results rather than assumptions.

## Reduced-order physics models
The simulation engine uses bounded synthetic models for first-order building thermal response and occupancy loads, diurnal energy demand, pump-head/flow response, agricultural soil-water loss, Greenshields traffic speed-density-flow with rush-hour demand, rotating-equipment wear/vibration, and pollutant-source/ventilation balance. Inspect the catalog at `GET /api/v1/physics/models`. These are reduced-order educational digital-twin approximations, not calibrated plant models, safety systems, forecasts, or closed-loop control. Calibrate parameters against real labelled site data before using the models for engineering decisions.
