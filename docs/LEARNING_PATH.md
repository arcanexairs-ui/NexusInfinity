# NEXUS Learning Path: Beginner → Expert

NEXUS is intended to be both a simulator and an engineering laboratory. Each level builds on the same shared device registry, telemetry pipeline and infrastructure graph.

## Level 0 — Understand the digital infrastructure
Goal: understand the model before changing it.
1. Open Command Nexus and identify the four system metrics.
2. Open Universe Explorer and orbit the graph.
3. Select a node and identify its device class, state and location.
4. Open Device Registry and compare the registry with the graph.

Concepts: device identity, telemetry, device state, graph node, graph edge, digital twin.

## Level 1 — Build a virtual sensor fleet
Goal: create and manage devices.
1. Open Device Registry.
2. Register temperature, humidity, vibration, pressure and energy sensors.
3. Assign locations such as PLANT-A, GRID-02 or LAB-01.
4. Generate a starter fleet from Command Nexus or Infrastructure Simulator.
5. Change a device between online and maintenance.

Concepts: sensor classes, metadata, state transitions, asset inventory.

## Level 2 — Explore telemetry and MQTT
Goal: understand the data path.
1. Start the simulation.
2. Open Telemetry Engine and inspect the signal trace.
3. Run Mosquitto through Docker Compose.
4. Inspect the MQTT bridge status in System Observatory.
5. Start Node-RED and import the supplied NEXUS flow.
6. Subscribe to the NEXUS telemetry wildcard and event topics.

Concepts: publish/subscribe, topics, message envelopes, QoS, stream processing.

## Level 3 — Model network topology
Goal: connect virtual assets.
1. Open Network Studio.
2. Select source and target nodes.
3. Create directed graph edges.
4. Return to Universe Explorer and inspect the spatial topology.
5. Observe how graph state changes appear in the shared graph.

Concepts: topology, directed relationships, network observability.

## Level 4 — Detect anomalies and automate responses
Goal: create a closed-loop virtual operations workflow.
1. Warm up the simulation so the rolling detector has enough samples.
2. Open Anomaly Lab and inject a synthetic outlier.
3. Inspect the event stream and detection metadata.
4. Open Automation Studio and create a threshold rule.
5. Test the rule with another synthetic outlier.
6. Inspect the device state and Predictive Maintenance risk ranking.

Concepts: robust statistics, median absolute deviation, thresholds, event-driven automation, condition-based maintenance.

## Level 5 — Explore domain digital twins
Goal: understand how a common telemetry model can serve different environments.
- Industrial Twin: factory equipment and sensor placement.
- Smart City: buildings and district assets.
- Smart Buildings: multi-floor building services.
- Energy Grid: virtual distribution assets.
- Water Systems: reservoirs and flow/pressure sensors.
- Agriculture: field plots and irrigation sensor placement.
- Transportation: fleet and roadside assets.

The current 3D scenes visualize shared virtual devices and topology. They are not yet calibrated physical models of HVAC, electrical load flow, hydraulic equations, crop growth or traffic dynamics.

## Level 6 — Add observability and persistence
Goal: inspect data beyond the application UI.
1. Start the observability Compose profile.
2. Verify telemetry is written to InfluxDB.
3. Open Grafana and configure or build dashboards against the NEXUS datasource.
4. Inspect SQLite snapshot persistence.
5. Compare process restart behavior with and without the NEXUS_DB_PATH setting.

Concepts: time-series databases, retention, dashboards, snapshots, state recovery.

## Level 7 — Benchmark and extend
Goal: evaluate the simulator as an engineering system.
1. Run the backend benchmark at 100, 1k, 5k, 10k, 20k and 50k devices.
2. Record OS, CPU, RAM, Python version and tick count.
3. Compare throughput and p95 tick latency.
4. Profile memory, MQTT queue pressure and database write throughput.
5. Add a new sensor class with a documented metric, unit, baseline and amplitude.
6. Add a detector or automation rule and tests.
7. Add a new domain workspace that consumes the shared graph rather than creating a duplicate dataset.

Concepts: performance engineering, statistical evaluation, backpressure, reproducibility, system architecture.

Additional workspaces:
- Edge Computing: aggregate device telemetry by virtual site gateway and compare mean/min/max policies.
- Environmental Lab: inspect metric distributions, means, ranges and standard deviations.
- Data Science Lab: derive per-device feature rows from the retained telemetry window.
- Reliability Lab: inspect loaded-fleet availability and the lowest health-score assets.
- Security Observatory: inspect MQTT command-channel status and the operational audit stream.
- Digital Twin Studio: select a live asset and change its virtual operating state.

## Engineering discipline
- Synthetic readings must be labelled as synthetic.
- Benchmarks must report actual measurements and the exact scope of what was measured.
- A visualization must not imply that unimplemented physical equations are being simulated.
- Public cloud instances are not suitable for high-volume load testing without explicit capacity measurements.
- Never connect the public simulator to real industrial control systems or physical machinery.
