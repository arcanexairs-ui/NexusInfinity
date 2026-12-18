# Implementation Roadmap

## Delivered foundation and active modules
- [x] Public repository and architecture documentation
- [x] React + TypeScript + Vite frontend foundation
- [x] Oxanium visual system and 25-workspace navigation shell
- [x] FastAPI backend and health/overview/device APIs
- [x] Shared virtual-device registry and telemetry simulation loop
- [x] Device relationship graph API and WebSocket snapshots
- [x] Interactive 3D graph nodes and relationship edges
- [x] Interactive 3D Industrial Twin factory floor with selectable virtual assets
- [x] Interactive 3D Smart City environment with selectable building/sensor assets
- [x] Device Registry workspace: create and inspect virtual devices
- [x] Network Studio workspace: create directed device relationships
- [x] Telemetry Engine workspace: inspect rolling telemetry history and signal trace
- [x] Anomaly Lab: inject synthetic outliers and inspect event stream
- [x] Rolling median absolute deviation anomaly detector with per-device windows
- [x] Automation Studio: threshold rules and virtual actions
- [x] Dataset Generator: download synthetic CSV telemetry datasets
- [x] Performance Lab: browser microbenchmark and reproducible backend CLI benchmark
- [x] Scenario profiles: normal, anomaly burst and partial outage
- [x] Per-device state controls and anomaly injection
- [x] Optional MQTT telemetry/event publisher
- [x] Optional InfluxDB time-series writer and Grafana datasource provisioning
- [x] Optional SQLite snapshot persistence with periodic save and graceful-shutdown save
- [x] Local Docker Compose stack: frontend, API, MQTT and SQLite volume
- [x] Optional InfluxDB/Grafana observability Compose profile
- [x] Public deployment templates for Vercel frontend and Render API
- [x] Fleet request caps and bounded telemetry/event buffers
- [x] GitHub Actions backend/frontend CI workflow and benchmark smoke test
- [x] API and unit tests for registry, graph, scenarios, automation, limits, anomaly detection and storage

## Remaining engineering work
- [ ] Verify latest CI run after current 3D and persistence changes
- [ ] Local Windows Docker/MQTT/InfluxDB end-to-end validation
- [ ] Validate Grafana dashboards with live InfluxDB data
- [ ] MQTT subscriber/consumer, command schema and reconnect integration tests
- [ ] Durable relational graph model and experiment/session storage
- [ ] InfluxDB query API and retention/downsampling policies
- [ ] Anomaly model comparison (EWMA, Isolation Forest) with labelled evaluation data
- [ ] Predictive maintenance features and explainability
- [ ] Scenario timelines, deterministic seeds and replay
- [ ] Typed site/zone/gateway/asset graph nodes and richer edge semantics
- [ ] Domain-specific Energy Grid, Agriculture, Water Systems, Transport and Smart Building 3D twins
- [ ] Dedicated functional workflows for all remaining workspaces
- [ ] WebGL instancing, LOD, frustum culling and measured 10k+ node rendering
- [ ] Accessibility, responsive/mobile 3D fallbacks and browser E2E tests
- [ ] Load test reports at 100, 1k, 5k, 10k, 20k and 50k virtual devices
- [ ] Production security, abuse controls, observability and public deployment verification
