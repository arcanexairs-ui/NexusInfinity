from __future__ import annotations

import math
from typing import Any


class DomainPhysicsSimulator:
    """Reduced-order, bounded digital-twin models; values are synthetic, not control-grade."""

    def __init__(self) -> None:
        self.state: dict[str, dict[str, float]] = {}
        self.last_time: dict[str, float] = {}

    def step(self, device: dict[str, Any], timestamp: float, scenario: str = "normal") -> float:
        device_id = device["device_id"]
        kind = device["device_type"]
        location = device.get("location", "LAB-01")
        dt = min(5.0, max(0.05, timestamp - self.last_time.get(device_id, timestamp - 1.0)))
        self.last_time[device_id] = timestamp
        state = self.state.setdefault(device_id, self._initial_state(device, timestamp))
        phase = timestamp / 3600.0 * 2 * math.pi
        solar = max(0.0, math.sin(phase - math.pi / 2))
        occupancy = 0.55 + 0.35 * math.sin(timestamp / 900.0 + self._phase(location))
        outdoor = 27.0 + 6.0 * math.sin(timestamp / 21600.0 + self._phase(location))
        if kind == "temperature_sensor":
            target = outdoor + (2.0 if "BUILD" in location else 0.0) + 1.8 * occupancy
            state["temperature"] += (target - state["temperature"]) * min(1.0, dt / 180.0)
            value = state["temperature"]
        elif kind == "humidity_sensor":
            if "AGRI" in location:
                evap = 0.018 + 0.025 * solar
                state["soil_moisture"] = min(0.75, max(0.12, state["soil_moisture"] - evap * dt / 3600.0 + (0.035 if scenario == "anomaly_burst" else 0.0)))
                value = 35.0 + state["soil_moisture"] * 55.0 + 8.0 * (1.0 - solar)
            else:
                target = 42.0 + 18.0 * (1.0 - solar) + 8.0 * (1.0 - occupancy)
                state["humidity"] += (target - state["humidity"]) * min(1.0, dt / 240.0)
                value = state["humidity"]
        elif kind == "pressure_sensor":
            # A simplified hydraulic head model: demand lowers pressure; pump recovery restores it.
            demand = 0.35 + 0.35 * occupancy
            pump = 0.78 + 0.08 * math.sin(timestamp / 75.0)
            target = 101.3 + 9.0 * (pump - demand)
            state["pressure"] += (target - state["pressure"]) * min(1.0, dt / 12.0)
            value = state["pressure"]
        elif kind == "vibration_sensor":
            # Rotating machinery vibration rises with load and accumulated wear.
            load = 0.35 + 0.55 * occupancy
            state["wear"] = min(1.0, state["wear"] + dt * 0.000002)
            value = 1.0 + 2.2 * load + 4.0 * state["wear"] + 0.35 * math.sin(timestamp / 3.0)
        elif kind == "energy_meter":
            # Diurnal demand plus HVAC cooling load and a small baseload.
            cooling = max(0.0, outdoor - 24.0) * (0.35 + 0.4 * occupancy)
            value = 3.0 + 11.0 * occupancy + 0.9 * cooling + 2.5 * solar
        elif kind == "flow_sensor":
            # Pump curve approximation: flow follows available head and falls under high demand.
            head = 1.0 + 0.12 * math.sin(timestamp / 40.0)
            demand = 0.65 + 0.25 * occupancy
            value = max(2.0, 52.0 * head * (1.0 - 0.38 * demand))
        elif kind == "air_quality_sensor":
            # Pollutant accumulation is offset by ventilation; occupancy increases the source term.
            ventilation = 0.45 + 0.35 * (1.0 - occupancy)
            source = 0.18 + 0.55 * occupancy
            state["pollutant"] += (source - ventilation * state["pollutant"] * 0.025) * dt / 30.0
            state["pollutant"] = min(180.0, max(8.0, state["pollutant"]))
            value = state["pollutant"]
        else:
            value = float(device.get("telemetry", {}).get("value", 0.0))
        return max(0.0, min(1000.0, value))

    @staticmethod
    def _phase(location: str) -> float:
        return sum(ord(char) for char in location) % 31 / 31.0 * 2 * math.pi

    @staticmethod
    def _initial_state(device: dict[str, Any], timestamp: float) -> dict[str, float]:
        baseline = float(device.get("telemetry_meta", {}).get("baseline", 22.0))
        return {
            "temperature": baseline,
            "humidity": baseline,
            "pressure": baseline,
            "soil_moisture": 0.48,
            "wear": 0.08,
            "pollutant": baseline,
        }

    def model_catalog(self) -> list[dict[str, str]]:
        return [
            {"domain": "Smart Buildings", "model": "first-order thermal RC and occupancy load", "signals": "temperature, humidity, HVAC energy"},
            {"domain": "Energy Grid", "model": "diurnal generation and demand balance", "signals": "power demand and solar contribution"},
            {"domain": "Water Systems", "model": "pump head / hydraulic demand approximation", "signals": "pressure and volumetric flow"},
            {"domain": "Agriculture", "model": "soil-water balance and evapotranspiration", "signals": "soil moisture proxy and humidity"},
            {"domain": "Industrial Twin", "model": "rotating equipment load and wear accumulation", "signals": "vibration"},
            {"domain": "Environmental Lab", "model": "pollutant source / ventilation balance", "signals": "air quality index proxy"},
            {"domain": "Transportation", "model": "occupancy-driven demand proxy", "signals": "shared load and flow signals"},
        ]
