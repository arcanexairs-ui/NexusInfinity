import pytest

from app.simulation.engine import SimulationEngine


def test_source_availability_propagates_transitively_and_recovers():
    engine = SimulationEngine()
    source = engine.create_device({"name": "Plant gateway", "device_type": "temperature_sensor"})
    relay = engine.create_device({"name": "Edge relay", "device_type": "energy_meter"})
    consumer = engine.create_device({"name": "Dependent controller", "device_type": "vibration_sensor"})

    assert engine.connect_devices(source["device_id"], relay["device_id"])["kind"] == "feeds"
    assert engine.connect_devices(relay["device_id"], consumer["device_id"])["kind"] == "feeds"

    engine.set_device_state(source["device_id"], "offline")
    assert engine.get_device(relay["device_id"])["dependency_state"] == "degraded"
    assert engine.get_device(consumer["device_id"])["dependency_state"] == "degraded"

    engine.set_device_state(source["device_id"], "online")
    assert engine.get_device(relay["device_id"])["dependency_state"] == "healthy"
    assert engine.get_device(consumer["device_id"])["dependency_state"] == "healthy"
    assert any(event["event_type"] == "device.dependency_state_changed" for event in engine.recent_events(30))


def test_dependency_cycles_are_rejected():
    engine = SimulationEngine()
    first = engine.create_device({"name": "DAG node A"})
    second = engine.create_device({"name": "DAG node B"})
    engine.connect_devices(first["device_id"], second["device_id"])

    with pytest.raises(ValueError, match="directed acyclic graph"):
        engine.connect_devices(second["device_id"], first["device_id"])

    engine.set_device_state(first["device_id"], "offline")
    assert engine.get_device(second["device_id"])["dependency_state"] == "degraded"
    engine.set_device_state(first["device_id"], "online")
    assert engine.get_device(second["device_id"])["dependency_state"] == "healthy"


def test_partial_outage_scenario_records_transitions_and_propagates_dependencies(monkeypatch):
    engine = SimulationEngine()
    source = engine.create_device({"name": "Scenario upstream"})
    target = engine.create_device({"name": "Scenario downstream"})
    engine.connect_devices(source["device_id"], target["device_id"])
    engine.set_scenario("partial_outage")
    monkeypatch.setattr("app.simulation.engine.random.random", lambda: 0.0)

    engine.tick()

    assert engine.get_device(source["device_id"])["status"] == "offline"
    assert engine.get_device(target["device_id"])["dependency_state"] == "degraded"
    transitions = [
        event for event in engine.recent_events(50)
        if event["event_type"] == "device.state_changed"
    ]
    assert transitions
    assert all(event["payload"]["source"] == "scenario" for event in transitions)
