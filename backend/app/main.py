from __future__ import annotations

import asyncio
import os
import time
import logging
from contextlib import asynccontextmanager
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.simulation.engine import SimulationEngine
from app.analytics.maintenance import build_maintenance_insights
from app.messaging.mqtt_bridge import MqttTelemetryBridge
from app.storage.influx_store import InfluxTelemetryStore
from app.storage.sqlite_store import SQLiteSnapshotStore

engine = SimulationEngine()
mqtt_bridge = MqttTelemetryBridge()
influx_store = InfluxTelemetryStore()
sqlite_store = SQLiteSnapshotStore()
logger = logging.getLogger('nexus.api')

def publish_telemetry(record: dict[str, Any]) -> None:
    mqtt_bridge.publish_telemetry(record)
    influx_store.write_telemetry(record)

engine.telemetry_sink = publish_telemetry
engine.event_sink = mqtt_bridge.publish_event
mqtt_bridge.command_handler = engine.set_device_state


async def persistence_loop() -> None:
    while True:
        await asyncio.sleep(10)
        try:
            await asyncio.to_thread(sqlite_store.save, engine)
        except Exception:
            logger.exception('SQLite snapshot save failed')


@asynccontextmanager
async def lifespan(_: FastAPI):
    sqlite_store.load(engine)
    mqtt_bridge.start()
    influx_store.start()
    persistence_task = asyncio.create_task(persistence_loop()) if sqlite_store.enabled else None
    try:
        yield
    finally:
        await engine.stop()
        if persistence_task:
            persistence_task.cancel()
            try:
                await persistence_task
            except asyncio.CancelledError:
                pass
            await asyncio.to_thread(sqlite_store.save, engine)
        mqtt_bridge.stop()
        influx_store.close()


app = FastAPI(title="NEXUS Infinity API", description="Shared virtual infrastructure and IoT simulation API.", version="0.2.0", lifespan=lifespan)
cors_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "*").split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=cors_origins, allow_credentials=False, allow_methods=["GET", "POST", "PATCH", "OPTIONS"], allow_headers=["*"])


class DeviceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    device_type: Literal["temperature_sensor", "humidity_sensor", "pressure_sensor", "vibration_sensor", "energy_meter", "flow_sensor", "air_quality_sensor", "soil_moisture_sensor", "occupancy_sensor", "traffic_sensor"] = "temperature_sensor"
    location: str = Field(default="LAB-01", max_length=100)


class DeviceStateUpdate(BaseModel):
    status: Literal["online", "offline", "maintenance"]


class ScenarioUpdate(BaseModel):
    scenario: Literal["normal", "anomaly_burst", "partial_outage"]


class AutomationRuleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    metric: Literal["temperature", "humidity", "pressure", "vibration", "power", "flow", "air_quality", "soil_moisture", "occupancy", "traffic_flow"]
    operator: Literal["gt", "lt"]
    threshold: float
    action: Literal["raise_alert", "set_maintenance"] = "raise_alert"


@app.get("/")
async def root() -> dict[str, str]:
    return {"name": "NEXUS Infinity API", "status": "operational", "docs": "/docs"}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "nexus-api"}


@app.get("/api/v1/overview")
async def overview() -> dict[str, Any]:
    return engine.overview()


@app.get("/api/v1/physics/models")
async def physics_models() -> dict[str, Any]:
    return {"models": engine.physics.model_catalog(), "classification": "reduced_order_synthetic", "physical_actuation": False}


@app.get("/api/v1/devices")
async def list_devices(limit: int = Query(default=100, ge=1, le=1000), offset: int = Query(default=0, ge=0)):
    return {"items": engine.list_devices(limit=limit, offset=offset), "total": engine.device_count}


@app.post("/api/v1/devices")
async def create_device(payload: DeviceCreate):
    try:
        return engine.create_device(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


@app.post("/api/v1/devices/seed")
async def seed_devices(count: int = Query(default=120, ge=1, le=2000)):
    try:
        return {"created": engine.seed_devices(count), "total": engine.device_count}
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=409, detail=str(exc))


@app.post("/api/v1/devices/{source_id}/connect/{target_id}")
async def connect_devices(source_id: str, target_id: str):
    try:
        return engine.connect_devices(source_id, target_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Source or target device not found")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.patch("/api/v1/devices/{device_id}/state")
async def update_device_state(device_id: str, payload: DeviceStateUpdate):
    try:
        return engine.set_device_state(device_id, payload.status)
    except KeyError:
        raise HTTPException(status_code=404, detail="Device not found")


@app.post("/api/v1/devices/{device_id}/inject-anomaly")
async def inject_anomaly(device_id: str):
    try:
        return engine.inject_anomaly(device_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Device not found")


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


@app.post("/api/v1/simulation/scenario")
async def set_scenario(payload: ScenarioUpdate):
    return engine.set_scenario(payload.scenario)


@app.get("/api/v1/events")
async def recent_events(limit: int = Query(default=50, ge=1, le=500)):
    return {"items": engine.recent_events(limit)}


@app.get("/api/v1/telemetry/history")
async def telemetry_history(device_id: str | None = None, limit: int = Query(default=500, ge=1, le=5000)):
    return {"items": engine.telemetry_history(device_id, limit)}


@app.get("/api/v1/automation/rules")
async def list_rules():
    return {"items": list(engine.rules.values())}


@app.post("/api/v1/automation/rules")
async def create_rule(payload: AutomationRuleCreate):
    try:
        return engine.add_rule(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.get("/api/v1/metrics")
async def metrics():
    return engine.metrics()


@app.get("/api/v1/maintenance/insights")
async def maintenance_insights(limit: int = Query(default=100, ge=1, le=1000)):
    return {"items": build_maintenance_insights(engine, limit)}


@app.get("/api/v1/messaging/mqtt")
async def mqtt_status():
    return mqtt_bridge.status()


@app.get("/api/v1/storage/influxdb")
async def influx_status():
    return influx_store.status()


@app.get("/api/v1/storage/sqlite")
async def sqlite_status():
    return sqlite_store.status()


@app.websocket("/api/v1/stream")
async def telemetry_stream(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            await websocket.send_json({"type": "infrastructure.snapshot", "timestamp": time.time(), "overview": engine.overview(), "events": engine.recent_events(12)})
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        return


@app.get("/api/v1/graph")
async def infrastructure_graph():
    return engine.graph()

@app.get("/api/v1/time")
async def server_time():
    return {"unix": time.time()}
