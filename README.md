# NEXUS ∞ — The Living Digital Infrastructure

NEXUS ∞ is an open-source IoT and Industrial IoT simulation platform. It models virtual devices, graph relationships, telemetry streams, operating states, anomaly scenarios and threshold automation, with an interactive 3D graph explorer.

## Architecture
- `frontend/`: React, TypeScript, Vite, Three.js and React Three Fiber.
- `backend/`: FastAPI, in-memory simulation engine and WebSocket snapshots.
- `backend/app/messaging/`: optional MQTT telemetry/event publisher.
- `backend/app/storage/`: optional InfluxDB time-series sink and SQLite snapshot persistence.
- `infrastructure/`: Mosquitto and Grafana provisioning.
- `docker-compose.yml`: local API + MQTT stack.
- `docker-compose.observability.yml`: optional InfluxDB/Grafana wiring.
- `docs/`: architecture, development and roadmap.

## Quick start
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

## Important limitations
The registry and rolling history can be snapshotted to SQLite when `NEXUS_DB_PATH` is configured. MQTT and InfluxDB are optional outbound sinks. The project is a software-only simulator and must not issue commands to physical industrial equipment. Public hosting must apply resource limits; serious fleet benchmarks should run locally.

## Engineering reports
- [Implementation roadmap](docs/ROADMAP.md)
- [Measured simulator benchmarks](docs/BENCHMARKS.md)
- [Public free-tier deployment guide](docs/DEPLOYMENT.md)
- [Beginner-to-expert learning path](docs/LEARNING_PATH.md)
- [REST, WebSocket and MQTT API reference](docs/API_REFERENCE.md)

## License
MIT. See [LICENSE](LICENSE).
