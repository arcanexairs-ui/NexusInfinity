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
        phase = timestamp / 86400.0 * 2 * math.pi
        solar = max(0.0, math.sin(phase - math.pi / 2))
        occupancy = 0.55 + 0.35 * max(0.0, math.sin(phase - (2 * math.pi * 7 / 24)))
        outdoor = 24.5 + 4.5 * math.sin(phase - math.pi / 2 + self._phase(location))
        if kind == "temperature_sensor":
            target = outdoor + (2.0 if "BUILD" in location else 0.0) + 1.8 * occupancy
            state["temperature"] += (target - state["temperature"]) * min(1.0, dt / 180.0)
            value = state["temperature"]
        elif kind == "humidity_sensor":
            if "AGRI" in location:
                evap = 0.018 + 0.025 * solar
                state["soil_moisture"] = min(0.75, max(0.12, state["soil_moisture"] - evap * dt / 3600.0 + (0.00002 * dt if scenario == "anomaly_burst" else 0.0)))
                value = 35.0 + state["soil_moisture"] * 55.0 + 8.0 * (1.0 - solar)
            else:
                target = 42.0 + 18.0 * (1.0 - solar) + 8.0 * (1.0 - occupancy)
                state["humidity"] += (target - state["humidity"]) * min(1.0, dt / 240.0)
                value = state["humidity"]
        elif kind == "soil_moisture_sensor":
            evapotranspiration = 0.018 + 0.025 * solar
            irrigation = 0.00002 if scenario == "anomaly_burst" else 0.0
            state["soil_moisture"] = min(0.75, max(0.12, state["soil_moisture"] - evapotranspiration * dt / 3600.0 + irrigation * dt))
            value = state["soil_moisture"] * 100.0
        elif kind == "occupancy_sensor":
            daily_occupancy = 0.5 + 0.42 * math.sin(phase - math.pi / 2)
            target = min(98.0, max(3.0, 8.0 + 82.0 * max(0.0, daily_occupancy)))
            state["occupancy"] += (target - state["occupancy"]) * min(1.0, dt / 120.0)
            value = state["occupancy"]
        elif kind == "traffic_sensor":
            hour = (timestamp % 86400.0) / 3600.0
            morning_peak = math.exp(-((hour - 8.0) / 2.1) ** 2)
            evening_peak = math.exp(-((hour - 17.5) / 2.7) ** 2)
            target_density = 8.0 + 24.0 * morning_peak + 27.0 * evening_peak
            state["traffic_density"] += (target_density - state["traffic_density"]) * min(1.0, dt / 180.0)
            density = min(139.0, max(0.0, state["traffic_density"]))
            speed_kmh = 60.0 * (1.0 - density / 140.0)
            value = density * speed_kmh * 2.0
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
        return max(0.0, min(5000.0 if kind == "traffic_sensor" else 1000.0, value))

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
            "occupancy": baseline,
            "traffic_density": 12.0,
        }

    def model_catalog(self) -> list[dict[str, str]]:
        return [
            {"domain": "Smart Buildings", "model": "first-order thermal RC, occupancy schedule and HVAC demand coupling", "signals": "temperature, humidity, occupancy and power"},
            {"domain": "Energy Grid", "model": "diurnal generation and demand balance", "signals": "power demand and solar contribution"},
            {"domain": "Water Systems", "model": "pump head / hydraulic demand approximation", "signals": "pressure and volumetric flow"},
            {"domain": "Agriculture", "model": "soil-water balance, evapotranspiration and synthetic irrigation response", "signals": "soil moisture and humidity"},
            {"domain": "Industrial Twin", "model": "rotating equipment load and wear accumulation", "signals": "vibration"},
            {"domain": "Environmental Lab", "model": "pollutant source / ventilation balance", "signals": "air quality index proxy"},
            {"domain": "Transportation", "model": "Greenshields speed-density-flow fundamental diagram with rush-hour demand", "signals": "vehicle flow (veh/h), traffic density and speed"},
        ]
