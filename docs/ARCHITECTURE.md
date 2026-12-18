# NEXUS ∞ Architecture

## Core model
The Unified Infrastructure Graph is the product's shared source of truth. In the foundation release, the graph is represented by a device registry with relationship fields. Future increments add typed nodes (sites, zones, gateways, assets, sensors, actuators) and typed edges (located-in, reports-to, controls, depends-on).

## Runtime flow
1. Simulation engine advances virtual device state.
2. Devices emit telemetry records with identity, metric, value, unit and timestamp.
3. Event processing evaluates state changes and configured rules.
4. Analytics consumes time-series observations.
5. API and WebSocket transports expose shared state to the React client.
6. 3D scenes visualize the same graph; they do not maintain a second fake device dataset.

## Deployment profiles
- Local: Docker Compose, Mosquitto, API, frontend and optional InfluxDB/Grafana.
- Public cloud: static frontend and resource-limited API. Large simulations run locally in the browser or on the user's machine. Cloud service limits must be measured and surfaced.

## Safety boundary
This is a software-only simulator. It must not connect to or issue commands to real industrial control systems or physical machinery.
