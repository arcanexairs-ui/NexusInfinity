# Implementation Roadmap

## Delivered foundation
- [x] Public repository and architecture documentation
- [x] React + TypeScript + Vite frontend foundation
- [x] Oxanium visual system and 25-workspace navigation shell
- [x] FastAPI backend and health/overview/device APIs
- [x] Shared virtual-device registry and telemetry loop
- [x] Device relationship graph API
- [x] WebSocket infrastructure snapshots
- [x] Interactive 3D graph nodes and relationship edges
- [x] Device Registry workspace: register and inspect virtual devices
- [x] Network Studio workspace: create directed device relationships
- [x] Telemetry Engine workspace: inspect retained sample history
- [x] Anomaly Lab: inject synthetic outliers and inspect event stream
- [x] Automation Studio: create threshold rules and execute virtual actions
- [x] Dataset Generator: download synthetic CSV telemetry datasets
- [x] Performance Lab: client-side numeric microbenchmark
- [x] Scenario profiles: normal, anomaly burst and partial outage
- [x] Per-device state controls and anomaly injection
- [x] Optional MQTT telemetry/event publisher
- [x] Optional InfluxDB time-series writer and Grafana datasource provisioning
- [x] Local Docker Compose profiles for messaging and observability
- [x] Fleet request caps and bounded in-memory telemetry/event buffers
- [x] GitHub Actions backend/frontend CI workflow
- [x] API tests for registry, graph, scenarios, automation and limits

## Remaining engineering work
- [ ] Verify latest CI run after current integration changes
- [ ] Local Windows Docker/MQTT/InfluxDB end-to-end validation
- [ ] Persistent database-backed device graph and experiment storage
- [ ] MQTT subscriber/consumer and validated topic schema
- [ ] Durable time-series retention and query aggregation
- [ ] Statistical anomaly models (rolling z-score, EWMA, Isolation Forest) with evaluation
- [ ] Predictive maintenance features and explainability
- [ ] Scenario timelines, deterministic seeds and replay
- [ ] Typed site/zone/gateway/asset graph nodes and richer edge semantics
- [ ] Domain-specific industrial, city, energy, agriculture and water digital twins
- [ ] Dedicated workflows for every remaining workspace
- [ ] WebGL performance optimization, accessibility and mobile 3D fallbacks
- [ ] Load generator and measured 100–50,000 device benchmarks
- [ ] Integration, browser E2E, security and abuse-resistance tests
- [ ] Public free-tier deployment with visible service limits
