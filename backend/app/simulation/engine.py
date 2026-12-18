from __future__ import annotations

import asyncio
import math
import random
import time
import uuid
from collections import deque
from typing import Any


DEVICE_TYPES = {
    "temperature_sensor": ("temperature", 22.0, 8.0, "°C"),
    "humidity_sensor": ("humidity", 48.0, 18.0, "%"),
    "pressure_sensor": ("pressure", 101.3, 7.0, "kPa"),
    "vibration_sensor": ("vibration", 2.4, 1.1, "mm/s"),
    "energy_meter": ("power", 12.0, 5.0, "kW"),
    "flow_sensor": ("flow", 35.0, 12.0, "L/min"),
    "air_quality_sensor": ("air_quality", 42.0, 15.0, "AQI"),
}


class SimulationEngine:
    """In-memory shared virtual-device registry and deterministic-rate telemetry loop."""

    def __init__(self) -> None:
        self.devices: dict[str, dict[str, Any]] = {}
        self.events: deque[dict[str, Any]] = deque(maxlen=1000)
        self.running = False
        self._task: asyncio.Task | None = None
        self._last_tick = time.monotonic()
        self._events_total = 0
        self._recent_rates: deque[tuple[float, int]] = deque(maxlen=30)
        self.seed_devices(24)

    @property
    def device_count(self) -> int:
        return len(self.devices)

    def create_device(self, data: dict[str, Any]) -> dict[str, Any]:
        device_id = f"NX-{uuid.uuid4().hex[:10].upper()}"
        kind = data.get("device_type", "temperature_sensor")
        metric, baseline, amplitude, unit = DEVICE_TYPES.get(kind, DEVICE_TYPES["temperature_sensor"])
        device = {
            "device_id": device_id,
            "name": data["name"],
            "device_type": kind,
            "location": data.get("location", "LAB-01"),
            "status": "online",
            "health_score": random.randint(88, 100),
            "telemetry": {metric: round(baseline, 2)},
            "telemetry_meta": {"metric": metric, "unit": unit, "baseline": baseline, "amplitude": amplitude},
            "created_at": time.time(),
            "last_seen": time.time(),
            "relationships": [],
        }
        self.devices[device_id] = device
        self._event("device.registered", device_id, {"name": device["name"], "type": kind})
        return device

    def seed_devices(self, count: int) -> int:
        created = 0
        kinds = list(DEVICE_TYPES)
        for index in range(count):
            self.create_device({
                "name": f"{random.choice(['Atlas', 'Helios', 'Axiom', 'Vector', 'Orion', 'Vega'])} {random.choice(kinds).replace('_', ' ').title()} {self.device_count + 1:05d}",
                "device_type": random.choice(kinds),
                "location": random.choice(["PLANT-A", "PLANT-B", "CITY-01", "GRID-02", "AGRI-01"]),
            })
            created += 1
        return created

    def connect_devices(self, source_id: str, target_id: str) -> dict[str, Any]:
        if source_id == target_id:
            raise ValueError("A device cannot be connected to itself")
        if source_id not in self.devices or target_id not in self.devices:
            raise KeyError("Device not found")
        links = self.devices[source_id]["relationships"]
        if target_id not in links:
            links.append(target_id)
            self._event("graph.edge_created", source_id, {"target": target_id})
        return {"source": source_id, "target": target_id, "kind": "connected-to"}

    def get_device(self, device_id: str) -> dict[str, Any] | None:
        return self.devices.get(device_id)

    def list_devices(self, limit: int = 100, offset: int = 0) -> list[dict[str, Any]]:
        values = list(self.devices.values())[offset:offset + limit]
        return [{k: v for k, v in item.items() if k != "telemetry_meta"} for item in values]

    def overview(self) -> dict[str, Any]:
        online = sum(1 for d in self.devices.values() if d["status"] == "online")
        now = time.monotonic()
        while self._recent_rates and now - self._recent_rates[0][0] > 5:
            self._recent_rates.popleft()
        elapsed = max(1.0, now - self._recent_rates[0][0]) if self._recent_rates else 1.0
        events = sum(n for _, n in self._recent_rates)
        return {
            "device_count": self.device_count,
            "online": online,
            "offline": self.device_count - online,
            "events_per_second": round(events / elapsed, 1),
            "anomaly_count": sum(1 for e in self.events if e["event_type"] == "telemetry.anomaly"),
            "simulation_running": self.running,
        }

    def metrics(self) -> dict[str, Any]:
        return {"events_total": self._events_total, "device_count": self.device_count, "running": self.running}

    def recent_events(self, limit: int = 50) -> list[dict[str, Any]]:
        return list(self.events)[-limit:][::-1]

    def _event(self, event_type: str, device_id: str | None, payload: dict[str, Any]) -> None:
        event = {"event_id": uuid.uuid4().hex, "event_type": event_type, "device_id": device_id, "timestamp": time.time(), "payload": payload}
        self.events.append(event)

    async def start(self) -> None:
        if self.running:
            return
        self.running = True
        self._task = asyncio.create_task(self._run(), name="nexus-simulation")

    async def stop(self) -> None:
        self.running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _run(self) -> None:
        try:
            while self.running:
                started = time.monotonic()
                emitted = self.tick()
                self._recent_rates.append((time.monotonic(), emitted))
                await asyncio.sleep(max(0.05, 1.0 - (time.monotonic() - started)))
        except asyncio.CancelledError:
            raise

    def tick(self) -> int:
        now = time.time()
        emitted = 0
        for device in self.devices.values():
            if random.random() < 0.003:
                device["status"] = "offline" if device["status"] == "online" else "online"
                self._event("device.state_changed", device["device_id"], {"status": device["status"]})
            if device["status"] != "online":
                continue
            meta = device["telemetry_meta"]
            phase = now / 17 + int(device["device_id"][-2:], 16)
            value = meta["baseline"] + math.sin(phase) * meta["amplitude"] * 0.35 + random.gauss(0, meta["amplitude"] * 0.035)
            anomaly = random.random() < 0.0008
            if anomaly:
                value += meta["amplitude"] * random.choice([-3.5, 3.5])
            metric = meta["metric"]
            device["telemetry"] = {metric: round(value, 3)}
            device["last_seen"] = now
            if anomaly:
                self._event("telemetry.anomaly", device["device_id"], {"metric": metric, "value": round(value, 3), "unit": meta["unit"], "method": "synthetic_injected_event"})
            emitted += 1
        self._events_total += emitted
        return emitted
