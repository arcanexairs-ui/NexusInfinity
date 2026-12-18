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


def test_device_creation():
    with TestClient(app) as client:
        response = client.post("/api/v1/devices", json={
            "name": "Test temperature probe",
            "device_type": "temperature_sensor",
            "location": "TEST-RIG",
        })
        assert response.status_code == 200
        assert response.json()["name"] == "Test temperature probe"
