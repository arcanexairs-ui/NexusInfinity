from app.simulation.engine import SimulationEngine
from app.simulation.physics import DomainPhysicsSimulator


def test_physics_catalog_covers_all_required_domains():
    catalog = DomainPhysicsSimulator().model_catalog()
    domains = {item["domain"] for item in catalog}
    assert {"Smart Buildings", "Energy Grid", "Water Systems", "Agriculture", "Industrial Twin", "Environmental Lab", "Transportation"} <= domains


def test_domain_physics_produces_finite_bounded_readings_for_every_device_type():
    engine = SimulationEngine()
    for device in engine.devices.values():
        value = engine.physics.step(device, device["created_at"] + 1.0, "normal")
        assert 0.0 <= value <= 1000.0


def test_agriculture_soil_water_state_changes_with_evapotranspiration():
    simulator = DomainPhysicsSimulator()
    device = {
        "device_id": "NX-AGRI-001",
        "device_type": "humidity_sensor",
        "location": "AGRI-01",
        "telemetry_meta": {"baseline": 48.0},
    }
    first = simulator.step(device, 1000.0)
    second = simulator.step(device, 1000.0 + 3600.0)
    assert first != second


def test_physics_simulation_is_used_by_engine_telemetry_tick(monkeypatch):
    monkeypatch.setattr("app.simulation.engine.random.random", lambda: 0.5)
    engine = SimulationEngine()
    device = next(iter(engine.devices.values()))
    emitted = engine.tick()
    assert emitted >= 1
    latest = engine.telemetry_history(device["device_id"], 1)
    assert latest
    assert 0.0 <= latest[0]["value"] <= 1000.0
