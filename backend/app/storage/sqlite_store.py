from __future__ import annotations

import json
import os
import sqlite3
from collections import deque
from pathlib import Path
from typing import Any


class SQLiteSnapshotStore:
    """Optional local SQLite snapshot persistence for the virtual simulation."""

    def __init__(self) -> None:
        self.path = os.getenv("NEXUS_DB_PATH", "").strip()
        self.enabled = bool(self.path)
        self.last_saved_at: float | None = None

    def load(self, engine: Any) -> bool:
        if not self.enabled:
            return False
        path = Path(self.path)
        path.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(path) as connection:
            connection.execute("CREATE TABLE IF NOT EXISTS nexus_snapshot (id INTEGER PRIMARY KEY CHECK(id = 1), payload TEXT NOT NULL)")
            row = connection.execute("SELECT payload FROM nexus_snapshot WHERE id = 1").fetchone()
        if not row:
            return False
        payload = json.loads(row[0])
        engine.devices = payload.get("devices", {})
        engine._dependents.clear()
        for source_id, device in engine.devices.items():
            device.setdefault("upstream_dependencies", [])
            device.setdefault("dependency_state", "healthy")
            for target_id in device.get("relationships", []):
                target = engine.devices.get(target_id)
                if target is None:
                    continue
                target.setdefault("upstream_dependencies", [])
                target.setdefault("dependency_state", "healthy")
                if source_id not in target["upstream_dependencies"]:
                    target["upstream_dependencies"].append(source_id)
                engine._dependents[source_id].add(target_id)
        for target_id, device in engine.devices.items():
            for source_id in device.get("upstream_dependencies", []):
                engine._dependents[source_id].add(target_id)
        engine.events = deque(payload.get("events", []), maxlen=2000)
        engine.history = deque(payload.get("history", []), maxlen=20000)
        engine.rules = payload.get("rules", {})
        engine.scenario = payload.get("scenario", "normal")
        engine._events_total = int(payload.get("events_total", 0))
        for sample in engine.history:
            device = engine.devices.get(sample["device_id"])
            if device:
                meta = device.get("telemetry_meta", {})
                engine.anomaly_detector.observe(
                    sample["device_id"], sample["metric"], float(sample["value"]),
                    float(meta.get("baseline", sample["value"])),
                    float(meta.get("amplitude", 1.0)),
                )
        return True

    def save(self, engine: Any) -> None:
        if not self.enabled:
            return
        path = Path(self.path)
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "devices": engine.devices,
            "events": list(engine.events),
            "history": list(engine.history),
            "rules": engine.rules,
            "scenario": engine.scenario,
            "events_total": engine._events_total,
        }
        with sqlite3.connect(path) as connection:
            connection.execute("CREATE TABLE IF NOT EXISTS nexus_snapshot (id INTEGER PRIMARY KEY CHECK(id = 1), payload TEXT NOT NULL)")
            connection.execute(
                "INSERT INTO nexus_snapshot (id, payload) VALUES (1, ?) "
                "ON CONFLICT(id) DO UPDATE SET payload = excluded.payload",
                (json.dumps(payload, separators=(",", ":")),),
            )
        self.last_saved_at = __import__("time").time()

    def status(self) -> dict[str, Any]:
        return {"enabled": self.enabled, "path": self.path or None, "last_saved_at": self.last_saved_at}
