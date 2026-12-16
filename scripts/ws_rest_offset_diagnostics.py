"""Bounded timestamp-offset diagnostics for read-only WS/REST candle comparison."""
from __future__ import annotations

from statistics import mean
from typing import Any, Iterable, Mapping

from scripts.ws_rest_reconciliation import _closed_candle_map

OFFSETS_MS = (-60_000, 0, 60_000)
MAX_SAMPLES = 5


def diagnose_timestamp_offsets(
    rest_rows: Iterable[Mapping[str, Any]],
    ws_rows: Iterable[Mapping[str, Any]],
    *,
    now_ms: int,
    close_grace_ms: int = 2_000,
) -> dict[str, Any]:
    """Compare WS minute t with REST minute t + offset; never alters either input."""
    rest, _ = _closed_candle_map(rest_rows, now_ms, close_grace_ms)
    ws, _ = _closed_candle_map(ws_rows, now_ms, close_grace_ms)
    diagnostics: dict[str, Any] = {}
    for offset in OFFSETS_MS:
        pairs = [
            (ws_ts, rest_ts, ws[ws_ts], rest[rest_ts])
            for ws_ts in sorted(ws)
            if (rest_ts := ws_ts + offset) in rest
        ]
        price_diffs: list[float] = []
        volume_diffs: list[float] = []
        price_mismatch = volume_mismatch = 0
        samples = []
        for ws_ts, rest_ts, ws_candle, rest_candle in pairs:
            diffs = {
                field: abs(ws_candle[field] - rest_candle[field]) / rest_candle[field] * 10_000
                for field in ("open", "high", "low", "close")
            }
            price_diffs.extend(diffs.values())
            volume_diff = (
                abs(ws_candle["volume"] - rest_candle["volume"]) / rest_candle["volume"] * 100
                if rest_candle["volume"] > 0
                else (0.0 if ws_candle["volume"] == 0 else 100.0)
            )
            volume_diffs.append(volume_diff)
            if max(diffs.values()) > 1.0:
                price_mismatch += 1
            if volume_diff > 5.0:
                volume_mismatch += 1
            if len(samples) < MAX_SAMPLES and (max(diffs.values()) > 1.0 or volume_diff > 5.0):
                samples.append({
                    "ws_open_time": ws_ts,
                    "rest_open_time": rest_ts,
                    "price_diff_bps_by_field": diffs,
                    "volume_diff_pct": volume_diff,
                    "ws_ohlcv": dict(ws_candle),
                    "rest_ohlcv": dict(rest_candle),
                })
        diagnostics[str(offset)] = {
            "offset_ms": offset,
            "overlap_count": len(pairs),
            "price_mismatch_candles": price_mismatch,
            "volume_mismatch_candles": volume_mismatch,
            "mean_price_diff_bps": mean(price_diffs) if price_diffs else None,
            "max_price_diff_bps": max(price_diffs) if price_diffs else None,
            "mean_volume_diff_pct": mean(volume_diffs) if volume_diffs else None,
            "max_volume_diff_pct": max(volume_diffs) if volume_diffs else None,
            "samples": samples,
        }
    return {
        "offset_convention": "REST open_time = WS open_time + offset_ms",
        "offsets": diagnostics,
        "policy": "diagnostic only; no timestamp correction, source blending, or authority promotion",
    }
