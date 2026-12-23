"""Adapter from persisted Gold Bot signal rows to resolver forecasts.

No database access or mutation: callers supply a mapping/SQLite Row.
The production schema stores signal entry/SL/TP as entry/sl/tp and UTC text
timestamps as created_at/expires_at.
"""
from __future__ import annotations

from datetime import datetime, timezone
import math
from typing import Any, Mapping


def _utc_ms(value: Any, field: str) -> int:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field} must be a non-empty UTC timestamp string")
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"{field} must be ISO-8601 compatible") from exc
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return int(parsed.astimezone(timezone.utc).timestamp() * 1000)


def _price(row: Mapping[str, Any], field: str) -> float:
    try:
        value = float(row[field])
    except (KeyError, TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{field} must be a finite positive price") from exc
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{field} must be a finite positive price")
    return value


def signal_row_to_forecast(row: Mapping[str, Any]) -> dict[str, Any]:
    """Map one existing signals-table row without reading or changing the DB."""
    if not isinstance(row, Mapping):
        raise TypeError("signal row must be a mapping")
    signal_id = row.get("id")
    if signal_id is None:
        raise ValueError("signal row is missing id")
    try:
        signal_id = int(signal_id)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("signal id must be an integer") from exc
    if signal_id <= 0:
        raise ValueError("signal id must be positive")

    raw_side = str(row.get("side") or "").upper()
    side = {"BUY": "LONG", "LONG": "LONG", "SELL": "SHORT", "SHORT": "SHORT"}.get(raw_side)
    if side is None:
        raise ValueError("signal side must be BUY/SELL or LONG/SHORT")

    generated_at_ms = _utc_ms(row.get("created_at"), "created_at")
    expires_at_ms = _utc_ms(row.get("expires_at"), "expires_at")
    if expires_at_ms <= generated_at_ms:
        raise ValueError("expires_at must be later than created_at")

    return {
        "signal_id": signal_id,
        "market": str(row.get("market") or ""),
        "symbol": str(row.get("symbol") or "").upper(),
        "strategy_version": str(row.get("strategy_version") or ""),
        "status": str(row.get("status") or "ACTIVE").upper(),
        "cancel_reason": str(row.get("cancel_reason") or ""),
        "generated_at_ms": generated_at_ms,
        "expires_at_ms": expires_at_ms,
        "side": side,
        "entry": _price(row, "entry"),
        "stop": _price(row, "sl"),
        # main.py persists the single strategy target in the signals.tp column.
        "target": _price(row, "tp"),
        # Historical rows do not persist a declared entry price basis. Do not
        # infer one from current runtime code; require explicit metadata upstream.
        "entry_price_basis": str(row.get("entry_price_basis") or "unknown").lower(),
        "spread_pct": row.get("spread_pct"),
        "estimated_fee_pct": row.get("estimated_fee_pct"),
        "estimated_slippage_pct": row.get("estimated_slippage_pct"),
        "entry_mode": str(row.get("entry_mode") or "market").lower(),
        "entry_zone_low": row.get("entry_zone_low"),
        "entry_zone_high": row.get("entry_zone_high"),
        "confirmation_rule": str(row.get("confirmation_rule") or ""),
    }
