"""Portfolio-constrained replay for walk-forward scored signals.

Research only. Each cost_bps value is treated as a total round-trip cost
assumption per completed trade; it is not an exchange fee quote or fill model.
"""
from __future__ import annotations

import math
import numpy as np
import pandas as pd

HOUR_MS = 3_600_000


def replay_portfolio(scored: pd.DataFrame, cost_bps: float, *, max_positions: int = 5,
                     holding_hours: int = 4, initial_equity: float = 100.0,
                     allocation_fraction: float | None = None, ranking_column: str = "model_score") -> dict:
    """Replay signals chronologically, ranking simultaneous entries by model score only.

    Input timestamps are candle-open timestamps. Signal becomes actionable at the
    next candle open; the existing walk-forward target exits at the horizon candle
    close. Thus the modeled entry timestamp is t+1h and exit timestamp t+(h+1)h.
    Fixed notional is used to avoid implicit leverage/compounding across open trades.
    """
    required = {"time", "symbol", "probability_up", "threshold", "fwd_4h"}
    missing = required.difference(scored.columns)
    if missing:
        raise ValueError(f"missing replay columns: {sorted(missing)}")
    if max_positions < 1 or holding_hours != 4 or initial_equity <= 0:
        raise ValueError("max_positions and initial_equity must be positive; this replay requires holding_hours=4")
    if not math.isfinite(float(cost_bps)) or cost_bps < 0:
        raise ValueError("cost_bps must be finite and non-negative")
    allocation_fraction = (1.0 / max_positions) if allocation_fraction is None else allocation_fraction
    if not 0 < allocation_fraction <= 1:
        raise ValueError("allocation_fraction must be in (0, 1]")

    rows = scored.copy()
    rows["time"] = pd.to_numeric(rows["time"], errors="coerce")
    rows["probability_up"] = pd.to_numeric(rows["probability_up"], errors="coerce")
    rows["threshold"] = pd.to_numeric(rows["threshold"], errors="coerce")
    rows["fwd_4h"] = pd.to_numeric(rows["fwd_4h"], errors="coerce")
    rows = rows.dropna(subset=["time", "symbol", "probability_up", "threshold", "fwd_4h"])
    rows = rows.sort_values(["time", "symbol"], kind="mergesort")
    p = rows["probability_up"].to_numpy(float)
    threshold = rows["threshold"].to_numpy(float)
    rows["direction"] = np.where(p >= threshold, 1, np.where(p <= 1-threshold, -1, 0))
    rows = rows.loc[rows["direction"] != 0].copy()
    if ranking_column == "model_score":
        rows["score"] = (rows["probability_up"] - 0.5).abs()
    elif ranking_column in rows.columns:
        rows["score"] = pd.to_numeric(rows[ranking_column], errors="coerce")
        if rows["score"].isna().any():
            raise ValueError(f"ranking column {ranking_column!r} contains non-numeric or missing values")
    else:
        raise ValueError(f"unknown ranking column: {ranking_column}")
    rows["entry_time"] = rows["time"] + HOUR_MS
    rows["exit_time"] = rows["time"] + (holding_hours + 1) * HOUR_MS
    rows["raw_return"] = rows["direction"] * rows["fwd_4h"]
    rows = rows.sort_values(["entry_time", "score", "symbol"],
                            ascending=[True, False, True], kind="mergesort")

    cost = float(cost_bps) / 10_000.0
    fixed_notional = float(initial_equity) * float(allocation_fraction)
    open_positions: list[dict] = []
    closed: list[dict] = []
    skipped_capacity = 0
    skipped_duplicate = 0
    max_open = 0
    equity = float(initial_equity)
    equity_curve = [{"time": int(rows["entry_time"].min()) if len(rows) else 0,
                     "equity": equity}]
    for entry_time, batch in rows.groupby("entry_time", sort=True):
        still_open = []
        for pos in open_positions:
            if pos["exit_time"] <= entry_time:
                pnl = fixed_notional * pos["net_return"]
                equity += pnl
                closed.append({**pos, "pnl": pnl, "equity_after": equity})
                equity_curve.append({"time": pos["exit_time"], "equity": equity})
            else:
                still_open.append(pos)
        open_positions = still_open
        occupied = {pos["symbol"] for pos in open_positions}
        for row in batch.sort_values(["score", "symbol"], ascending=[False, True]).itertuples():
            symbol = str(row.symbol)
            if symbol in occupied:
                skipped_duplicate += 1
                continue
            if len(open_positions) >= max_positions:
                skipped_capacity += 1
                continue
            raw_return = float(row.raw_return)
            net_return = raw_return - cost
            pos = {
                "symbol": symbol, "signal_time": int(row.time),
                "entry_time": int(row.entry_time), "exit_time": int(row.exit_time),
                "direction": "LONG" if int(row.direction) > 0 else "SHORT",
                "score": float(row.score), "raw_return": raw_return,
                "net_return": net_return,
            }
            open_positions.append(pos)
            occupied.add(symbol)
            max_open = max(max_open, len(open_positions))

    for pos in sorted(open_positions, key=lambda x: (x["exit_time"], x["symbol"])):
        pnl = fixed_notional * pos["net_return"]
        equity += pnl
        closed.append({**pos, "pnl": pnl, "equity_after": equity})
        equity_curve.append({"time": pos["exit_time"], "equity": equity})

    returns = np.asarray([p["net_return"] for p in closed], dtype=float)
    pnls = np.asarray([p["pnl"] for p in closed], dtype=float)
    curve = np.asarray([point["equity"] for point in equity_curve], dtype=float)
    peaks = np.maximum.accumulate(curve) if len(curve) else np.array([initial_equity])
    drawdowns = curve / peaks - 1.0
    gross_profit = float(pnls[pnls > 0].sum()) if len(pnls) else 0.0
    gross_loss = float(abs(pnls[pnls < 0].sum())) if len(pnls) else 0.0
    if closed:
        timestamps = np.asarray([p["exit_time"] for p in closed], dtype=np.int64)
        clusters = np.floor_divide(timestamps, 72 * HOUR_MS)
        cluster_count = int(len(np.unique(clusters)))
        mean_return = float(returns.mean())
        cluster_se = None
        if cluster_count >= 4:
            scores = np.asarray([np.sum(returns[clusters == c] - mean_return)
                                 for c in np.unique(clusters)])
            variance = (cluster_count / (cluster_count - 1)) * float(np.sum(scores**2)) / len(returns)**2
            cluster_se = math.sqrt(max(variance, 0.0))
    else:
        cluster_count, cluster_se = 0, None

    symbol_stats = {}
    for symbol in sorted({p["symbol"] for p in closed}):
        vals = np.asarray([p["net_return"] for p in closed if p["symbol"] == symbol])
        symbol_stats[symbol] = {
            "trades": int(len(vals)),
            "mean_net_return_pct": round(float(vals.mean()) * 100, 5),
            "positive_pct": round(float((vals > 0).mean()) * 100, 2),
        }
    return {
        "assumptions": {
            "cost_interpretation": "total_round_trip_cost_assumption_per_trade; not verified fees or execution",
            "entry": "next candle open (signal timestamp + 1 hour)",
            "exit": "existing 4h target candle close (signal timestamp + 5 hours)",
            "allocation": "fixed 20% of initial equity per position; no leverage or compounding",
            "rank": ("abs(probability_up - 0.5), descending; symbol ascending tie-break" if ranking_column == "model_score" else f"{ranking_column}, descending; symbol ascending tie-break"),
            "max_positions": max_positions, "holding_hours": holding_hours, "ranking_column": ranking_column,
            "initial_equity": initial_equity, "allocation_fraction": allocation_fraction,
        },
        "signals_considered": int(len(rows)),
        "trades_taken": int(len(closed)),
        "skipped_capacity": int(skipped_capacity),
        "skipped_duplicate_symbol": int(skipped_duplicate),
        "max_concurrent_positions": int(max_open),
        "ending_equity": round(equity, 6),
        "total_return_pct": round((equity / initial_equity - 1) * 100, 5),
        "max_realized_drawdown_pct": round(float(drawdowns.min()) * 100, 5) if len(drawdowns) else 0.0,
        "drawdown_limitation": "realized-equity drawdown only; no intratrade mark-to-market path is available in hourly forward-return labels",
        "mean_trade_net_return_pct": round(float(returns.mean()) * 100, 5) if len(returns) else None,
        "median_trade_net_return_pct": round(float(np.median(returns)) * 100, 5) if len(returns) else None,
        "positive_trade_pct": round(float((returns > 0).mean()) * 100, 2) if len(returns) else None,
        "profit_factor": round(gross_profit / gross_loss, 5) if gross_loss > 0 else None,
        "time_cluster_count_72h": cluster_count,
        "clustered_standard_error_pct": round(cluster_se * 100, 5) if cluster_se is not None else None,
        "inference_status": "insufficient_independent_time_clusters" if cluster_count < 4 else "descriptive_only_requires_independent_holdout",
        "symbol_breakdown": symbol_stats,
        "closed_trades": closed,
    }
