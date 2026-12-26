"""Deterministic event-driven isolated-margin replay primitives.

Research-only. Inputs must contain timestamped executable-side quotes and mark
bars. This is intentionally separate from the legacy forward-return portfolio
replay, which has no path, spread, funding or liquidation information.
"""
from __future__ import annotations

import math
from typing import Iterable


def _positive(value, name):
    value = float(value)
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{name} must be finite and positive")
    return value


def _side(direction: str) -> int:
    if direction == "LONG":
        return 1
    if direction == "SHORT":
        return -1
    raise ValueError("direction must be LONG or SHORT")


def _fill_price(price: float, direction: int, *, entering: bool, slippage_bps: float) -> float:
    # Adverse slippage: pay more on a buy, receive less on a sell.
    buy = (direction == 1) if entering else (direction == -1)
    factor = 1.0 + slippage_bps / 10_000 if buy else 1.0 - slippage_bps / 10_000
    return price * factor


def simulate_isolated_margin_account(
    trades: Iterable[dict],
    *,
    initial_equity: float = 100.0,
    leverage: float = 5.0,
    margin_fraction_per_position: float = 0.20,
    max_positions: int = 5,
    taker_fee_rate: float = 0.0005,
    slippage_bps: float = 2.0,
    maintenance_margin_rate: float = 0.005,
    liquidation_fee_rate: float = 0.005,
) -> dict:
    """Replay trades with current-equity sizing, reserved isolated margin and mark paths.

    Required trade keys: symbol, direction, entry_time, entry_bid, entry_ask,
    exit_time, exit_bid, exit_ask. Optional: stop_price, mark_bars, funding.
    mark_bars are ordered dicts with time, mark, bid_open, bid_high, bid_low,
    ask_open, ask_high, ask_low. If a stop and liquidation are both possible
    within one bar, liquidation is checked first; stop wins over target logic.
    Funding rows use funding_time, funding_rate and mark_price.

    The model is deliberately isolated-margin, not cross-margin. It is not a
    substitute for exchange liquidation tiers or a calibrated exchange fill model.
    """
    initial_equity = _positive(initial_equity, "initial_equity")
    leverage = _positive(leverage, "leverage")
    if not 0 < margin_fraction_per_position <= 1:
        raise ValueError("margin_fraction_per_position must be in (0, 1]")
    if not isinstance(max_positions, int) or max_positions < 1:
        raise ValueError("max_positions must be a positive integer")
    for value, name in ((taker_fee_rate, "taker_fee_rate"),
                        (slippage_bps, "slippage_bps"),
                        (maintenance_margin_rate, "maintenance_margin_rate"),
                        (liquidation_fee_rate, "liquidation_fee_rate")):
        if not math.isfinite(float(value)) or float(value) < 0:
            raise ValueError(f"{name} must be finite and non-negative")
    if slippage_bps >= 10_000:
        raise ValueError("slippage_bps must be below 10000")

    candidates = sorted(list(trades), key=lambda x: (int(x["entry_time"]), str(x["symbol"])))
    balance = initial_equity
    locked_margin = 0.0
    open_positions = []
    open_symbols = set()
    closed = []
    skipped = {"capacity": 0, "insufficient_margin": 0, "duplicate_symbol": 0}
    equity_curve = [{"time": int(candidates[0]["entry_time"]) if candidates else 0, "equity": balance}]
    peak_equity = balance
    max_drawdown = 0.0
    max_open = 0

    def settle(position):
        nonlocal balance, locked_margin, peak_equity, max_drawdown
        balance += position["gross_pnl"] - position["exit_fee"] - position["liquidation_fee"]
        locked_margin -= position["margin"]
        open_symbols.discard(position["symbol"])
        balance = max(0.0, balance)
        peak_equity = max(peak_equity, balance)
        drawdown = balance / peak_equity - 1.0 if peak_equity else -1.0
        max_drawdown = min(max_drawdown, drawdown)
        position["account_balance_after"] = round(balance, 8)
        equity_curve.append({"time": position["exit_time"], "equity": balance})
        closed.append(position)

    for trade in candidates:
        symbol = str(trade["symbol"])
        direction = _side(str(trade["direction"]))
        entry_time, requested_exit_time = int(trade["entry_time"]), int(trade["exit_time"])
        if requested_exit_time <= entry_time:
            raise ValueError("exit_time must be after entry_time")

        matured = [p for p in open_positions if p["exit_time"] <= entry_time]
        for position in sorted(matured, key=lambda p: (p["exit_time"], p["symbol"])):
            settle(position)
            open_positions.remove(position)

        if symbol in open_symbols:
            skipped["duplicate_symbol"] += 1
            continue
        if len(open_positions) >= max_positions:
            skipped["capacity"] += 1
            continue

        free_margin = max(0.0, balance - locked_margin)
        fee_reserve_factor = 1.0 + leverage * taker_fee_rate
        margin = min(balance * margin_fraction_per_position,
                     free_margin / fee_reserve_factor)
        if margin <= 1e-12:
            skipped["insufficient_margin"] += 1
            continue

        bid, ask = _positive(trade["entry_bid"], "entry_bid"), _positive(trade["entry_ask"], "entry_ask")
        if ask < bid:
            raise ValueError("entry ask must be >= bid")
        entry_quote = ask if direction == 1 else bid
        entry_fill = _fill_price(entry_quote, direction, entering=True, slippage_bps=slippage_bps)
        notional = margin * leverage
        quantity = notional / entry_fill
        entry_fee = notional * taker_fee_rate
        balance -= entry_fee
        locked_margin += margin
        open_symbols.add(symbol)

        funding_cost = 0.0
        outcome = "time_exit"
        exit_time_actual = requested_exit_time
        exit_quote = None
        stop = trade.get("stop_price")
        stop = _positive(stop, "stop_price") if stop is not None else None
        timeline = []
        for item in trade.get("funding", []):
            stamp = int(item["funding_time"])
            if entry_time < stamp <= requested_exit_time:
                timeline.append((stamp, 0, item))
        for bar in trade.get("mark_bars", []):
            stamp = int(bar["time"])
            if entry_time < stamp <= requested_exit_time:
                timeline.append((stamp, 1, bar))
        for stamp, event_type, item in sorted(timeline, key=lambda x: (x[0], x[1])):
            if event_type == 0:
                mark = _positive(item["mark_price"], "funding mark_price")
                rate = float(item["funding_rate"])
                if not math.isfinite(rate):
                    raise ValueError("funding_rate must be finite")
                funding_cost += rate * direction * quantity * mark
                continue
            mark = _positive(item["mark"], "mark")
            unrealized = direction * (mark - entry_fill) * quantity
            isolated_equity = margin + unrealized - entry_fee - funding_cost
            maintenance = notional * maintenance_margin_rate
            if isolated_equity <= maintenance:
                raw_exit = _positive(item["bid_open"] if direction == 1 else item["ask_open"], "liquidation open")
                exit_quote = raw_exit
                outcome, exit_time_actual = "liquidation", stamp
                break
            if stop is not None:
                if direction == 1 and float(item["bid_low"]) <= stop:
                    exit_quote = _positive(min(float(item["bid_open"]), stop), "long stop fill")
                    outcome, exit_time_actual = "stop", stamp
                    break
                if direction == -1 and float(item["ask_high"]) >= stop:
                    exit_quote = _positive(max(float(item["ask_open"]), stop), "short stop fill")
                    outcome, exit_time_actual = "stop", stamp
                    break
        # Funding is charged only at settlements reached before the actual exit.
        if exit_time_actual < requested_exit_time:
            funding_cost = sum(
                float(item["funding_rate"]) * direction
                * quantity * float(item["mark_price"])
                for item in trade.get("funding", [])
                if entry_time < int(item["funding_time"]) <= exit_time_actual
            )
        balance -= funding_cost

        if exit_quote is None:
            exit_bid = _positive(trade["exit_bid"], "exit_bid")
            exit_ask = _positive(trade["exit_ask"], "exit_ask")
            if exit_ask < exit_bid:
                raise ValueError("exit ask must be >= bid")
            exit_quote = exit_bid if direction == 1 else exit_ask
        exit_fill = _fill_price(exit_quote, direction, entering=False, slippage_bps=slippage_bps)
        raw_pnl = direction * (exit_fill - entry_fill) * quantity
        exit_notional = abs(exit_fill * quantity)
        exit_fee = exit_notional * taker_fee_rate
        liquidation_fee = exit_notional * liquidation_fee_rate if outcome == "liquidation" else 0.0
        pnl = max(raw_pnl, -margin)
        position = {
            "symbol": symbol, "direction": trade["direction"],
            "entry_time": entry_time, "exit_time": exit_time_actual,
            "exit_reason": outcome, "margin": round(margin, 8),
            "notional": round(notional, 8), "quantity": round(quantity, 12),
            "entry_quote": entry_quote, "entry_fill": entry_fill,
            "exit_quote": exit_quote, "exit_fill": exit_fill,
            "gross_pnl": round(pnl, 8), "entry_fee": round(entry_fee, 8),
            "exit_fee": round(exit_fee, 8), "funding_cost": round(funding_cost, 8),
            "liquidation_fee": round(liquidation_fee, 8),
            "net_pnl": round(pnl - entry_fee - exit_fee - liquidation_fee - funding_cost, 8),
            "isolated_loss_capped": bool(raw_pnl < -margin),
            "total_costs": round(entry_fee + exit_fee + liquidation_fee + funding_cost, 8),
        }
        open_positions.append(position)
        max_open = max(max_open, len(open_positions))

    for position in sorted(open_positions, key=lambda p: (p["exit_time"], p["symbol"])):
        settle(position)

    closed.sort(key=lambda p: (p["exit_time"], p["entry_time"], p["symbol"]))

    wins = sum(max(0.0, x["net_pnl"]) for x in closed)
    losses = abs(sum(min(0.0, x["net_pnl"]) for x in closed))
    return {
        "model": "isolated_margin_event_replay_v1",
        "initial_equity": initial_equity,
        "ending_equity": round(balance, 8),
        "return_pct": round((balance / initial_equity - 1) * 100, 6),
        "max_realized_drawdown_pct": round(max_drawdown * 100, 6),
        "max_positions": max_positions,
        "max_concurrent_positions": max_open,
        "trades_closed": len(closed),
        "skipped": skipped,
        "profit_factor": round(wins / losses, 6) if losses else None,
        "assumptions": {
            "margin_mode": "isolated_per_position",
            "position_sizing": "margin_fraction_of_current_account_balance_capped_by_free_margin",
            "notional": "reserved_margin_times_leverage",
            "entry_exit": "LONG enters ask and exits bid; SHORT enters bid and exits ask",
            "funding": "settlement rows strictly after entry and at or before exit; positive rate charges longs",
            "stop_gap": "LONG stop uses min(bid_open, stop); SHORT stop uses max(ask_open, stop)",
            "liquidation": "isolated margin + unrealized PnL less entry fee/funding <= maintenance margin",
            "loss_limit": "isolated position loss capped at reserved margin; not an exchange liquidation guarantee",
            "limitations": ["no cross-margin netting", "no partial fills or order-book queue model",
                           "mark bars and funding must be supplied by caller", "real exchange liquidation tiers not modeled",\n                           "drawdown is realized-only; no portfolio mark-to-market path is reported"],
        },
        "closed_trades": closed,
        "equity_curve": equity_curve,
    }
