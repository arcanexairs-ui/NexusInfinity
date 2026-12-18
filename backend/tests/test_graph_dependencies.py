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


def test_dependency_cycles_terminate_and_recover():
    engine = SimulationEngine()
    first = engine.create_device({"name": "Cycle node A"})
    second = engine.create_device({"name": "Cycle node B"})
    engine.connect_devices(first["device_id"], second["device_id"])
    engine.connect_devices(second["device_id"], first["device_id"])

    engine.set_device_state(first["device_id"], "offline")
    assert engine.get_device(second["device_id"])["dependency_state"] == "degraded"
    assert engine.get_device(first["device_id"])["dependency_state"] == "degraded"

    engine.set_device_state(first["device_id"], "online")
    assert engine.get_device(second["device_id"])["dependency_state"] == "healthy"
    assert engine.get_device(first["device_id"])["dependency_state"] == "healthy"
