from app.simulation.engine import SimulationEngine


def test_source_availability_propagates_to_dependent_virtual_asset():
    engine = SimulationEngine()
    source = engine.create_device({"name": "Gateway source", "device_type": "temperature_sensor"})
    target = engine.create_device({"name": "Dependent controller", "device_type": "energy_meter"})

    edge = engine.connect_devices(source["device_id"], target["device_id"])
    assert edge["kind"] == "feeds"
    assert source["device_id"] in engine.get_device(target["device_id"])["upstream_dependencies"]

    engine.set_device_state(source["device_id"], "offline")
    assert engine.get_device(target["device_id"])["dependency_state"] == "degraded"

    engine.set_device_state(source["device_id"], "online")
    assert engine.get_device(target["device_id"])["dependency_state"] == "healthy"
    assert any(event["event_type"] == "device.dependency_state_changed" for event in engine.recent_events(20))
