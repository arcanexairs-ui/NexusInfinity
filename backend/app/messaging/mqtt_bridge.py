from __future__ import annotations

import json
import logging
import os
import time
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
        client.max_queued_messages_set(5000)
        client.connect_async(self.host, self.port, keepalive=30)
        client.loop_start()
        self.client = client
        logger.info("MQTT bridge connection scheduled for %s:%s", self.host, self.port)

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
        }

    def _on_connect(self, client, userdata, flags, reason_code, properties) -> None:
        self.connected = reason_code == 0
        logger.info("MQTT connection status: %s", reason_code)

    def _on_disconnect(self, client, userdata, disconnect_flags, reason_code, properties) -> None:
        self.connected = False
        logger.warning("MQTT disconnected: %s", reason_code)
