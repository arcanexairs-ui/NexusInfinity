# NEXUS Simulation Benchmarks

## Automated CI microbenchmark — 2026-12-18

The backend benchmark runner completed on a GitHub-hosted Linux CI runner using 10 simulation ticks per fleet size (CI run 244, 2026-12-18). It measured the in-memory Python simulation core, including telemetry synthesis, bounded history writes, rolling-MAD detector evaluation and rule evaluation.

| Virtual fleet | Telemetry samples emitted | Elapsed tick time | Samples/second | Mean tick | p95 tick |
|---:|---:|---:|---:|---:|---:|
| 100 | 1,000 | 0.0047 s | 210,641 | 0.475 ms | 0.668 ms |
| 1,000 | 9,884 | 0.0472 s | 209,214 | 4.724 ms | 6.144 ms |
| 10,000 | 99,462 | 0.5082 s | 195,706 | 50.822 ms | 61.511 ms |
| 50,000 | 497,463 | 2.6030 s | 191,113 | 260.297 ms | 340.561 ms |

The simulator completed the 50,000-device stretch fleet in the CI microbenchmark. Emitted sample counts are below the device-count × tick-count total because the model can place devices into offline state during the run.

## Interpretation and limitations

- These are measurements of the Python simulation core, not end-to-end MQTT throughput.
- The run did not include network transport, browser rendering, InfluxDB writes, Grafana queries, WebSocket fan-out or HTTP request overhead.
- The CI host is not the user's Windows PC; local performance will differ.
- Ten ticks provide a useful smoke/performance signal but are not a long-duration soak test. CI runners vary in load, so compare multiple runs on the same host before drawing performance conclusions.
- A sustained 50,000-device deployment still requires memory profiling, soak testing, queue/backpressure analysis, broker testing and multi-client load tests.
- Do not interpret this table as a guaranteed production capacity or as a comparison against physical IoT systems.

## Reproduce locally

From the backend directory:

```powershell
python scripts/benchmark.py --device-counts 100 1000 5000 10000 20000 50000 --ticks 10
```

The script reports telemetry samples/second, mean tick duration and nearest-rank p95 tick duration. Record CPU, RAM, OS, Python version and process configuration when comparing runs.
