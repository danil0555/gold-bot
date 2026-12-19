"""Pure helpers for a conservative BingX execution-cost research model.

Research-only: no orders, credentials, or account endpoints are used here.
"""
from __future__ import annotations

import math
import pandas as pd


def parse_mark_price_klines(payload: dict) -> pd.DataFrame:
    """Parse BingX markPriceKlines objects; fail closed on malformed/duplicate bars."""
    data = payload.get("data", [])
    if not isinstance(data, list):
        raise ValueError("mark-price kline data must be a list")
    rows = []
    for item in data:
        if not isinstance(item, dict):
            raise ValueError("mark-price kline row must be an object")
        stamp = item.get("openTime")
        if stamp is None:
            raise ValueError("mark-price kline missing openTime")
        row = {"time": int(stamp)}
        for key in ("open", "high", "low", "close"):
            value = float(item[key])
            if not math.isfinite(value) or value <= 0:
                raise ValueError(f"invalid mark-price {key}")
            row[key] = value
        if row["low"] > min(row["open"], row["close"]) or row["high"] < max(row["open"], row["close"]) or row["low"] > row["high"]:
            raise ValueError("inconsistent mark-price OHLC")
        rows.append(row)
    frame = pd.DataFrame(rows, columns=["time", "open", "high", "low", "close"])
    if frame.empty:
        return frame
    if frame["time"].duplicated().any():
        raise ValueError("duplicate mark-price candle timestamps")
    return frame.sort_values("time").reset_index(drop=True)


def parse_funding_history(payload: dict) -> pd.DataFrame:
    """Parse settled funding history; timestamps are settlement times in ms."""
    data = payload.get("data", [])
    if not isinstance(data, list):
        raise ValueError("funding data must be a list")
    rows = []
    for item in data:
        if not isinstance(item, dict) or "fundingTime" not in item or "fundingRate" not in item:
            raise ValueError("malformed funding record")
        stamp, rate = int(item["fundingTime"]), float(item["fundingRate"])
        if not math.isfinite(rate):
            raise ValueError("non-finite funding rate")
        rows.append({"funding_time": stamp, "funding_rate": rate})
    frame = pd.DataFrame(rows, columns=["funding_time", "funding_rate"])
    if frame.empty:
        return frame
    if frame["funding_time"].duplicated().any():
        raise ValueError("duplicate funding settlement timestamps")
    return frame.sort_values("funding_time").reset_index(drop=True)


def round_trip_fee_rate(entry_fee_rate: float, exit_fee_rate: float) -> float:
    """Sum per-leg fee rates; e.g. taker+taker 0.0005+0.0005 = 10 bps."""
    rates = (float(entry_fee_rate), float(exit_fee_rate))
    if any(not math.isfinite(x) or x < 0 for x in rates):
        raise ValueError("fee rates must be finite and non-negative")
    return sum(rates)


def funding_cost_fraction(funding_rate: float, direction: int) -> float:
    """Positive output is a cost; positive funding charges longs and credits shorts."""
    rate = float(funding_rate)
    if not math.isfinite(rate) or direction not in (-1, 1):
        raise ValueError("invalid funding rate or direction")
    return rate * direction


def conservative_mark_bar_exit(direction: int, stop_price: float, target_price: float,
                               mark_bar: dict) -> str:
    """Resolve ambiguous mark OHLC bars conservatively: stop wins if both touched."""
    if direction not in (-1, 1):
        raise ValueError("direction must be +1 (long) or -1 (short)")
    high, low = float(mark_bar["high"]), float(mark_bar["low"])
    stop, target = float(stop_price), float(target_price)
    if min(high, low, stop, target) <= 0 or high < low:
        raise ValueError("invalid prices")
    if direction == 1:
        stop_hit, target_hit = low <= stop, high >= target
    else:
        stop_hit, target_hit = high >= stop, low <= target
    if stop_hit:
        return "stop"
    if target_hit:
        return "target"
    return "none"
