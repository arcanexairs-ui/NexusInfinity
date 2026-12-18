from fastapi.testclient import TestClient

from app.main import app


def test_websocket_stream_emits_infrastructure_snapshot():
    with TestClient(app) as client:
        with client.websocket_connect("/api/v1/stream") as websocket:
            message = websocket.receive_json()
            assert message["type"] == "infrastructure.snapshot"
            assert "overview" in message
            assert "events" in message
