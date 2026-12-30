"""Walk-forward evaluation utilities; model forecasts are never trading signals."""
from __future__ import annotations

from pathlib import Path
from typing import Iterable

import numpy as np

from .data import Candle, sha256_file

BPS = 10_000.0
MODEL_ID = "google/timesfm-2.5-200m-pytorch"
MODEL_REVISION = "1d952420fba87f3c6dee4f240de0f1a0fbc790e3"
MODEL_WEIGHTS_SHA256 = "2f776efe6245e42b24bc4153ffdf61810140210e4bd3b01fb21f7aa779ab6ce8"


def make_origins(n: int, split_index: int, horizon: int, stride: int | None = None) -> list[int]:
    stride = stride or horizon
    if horizon <= 0 or stride <= 0:
        raise ValueError("horizon and stride must be positive")
    # Keep the five-minute post-split phase used by the archived baseline.
    return list(range(max(split_index + 5, 5), n - horizon, stride))


def log_return_bps(forecast_log_price: float, current_log_price: float) -> float:
    return (forecast_log_price - current_log_price) * BPS


def error_metrics(predicted: Iterable[float], actual: Iterable[float]) -> dict[str, float | int]:
    pred = np.asarray(list(predicted), dtype=np.float64)
    truth = np.asarray(list(actual), dtype=np.float64)
    if pred.shape != truth.shape or pred.size == 0:
        raise ValueError("Predictions and actuals must be non-empty and same length")
    error = pred - truth
    return {
        "samples": int(error.size),
        "mae_bps": float(np.mean(np.abs(error))),
        "rmse_bps": float(np.sqrt(np.mean(np.square(error)))),
        "bias_bps": float(np.mean(error)),
    }


def naive_forecasts(log_prices: np.ndarray, origin: int, horizon: int) -> tuple[float, float]:
    current = float(log_prices[origin])
    last_value = current
    drift_5m = current + (current - float(log_prices[origin - 5])) * (horizon / 5.0)
    return last_value, drift_5m


def evaluate_forecast_arrays(
    candles: list[Candle],
    point_by_origin: dict[int, float],
    quantiles_by_origin: dict[int, np.ndarray],
    horizon: int,
    split_index: int,
) -> dict:
    log_prices = np.log(np.asarray([c.close for c in candles], dtype=np.float64))
    origins = sorted(point_by_origin)
    if not origins:
        raise ValueError("No model forecast origins supplied")
    model_pred, actual, naive, drift = [], [], [], []
    lower_misses, upper_misses, interval_covered, interval_width = [], [], [], []
    samples = []
    for origin in origins:
        current = float(log_prices[origin])
        target = float(log_prices[origin + horizon])
        model_pred.append(log_return_bps(point_by_origin[origin], current))
        actual.append(log_return_bps(target, current))
        last, trend = naive_forecasts(log_prices, origin, horizon)
        naive.append(log_return_bps(last, current))
        drift.append(log_return_bps(trend, current))
        q = quantiles_by_origin.get(origin)
        sample = {
            "origin_index": origin,
            "origin_time_ms": candles[origin].open_time,
            "target_time_ms": candles[origin + horizon].open_time,
            "predicted_return_bps": model_pred[-1],
            "actual_return_bps": actual[-1],
            "last_value_return_bps": naive[-1],
            "five_minute_drift_return_bps": drift[-1],
        }
        if q is not None:
            # TimesFM 2.5 output index 0 is the point head; q10 and q90 are indices 1 and 9.
            lower_misses.append(float(target < q[1]))
            upper_misses.append(float(target > q[9]))
            interval_covered.append(float(q[1] <= target <= q[9]))
            interval_width.append(float((q[9] - q[1]) * BPS))
            sample["q10_return_bps"] = log_return_bps(float(q[1]), current)
            sample["q90_return_bps"] = log_return_bps(float(q[9]), current)
        samples.append(sample)
    result = {
        "horizon_minutes": horizon,
        "split_index": split_index,
        "first_origin_index": origins[0],
        "last_origin_index": origins[-1],
        "stride_minutes": horizon,
        "first_origin_after_split_minutes": 5,
        "model": error_metrics(model_pred, actual),
        "last_value_baseline": error_metrics(naive, actual),
        "five_minute_drift_baseline": error_metrics(drift, actual),
        "forecast_samples": samples,
    }
    if lower_misses:
        result["quantile_diagnostics"] = {
            "q10_lower_miss_rate": float(np.mean(lower_misses)),
            "q90_upper_miss_rate": float(np.mean(upper_misses)),
            "q10_q90_interval_coverage": float(np.mean(interval_covered)),
            "mean_interval_width_bps": float(np.mean(interval_width)),
            "note": "Coverage is empirical on this holdout; no calibration is implied.",
        }
    return result


def run_timesfm(
    candles: list[Candle],
    *,
    context_length: int = 1024,
    batch_size: int = 32,
    max_origins: int | None = None,
) -> dict:
    try:
        import timesfm
        from huggingface_hub import hf_hub_download
    except ImportError as exc:
        raise RuntimeError("Install research/timesfm25/requirements.txt to run TimesFM inference") from exc

    weights_path = Path(hf_hub_download(
        repo_id=MODEL_ID, filename="model.safetensors", revision=MODEL_REVISION
    ))
    actual_weights_sha256 = sha256_file(weights_path)
    if actual_weights_sha256 != MODEL_WEIGHTS_SHA256:
        raise ValueError(f"TimesFM checkpoint SHA-256 mismatch: {actual_weights_sha256}")

    import torch
    torch.set_num_threads(min(batch_size, 4))
    prices = np.log(np.asarray([c.close for c in candles], dtype=np.float32))
    split_index = int(len(prices) * 0.8)
    model = timesfm.TimesFM_2p5_200M_torch.from_pretrained(
        MODEL_ID, revision=MODEL_REVISION, torch_compile=False
    )
    model.compile(timesfm.ForecastConfig(
        max_context=context_length,
        max_horizon=128,
        normalize_inputs=True,
        per_core_batch_size=batch_size,
    ))

    outputs = {}
    for horizon in (5, 10):
        origins = make_origins(len(prices), split_index, horizon)
        if max_origins is not None:
            origins = origins[:max_origins]
        points: dict[int, float] = {}
        quantiles: dict[int, np.ndarray] = {}
        for start in range(0, len(origins), batch_size):
            batch_origins = origins[start:start + batch_size]
            contexts = [
                prices[max(0, origin - context_length + 1):origin + 1].tolist()
                for origin in batch_origins
            ]
            point, quantile = model.forecast(horizon=horizon, inputs=contexts)
            point = np.asarray(point)
            quantile = np.asarray(quantile)
            for i, origin in enumerate(batch_origins):
                points[origin] = float(point[i, horizon - 1])
                quantiles[origin] = quantile[i, horizon - 1, :].astype(float)
        outputs[str(horizon)] = evaluate_forecast_arrays(
            candles, points, quantiles, horizon, split_index
        )
    return outputs
