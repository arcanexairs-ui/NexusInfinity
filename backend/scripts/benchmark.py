from __future__ import annotations

import argparse
import json
import math
import random
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.simulation.engine import SimulationEngine


def benchmark(device_count: int, ticks: int) -> dict[str, float | int]:
    engine = SimulationEngine()
    engine.devices.clear()
    engine.events.clear()
    engine.history.clear()
    engine.max_devices = max(engine.max_devices, device_count)
    remaining = device_count
    while remaining:
        batch = min(2000, remaining)
        engine.seed_devices(batch)
        remaining -= batch

    durations: list[float] = []
    emitted = 0
    for _ in range(ticks):
        started = time.perf_counter()
        emitted += engine.tick()
        durations.append(time.perf_counter() - started)

    total_seconds = sum(durations)
    ordered = sorted(durations)
    p95_index = min(len(ordered) - 1, max(0, math.ceil(len(ordered) * 0.95) - 1))
    return {
        "devices": device_count,
        "ticks": ticks,
        "telemetry_samples": emitted,
        "elapsed_seconds": round(total_seconds, 4),
        "samples_per_second": round(emitted / total_seconds, 2) if total_seconds else 0,
        "tick_mean_ms": round(statistics.mean(durations) * 1000, 3),
        "tick_p95_ms": round(ordered[p95_index] * 1000, 3),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Measure local NEXUS virtual telemetry simulation throughput.")
    parser.add_argument("--device-counts", nargs="+", type=int, default=[100, 1000, 5000, 10000])
    parser.add_argument("--ticks", type=int, default=10)
    args = parser.parse_args()
    if args.ticks < 1 or args.ticks > 100:
        parser.error("--ticks must be between 1 and 100")
    if any(count < 1 or count > 50000 for count in args.device_counts):
        parser.error("each device count must be between 1 and 50000")
    random.seed(42)
    results = [benchmark(count, args.ticks) for count in args.device_counts]
    print(json.dumps({"benchmark": "nexus_local_simulation", "results": results}, indent=2))


if __name__ == "__main__":
    main()
