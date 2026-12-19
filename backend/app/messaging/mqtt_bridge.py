from __future__ import annotations

import json
import logging
import os
import time
from typing import Callable
from typing import Any

import paho.mqtt.client as mqtt

logger = logging.getLogger("nexus.mqtt")


class MqttTelemetryBridge:
    """Optional outbound MQTT bridge for simulated telemetry (never physical control)."""

    def __init__(self) -> None:
        self.host = os.getenv("MQTT_HOST", "").strip()
        self.port = int(os.getenv("MQTT_PORT", "1883"))
        self.enabled = bool(self.host)
        self.client: mqtt.Client | None = None
        self.connected = False
        self.published = 0
        self.failures = 0
        self.commands_received = 0
        self.command_handler: Callable[[str, str], dict[str, Any]] | None = None

    def start(self) -> None:
        if not self.enabled:
            logger.info("MQTT bridge disabled; MQTT_HOST is not configured")
            return
        client = mqtt.Client(
            callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
            client_id="nexus-infinity-simulator",
            protocol=mqtt.MQTTv5,
        )
        client.on_connect = self._on_connect
        client.on_disconnect = self._on_disconnect
        client.on_message = self._on_message
        client.max_queued_messages_set(5000)
        try:
            # Prefer an immediate handshake when Compose has confirmed broker readiness.
            client.connect(self.host, self.port, keepalive=30)
        except OSError:
            # Keep the API available if an optional external broker is temporarily offline.
            logger.warning("Initial MQTT connection failed; retrying asynchronously", exc_info=True)
            client.connect_async(self.host, self.port, keepalive=30)
        self.client = client
        client.loop_start()
        logger.info("MQTT bridge connection started for %s:%s", self.host, self.port)

    def stop(self) -> None:
        if self.client is not None:
            self.client.loop_stop()
            try:
                self.client.disconnect()
            except Exception:
                logger.exception("MQTT disconnect failed")
            self.client = None
        self.connected = False

    def publish_telemetry(self, record: dict[str, Any]) -> None:
        if not self.enabled or self.client is None:
            return
        topic = f"nexus/v1/telemetry/{record['device_id']}"
        payload = json.dumps(record, separators=(",", ":"))
        try:
            info = self.client.publish(topic, payload, qos=0, retain=False)
            if info.rc == mqtt.MQTT_ERR_SUCCESS:
                self.published += 1
            else:
                self.failures += 1
        except Exception:
            self.failures += 1
            logger.exception("MQTT telemetry publish failed")

    def publish_event(self, event: dict[str, Any]) -> None:
        if not self.enabled or self.client is None:
            return
        try:
            info = self.client.publish("nexus/v1/events", json.dumps(event, separators=(",", ":")), qos=0, retain=False)
            if info.rc != mqtt.MQTT_ERR_SUCCESS:
                self.failures += 1
        except Exception:
            self.failures += 1
            logger.exception("MQTT event publish failed")

    def status(self) -> dict[str, Any]:
        return {
            "enabled": self.enabled,
            "connected": self.connected,
            "host": self.host or None,
            "port": self.port if self.enabled else None,
            "published": self.published,
            "failures": self.failures,
            "commands_received": self.commands_received,
        }

    def _on_connect(self, client, userdata, flags, reason_code, properties) -> None:
        self.connected = reason_code == 0
        if self.connected:
            client.subscribe("nexus/v1/commands/+", qos=1)
        logger.info("MQTT connection status: %s", reason_code)

    def _on_disconnect(self, client, userdata, disconnect_flags, reason_code, properties) -> None:
        self.connected = False
        logger.warning("MQTT disconnected: %s", reason_code)


    def handle_command(self, topic: str, payload: bytes) -> dict[str, Any]:
        """Validate a broker command and apply it only to a virtual device."""
        if not topic.startswith("nexus/v1/commands/") or self.command_handler is None:
            self.failures += 1
            raise ValueError("Unsupported MQTT command topic or no handler configured")
        if len(payload) > 4096:
            self.failures += 1
            raise ValueError("Command payload exceeds 4096 bytes")
        device_id = topic.rsplit("/", 1)[-1]
        try:
            command = json.loads(payload.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            self.failures += 1
            raise ValueError("Command payload must be valid UTF-8 JSON") from exc
        if not isinstance(command, dict):
            self.failures += 1
            raise ValueError("Command payload must be a JSON object")
        status = command.get("status")
        if status not in {"online", "offline", "maintenance"}:
            self.failures += 1
            raise ValueError("Command status must be online, offline, or maintenance")
        device = self.command_handler(device_id, status)
        self.commands_received += 1
        return {
            "event_id": f"mqtt-{int(time.time() * 1000)}-{self.commands_received}",
            "event_type": "mqtt.command_applied",
            "device_id": device_id,
            "timestamp": time.time(),
            "payload": {"status": device["status"], "source": "mqtt_virtual_command"},
        }

    def _on_message(self, client, userdata, message) -> None:
        try:
            event = self.handle_command(message.topic, message.payload)
            self.publish_event(event)
        except (ValueError, KeyError) as exc:
            logger.warning("MQTT virtual command rejected: %s", exc)
