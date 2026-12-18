from __future__ import annotations

from collections import defaultdict, deque
from typing import Any


def build_maintenance_insights(engine: Any, limit: int = 100) -> list[dict[str, Any]]:
    samples: dict[str, deque[dict[str, Any]]] = defaultdict(lambda: deque(maxlen=60))
    for row in engine.history:
        samples[row["device_id"]].append(row)

    anomalies: dict[str, int] = defaultdict(int)
    for event in engine.events:
        if event["event_type"] == "telemetry.anomaly" and event.get("device_id"):
            anomalies[event["device_id"]] += 1

    insights = []
    for device in engine.devices.values():
        rows = list(samples.get(device["device_id"], []))
        values = [float(row["value"]) for row in rows]
        trend = 0.0
        if len(values) >= 3:
            x_mean = (len(values) - 1) / 2
            y_mean = sum(values) / len(values)
            denominator = sum((i - x_mean) ** 2 for i in range(len(values)))
            if denominator:
                trend = sum((i - x_mean) * (value - y_mean) for i, value in enumerate(values)) / denominator

        anomaly_count = anomalies[device["device_id"]]
        risk = max(0.0, 100.0 - float(device["health_score"])) * 0.55
        risk += min(40.0, anomaly_count * 8.0)
        if device.get("dependency_state", "healthy") == "degraded":
            risk += 15.0
        if device["status"] == "offline":
            risk += 40.0
        elif device["status"] == "maintenance":
            risk += 12.0
        meta = device.get("telemetry_meta", {})
        amplitude = max(float(meta.get("amplitude", 1.0)), 1e-6)
        trend_ratio = abs(trend) / amplitude
        risk += min(20.0, trend_ratio * 100.0)
        risk = round(min(100.0, risk), 1)
        level = "high" if risk >= 65 else "watch" if risk >= 35 else "nominal"
        insights.append({
            "device_id": device["device_id"],
            "name": device["name"],
            "device_type": device["device_type"],
            "location": device["location"],
            "status": device["status"],
            "dependency_state": device.get("dependency_state", "healthy"),
            "upstream_dependencies": len(device.get("upstream_dependencies", [])),
            "health_score": device["health_score"],
            "risk_score": risk,
            "risk_level": level,
            "recent_anomalies": anomaly_count,
            "samples_analyzed": len(values),
            "trend_per_sample": round(trend, 5),
        })
    return sorted(insights, key=lambda item: item["risk_score"], reverse=True)[:limit]
