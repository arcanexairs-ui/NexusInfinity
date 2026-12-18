from app.analytics.anomaly import RollingMADDetector


def test_rolling_mad_detector_rejects_stable_readings_and_flags_outlier():
    detector = RollingMADDetector(window_size=40, min_samples=12, threshold=4.5)
    normal_results = [
        detector.observe("NX-TEST", "temperature", 22.0, baseline=22.0, amplitude=8.0)
        for _ in range(30)
    ]
    assert not any(result["is_anomaly"] for result in normal_results)

    outlier = detector.observe("NX-TEST", "temperature", 54.0, baseline=22.0, amplitude=8.0)
    assert outlier["is_anomaly"] is True
    assert outlier["method"] == "rolling_median_absolute_deviation"
    assert outlier["samples_used"] == 30


def test_detector_windows_are_isolated_by_device_and_metric():
    detector = RollingMADDetector()
    for _ in range(20):
        detector.observe("NX-A", "temperature", 22.0, baseline=22.0, amplitude=8.0)
    other_device = detector.observe("NX-B", "temperature", 54.0, baseline=22.0, amplitude=8.0)
    assert other_device["is_anomaly"] is False
