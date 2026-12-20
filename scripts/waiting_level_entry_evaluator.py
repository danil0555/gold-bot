"""No-lookahead evaluator for Strategy B WAITING_LEVEL research.

Research-only. This module does not access the production database, mutate
signals, place orders, or claim an exchange fill. It detects a closed 5m
zone-touch/reclaim and records a contemporaneous executable-side quote as a
simulated entry reference. Exit-side quotes are still required for net PnL.
"""
from __future__ import annotations

import math
from typing import Any, Iterable

FIVE_MINUTES_MS = 5 * 60 * 1000


def _positive(value: Any, field: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{field} must be a finite positive number") from exc
    if not math.isfinite(number) or number <= 0:
        raise ValueError(f"{field} must be a finite positive number")
    return number


def resolve_waiting_level(
    forecast: dict[str, Any],
    candles: Iterable[dict[str, Any]],
    *,
    observed_at_ms: int,
    max_quote_age_ms: int = 15_000,
) -> dict[str, Any]:
    """Resolve first closed 5m zone-touch/reclaim using a fresh close-time quote.

    LONG: candle overlaps [zone_low, zone_high] and closes above zone_high;
    simulated entry uses Ask. SHORT: overlap and close below zone_low; entry
    uses Bid. Stop/invalidation wins if touched in the same candle. Only
    candles fully closed after publication and no later than expiry qualify.
    Each eligible candle must carry bid_close, ask_close and quote_time_ms.
    The quote must be timestamped at/after candle close, no later than
    observed_at_ms, and within max_quote_age_ms of that close.

    Returns simulated_reference_entry, never actual_execution. It deliberately
    does not calculate net PnL because no executable exit quote is supplied.
    """
    required = (
        "generated_at_ms", "expires_at_ms", "side", "entry_zone_low",
        "entry_zone_high", "stop", "target",
    )
    missing = [key for key in required if forecast.get(key) is None]
    if missing:
        raise ValueError("missing forecast fields: " + ", ".join(missing))

    generated = int(forecast["generated_at_ms"])
    expires = int(forecast["expires_at_ms"])
    observed = int(observed_at_ms)
    if generated < 0 or expires <= generated or observed < 0:
        raise ValueError("invalid timestamps")
    if max_quote_age_ms < 0:
        raise ValueError("max_quote_age_ms must be non-negative")

    side = str(forecast["side"]).upper()
    if side not in ("LONG", "SHORT"):
        raise ValueError("side must be LONG or SHORT")
    direction = 1 if side == "LONG" else -1
    zone_low = _positive(forecast["entry_zone_low"], "entry_zone_low")
    zone_high = _positive(forecast["entry_zone_high"], "entry_zone_high")
    stop = _positive(forecast["stop"], "stop")
    target = _positive(forecast["target"], "target")
    if zone_low >= zone_high:
        raise ValueError("entry zone low must be below entry zone high")
    if direction == 1 and not stop < zone_low < zone_high < target:
        raise ValueError("LONG requires stop < zone_low < zone_high < target")
    if direction == -1 and not target < zone_low < zone_high < stop:
        raise ValueError("SHORT requires target < zone_low < zone_high < stop")

    status = str(forecast.get("status") or "ACTIVE").upper()
    if status == "CANCELLED":
        return {"status": "not_scored", "reason": "signal_cancelled"}
    entry_mode = forecast.get("entry_mode")
    if entry_mode is None or str(entry_mode).lower() not in ("level", "market"):
        return {"status": "not_applicable", "reason": "entry_mode_unknown"}
    if str(entry_mode).lower() == "market":
        return {"status": "not_applicable", "reason": "not_a_level_entry"}

    first_open = ((generated + FIVE_MINUTES_MS - 1) // FIVE_MINUTES_MS) * FIVE_MINUTES_MS
    bars: dict[int, dict[str, Any]] = {}
    for raw in candles:
        try:
            stamp = int(raw["time"])
            high = _positive(raw["high"], "candle high")
            low = _positive(raw["low"], "candle low")
            close = _positive(raw["close"], "candle close")
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
        if stamp % FIVE_MINUTES_MS or high < low or not low <= close <= high:
            continue
        if stamp + FIVE_MINUTES_MS <= observed and stamp >= first_open:
            if stamp in bars:
                return {"status": "unresolved", "reason": "duplicate_candle"}
            bars[stamp] = raw

    last_eligible_open = ((expires // FIVE_MINUTES_MS) * FIVE_MINUTES_MS) - FIVE_MINUTES_MS
    expected = first_open
    while expected <= last_eligible_open:
        bar_end = expected + FIVE_MINUTES_MS
        bar = bars.get(expected)
        if bar is None:
            if observed < bar_end:
                return {"status": "pending", "reason": "awaiting_closed_candle"}
            return {
                "status": "unresolved",
                "reason": "missing_or_incomplete_candle",
                "missing_open_time_ms": expected,
            }

        high = float(bar["high"])
        low = float(bar["low"])
        close = float(bar["close"])

        # Invalidation takes precedence over a same-candle zone reclaim.
        invalidated = low <= stop if direction == 1 else high >= stop
        if invalidated:
            return {
                "status": "not_confirmed",
                "reason": "stop_invalidation_before_confirmation",
                "resolution_time_ms": bar_end,
            }

        touched = low <= zone_high and high >= zone_low
        reclaimed = close > zone_high if direction == 1 else close < zone_low
        if touched and reclaimed:
            try:
                quote_time = int(bar["quote_time_ms"])
                bid = _positive(bar["bid_close"], "bid_close")
                ask = _positive(bar["ask_close"], "ask_close")
            except (KeyError, TypeError, ValueError, OverflowError):
                return {
                    "status": "unresolved",
                    "reason": "confirmation_quote_missing_or_invalid",
                    "confirmation_candle_open_ms": expected,
                }
            if ask < bid:
                return {"status": "unresolved", "reason": "crossed_quote"}
            if quote_time < bar_end or quote_time > observed:
                return {"status": "unresolved", "reason": "quote_timestamp_out_of_range"}
            if quote_time - bar_end > max_quote_age_ms:
                return {"status": "unresolved", "reason": "stale_confirmation_quote"}

            fill_reference = ask if direction == 1 else bid
            if direction == 1 and not stop < fill_reference < target:
                return {"status": "not_confirmed", "reason": "executable_quote_outside_bracket"}
            if direction == -1 and not target < fill_reference < stop:
                return {"status": "not_confirmed", "reason": "executable_quote_outside_bracket"}
            return {
                "status": "confirmed",
                "measurement_type": "simulated_reference_entry_not_execution",
                "confirmation_rule": "closed_5m_zone_touch_and_reclaim",
                "side": side,
                "confirmation_candle_open_ms": expected,
                "confirmation_time_ms": bar_end,
                "quote_time_ms": quote_time,
                "entry_reference_price": fill_reference,
                "entry_price_basis": "executable_side_quote_reference",
                "quote_bid": bid,
                "quote_ask": ask,
                "quoted_spread_pct": (ask - bid) / ((ask + bid) / 2.0) * 100.0,
                "original_stop": stop,
                "original_target": target,
                "net_return_pct": None,
                "net_status": "unscored_exit_quote_required",
            }
        expected += FIVE_MINUTES_MS

    if observed < expires:
        return {"status": "pending", "reason": "awaiting_confirmation_or_expiry"}
    return {"status": "not_confirmed", "reason": "expired_without_confirmation"}
