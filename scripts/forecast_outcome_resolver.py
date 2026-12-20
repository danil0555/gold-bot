"""Deterministic, conservative outcome resolution for immutable Gold Bot signals.

This module is research-only. It does not read or write the production DB and does
not place orders. OHLC bars cannot reveal intrabar ordering, so if stop and target
are both touched in one bar the existing conservative stop-first convention is used.
"""
from __future__ import annotations

import math
from typing import Any, Iterable

from scripts.execution_cost_model import conservative_mark_bar_exit

MINUTE_MS = 60_000
HOUR_MS = 3_600_000


def _positive_number(value: Any, name: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{name} must be a finite positive number") from exc
    if not math.isfinite(number) or number <= 0:
        raise ValueError(f"{name} must be a finite positive number")
    return number


def resolve_signal_outcome(
    forecast: dict[str, Any],
    candles: Iterable[dict[str, Any]],
    *,
    observed_at_ms: int,
    interval_ms: int = MINUTE_MS,
    round_trip_cost_bps: float = 12.0,
) -> dict[str, Any]:
    """Resolve LONG/SHORT TP/SL or time expiry using closed, chronological OHLC bars.

    Required forecast fields: generated_at_ms, expires_at_ms, side, entry, stop, target.
    Candle fields: time (bar open, ms), high, low, close. Bars must be closed by
    observed_at_ms. The first bar considered is the first full bar after signal
    creation, avoiding use of pre-signal movement from a partially formed bar.

    TP/SL checks are restricted to bars ending on or before expires_at_ms. If the
    horizon falls inside a candle, that candle is used only for its close at the
    first fully closed time after expiry; its high/low are not used because they
    include post-expiry movement. Missing bars fail closed.
    """
    required = ("generated_at_ms", "expires_at_ms", "side", "entry", "stop", "target")
    missing = [key for key in required if key not in forecast]
    if missing:
        raise ValueError("missing forecast fields: " + ", ".join(missing))

    generated = int(forecast["generated_at_ms"])
    expires = int(forecast["expires_at_ms"])
    observed = int(observed_at_ms)
    interval = int(interval_ms)
    if interval <= 0 or generated < 0 or expires <= generated or observed < 0:
        raise ValueError("invalid forecast timestamps or interval")
    side = str(forecast["side"]).upper()
    signal_status = str(forecast.get("status") or "ACTIVE").upper()
    if signal_status == "CANCELLED":
        return {
            "status": "not_scored",
            "reason": "signal_cancelled_before_publication",
            "cancel_reason": str(forecast.get("cancel_reason") or ""),
        }
    entry_mode = str(forecast.get("entry_mode") or "market").lower()
    if entry_mode != "market":
        return {
            "status": "not_scored",
            "reason": "entry_mode_requires_execution_model",
            "entry_mode": entry_mode,
        }
    if side not in ("LONG", "SHORT"):
        raise ValueError("side must be LONG or SHORT")
    direction = 1 if side == "LONG" else -1
    entry = _positive_number(forecast["entry"], "entry")
    stop = _positive_number(forecast["stop"], "stop")
    target = _positive_number(forecast["target"], "target")
    entry_basis = str(forecast.get("entry_price_basis") or "unknown").lower()
    outcome_basis = str(forecast.get("outcome_price_basis") or "unknown").lower()
    net_basis_valid = entry_basis == "reference_mid" and outcome_basis == "reference_mid"
    persisted_costs = (forecast.get("spread_pct"), forecast.get("estimated_fee_pct"), forecast.get("estimated_slippage_pct"))
    if all(value is not None for value in persisted_costs):
        try:
            spread_pct, fee_pct, slippage_pct = (float(value) for value in persisted_costs)
        except (TypeError, ValueError, OverflowError) as exc:
            raise ValueError("persisted cost components must be finite non-negative percentages") from exc
        if any(not math.isfinite(value) or value < 0 for value in (spread_pct, fee_pct, slippage_pct)):
            raise ValueError("persisted cost components must be finite non-negative percentages")
        cost_bps = (spread_pct + fee_pct + slippage_pct) * 100.0
        cost_source = "persisted_signal_estimates"
    else:
        cost_bps = float(round_trip_cost_bps)
        cost_source = "fallback_assumption"
    if not math.isfinite(cost_bps) or cost_bps < 0 or cost_bps >= 10_000:
        raise ValueError("round_trip_cost_bps must be in [0, 10000)")

    if direction == 1 and not stop < entry < target:
        raise ValueError("LONG requires stop < entry < target")
    if direction == -1 and not target < entry < stop:
        raise ValueError("SHORT requires target < entry < stop")

    closed: dict[int, dict[str, float]] = {}
    for raw in candles:
        try:
            bar_time = int(raw["time"])
            high = _positive_number(raw["high"], "candle high")
            low = _positive_number(raw["low"], "candle low")
            close = _positive_number(raw["close"], "candle close")
        except (KeyError, TypeError, ValueError):
            continue
        if high < low or not (low <= close <= high):
            continue
        if bar_time + interval <= observed:
            if bar_time in closed:
                return {"status": "unresolved", "reason": "duplicate_candle"}
            closed[bar_time] = {"high": high, "low": low, "close": close}

    # Include the candle opening exactly at signal creation; if the signal was
    # created mid-candle, skip that partial candle and start at the next boundary.
    first_bar = ((generated + interval - 1) // interval) * interval
    # The first full candle whose close is at or after the expiry horizon.
    expiry_bar_open = ((expires + interval - 1) // interval) * interval - interval
    if first_bar > expiry_bar_open:
        return {"status": "unresolved", "reason": "no_post_signal_candle_before_expiry"}

    expected = first_bar
    while expected <= expiry_bar_open:
        bar_end = expected + interval
        bar = closed.get(expected)
        if bar is None:
            if observed < bar_end:
                return {"status": "pending", "reason": "awaiting_closed_candle"}
            return {
                "status": "unresolved",
                "reason": "missing_or_incomplete_candle",
                "missing_open_time_ms": expected,
            }

        # If expiry cuts through this candle, its OHLC extremes include movement
        # after expiry. Use only its close; do not score a post-expiry TP/SL touch.
        if bar_end > expires:
            exit_price = bar["close"]
            gross_pct = direction * (exit_price / entry - 1.0) * 100.0
            net_pct = gross_pct - cost_bps / 100.0 if net_basis_valid else None
            return {
                "status": "resolved",
                "measurement_type": "signal_reference_markout_not_execution",
                "outcome": "time_expiry",
                "resolution_time_ms": bar_end,
                "exit_price": exit_price,
                "gross_return_pct": gross_pct,
                "net_return_pct": net_pct,
                "net_status": "scored_with_cost_assumption" if net_basis_valid else "unscored_cost_basis",
                "entry_price_basis": entry_basis,
                "outcome_price_basis": outcome_basis,
                "cost_bps": cost_bps,
                "cost_source": cost_source,
                "ambiguous_bar_policy": "stop_first",
                "expiry_bar_policy": "close_only_straddling_bar",
            }

        exit_type = conservative_mark_bar_exit(direction, stop, target, bar)
        if exit_type in ("stop", "target"):
            exit_price = stop if exit_type == "stop" else target
            gross_pct = direction * (exit_price / entry - 1.0) * 100.0
            net_pct = gross_pct - cost_bps / 100.0 if net_basis_valid else None
            return {
                "status": "resolved",
                "measurement_type": "signal_reference_markout_not_execution",
                "outcome": exit_type,
                "resolution_time_ms": bar_end,
                "exit_price": exit_price,
                "gross_return_pct": gross_pct,
                "net_return_pct": net_pct,
                "net_status": "scored_with_cost_assumption" if net_basis_valid else "unscored_cost_basis",
                "entry_price_basis": entry_basis,
                "outcome_price_basis": outcome_basis,
                "cost_bps": cost_bps,
                "cost_source": cost_source,
                "ambiguous_bar_policy": "stop_first",
            }

        if bar_end >= expires:
            exit_price = bar["close"]
            gross_pct = direction * (exit_price / entry - 1.0) * 100.0
            net_pct = gross_pct - cost_bps / 100.0 if net_basis_valid else None
            return {
                "status": "resolved",
                "measurement_type": "signal_reference_markout_not_execution",
                "cost_source": cost_source,
                "outcome": "time_expiry",
                "resolution_time_ms": bar_end,
                "exit_price": exit_price,
                "gross_return_pct": gross_pct,
                "net_return_pct": net_pct,
                "net_status": "scored_with_cost_assumption" if net_basis_valid else "unscored_cost_basis",
                "entry_price_basis": entry_basis,
                "outcome_price_basis": outcome_basis,
                "cost_bps": cost_bps,
                "ambiguous_bar_policy": "stop_first",
            }
        expected += interval

    return {"status": "unresolved", "reason": "no_expiry_bar"}
