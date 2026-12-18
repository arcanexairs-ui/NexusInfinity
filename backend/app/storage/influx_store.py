from __future__ import annotations

import logging
import os
from typing import Any

from influxdb_client import InfluxDBClient, Point, WritePrecision
from influxdb_client.client.write_api import WriteOptions

logger = logging.getLogger("nexus.influx")


class InfluxTelemetryStore:
    """Optional InfluxDB 2.x sink for local time-series exploration."""

    def __init__(self) -> None:
        self.url = os.getenv("INFLUXDB_URL", "").strip()
        self.token = os.getenv("INFLUXDB_TOKEN", "")
        self.org = os.getenv("INFLUXDB_ORG", "nexus")
        self.bucket = os.getenv("INFLUXDB_BUCKET", "telemetry")
        self.enabled = bool(self.url and self.token)
        self.client: InfluxDBClient | None = None
        self.writer = None
        self.writes_queued = 0
        self.failures = 0

    def start(self) -> None:
        if not self.enabled:
            logger.info("InfluxDB sink disabled; INFLUXDB_URL/TOKEN not configured")
            return
        self.client = InfluxDBClient(url=self.url, token=self.token, org=self.org, timeout=5000)
        self.writer = self.client.write_api(write_options=WriteOptions(batch_size=500, flush_interval=1000, jitter_interval=200))
        logger.info("InfluxDB telemetry sink initialized at %s", self.url)

    def write_telemetry(self, record: dict[str, Any]) -> None:
        if not self.enabled or self.writer is None:
            return
        try:
            point = (
                Point("nexus_telemetry")
                .tag("device_id", record["device_id"])
                .tag("metric", record["metric"])
                .tag("quality", record.get("quality", "unknown"))
                .field("value", float(record["value"]))
                .field("unit", str(record["unit"]))
                .time(int(record["timestamp"] * 1_000_000_000), WritePrecision.NS)
            )
            self.writer.write(bucket=self.bucket, org=self.org, record=point)
            self.writes_queued += 1
        except Exception:
            self.failures += 1
            logger.exception("InfluxDB telemetry write failed")

    def close(self) -> None:
        if self.writer is not None:
            try:
                self.writer.flush()
                self.writer.close()
            except Exception:
                logger.exception("InfluxDB writer close failed")
        if self.client is not None:
            self.client.close()
        self.writer = None
        self.client = None

    def status(self) -> dict[str, Any]:
        return {"enabled": self.enabled, "configured": bool(self.url), "bucket": self.bucket, "writes_queued": self.writes_queued, "failures": self.failures}
