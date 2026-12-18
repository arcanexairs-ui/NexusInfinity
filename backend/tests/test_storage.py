from app.simulation.engine import SimulationEngine
from app.storage.sqlite_store import SQLiteSnapshotStore


def test_sqlite_snapshot_round_trip(tmp_path, monkeypatch):
    database = tmp_path / "nexus.db"
    monkeypatch.setenv("NEXUS_DB_PATH", str(database))
    store = SQLiteSnapshotStore()
    original = SimulationEngine()
    created = original.create_device({
        "name": "Persistence probe",
        "device_type": "temperature_sensor",
        "location": "PERSISTENCE-LAB",
    })
    dependent = original.create_device({"name": "Dependent persistence probe", "device_type": "energy_meter"})
    original.connect_devices(created["device_id"], dependent["device_id"])
    original.set_scenario("anomaly_burst")
    store.save(original)

    restored = SimulationEngine()
    assert store.load(restored) is True
    assert restored.device_count == original.device_count
    assert restored.get_device(created["device_id"])["name"] == "Persistence probe"
    restored.set_device_state(created["device_id"], "offline")
    assert restored.get_device(dependent["device_id"])["dependency_state"] == "degraded"
    assert restored.scenario == "anomaly_burst"
    assert restored.recent_events(1)[0]["event_type"] == "simulation.scenario_changed"
