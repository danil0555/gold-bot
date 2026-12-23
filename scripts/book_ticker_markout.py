"""Research-only executable-side markouts from ordered BingX bookTicker samples.

This module evaluates hypothetical signal reference markouts. It does not model
exchange fills, place orders, or read/write the production bot database.
"""
from __future__ import annotations

import math
from typing import Any, Iterable


def _positive_number(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return number if math.isfinite(number) and number > 0 else None


def _timestamp(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        number = int(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return number if number > 0 else None


def _normalize_quote(row: dict[str, Any]) -> dict[str, Any] | None:
    if not isinstance(row, dict):
        return None
    exchange_ts = _timestamp(row.get("exchange_ts_ms"))
    received_ts = _timestamp(row.get("received_ts_ms"))
    bid = _positive_number(row.get("bid_price"))
    ask = _positive_number(row.get("ask_price"))
    if None in (exchange_ts, received_ts, bid, ask) or ask < bid:
        return None
    return {"exchange_ts_ms": exchange_ts, "received_ts_ms": received_ts,
            "bid_price": bid, "ask_price": ask}


def evaluate_book_ticker_markouts(
    *, side: str, decision_time_ms: int, quotes: Iterable[dict[str, Any]],
    horizons_ms: Iterable[int] = (60_000, 300_000, 900_000, 3_600_000),
    round_trip_fee_bps: float = 10.0,
    round_trip_slippage_bps: float = 0.0,
    funding_cost_bps: float = 0.0,
    max_feed_latency_ms: int = 2_000,
    max_entry_delay_ms: int = 2_000,
    max_exit_delay_ms: int = 2_000,
) -> dict[str, Any]:
    """Score first fresh executable-side quote at decision and fixed horizons.

    LONG enters Ask/exits Bid; SHORT enters Bid/exits Ask. Quoted spread is
    embedded in gross markout. Fee, slippage and funding are explicit estimates,
    never observed fills. Both timestamps must be at/after decision time.
    """
    normalized_side = str(side).strip().upper()
    if normalized_side not in {"LONG", "SHORT", "BUY", "SELL"}:
        raise ValueError("side must be LONG/SHORT/BUY/SELL")
    is_long = normalized_side in {"LONG", "BUY"}
    decision_ts = _timestamp(decision_time_ms)
    if decision_ts is None:
        raise ValueError("decision_time_ms must be a positive integer timestamp")
    for name, value in (("round_trip_fee_bps", round_trip_fee_bps),
                        ("round_trip_slippage_bps", round_trip_slippage_bps),
                        ("funding_cost_bps", funding_cost_bps)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
            raise ValueError(f"{name} must be a finite non-negative number")
    if isinstance(max_feed_latency_ms, bool) or not isinstance(max_feed_latency_ms, int) or max_feed_latency_ms < 0:
        raise ValueError("max_feed_latency_ms must be a non-negative integer")
    if isinstance(max_entry_delay_ms, bool) or not isinstance(max_entry_delay_ms, int) or max_entry_delay_ms < 0:
        raise ValueError("max_entry_delay_ms must be a non-negative integer")
    if isinstance(max_exit_delay_ms, bool) or not isinstance(max_exit_delay_ms, int) or max_exit_delay_ms < 0:
        raise ValueError("max_exit_delay_ms must be a non-negative integer")

    parsed = []
    rejected = {"malformed": 0, "pre_decision": 0, "delayed_feed": 0, "out_of_order": 0}
    last_exchange_ts = 0
    last_received_ts = 0
    for raw in quotes:
        quote = _normalize_quote(raw)
        if quote is None:
            rejected["malformed"] += 1
            continue
        exchange_ts = quote["exchange_ts_ms"]
        received_ts = quote["received_ts_ms"]
        if exchange_ts < last_exchange_ts or received_ts < last_received_ts:
            rejected["out_of_order"] += 1
            continue
        last_exchange_ts = exchange_ts
        last_received_ts = received_ts
        if exchange_ts < decision_ts or received_ts < decision_ts:
            rejected["pre_decision"] += 1
            continue
        latency = quote["received_ts_ms"] - exchange_ts
        if latency < 0 or latency > max_feed_latency_ms:
            rejected["delayed_feed"] += 1
            continue
        parsed.append(quote)

    common = {"side": "LONG" if is_long else "SHORT",
              "decision_time_ms": decision_ts,
              "rejected_quote_counts": rejected,
              "measurement_type": "hypothetical_executable_side_markout_not_execution"}
    if not parsed:
        return {"status": "unresolved", "reason": "no_fresh_post_decision_quote", **common}

    entry = parsed[0]
    # Local receive time is when this quote became observable to the strategy.
    entry_delay_ms = entry["received_ts_ms"] - decision_ts
    entry_exchange_delay_ms = entry["exchange_ts_ms"] - decision_ts
    if entry_delay_ms > max_entry_delay_ms:
        return {
            "status": "unresolved",
            "reason": "entry_quote_too_late",
            "entry_delay_ms": entry_delay_ms,
            "entry_exchange_delay_ms": entry_exchange_delay_ms,
            "max_entry_delay_ms": max_entry_delay_ms,
            **common,
        }
    entry_price = entry["ask_price"] if is_long else entry["bid_price"]
    results = []
    for horizon in horizons_ms:
        if isinstance(horizon, bool) or not isinstance(horizon, int) or horizon <= 0:
            raise ValueError("horizons_ms must contain positive integer milliseconds")
        target_ts = decision_ts + horizon
        if entry["exchange_ts_ms"] >= target_ts or entry["received_ts_ms"] >= target_ts:
            results.append({
                "horizon_ms": horizon, "status": "unresolved",
                "reason": "entry_quote_at_or_after_horizon",
                "entry_delay_ms": entry_delay_ms,
                "entry_exchange_delay_ms": entry_exchange_delay_ms,
            })
            continue
        exit_quote = next((
            q for q in parsed[1:]
            if q["exchange_ts_ms"] >= target_ts
            and q["received_ts_ms"] >= target_ts
            and q["received_ts_ms"] > entry["received_ts_ms"]
        ), None)
        if exit_quote is None:
            results.append({"horizon_ms": horizon, "status": "unresolved",
                            "reason": "no_fresh_quote_at_or_after_horizon"})
            continue
        exit_delay_ms = exit_quote["exchange_ts_ms"] - target_ts
        exit_receive_delay_ms = exit_quote["received_ts_ms"] - target_ts
        if exit_delay_ms > max_exit_delay_ms or exit_receive_delay_ms > max_exit_delay_ms:
            results.append({"horizon_ms": horizon, "status": "unresolved",
                            "reason": "exit_quote_too_late",
                            "exit_delay_ms": exit_delay_ms,
                            "exit_receive_delay_ms": exit_receive_delay_ms,
                            "max_exit_delay_ms": max_exit_delay_ms})
            continue
        exit_price = exit_quote["bid_price"] if is_long else exit_quote["ask_price"]
        gross_bps = ((exit_price - entry_price) / entry_price * 10_000.0) if is_long else (
            (entry_price - exit_price) / entry_price * 10_000.0)
        fee, slippage, funding = (float(round_trip_fee_bps),
                                  float(round_trip_slippage_bps), float(funding_cost_bps))
        results.append({
            "horizon_ms": horizon, "status": "scored",
            "entry_exchange_ts_ms": entry["exchange_ts_ms"],
            "entry_received_ts_ms": entry["received_ts_ms"],
            "entry_price": entry_price, "entry_price_basis": "ask" if is_long else "bid",
            "exit_exchange_ts_ms": exit_quote["exchange_ts_ms"],
            "exit_received_ts_ms": exit_quote["received_ts_ms"],
            "exit_price": exit_price, "exit_price_basis": "bid" if is_long else "ask",
            "entry_delay_ms": entry_delay_ms,
            "entry_exchange_delay_ms": entry_exchange_delay_ms,
            "actual_elapsed_ms": exit_quote["exchange_ts_ms"] - entry["exchange_ts_ms"],
            "observable_elapsed_ms": exit_quote["received_ts_ms"] - entry["received_ts_ms"],
            "exit_receive_delay_ms": exit_receive_delay_ms,
            "gross_return_bps": gross_bps, "assumed_fee_bps": fee,
            "assumed_slippage_bps": slippage, "assumed_funding_cost_bps": funding,
            "net_return_bps": gross_bps - fee - slippage - funding,
            "cost_status": "explicit_assumption",
            "measurement_type": "hypothetical_executable_side_markout_not_execution",
        })
    return {"status": "scored" if any(r["status"] == "scored" for r in results) else "unresolved",
            "entry_exchange_ts_ms": entry["exchange_ts_ms"],
            "entry_received_ts_ms": entry["received_ts_ms"], "entry_price": entry_price,
            "entry_delay_ms": entry_delay_ms,
            "entry_price_basis": "ask" if is_long else "bid",
            "horizons": results, **common}
