# NEXUS API Reference

Base URL in local development: http://localhost:8000

Interactive OpenAPI documentation: /docs

## Service

| Method | Path | Purpose |
|---|---|---|
| GET | / | API identity and docs pointer |
| GET | /health | Health-check response |
| GET | /api/v1/overview | Fleet totals, online/offline/dependency-degraded counts, throughput, anomaly count and scenario |
| GET | /api/v1/metrics | Process-level event and device counters |

## Devices and graph

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/devices?limit=100&offset=0 | Paginated device registry; limit 1–1,000 |
| POST | /api/v1/devices | Create a virtual device |
| POST | /api/v1/devices/seed?count=120 | Seed a virtual fleet; 1–2,000 per request |
| GET | /api/v1/devices/{device_id} | Inspect one virtual device |
| PATCH | /api/v1/devices/{device_id}/state | Change virtual state |
| POST | /api/v1/devices/{device_id}/inject-anomaly | Inject a synthetic outlier |
| POST | /api/v1/devices/{source_id}/connect/{target_id} | Create a directed dependency relationship: source feeds target; upstream degradation propagates downstream; cycles are rejected to preserve a directed acyclic graph. |
| GET | /api/v1/graph | Shared graph projection with nodes, dependency-health state and feed edges |

Device creation body:
```json
{
  "name": "Plant temperature probe",
  "device_type": "temperature_sensor",
  "location": "PLANT-A"
}
```

Supported device types: temperature_sensor, humidity_sensor, pressure_sensor, vibration_sensor, energy_meter, flow_sensor, air_quality_sensor.

State update body:
```json
{ "status": "online" }
```

Allowed virtual states: online, offline, maintenance.

## Simulation and analytics

| Method | Path | Purpose |
|---|---|---|
| POST | /api/v1/simulation/start | Start telemetry generation |
| POST | /api/v1/simulation/stop | Stop telemetry generation |
| POST | /api/v1/simulation/scenario | Select normal, anomaly_burst or partial_outage |
| GET | /api/v1/telemetry/history?limit=1000 | Rolling telemetry sample history; limit 1–5,000 |
| GET | /api/v1/events?limit=50 | Recent event records; limit 1–500 |
| GET | /api/v1/maintenance/insights?limit=100 | Explainable condition-based maintenance ranking |
| GET | /api/v1/automation/rules | List configured threshold rules |
| POST | /api/v1/automation/rules | Create a threshold rule |

Scenario body:
```json
{ "scenario": "anomaly_burst" }
```

Automation rule body:
```json
{
  "name": "High temperature alert",
  "metric": "temperature",
  "operator": "gt",
  "threshold": 45,
  "action": "raise_alert"
}
```

Supported operators: gt, lt. Supported actions: raise_alert, set_maintenance.

## Realtime

WebSocket: /api/v1/stream

The stream emits an infrastructure.snapshot message with a timestamp, overview object and recent event records. Clients should reconnect with backoff and treat the latest snapshot as the authoritative current overview.

## Integration status

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/messaging/mqtt | MQTT connection and publish/command counters |
| GET | /api/v1/storage/influxdb | Optional InfluxDB sink status |
| GET | /api/v1/storage/sqlite | Optional SQLite snapshot status |

## MQTT topic contract

- Telemetry publish: nexus/v1/telemetry/{device_id}
- Event publish: nexus/v1/events
- Virtual-state command subscribe: nexus/v1/commands/{device_id}

Command payload example:
```json
{ "status": "maintenance" }
```

Only online, offline and maintenance states are accepted. MQTT commands affect virtual device records only. The local Mosquitto profile is bound to localhost and is not a public broker configuration.

## Limits and caveats

- Device fleet capacity is capped at 20,000 in the API process.
- Bulk seeding is capped at 2,000 devices per request.
- Telemetry and event history are bounded in memory.
- SQLite snapshots are optional and require NEXUS_DB_PATH.
- Public Render free storage is ephemeral.
- The API is intentionally public in the deployment template and does not yet provide user accounts or tenant isolation.
