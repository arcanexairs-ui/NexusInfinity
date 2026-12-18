from __future__ import annotations

from collections import defaultdict, deque
from statistics import median
from typing import Any


class RollingMADDetector:
    """Per-device robust outlier detector using median absolute deviation."""

    def __init__(self, window_size: int = 60, min_samples: int = 12, threshold: float = 4.5) -> None:
        self.window_size = window_size
        self.min_samples = min_samples
        self.threshold = threshold
        self._windows: dict[tuple[str, str], deque[float]] = defaultdict(lambda: deque(maxlen=window_size))

    def observe(self, device_id: str, metric: str, value: float, baseline: float, amplitude: float) -> dict[str, Any]:
        window = self._windows[(device_id, metric)]
        if len(window) >= self.min_samples:
            center = median(window)
            deviations = [abs(sample - center) for sample in window]
            mad = median(deviations)
            robust_sigma = 1.4826 * mad
            floor = max(abs(amplitude) * 0.12, abs(baseline) * 0.002, 1e-6)
            scale = max(robust_sigma, floor)
            score = abs(value - center) / scale
            deviation_floor = max(abs(amplitude) * 1.2, self.threshold * scale)
            is_anomaly = abs(value - center) > deviation_floor
        else:
            center = baseline
            scale = max(abs(amplitude) * 0.12, 1e-6)
            score = abs(value - center) / scale
            is_anomaly = False
        window.append(float(value))
        return {
            "is_anomaly": is_anomaly,
            "score": round(score, 3),
            "center": round(center, 4),
            "scale": round(scale, 4),
            "samples_used": len(window) - 1,
            "method": "rolling_median_absolute_deviation",
        }

    def reset(self, device_id: str | None = None) -> None:
        if device_id is None:
            self._windows.clear()
            return
        for key in [key for key in self._windows if key[0] == device_id]:
            self._windows.pop(key, None)
