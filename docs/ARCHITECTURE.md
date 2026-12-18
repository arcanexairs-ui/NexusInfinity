# NEXUS ∞ Architecture

## Core model
The Unified Infrastructure Graph is the shared source of truth. The current graph contains virtual device nodes and typed `connected-to` edges. Device state, location, class and telemetry are held in one registry and projected through the graph API.

## Runtime flow
1. Simulation engine advances virtual device state.
2. Devices emit telemetry records with identity, metric, value, unit, timestamp and quality.
3. Bounded in-memory history stores recent samples for exploration and tests.
4. Event processing evaluates automation rules, robust rolling-MAD anomaly detection and condition-based maintenance risk indicators.
5. FastAPI and WebSocket transports expose the same state to React workspaces.
6. React Three Fiber renders graph nodes and edges from the graph API; node selection is interactive.
7. Optional MQTT bridge publishes simulated telemetry and events to a local broker; Node-RED can subscribe to the documented topics for visual flow composition.

## MQTT topic contract
- `nexus/v1/telemetry/{device_id}`: one JSON telemetry record per simulated sample.
- `nexus/v1/events`: JSON event envelope for device, graph, anomaly, simulation and automation events.
- `nexus/v1/commands/{device_id}`: subscribed command topic accepting JSON `{"status": "online|offline|maintenance"}`. Commands update only the virtual device registry; physical device control is not supported.
- QoS 0, non-retained messages are used for high-volume simulation samples.
- MQTT is optional. Set `MQTT_HOST` and `MQTT_PORT`; the bridge remains disabled when no host is configured.
- The included Mosquitto configuration is for local development only. Do not expose anonymous MQTT listeners to the public internet.

## Scenario semantics
- `normal`: normal periodic telemetry with a low-probability synthetic anomaly rate.
- `anomaly_burst`: deliberately increases injected anomaly frequency for testing detection and automation workflows.
- `partial_outage`: introduces simulated device availability loss and recovery.
- `inject-anomaly`: operator-triggered synthetic outlier for a single virtual device.
- `maintenance`: simulated administrative state, not a physical machine command.

## Resource and safety boundaries
- The API caps the in-memory fleet at 20,000 devices and limits bulk seeding to 2,000 per request.
- SQLite snapshot persistence is optional and configured by `NEXUS_DB_PATH`; the Docker stack stores snapshots in a named volume. The public Render free filesystem is ephemeral.
- This is a software-only simulator. It must not connect to or issue commands to real industrial control systems or physical machinery.
- Public free-tier deployments are resource-constrained; large benchmarks should run locally and report measured results rather than inferred capacity.

## External platform boundary
NEXUS implements its own virtual-device registry and digital-twin interface, so ThingsBoard Community Edition is not bundled into the default Compose stack. The documented MQTT telemetry and event topics can serve as integration points for an external ThingsBoard deployment, but a first-class ThingsBoard adapter and dashboard export are not yet implemented. This keeps the free local stack lighter and avoids running two competing device registries.
