from __future__ import annotations

import asyncio
import math
import random
import time
import uuid
from collections import defaultdict, deque
from typing import Any

from app.analytics.anomaly import RollingMADDetector
from app.simulation.physics import DomainPhysicsSimulator

DEVICE_TYPES = {
    "temperature_sensor": ("temperature", 22.0, 8.0, "°C"),
    "humidity_sensor": ("humidity", 48.0, 18.0, "%"),
    "pressure_sensor": ("pressure", 101.3, 7.0, "kPa"),
    "vibration_sensor": ("vibration", 2.4, 1.1, "mm/s"),
    "energy_meter": ("power", 12.0, 5.0, "kW"),
    "flow_sensor": ("flow", 35.0, 12.0, "L/min"),
    "air_quality_sensor": ("air_quality", 42.0, 15.0, "AQI"),
    "soil_moisture_sensor": ("soil_moisture", 48.0, 18.0, "%"),
    "occupancy_sensor": ("occupancy", 55.0, 25.0, "%"),
    "traffic_sensor": ("traffic_flow", 800.0, 1500.0, "veh/h"),
}
SCENARIOS = {"normal", "anomaly_burst", "partial_outage"}


class SimulationEngine:
    """Shared in-memory infrastructure graph and virtual telemetry runtime."""

    def __init__(self) -> None:
        self.devices: dict[str, dict[str, Any]] = {}
        self._dependents: dict[str, set[str]] = defaultdict(set)
        self.max_devices = 20000
        self.events: deque[dict[str, Any]] = deque(maxlen=2000)
        self.history: deque[dict[str, Any]] = deque(maxlen=20000)
        self.rules: dict[str, dict[str, Any]] = {}
        self.anomaly_detector = RollingMADDetector()
        self.physics = DomainPhysicsSimulator()
        self.telemetry_sink = None
        self.event_sink = None
        self.running = False
        self.scenario = "normal"
        self._task: asyncio.Task | None = None
        self._events_total = 0
        self._recent_rates: deque[tuple[float, int]] = deque(maxlen=30)
        self.seed_devices(24)

    @property
    def device_count(self) -> int:
        return len(self.devices)

    def create_device(self, data: dict[str, Any]) -> dict[str, Any]:
        if self.device_count >= self.max_devices:
            raise RuntimeError(f"Device capacity reached ({self.max_devices})")
        device_id = f"NX-{uuid.uuid4().hex[:10].upper()}"
        kind = data.get("device_type", "temperature_sensor")
        if kind not in DEVICE_TYPES:
            raise ValueError(f"Unsupported device_type: {kind}")
        metric, baseline, amplitude, unit = DEVICE_TYPES[kind]
        now = time.time()
        device = {
            "device_id": device_id, "name": data["name"], "device_type": kind,
            "location": data.get("location", "LAB-01"), "status": "online",
            "health_score": random.randint(88, 100), "telemetry": {metric: round(baseline, 2)},
            "telemetry_meta": {"metric": metric, "unit": unit, "baseline": baseline, "amplitude": amplitude},
            "created_at": now, "last_seen": now, "relationships": [], "upstream_dependencies": [], "dependency_state": "healthy",
        }
        self.devices[device_id] = device
        self._event("device.registered", device_id, {"name": device["name"], "type": kind})
        return self.public_device(device)

    @staticmethod
    def public_device(device: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in device.items() if k != "telemetry_meta"}

    def seed_devices(self, count: int) -> int:
        if count < 1 or count > 2000:
            raise ValueError("count must be between 1 and 2000 per request")
        if self.device_count + count > self.max_devices:
            raise RuntimeError(f"Device capacity reached ({self.max_devices})")
        kinds = list(DEVICE_TYPES)
        for _ in range(count):
            kind = random.choice(kinds)
            self.create_device({
                "name": f"{random.choice(['Atlas', 'Helios', 'Axiom', 'Vector', 'Orion', 'Vega'])} {kind.replace('_', ' ').title()} {self.device_count + 1:05d}",
                "device_type": kind,
                "location": random.choice(["PLANT-A", "PLANT-B", "CITY-01", "GRID-02", "AGRI-01"]),
            })
        return count

    def connect_devices(self, source_id: str, target_id: str) -> dict[str, Any]:
        if source_id == target_id:
            raise ValueError("A device cannot be connected to itself")
        if source_id not in self.devices or target_id not in self.devices:
            raise KeyError("Device not found")
        if target_id not in self.devices[source_id]["relationships"] and self._path_exists(target_id, source_id):
            raise ValueError("Feed dependencies must form a directed acyclic graph")
        links = self.devices[source_id]["relationships"]
        if target_id not in links:
            links.append(target_id)
            self._dependents[source_id].add(target_id)
            target = self.devices[target_id]
            target.setdefault("upstream_dependencies", [])
            target.setdefault("dependency_state", "healthy")
            if source_id not in target["upstream_dependencies"]:
                target["upstream_dependencies"].append(source_id)
            self._refresh_dependency_state(target)
            self._recompute_dependents(target_id)
            self._event("graph.edge_created", source_id, {"target": target_id, "kind": "feeds"})
        return {"source": source_id, "target": target_id, "kind": "feeds"}

    def set_device_state(self, device_id: str, status: str, source: str = "operator") -> dict[str, Any]:
        if status not in {"online", "offline", "maintenance"}:
            raise ValueError("status must be online, offline, or maintenance")
        device = self.devices.get(device_id)
        if device is None:
            raise KeyError(device_id)
        previous = device["status"]
        device["status"] = status
        if previous != status:
            self._event("device.state_changed", device_id, {"from": previous, "to": status, "source": source})
            self._recompute_dependents(device_id)
        return self.public_device(device)

    def _path_exists(self, start_id: str, target_id: str) -> bool:
        stack = [start_id]
        visited: set[str] = set()
        while stack:
            current = stack.pop()
            if current == target_id:
                return True
            if current in visited:
                continue
            visited.add(current)
            device = self.devices.get(current)
            if device:
                stack.extend(device.get("relationships", []))
        return False

    def _refresh_dependency_state(self, device: dict[str, Any]) -> bool:
        device.setdefault("upstream_dependencies", [])
        upstream = device.get("upstream_dependencies", [])
        degraded = [
            source for source in upstream
            if self.devices.get(source, {}).get("status") != "online"
            or self.devices.get(source, {}).get("dependency_state", "healthy") == "degraded"
        ]
        next_state = "degraded" if degraded else "healthy"
        previous = device.get("dependency_state", "healthy")
        device["dependency_state"] = next_state
        if previous != next_state:
            self._event("device.dependency_state_changed", device["device_id"], {"state": next_state, "degraded_upstream": degraded})
            return True
        return False

    def _recompute_dependents(self, source_id: str) -> None:
        queue = [source_id]
        visited: set[str] = set()
        while queue:
            current = queue.pop(0)
            if current in visited:
                continue
            visited.add(current)
            for dependent_id in self._dependents.get(current, set()):
                device = self.devices.get(dependent_id)
                if device and self._refresh_dependency_state(device):
                    queue.append(device["device_id"])

    def add_rule(self, data: dict[str, Any]) -> dict[str, Any]:
        if data["metric"] not in {v[0] for v in DEVICE_TYPES.values()}:
            raise ValueError("Unknown telemetry metric")
        if data["operator"] not in {"gt", "lt"}:
            raise ValueError("operator must be gt or lt")
        if data["action"] not in {"raise_alert", "set_maintenance"}:
            raise ValueError("Unsupported automation action")
        rule_id = f"RULE-{uuid.uuid4().hex[:8].upper()}"
        rule = {"rule_id": rule_id, **data, "enabled": True, "trigger_count": 0, "created_at": time.time()}
        self.rules[rule_id] = rule
        self._event("automation.rule_created", None, {"rule_id": rule_id, "name": rule["name"]})
        return rule

    def evaluate_rules(self, device: dict[str, Any], metric: str, value: float) -> None:
        for rule in self.rules.values():
            if not rule["enabled"] or rule["metric"] != metric:
                continue
            triggered = value > rule["threshold"] if rule["operator"] == "gt" else value < rule["threshold"]
            if not triggered:
                continue
            rule["trigger_count"] += 1
            self._event("automation.rule_triggered", device["device_id"], {
                "rule_id": rule["rule_id"], "metric": metric, "value": value,
                "threshold": rule["threshold"], "action": rule["action"],
            })
            if rule["action"] == "set_maintenance":
                self.set_device_state(device["device_id"], "maintenance", source="automation")

    def inject_anomaly(self, device_id: str, multiplier: float = 4.0) -> dict[str, Any]:
        device = self.devices.get(device_id)
        if device is None:
            raise KeyError(device_id)
        meta = device["telemetry_meta"]
        metric = meta["metric"]
        value = meta["baseline"] + meta["amplitude"] * multiplier
        device["telemetry"] = {metric: round(value, 3)}
        device["last_seen"] = time.time()
        record = {"device_id": device_id, "metric": metric, "value": round(value, 3), "unit": meta["unit"], "timestamp": time.time(), "quality": "injected"}
        self.history.append(record)
        if self.telemetry_sink:
            self.telemetry_sink(record)
        self._event("telemetry.anomaly", device_id, {"metric": metric, "value": round(value, 3), "unit": meta["unit"], "method": "operator_injection"})
        self.evaluate_rules(device, metric, value)
        return {"device_id": device_id, "metric": metric, "value": round(value, 3), "unit": meta["unit"]}

    def get_device(self, device_id: str) -> dict[str, Any] | None:
        device = self.devices.get(device_id)
        return self.public_device(device) if device else None

    def list_devices(self, limit: int = 100, offset: int = 0) -> list[dict[str, Any]]:
        return [self.public_device(d) for d in list(self.devices.values())[offset:offset + limit]]

    def graph(self) -> dict[str, Any]:
        nodes = [{"id": d["device_id"], "label": d["name"], "kind": d["device_type"], "status": d["status"], "dependency_state": d.get("dependency_state", "healthy"), "location": d["location"]} for d in self.devices.values()]
        edges = [{"source": d["device_id"], "target": target, "kind": "feeds"} for d in self.devices.values() for target in d["relationships"] if target in self.devices]
        return {"nodes": nodes, "edges": edges}

    def overview(self) -> dict[str, Any]:
        online = sum(d["status"] == "online" for d in self.devices.values())
        now = time.monotonic()
        while self._recent_rates and now - self._recent_rates[0][0] > 5:
            self._recent_rates.popleft()
        elapsed = max(1.0, now - self._recent_rates[0][0]) if self._recent_rates else 1.0
        return {
            "device_count": self.device_count, "online": online,
            "offline": sum(d["status"] == "offline" for d in self.devices.values()),
            "maintenance": sum(d["status"] == "maintenance" for d in self.devices.values()),
            "degraded": sum(d.get("dependency_state", "healthy") == "degraded" for d in self.devices.values()),
            "events_per_second": round(sum(n for _, n in self._recent_rates) / elapsed, 1),
            "anomaly_count": sum(e["event_type"] == "telemetry.anomaly" for e in self.events),
            "simulation_running": self.running, "scenario": self.scenario,
        }

    def metrics(self) -> dict[str, Any]:
        return {"events_total": self._events_total, "device_count": self.device_count, "history_points": len(self.history), "running": self.running, "scenario": self.scenario}

    def recent_events(self, limit: int = 50) -> list[dict[str, Any]]:
        return list(self.events)[-limit:][::-1]

    def telemetry_history(self, device_id: str | None = None, limit: int = 500) -> list[dict[str, Any]]:
        rows = [row for row in self.history if device_id is None or row["device_id"] == device_id]
        return rows[-limit:]

    def set_scenario(self, scenario: str) -> dict[str, Any]:
        if scenario not in SCENARIOS:
            raise ValueError(f"scenario must be one of: {', '.join(sorted(SCENARIOS))}")
        self.scenario = scenario
        self._event("simulation.scenario_changed", None, {"scenario": scenario})
        return {"scenario": scenario, "running": self.running}

    def _event(self, event_type: str, device_id: str | None, payload: dict[str, Any]) -> None:
        event = {"event_id": uuid.uuid4().hex, "event_type": event_type, "device_id": device_id, "timestamp": time.time(), "payload": payload}
        self.events.append(event)
        if self.event_sink:
            self.event_sink(event)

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
            if self.scenario == "partial_outage" and device["status"] == "online" and random.random() < 0.01:
                self.set_device_state(device["device_id"], "offline", source="scenario")
            elif self.scenario == "partial_outage" and device["status"] == "offline" and random.random() < 0.08:
                self.set_device_state(device["device_id"], "online", source="scenario")
            elif self.scenario != "partial_outage" and device["status"] in {"online", "offline"} and random.random() < 0.001:
                next_status = "offline" if device["status"] == "online" else "online"
                self.set_device_state(device["device_id"], next_status, source="simulation")
            if device["status"] != "online":
                continue
            meta = device["telemetry_meta"]
            value = self.physics.step(device, now, self.scenario)
            value += random.gauss(0, meta["amplitude"] * 0.018)
            injected = self.scenario == "anomaly_burst" and random.random() < 0.08
            injected = injected or random.random() < 0.0008
            if injected:
                value += meta["amplitude"] * random.choice([-3.5, 3.5])
            metric = meta["metric"]
            rounded = round(value, 3)
            device["telemetry"] = {metric: rounded}
            device["last_seen"] = now
            record = {"device_id": device["device_id"], "metric": metric, "value": rounded, "unit": meta["unit"], "timestamp": now, "quality": "synthetic"}
            self.history.append(record)
            if self.telemetry_sink:
                self.telemetry_sink(record)
            detection = self.anomaly_detector.observe(device["device_id"], metric, value, meta["baseline"], meta["amplitude"])
            if detection["is_anomaly"]:
                self._event("telemetry.anomaly", device["device_id"], {"metric": metric, "value": rounded, "unit": meta["unit"], **detection})
            self.evaluate_rules(device, metric, value)
            emitted += 1
        self._events_total += emitted
        return emitted
