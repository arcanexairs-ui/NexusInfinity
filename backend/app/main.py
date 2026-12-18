from __future__ import annotations

import asyncio
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.simulation.engine import SimulationEngine


engine = SimulationEngine()


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await engine.stop()


app = FastAPI(
    title="NEXUS Infinity API",
    description="Shared virtual infrastructure and IoT simulation API.",
    version="0.1.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class DeviceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    device_type: str = Field(default="temperature_sensor", max_length=60)
    location: str = Field(default="LAB-01", max_length=100)


@app.get("/")
async def root() -> dict[str, str]:
    return {"name": "NEXUS Infinity API", "status": "operational", "docs": "/docs"}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "nexus-api"}


@app.get("/api/v1/overview")
async def overview() -> dict[str, Any]:
    return engine.overview()


@app.get("/api/v1/devices")
async def list_devices(limit: int = Query(default=100, ge=1, le=1000), offset: int = Query(default=0, ge=0)):
    items = engine.list_devices(limit=limit, offset=offset)
    return {"items": items, "total": engine.device_count}


@app.post("/api/v1/devices")
async def create_device(payload: DeviceCreate):
    return engine.create_device(payload.model_dump())


@app.post("/api/v1/devices/seed")
async def seed_devices(count: int = Query(default=120, ge=1, le=10000)):
    return {"created": engine.seed_devices(count), "total": engine.device_count}


@app.post("/api/v1/devices/{source_id}/connect/{target_id}")
async def connect_devices(source_id: str, target_id: str):
    try:
        return engine.connect_devices(source_id, target_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Source or target device not found")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.get("/api/v1/devices/{device_id}")
async def get_device(device_id: str):
    device = engine.get_device(device_id)
    if device is None:
        raise HTTPException(status_code=404, detail="Device not found")
    return device


@app.post("/api/v1/simulation/start")
async def start_simulation():
    await engine.start()
    return {"running": True}


@app.post("/api/v1/simulation/stop")
async def stop_simulation():
    await engine.stop()
    return {"running": False}


@app.get("/api/v1/events")
async def recent_events(limit: int = Query(default=50, ge=1, le=500)):
    return {"items": engine.recent_events(limit)}


@app.get("/api/v1/metrics")
async def metrics():
    return engine.metrics()


@app.websocket("/api/v1/stream")
async def telemetry_stream(websocket: WebSocket):
    """Push compact shared-state updates to connected interactive workspaces."""
    await websocket.accept()
    try:
        while True:
            await websocket.send_json({
                "type": "infrastructure.snapshot",
                "timestamp": time.time(),
                "overview": engine.overview(),
                "events": engine.recent_events(12),
            })
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        return


@app.get("/api/v1/graph")
async def infrastructure_graph():
    """Return a graph projection from the canonical device registry."""
    nodes = [
        {
            "id": d["device_id"],
            "label": d["name"],
            "kind": d["device_type"],
            "status": d["status"],
            "location": d["location"],
        }
        for d in engine.devices.values()
    ]
    edges = [
        {"source": d["device_id"], "target": target, "kind": "connected-to"}
        for d in engine.devices.values()
        for target in d.get("relationships", [])
        if target in engine.devices
    ]
    return {"nodes": nodes, "edges": edges}


@app.get("/api/v1/time")
async def server_time():
    return {"unix": time.time()}
