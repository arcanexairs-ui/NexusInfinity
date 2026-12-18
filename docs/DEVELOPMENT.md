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
Open http://localhost:1880. In Node-RED choose Menu → Import → select `infrastructure/nodered/nexus-flows.json` from the repository. Deploy the flow to inspect the simulator's MQTT telemetry and event topics. The broker hostname in the imported flow is `mosquitto`, which resolves inside the Compose network.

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
npm run typecheck
npm run build
```

## Current engineering boundaries
- When `NEXUS_DB_PATH` is configured, the API writes a SQLite snapshot every 10 seconds and during graceful shutdown. The Docker stack uses a named volume. Public Render free storage is ephemeral, so its snapshot is not durable across all service replacements.
- MQTT and InfluxDB are optional outbound telemetry sinks. MQTT uses QoS 0; the app does not yet consume MQTT commands. SQLite is optional local snapshot persistence.
- The graph currently models virtual devices and directed relationships. Site, zone, gateway and asset node classes are planned.
- The included Mosquitto configuration is localhost development-only. A public broker needs authentication, TLS, ACLs and quotas.
- The public simulator must remain a virtual model and must not connect to real industrial control systems.
- Public free-tier hosting has resource limits. Run high-volume device benchmarks locally and publish measured results rather than assumptions.
