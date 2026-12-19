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
        upper_bound = 5000.0 if device["device_type"] == "traffic_sensor" else 1000.0
        assert 0.0 <= value <= upper_bound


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
    upper_bound = 5000.0 if device["device_type"] == "traffic_sensor" else 1000.0
    assert 0.0 <= latest[0]["value"] <= upper_bound


def test_traffic_flow_model_obeys_bounded_fundamental_diagram():
    simulator = DomainPhysicsSimulator()
    device = {
        "device_id": "NX-ROAD-001",
        "device_type": "traffic_sensor",
        "location": "CITY-01",
        "telemetry_meta": {"baseline": 800.0},
    }
    values = [simulator.step(device, 1770000000.0 + 19200.0 + offset) for offset in (0.0, 60.0, 120.0, 180.0)]
    assert all(1000.0 < value < 5000.0 for value in values)
    assert len(set(values)) > 1


def test_soil_moisture_and_occupancy_models_stay_within_physical_bounds():
    simulator = DomainPhysicsSimulator()
    soil = {
        "device_id": "NX-SOIL-001",
        "device_type": "soil_moisture_sensor",
        "location": "AGRI-01",
        "telemetry_meta": {"baseline": 48.0},
    }
    occupancy = {
        "device_id": "NX-OCC-001",
        "device_type": "occupancy_sensor",
        "location": "BUILD-A",
        "telemetry_meta": {"baseline": 55.0},
    }
    soil_value = simulator.step(soil, 1770000000.0)
    occupancy_value = simulator.step(occupancy, 1770000000.0)
    assert 12.0 <= soil_value <= 75.0
    assert 0.0 <= occupancy_value <= 100.0
