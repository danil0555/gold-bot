#!/usr/bin/env python3
"""Conservative OHLC-based hypothetical outcomes for delivered market signals.

This is not an exchange-fill recorder. It starts after acknowledged Telegram
delivery, uses the next complete 1m candle open as a delayed market-entry proxy,
and refuses gapped, expired or uncosted outcomes; same-candle TP/SL is resolved SL-first.
"""
from __future__ import annotations

from datetime import datetime, timezone
from math import isfinite
from typing import Any, Iterable

MINUTE_MS = 60_000


def _finite(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if isfinite(result) else None


def _timestamp(value: Any) -> int | None:
    number = _finite(value)
    if number is None or not number.is_integer() or number <= 0:
        return None
    return int(number)


def _utc_ms(value: Any) -> int | None:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        raw = value.strip()
        dt = datetime.fromisoformat(raw[:-1] + "+00:00" if raw.endswith("Z") else raw)
    except ValueError:
        return None
    if dt.tzinfo is None:
        try:
            dt = datetime.strptime(value.strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return int(dt.timestamp() * 1000)


def _valid_bar(raw: dict[str, Any], expected_open: int) -> dict[str, float] | None:
    stamp = _timestamp(raw.get("open_time"))
    values = {key: _finite(raw.get(key)) for key in ("open", "high", "low", "close")}
    if stamp != expected_open or any(v is None or v <= 0 for v in values.values()):
        return None
    op, hi, lo, cl = (float(values[k]) for k in ("open", "high", "low", "close"))
    if lo > hi or not lo <= op <= hi or not lo <= cl <= hi:
        return None
    return {"open_time": float(stamp), "open": op, "high": hi, "low": lo, "close": cl}


def resolve_market_signal(
    signal: dict[str, Any],
    candles: Iterable[dict[str, Any]],
    *,
    execution_costs: dict[str, Any] | None = None,
    max_entry_drift_r: float = 0.5,
    max_holding_bars: int = 240,
) -> dict[str, Any]:
    """Resolve one delivered market signal; produce a portfolio-ready trade only when costs are complete.

    Cost percentages are round-trip percentages of notional. A portfolio-ready
    result requires every execution-cost component and its source in execution_costs.
    Signal-time estimates are reported for context but are never treated as fill costs.
    """
    signal_id = str(signal.get("id") or "").strip()
    symbol = str(signal.get("symbol") or "").strip().upper()
    side_text = str(signal.get("side") or "").strip().upper()
    side = 1 if side_text in {"BUY", "LONG"} else -1 if side_text in {"SELL", "SHORT"} else 0
    delivered_at = _finite(signal.get("delivered_at"))
    entry_ref = _finite(signal.get("entry"))
    stop = _finite(signal.get("sl"))
    target = _finite(signal.get("tp"))
    expiry_ms = _utc_ms(signal.get("expires_at"))
    mode = str(signal.get("entry_mode") or "").strip().lower()

    def blocked(status: str, reason: str) -> dict[str, Any]:
        return {"signal_id": signal_id or None, "symbol": symbol or None,
                "status": status, "reason": reason, "outcome": None,
                "gross_return_pct": None, "net_return_pct": None, "net_r": None,
                "trade": None}

    if not signal_id or not symbol or not side:
        return blocked("INVALID_SIGNAL", "missing_id_symbol_or_side")
    if mode != "market":
        return blocked("UNSUPPORTED_ENTRY_MODE", "only_market_entry_is_modelled")
    if delivered_at is None or delivered_at <= 0 or entry_ref is None or entry_ref <= 0:
        return blocked("INVALID_SIGNAL", "missing_delivery_timestamp_or_entry")
    if stop is None or target is None or stop <= 0 or target <= 0:
        return blocked("INVALID_SIGNAL", "missing_or_invalid_stop_target")
    if (side == 1 and not stop < entry_ref < target) or (side == -1 and not target < entry_ref < stop):
        return blocked("INVALID_SIGNAL", "levels_do_not_match_direction")
    if expiry_ms is None:
        return blocked("INVALID_SIGNAL", "missing_timezone_aware_expiry")
    delivered_ms = int(delivered_at * 1000)
    first_open = (delivered_ms // MINUTE_MS + 1) * MINUTE_MS
    if first_open >= expiry_ms:
        return blocked("EXPIRED_NO_ENTRY", "first_complete_candle_is_after_signal_expiry")
    drift_limit = _finite(max_entry_drift_r)
    if drift_limit is None or drift_limit < 0:
        raise ValueError("max_entry_drift_r must be a finite non-negative number")
    if isinstance(max_holding_bars, bool) or not isinstance(max_holding_bars, int) or max_holding_bars < 1:
        raise ValueError("max_holding_bars must be a positive integer")

    stop_distance = abs(entry_ref - stop)
    if stop_distance <= 0:
        return blocked("INVALID_SIGNAL", "zero_stop_distance")
    bars_by_time = {}
    for raw in candles:
        stamp = _timestamp(raw.get("open_time"))
        if stamp is not None:
            if stamp in bars_by_time:
                return blocked("DATA_GAP", f"duplicate_candle_timestamp_{stamp}")
            bars_by_time[stamp] = raw
    max_observed_open = max(bars_by_time, default=None)

    first_raw = bars_by_time.get(first_open)
    if first_raw is None:
        return blocked("DATA_UNAVAILABLE", "missing_first_post_delivery_candle")
    first_bar = _valid_bar(first_raw, first_open)
    if first_bar is None:
        return blocked("DATA_UNAVAILABLE", "invalid_first_post_delivery_candle")
    entry_mid = first_bar["open"]
    drift_r = abs(entry_mid - entry_ref) / stop_distance
    if drift_r > drift_limit:
        return blocked("ENTRY_DRIFT_EXCEEDED", f"post_delivery_open_moved_{drift_r:.4f}R")

    exit_bar = None
    exit_ref = None
    exit_status = None
    for index in range(max_holding_bars):
        expected = first_open + index * MINUTE_MS
        raw = bars_by_time.get(expected)
        if raw is None:
            if max_observed_open is not None and max_observed_open < expected:
                return blocked("RIGHT_CENSORED", f"data_ends_before_{expected}")
            return blocked("DATA_GAP", f"missing_future_candle_at_{expected}")
        bar = _valid_bar(raw, expected)
        if bar is None:
            return blocked("DATA_GAP", f"invalid_future_candle_at_{expected}")

        op, hi, lo = bar["open"], bar["high"], bar["low"]
        if side == 1 and op <= stop:
            exit_bar, exit_ref, exit_status = bar, op, "STOP_GAP"
        elif side == 1 and op >= target:
            exit_bar, exit_ref, exit_status = bar, op, "TARGET_GAP"
        elif side == -1 and op >= stop:
            exit_bar, exit_ref, exit_status = bar, op, "STOP_GAP"
        elif side == -1 and op <= target:
            exit_bar, exit_ref, exit_status = bar, op, "TARGET_GAP"
        else:
            stop_hit = lo <= stop if side == 1 else hi >= stop
            target_hit = hi >= target if side == 1 else lo <= target
            # Intrabar ordering is unknowable from OHLC. Apply the agreed conservative rule:
            # if both barriers are touched in one candle, count the stop first.
            if stop_hit:
                exit_bar, exit_ref, exit_status = bar, stop, "SL"
            elif target_hit:
                exit_bar, exit_ref, exit_status = bar, target, "TP"
        if exit_bar is not None:
            break

    if exit_bar is None:
        return blocked("HORIZON_EXHAUSTED", f"no_barrier_touch_within_{max_holding_bars}_bars")

    gross_pct = side * (exit_ref / entry_mid - 1.0) * 100.0
    stop_distance_pct = abs(entry_mid - stop) / entry_mid * 100.0
    execution_costs = execution_costs if isinstance(execution_costs, dict) else {}
    fee_pct = _finite(execution_costs.get("fees_pct"))
    spread_pct = _finite(execution_costs.get("spread_pct"))
    slippage_pct = _finite(execution_costs.get("slippage_pct"))
    funding_value = _finite(execution_costs.get("funding_pct"))
    fee_source = str(execution_costs.get("fees_source") or "").strip()
    spread_source = str(execution_costs.get("spread_source") or "").strip()
    slippage_source = str(execution_costs.get("slippage_source") or "").strip()
    funding_source = str(execution_costs.get("funding_source") or "").strip()
    costs_complete = (
        fee_pct is not None and fee_pct >= 0 and bool(fee_source)
        and spread_pct is not None and spread_pct >= 0 and bool(spread_source)
        and slippage_pct is not None and slippage_pct >= 0 and bool(slippage_source)
        and funding_value is not None and bool(funding_source)
    )
    cost_breakdown = {
        "fees_pct": fee_pct, "fees_source": fee_source or None,
        "spread_pct": spread_pct, "spread_source": spread_source or None,
        "slippage_pct": slippage_pct, "slippage_source": slippage_source or None,
        "funding_pct": funding_value, "funding_source": funding_source or None,
        "signal_time_estimates": {
            "fees_pct": _finite(signal.get("estimated_fee_pct")),
            "spread_pct": _finite(signal.get("spread_pct")),
            "slippage_pct": _finite(signal.get("estimated_slippage_pct")),
        },
        "coverage": "complete" if costs_complete else "incomplete",
    }
    result = {
        "signal_id": signal_id,
        "symbol": symbol,
        "side": "LONG" if side == 1 else "SHORT",
        "status": "CLOSED_COSTS_COMPLETE" if costs_complete else "CLOSED_COSTS_INCOMPLETE",
        "outcome": exit_status,
        "fill_model": "next_complete_1m_open_after_acknowledged_telegram_delivery",
        "entry_time_ms": first_open,
        "entry_reference_price": entry_mid,
        "signal_reference_entry": entry_ref,
        "entry_drift_r": round(drift_r, 6),
        "exit_time_ms": int(exit_bar["open_time"]) + MINUTE_MS,
        "exit_reference_price": exit_ref,
        "gross_return_pct": round(gross_pct, 8),
        "stop_distance_pct": round(stop_distance_pct, 8),
        "costs": cost_breakdown,
        "trade": None,
        "limitations": [
            "OHLC-based hypothetical outcome, not a confirmed exchange fill.",
            "Entry is delayed to the first complete 1m open after Telegram delivery.",
            "Intrabar exit time is unknown; exit timestamp is conservatively the candle close.",
            "Funding must be explicitly sourced; missing funding prevents portfolio aggregation.",
            "If TP and SL are both touched in one candle, SL is assumed first.",
            "Missing candles and excessive entry drift are excluded.",
        ],
    }
    if costs_complete and stop_distance_pct > 0:
        fees_r = fee_pct / stop_distance_pct
        spread_r = spread_pct / stop_distance_pct
        slippage_r = slippage_pct / stop_distance_pct
        funding_r = funding_value / stop_distance_pct
        gross_r = gross_pct / stop_distance_pct
        net_r = gross_r - fees_r - spread_r - slippage_r - funding_r
        result["net_return_pct"] = round(gross_pct - fee_pct - spread_pct - slippage_pct - funding_value, 8)
        result["net_r"] = round(net_r, 8)
        result["trade"] = {
            "trade_id": signal_id,
            "symbol": symbol,
            "entry_time_ms": first_open,
            "exit_time_ms": int(exit_bar["open_time"]) + MINUTE_MS,
            "stop_distance_pct": stop_distance_pct,
            "gross_r": gross_r,
            "fees_r": fees_r,
            "spread_r": spread_r,
            "slippage_r": slippage_r,
            "funding_r": funding_r,
            "net_r": net_r,
            "costs_complete": True,
            "outcome_verified": True,
        }
    else:
        result["net_return_pct"] = None
        result["net_r"] = None
    return result
