# NEXUS ∞ — The Living Digital Infrastructure

NEXUS ∞ is a public, open-source IoT and Industrial IoT infrastructure simulator. It combines a shared virtual-device model, deterministic simulation scenarios, telemetry streaming, anomaly analysis, automation rules, and interactive 3D infrastructure exploration.

## Project principles
- One shared infrastructure graph: devices and relationships are not duplicated between workspaces.
- Measured capabilities: device-scale claims are supported by repeatable benchmarks, not hard-coded marketing numbers.
- Safe simulation: the initial product models virtual equipment only; it does not control physical machinery.
- Free-first architecture: local Docker services provide the full development stack; public hosting uses resource-aware cloud mode.
- Progressive complexity: beginner through research workflows use the same underlying engine.

## Repository layout
- `frontend/`: React, TypeScript, Vite and React Three Fiber client.
- `backend/`: FastAPI API and asynchronous simulation core.
- `infrastructure/`: MQTT broker and observability configuration.
- `docs/`: architecture, API contracts and development guides.
- `tests/`: automated verification.

## Quick start
Requirements: Node.js LTS, Python 3.11+, Git. Docker Compose is recommended for MQTT and observability services.

### Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend defaults to the local API at `http://localhost:8000`. Set `VITE_API_BASE_URL` to override it.

## Current milestone
Foundation: application shell, health/status API, shared device registry and deterministic telemetry simulation. MQTT, persistence, advanced 3D scenes, analytics and remaining workspaces are developed incrementally.

## License
MIT. See [LICENSE](LICENSE).
