from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint():
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


def test_overview_and_device_registry():
    with TestClient(app) as client:
        overview = client.get("/api/v1/overview")
        devices = client.get("/api/v1/devices?limit=10")
        assert overview.status_code == 200
        assert overview.json()["device_count"] >= 24
        assert devices.status_code == 200
        assert len(devices.json()["items"]) <= 10


def test_device_creation_and_validation():
    with TestClient(app) as client:
        response = client.post("/api/v1/devices", json={
            "name": "Test temperature probe",
            "device_type": "temperature_sensor",
            "location": "TEST-RIG",
        })
        assert response.status_code == 200
        assert response.json()["name"] == "Test temperature probe"
        invalid = client.post("/api/v1/devices", json={"name": "Bad sensor", "device_type": "unknown_sensor"})
        assert invalid.status_code == 422


def test_graph_relationship_and_state_control():
    with TestClient(app) as client:
        first = client.post("/api/v1/devices", json={"name": "Graph source"}).json()
        second = client.post("/api/v1/devices", json={"name": "Graph target"}).json()
        edge = client.post(f"/api/v1/devices/{first['device_id']}/connect/{second['device_id']}")
        assert edge.status_code == 200
        graph = client.get("/api/v1/graph").json()
        assert any(item["source"] == first["device_id"] and item["target"] == second["device_id"] for item in graph["edges"])
        state = client.patch(f"/api/v1/devices/{first['device_id']}/state", json={"status": "maintenance"})
        assert state.status_code == 200
        assert state.json()["status"] == "maintenance"


def test_anomaly_injection_history_and_scenario():
    with TestClient(app) as client:
        device = client.post("/api/v1/devices", json={"name": "Anomaly probe"}).json()
        result = client.post(f"/api/v1/devices/{device['device_id']}/inject-anomaly")
        assert result.status_code == 200
        history = client.get(f"/api/v1/telemetry/history?device_id={device['device_id']}")
        assert history.status_code == 200
        assert history.json()["items"][-1]["quality"] == "injected"
        scenario = client.post("/api/v1/simulation/scenario", json={"scenario": "anomaly_burst"})
        assert scenario.status_code == 200
        assert scenario.json()["scenario"] == "anomaly_burst"


def test_automation_rule_creation():
    with TestClient(app) as client:
        response = client.post("/api/v1/automation/rules", json={
            "name": "High temperature alert",
            "metric": "temperature",
            "operator": "gt",
            "threshold": 50,
            "action": "raise_alert",
        })
        assert response.status_code == 200
        assert response.json()["name"] == "High temperature alert"
        assert response.json()["enabled"] is True

def test_automation_rule_triggers_control_action():
    with TestClient(app) as client:
        device = client.post("/api/v1/devices", json={"name": "Rule actuator test", "device_type": "temperature_sensor"}).json()
        rule = client.post("/api/v1/automation/rules", json={
            "name": "Maintenance on high reading",
            "metric": "temperature",
            "operator": "gt",
            "threshold": 0,
            "action": "set_maintenance",
        })
        assert rule.status_code == 200
        injected = client.post(f"/api/v1/devices/{device['device_id']}/inject-anomaly")
        assert injected.status_code == 200
        updated = client.get(f"/api/v1/devices/{device['device_id']}")
        assert updated.json()["status"] == "maintenance"


def test_seed_request_limit_is_enforced():
    with TestClient(app) as client:
        response = client.post("/api/v1/devices/seed?count=2001")
        assert response.status_code == 422

def test_optional_messaging_and_storage_status_endpoints():
    with TestClient(app) as client:
        mqtt = client.get("/api/v1/messaging/mqtt")
        influx = client.get("/api/v1/storage/influxdb")
        sqlite = client.get("/api/v1/storage/sqlite")
        assert mqtt.status_code == 200
        assert influx.status_code == 200
        assert sqlite.status_code == 200
        assert mqtt.json()["enabled"] is False
        assert influx.json()["enabled"] is False
        assert sqlite.json()["enabled"] is False

def test_mqtt_command_validation_and_virtual_state_handler():
    from app.messaging.mqtt_bridge import MqttTelemetryBridge

    bridge = MqttTelemetryBridge()
    calls = []
    bridge.command_handler = lambda device_id, status: calls.append((device_id, status)) or {"status": status}
    event = bridge.handle_command("nexus/v1/commands/NX-TEST", b'{"status":"maintenance"}')
    assert event["event_type"] == "mqtt.command_applied"
    assert calls == [("NX-TEST", "maintenance")]
    try:
        bridge.handle_command("nexus/v1/commands/NX-TEST", b'{"status":"start_motor"}')
    except ValueError:
        pass
    else:
        raise AssertionError("Unsupported MQTT command should be rejected")

    for invalid_payload in (b'[]', b' ' * 4097):
        try:
            bridge.handle_command("nexus/v1/commands/NX-TEST", invalid_payload)
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid MQTT command payload should be rejected")

def test_maintenance_insights_are_explainable_and_sorted():
    with TestClient(app) as client:
        device = client.post("/api/v1/devices", json={"name": "Maintenance risk probe"}).json()
        client.patch(f"/api/v1/devices/{device['device_id']}/state", json={"status": "offline"})
        response = client.get("/api/v1/maintenance/insights?limit=100")
        assert response.status_code == 200
        item = next(row for row in response.json()["items"] if row["device_id"] == device["device_id"])
        assert item["risk_score"] >= 30
        assert item["risk_level"] in {"watch", "high"}
        assert "samples_analyzed" in item

def test_device_creation_rejects_unknown_device_class():
    with TestClient(app) as client:
        response = client.post("/api/v1/devices", json={
            "name": "Unknown class sensor",
            "device_type": "unknown_sensor",
            "location": "TEST-LAB",
        })
        assert response.status_code == 422

def test_api_dependency_edge_propagates_and_appears_in_graph():
    with TestClient(app) as client:
        source = client.post("/api/v1/devices", json={"name": "API upstream source"}).json()
        target = client.post("/api/v1/devices", json={"name": "API downstream target"}).json()
        edge = client.post(f"/api/v1/devices/{source['device_id']}/connect/{target['device_id']}")
        assert edge.status_code == 200
        assert edge.json()["kind"] == "feeds"

        changed = client.patch(f"/api/v1/devices/{source['device_id']}/state", json={"status": "offline"})
        assert changed.status_code == 200
        graph = client.get("/api/v1/graph").json()
        target_node = next(node for node in graph["nodes"] if node["id"] == target["device_id"])
        assert target_node["dependency_state"] == "degraded"
        assert client.get("/api/v1/overview").json()["degraded"] >= 1


def test_automation_state_action_emits_auditable_transition_and_degrades_dependents():
    with TestClient(app) as client:
        source = client.post("/api/v1/devices", json={"name": "Automation upstream"}).json()
        target = client.post("/api/v1/devices", json={"name": "Automation downstream"}).json()
        connected = client.post(f"/api/v1/devices/{source['device_id']}/connect/{target['device_id']}")
        assert connected.status_code == 200

        rule = client.post("/api/v1/automation/rules", json={
            "name": "Move hot asset to maintenance",
            "metric": "temperature",
            "operator": "gt",
            "threshold": 0,
            "action": "set_maintenance",
        })
        assert rule.status_code == 200
        injected = client.post(f"/api/v1/devices/{source['device_id']}/inject-anomaly")
        assert injected.status_code == 200

        updated_source = client.get(f"/api/v1/devices/{source['device_id']}").json()
        updated_target = client.get(f"/api/v1/devices/{target['device_id']}").json()
        assert updated_source["status"] == "maintenance"
        assert updated_target["dependency_state"] == "degraded"

        events = client.get("/api/v1/events?limit=100").json()["items"]
        transition = next(
            event for event in events
            if event["event_type"] == "device.state_changed"
            and event["device_id"] == source["device_id"]
        )
        assert transition["payload"]["source"] == "automation"


def test_physics_model_catalog_endpoint():
    with TestClient(app) as client:
        response = client.get("/api/v1/physics/models")
        assert response.status_code == 200
        payload = response.json()
        assert payload["physical_actuation"] is False
        assert len(payload["models"]) >= 6


def test_fastapi_lifespan_initializes_optional_integrations(monkeypatch):
    from app.main import influx_store, mqtt_bridge

    started = []
    monkeypatch.setattr(mqtt_bridge, "start", lambda: started.append("mqtt"))
    monkeypatch.setattr(influx_store, "start", lambda: started.append("influx"))
    with TestClient(app):
        assert started == ["mqtt", "influx"]


def test_new_domain_sensor_classes_and_automation_metrics_are_supported():
    with TestClient(app) as client:
        created = client.post("/api/v1/devices", json={
            "name": "Roadside traffic counter",
            "device_type": "traffic_sensor",
            "location": "CITY-01",
        })
        assert created.status_code == 200
        assert "traffic_flow" in created.json()["telemetry"]

        rule = client.post("/api/v1/automation/rules", json={
            "name": "Traffic congestion threshold",
            "metric": "traffic_flow",
            "operator": "gt",
            "threshold": 1800,
            "action": "raise_alert",
        })
        assert rule.status_code == 200
