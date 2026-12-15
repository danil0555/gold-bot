"""Read-only comparison of closed BingX REST and provider-WebSocket candles.

This module never merges or repairs candle sources. It reports overlap,
coverage gaps and OHLCV divergence so the caller can decide whether a WS
window is trustworthy enough for a later shadow-only experiment.
"""
from __future__ import annotations

from math import isfinite
from statistics import mean
from typing import Any, Iterable, Mapping


def _number(row: Mapping[str, Any], *keys: str) -> float | None:
    for key in keys:
        if key in row:
            try:
                value = float(row[key])
            except (TypeError, ValueError, OverflowError):
                return None
            return value if isfinite(value) else None
    return None


def _closed_candle_map(
    rows: Iterable[Mapping[str, Any]],
    now_ms: int,
    close_grace_ms: int,
) -> tuple[dict[int, dict[str, float]], dict[str, int]]:
    candles: dict[int, dict[str, float]] = {}
    counts = {"input": 0, "not_closed": 0, "invalid": 0, "duplicates": 0}
    cutoff = int(now_ms) - int(close_grace_ms)
    for row in rows:
        counts["input"] += 1
        if not isinstance(row, Mapping):
            counts["invalid"] += 1
            continue
        open_time = _number(row, "open_time", "open_time_ms")
        close_time = _number(row, "close_time", "close_time_ms")
        if open_time is None or close_time is None:
            counts["invalid"] += 1
            continue
        open_ms = int(open_time)
        if open_ms <= 0 or close_time <= open_ms:
            counts["invalid"] += 1
            continue
        if close_time >= cutoff:
            counts["not_closed"] += 1
            continue
        values = {
            "open": _number(row, "open"),
            "high": _number(row, "high"),
            "low": _number(row, "low"),
            "close": _number(row, "close"),
            "volume": _number(row, "volume"),
        }
        if any(value is None for value in values.values()):
            counts["invalid"] += 1
            continue
        candle = {key: float(value) for key, value in values.items() if value is not None}
        if (
            min(candle["open"], candle["high"], candle["low"], candle["close"]) <= 0
            or candle["volume"] < 0
            or candle["high"] < max(candle["open"], candle["close"], candle["low"])
            or candle["low"] > min(candle["open"], candle["close"], candle["high"])
        ):
            counts["invalid"] += 1
            continue
        if open_ms in candles:
            counts["duplicates"] += 1
        candles[open_ms] = candle
    return candles, counts


def reconcile_closed_candles(
    rest_rows: Iterable[Mapping[str, Any]],
    ws_rows: Iterable[Mapping[str, Any]],
    *,
    now_ms: int,
    close_grace_ms: int = 2_000,
    price_tolerance_bps: float = 1.0,
    volume_tolerance_pct: float = 5.0,
) -> dict[str, Any]:
    """Compare already-observed closed candles; never fill or blend either source."""
    if now_ms <= 0 or close_grace_ms < 0:
        raise ValueError("now_ms must be positive and close_grace_ms non-negative")
    if price_tolerance_bps < 0 or volume_tolerance_pct < 0:
        raise ValueError("comparison tolerances must be non-negative")

    rest, rest_counts = _closed_candle_map(rest_rows, now_ms, close_grace_ms)
    ws, ws_counts = _closed_candle_map(ws_rows, now_ms, close_grace_ms)
    rest_times, ws_times = set(rest), set(ws)
    overlap = sorted(rest_times & ws_times)
    missing_in_ws = sorted(rest_times - ws_times)
    missing_in_rest = sorted(ws_times - rest_times)

    price_diffs: list[float] = []
    volume_diffs: list[float] = []
    price_mismatches = 0
    volume_mismatches = 0
    for timestamp in overlap:
        rest_candle, ws_candle = rest[timestamp], ws[timestamp]
        row_price_diffs = [
            abs(ws_candle[field] - rest_candle[field]) / rest_candle[field] * 10_000
            for field in ("open", "high", "low", "close")
        ]
        price_diffs.extend(row_price_diffs)
        if max(row_price_diffs) > price_tolerance_bps:
            price_mismatches += 1

        rest_volume, ws_volume = rest_candle["volume"], ws_candle["volume"]
        volume_diff = (
            abs(ws_volume - rest_volume) / rest_volume * 100
            if rest_volume > 0 else (0.0 if ws_volume == 0 else 100.0)
        )
        volume_diffs.append(volume_diff)
        if volume_diff > volume_tolerance_pct:
            volume_mismatches += 1

    mismatch_rows = price_mismatches + volume_mismatches
    if not overlap:
        status = "NO_OVERLAP"
    elif mismatch_rows:
        status = "DIVERGENT"
    elif (
        missing_in_ws or missing_in_rest or rest_counts["invalid"] or ws_counts["invalid"]
        or rest_counts["duplicates"] or ws_counts["duplicates"]
    ):
        status = "COVERAGE_GAP"
    else:
        status = "MATCHED"

    return {
        "status": status,
        "now_ms": int(now_ms),
        "close_grace_ms": int(close_grace_ms),
        "tolerances": {
            "price_bps": float(price_tolerance_bps),
            "volume_pct": float(volume_tolerance_pct),
        },
        "rest_closed_count": len(rest),
        "ws_closed_count": len(ws),
        "overlap_count": len(overlap),
        "missing_in_ws_count": len(missing_in_ws),
        "missing_in_rest_count": len(missing_in_rest),
        "price_mismatch_candles": price_mismatches,
        "volume_mismatch_candles": volume_mismatches,
        "max_price_diff_bps": max(price_diffs) if price_diffs else None,
        "mean_price_diff_bps": mean(price_diffs) if price_diffs else None,
        "max_volume_diff_pct": max(volume_diffs) if volume_diffs else None,
        "rest_input_counts": rest_counts,
        "ws_input_counts": ws_counts,
        "policy": "read-only comparison; no source blending, gap filling, or authority promotion",
    }
