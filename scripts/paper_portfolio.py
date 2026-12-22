#!/usr/bin/env python3
"""Deterministic paper-portfolio replay from verified, cost-complete trade outcomes.

This module does not discover fills or infer TP/SL ordering. Its input must
already contain independently verified entry/exit events and net R after
fees, spread, slippage and funding. It is research-only and never places orders.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from math import isfinite
from typing import Any, Iterable


@dataclass(frozen=True)
class Trade:
    trade_id: str
    symbol: str
    entry_time_ms: int
    exit_time_ms: int
    stop_distance_pct: float
    net_r: float
    gross_r: float
    fees_r: float
    spread_r: float
    slippage_r: float
    funding_r: float
    costs_complete: bool
    outcome_verified: bool = True


def _number(value: Any, field: str) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError(f"{field} must be a finite number") from exc
    if not isfinite(result):
        raise ValueError(f"{field} must be finite")
    return result


def parse_trade(raw: dict[str, Any]) -> Trade:
    entry_time = _number(raw.get("entry_time_ms"), "entry_time_ms")
    exit_time = _number(raw.get("exit_time_ms"), "exit_time_ms")
    if not entry_time.is_integer() or not exit_time.is_integer():
        raise ValueError("entry_time_ms and exit_time_ms must be integer milliseconds")
    trade = Trade(
        trade_id=str(raw.get("trade_id") or "").strip(),
        symbol=str(raw.get("symbol") or "").strip().upper(),
        entry_time_ms=int(entry_time),
        exit_time_ms=int(exit_time),
        stop_distance_pct=_number(raw.get("stop_distance_pct"), "stop_distance_pct"),
        net_r=_number(raw.get("net_r"), "net_r"),
        gross_r=_number(raw.get("gross_r"), "gross_r"),
        fees_r=_number(raw.get("fees_r"), "fees_r"),
        spread_r=_number(raw.get("spread_r"), "spread_r"),
        slippage_r=_number(raw.get("slippage_r"), "slippage_r"),
        funding_r=_number(raw.get("funding_r"), "funding_r"),
        costs_complete=raw.get("costs_complete") is True,
        outcome_verified=raw.get("outcome_verified") is True,
    )
    if not trade.trade_id or not trade.symbol:
        raise ValueError("trade_id and symbol are required")
    if trade.entry_time_ms <= 0 or trade.exit_time_ms <= trade.entry_time_ms:
        raise ValueError(f"{trade.trade_id}: invalid entry/exit timestamps")
    if not 0 < trade.stop_distance_pct < 100:
        raise ValueError(f"{trade.trade_id}: stop_distance_pct must be in (0, 100)")
    if not trade.costs_complete or not trade.outcome_verified:
        raise ValueError(f"{trade.trade_id}: outcome or trading costs are not verified")
    computed_net_r = trade.gross_r - trade.fees_r - trade.spread_r - trade.slippage_r - trade.funding_r
    if abs(computed_net_r - trade.net_r) > 1e-6:
        raise ValueError(f"{trade.trade_id}: net_r does not reconcile to gross R and cost components")
    if min(trade.fees_r, trade.spread_r, trade.slippage_r) < 0:
        raise ValueError(f"{trade.trade_id}: fee, spread and slippage costs cannot be negative")
    return trade


def replay_portfolio(
    rows: Iterable[dict[str, Any]],
    *,
    initial_equity: float = 100.0,
    risk_pct: float = 1.0,
    leverage_cap: float = 5.0,
    max_margin_fraction: float = 0.8,
    max_concurrent_positions: int = 3,
    max_positions_per_symbol: int = 1,
) -> dict[str, Any]:
    """Replay verified closed trades, reserving isolated margin while positions overlap.

    Risk sizing is fixed as a fraction of realized equity at entry. net_r is
    already net of all costs. Exits at a timestamp are processed before entries
    at that same timestamp. Unfundable trades are rejected, never resized silently.
    """
    initial_equity = _number(initial_equity, "initial_equity")
    equity = initial_equity
    risk_pct = _number(risk_pct, "risk_pct")
    leverage_cap = _number(leverage_cap, "leverage_cap")
    max_margin_fraction = _number(max_margin_fraction, "max_margin_fraction")
    if equity <= 0 or not 0 < risk_pct <= 100 or leverage_cap < 1:
        raise ValueError("invalid equity, risk_pct or leverage_cap")
    if not 0 < max_margin_fraction <= 1:
        raise ValueError("max_margin_fraction must be in (0, 1]")
    if (isinstance(max_concurrent_positions, bool) or not isinstance(max_concurrent_positions, int)
            or isinstance(max_positions_per_symbol, bool) or not isinstance(max_positions_per_symbol, int)
            or max_concurrent_positions < 1 or max_positions_per_symbol < 1):
        raise ValueError("position limits must be positive integers")
    if risk_pct * max_concurrent_positions > 100:
        raise ValueError("worst-case concurrent stop risk cannot exceed 100% of equity")

    trades = [parse_trade(row) for row in rows]
    ids = [trade.trade_id for trade in trades]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate trade_id")

    events = []
    for trade in trades:
        events.append((trade.exit_time_ms, 0, trade))
        events.append((trade.entry_time_ms, 1, trade))
    events.sort(key=lambda event: (event[0], event[1], event[2].trade_id))

    open_positions: dict[str, dict[str, Any]] = {}
    reserved_margin = 0.0
    peak = equity
    max_drawdown_pct = 0.0
    closed = []
    rejected = []
    unmodelled_exclusions = []
    equity_curve = [{"time_ms": min((t.entry_time_ms for t in trades), default=0),
                     "equity": round(equity, 8)}]

    for timestamp, kind, trade in events:
        if kind == 0:
            position = open_positions.pop(trade.trade_id, None)
            if position is None:
                continue
            reserved_margin -= position["margin"]
            pnl = position["risk_budget"] * trade.net_r
            if pnl < -position["margin"] - 1e-9:
                reason = "LIQUIDATION_MODEL_REQUIRED"
                rejected.append({"trade_id": trade.trade_id, "reason": reason})
                unmodelled_exclusions.append({"trade_id": trade.trade_id, "reason": reason})
                continue
            if trade.net_r < -1.0:
                reason = "GAP_THROUGH_STOP_MODEL_REQUIRED"
                rejected.append({"trade_id": trade.trade_id, "reason": reason})
                unmodelled_exclusions.append({"trade_id": trade.trade_id, "reason": reason})
                continue
            equity_before = equity
            equity += pnl
            if equity <= 0:
                equity = 0.0
            peak = max(peak, equity)
            drawdown = (peak - equity) / peak * 100 if peak > 0 else 100.0
            max_drawdown_pct = max(max_drawdown_pct, drawdown)
            closed.append({
                "trade_id": trade.trade_id,
                "symbol": trade.symbol,
                "time_ms": timestamp,
                "gross_r": round(trade.gross_r, 6),
                "fees_r": round(trade.fees_r, 6),
                "spread_r": round(trade.spread_r, 6),
                "slippage_r": round(trade.slippage_r, 6),
                "funding_r": round(trade.funding_r, 6),
                "net_r": round(trade.net_r, 6),
                "gross_pnl": round(position["risk_budget"] * trade.gross_r, 8),
                "fees_pnl": round(position["risk_budget"] * trade.fees_r, 8),
                "spread_pnl": round(position["risk_budget"] * trade.spread_r, 8),
                "slippage_pnl": round(position["risk_budget"] * trade.slippage_r, 8),
                "funding_pnl": round(position["risk_budget"] * trade.funding_r, 8),
                "pnl": round(pnl, 8),
                "equity_before": round(equity_before, 8),
                "equity_after": round(equity, 8),
            })
            equity_curve.append({"time_ms": timestamp, "equity": round(equity, 8)})
            continue

        same_symbol_open = sum(1 for position in open_positions.values() if position["symbol"] == trade.symbol)
        if len(open_positions) >= max_concurrent_positions:
            rejected.append({"trade_id": trade.trade_id, "reason": "MAX_CONCURRENT_POSITIONS"})
            continue
        if same_symbol_open >= max_positions_per_symbol:
            rejected.append({"trade_id": trade.trade_id, "reason": "MAX_POSITIONS_PER_SYMBOL"})
            continue
        risk_budget = equity * risk_pct / 100
        notional = risk_budget / (trade.stop_distance_pct / 100)
        margin = notional / leverage_cap
        margin_limit = equity * max_margin_fraction
        if equity <= 0 or margin + reserved_margin > margin_limit + 1e-9:
            rejected.append({"trade_id": trade.trade_id, "reason": "INSUFFICIENT_FREE_MARGIN"})
            continue
        reserved_margin += margin
        open_positions[trade.trade_id] = {
            "risk_budget": risk_budget,
            "notional": notional,
            "margin": margin,
            "symbol": trade.symbol,
        }

    wins = sum(1 for item in closed if item["pnl"] > 0)
    gross_profit = sum(item["pnl"] for item in closed if item["pnl"] > 0)
    gross_loss = -sum(item["pnl"] for item in closed if item["pnl"] < 0)
    wins_r = [item["net_r"] for item in closed if item["net_r"] > 0]
    losses_r = [item["net_r"] for item in closed if item["net_r"] < 0]
    losing_streak = max_losing_streak = 0
    monthly: dict[str, dict[str, float]] = {}
    for item in closed:
        losing_streak = losing_streak + 1 if item["pnl"] < 0 else 0
        max_losing_streak = max(max_losing_streak, losing_streak)
        month = datetime.fromtimestamp(item["time_ms"] / 1000, tz=timezone.utc).strftime("%Y-%m")
        if month not in monthly:
            monthly[month] = {"start_equity": item["equity_before"], "end_equity": item["equity_after"]}
        else:
            monthly[month]["end_equity"] = item["equity_after"]
    monthly_returns = [
        {"month_utc": month, "start_equity": round(values["start_equity"], 8),
         "end_equity": round(values["end_equity"], 8),
         "return_pct": round((values["end_equity"] / values["start_equity"] - 1) * 100, 6)
         if values["start_equity"] > 0 else None}
        for month, values in sorted(monthly.items())
    ]
    net_pnl = equity - initial_equity if closed and not unmodelled_exclusions else None
    complete = not unmodelled_exclusions
    return {
        "schema_version": 1,
        "status": ("INCOMPLETE_UNMODELLED_OUTCOMES" if not complete
                   else "CALCULATED" if closed else "NO_VERIFIED_TRADES"),
        "scope": "hypothetical paper portfolio from verified, cost-complete outcomes",
        "assumptions": {
            "initial_equity": initial_equity,
            "risk_pct_of_realized_equity": risk_pct,
            "leverage_cap": leverage_cap,
            "max_margin_fraction": max_margin_fraction,
            "max_concurrent_positions": max_concurrent_positions,
            "max_positions_per_symbol": max_positions_per_symbol,
            "sizing": "risk_budget / stop_distance; margin = notional / leverage_cap",
            "net_r_definition": "gross_r - fees_r - spread_r - slippage_r - funding_r; all cost components are signed R multiples",
            "overlap_policy": "one position per symbol by default; cap global concurrency and reserve isolated margin",
            "simultaneous_entry_tie_break": "trade_id ascending for deterministic allocation",
            "drawdown_basis": "realized equity only; intratrade mark-to-market drawdown unavailable",
            "gap_policy": "exclude losses worse than -1R until executable gap-through-stop fills are modelled",
        },
        "trade_count": len(closed),
        "rejected_trade_count": len(rejected),
        "performance_complete": complete,
        "unmodelled_exclusions": unmodelled_exclusions,
        "win_rate_pct": round(wins / len(closed) * 100, 4) if closed else None,
        "expectancy_r": round(sum(item["net_r"] for item in closed) / len(closed), 6) if closed else None,
        "average_win_r": round(sum(wins_r) / len(wins_r), 6) if wins_r else None,
        "average_loss_r": round(sum(losses_r) / len(losses_r), 6) if losses_r else None,
        "max_losing_streak": max_losing_streak,
        "monthly_returns": monthly_returns,
        "profit_factor": round(gross_profit / gross_loss, 6) if gross_loss else None,
        "profit_factor_status": "CALCULATED" if gross_loss else ("NO_LOSSES" if gross_profit else "NO_PROFIT_OR_LOSS"),
        "net_pnl": round(net_pnl, 8) if net_pnl is not None else None,
        "net_return_pct": round(net_pnl / initial_equity * 100, 6) if net_pnl is not None else None,
        "final_equity": round(equity, 8) if complete else None,
        "max_realized_drawdown_pct": round(max_drawdown_pct, 6) if closed and complete else None,
        "closed_trades": closed,
        "rejected_trades": rejected,
        "equity_curve": equity_curve,
        "limitations": [
            "This calculator does not establish whether an entry was executable.",
            "Only independently verified closed outcomes with complete costs are accepted.",
            "Only closed outcomes are accepted; open positions are not simulated.",
            "Drawdown excludes unrealized intratrade price movement.",
            "This is not actual account performance or a promise of future returns.",
        ],
    }
