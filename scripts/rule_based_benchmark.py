"""Pre-registered, causal rule baselines for walk-forward research.

Rules use only completed-candle features at time t. Forward returns are
consumed only by the evaluator, never by signal construction.
"""
from __future__ import annotations

import numpy as np
import pandas as pd


RULE_NAMES = ("momentum", "mean_reversion", "breakout", "btc_regime_momentum")


def _safe_numeric(frame: pd.DataFrame, column: str) -> pd.Series:
    if column not in frame:
        return pd.Series(np.nan, index=frame.index, dtype=float)
    return pd.to_numeric(frame[column], errors="coerce")


def generate_rule_signals(panel: pd.DataFrame, horizon: int) -> dict[str, pd.DataFrame]:
    """Return one row per symbol/time with fixed, non-optimized rule directions."""
    if horizon not in (1, 4, 12, 24):
        raise ValueError("horizon must be one of 1, 4, 12, 24 hours")
    required = {"time", "symbol", "close", "high", "low", "volume",
                f"fwd_{horizon}h", "label_" + str(horizon) + "h"}
    missing = required.difference(panel.columns)
    if missing:
        raise ValueError(f"panel missing required columns: {sorted(missing)}")

    out = panel.sort_values(["symbol", "time"]).copy()
    # Derive the exact horizon return from the close series. The research
    # feature schema has ret_1h/3h/6h/12h/24h but deliberately no ret_4h;
    # reading ret_4h silently produced all-NaN momentum and zero 4h signals.
    momentum = out.groupby("symbol", sort=False)["close"].pct_change(
        periods=horizon, fill_method=None
    )
    atr = _safe_numeric(out, "atr_pct_14")
    # Volatility-scaled minimum movement; fixed ex ante, no test-period tuning.
    momentum_floor = (atr * np.sqrt(horizon) * 0.25).clip(lower=0.001)
    momentum_dir = pd.Series(
        np.where(momentum.abs() >= momentum_floor, np.sign(momentum), 0),
        index=out.index, dtype=float,
    )

    range_pos = _safe_numeric(out, "range_pos_24")
    ema_gap = _safe_numeric(out, "ema_gap_12_26")
    # Fade extreme 24h range positions only when the EMA trend is modest.
    mean_reversion_dir = pd.Series(
        np.where((range_pos <= 0.10) & (ema_gap.abs() <= 0.01), 1,
        np.where((range_pos >= 0.90) & (ema_gap.abs() <= 0.01), -1, 0)),
        index=out.index, dtype=float,
    )

    # Exclude current candle from breakout boundaries: shift(1) is essential.
    grouped = out.groupby("symbol", sort=False)
    prior_high = grouped["high"].transform(
        lambda values: values.shift(1).rolling(24, min_periods=18).max()
    )
    prior_low = grouped["low"].transform(
        lambda values: values.shift(1).rolling(24, min_periods=18).min()
    )
    volume_z = _safe_numeric(out, "volume_z_24")
    breakout_dir = pd.Series(
        np.where((out["close"] > prior_high) & (volume_z >= 0.5), 1,
        np.where((out["close"] < prior_low) & (volume_z >= 0.5), -1, 0)),
        index=out.index, dtype=float,
    )

    btc_ret = _safe_numeric(out, "btc_ret_24h")
    btc_regime_dir = momentum_dir.where(
        ((momentum_dir > 0) & (btc_ret > 0)) |
        ((momentum_dir < 0) & (btc_ret < 0)), 0
    )

    directions = {
        "momentum": momentum_dir,
        "mean_reversion": mean_reversion_dir,
        "breakout": breakout_dir,
        "btc_regime_momentum": btc_regime_dir,
    }
    # Strategy-specific evidence: do not rank a range fade or breakout by
    # momentum magnitude. All evidence is causal and uses completed candle t.
    momentum_strength = (momentum.abs() / momentum_floor.replace(0, np.nan)).replace(
        [np.inf, -np.inf], np.nan
    ).fillna(1.0).clip(1.0, 5.0)
    edge_distance = pd.Series(
        np.where(breakout_dir > 0, (out["close"] / prior_high) - 1.0,
        np.where(breakout_dir < 0, (prior_low / out["close"]) - 1.0, 0.0)),
        index=out.index, dtype=float,
    )
    atr_safe = atr.clip(lower=0.0001)
    breakout_strength = (
        1.0 + (edge_distance.clip(lower=0) / atr_safe).clip(0, 3)
        + ((_safe_numeric(out, "volume_z_24") - 0.5).clip(lower=0, upper=4) * 0.25)
    ).clip(1.0, 5.0)
    range_extreme = (0.10 - pd.concat([range_pos, 1.0 - range_pos], axis=1).min(axis=1)).clip(lower=0)
    mean_reversion_strength = (
        1.0 + (range_extreme / 0.10).clip(0, 2)
        + ((0.01 - ema_gap.abs()).clip(lower=0) / 0.01).clip(0, 1)
    ).clip(1.0, 5.0)
    strengths = {
        "momentum": momentum_strength,
        "mean_reversion": mean_reversion_strength,
        "breakout": breakout_strength,
        "btc_regime_momentum": momentum_strength,
    }
    result = {}
    return_col = f"fwd_{horizon}h"
    label_col = f"label_{horizon}h"
    for name, direction in directions.items():
        scored = out[["time", "symbol", return_col, label_col]].copy()
        scored["direction"] = direction.astype(float)
        scored = scored.loc[
            scored["direction"].ne(0)
            & scored[return_col].notna()
            & scored[label_col].notna()
        ].copy()
        # Confidence is based on the evidence appropriate to this rule.
        strength = strengths[name]
        confidence = (0.60 + (strength - 1.0) * 0.075).clip(0.60, 0.90)
        scored["probability_up"] = np.where(
            scored["direction"] > 0,
            confidence.loc[scored.index].to_numpy(),
            1.0 - confidence.loc[scored.index].to_numpy(),
        )
        scored["threshold"] = 0.60
        scored["rule_strength"] = strength.loc[scored.index].to_numpy()
        result[name] = scored.reset_index(drop=True)
    return result


def summarize_rule_signals(scored: pd.DataFrame, cost_bps: float) -> dict:
    """Summarize a concatenated set of disjoint test-fold rule signals."""
    if scored.empty:
        return {
            "signals": 0, "coverage_note": "No eligible rule signals in test folds",
            "mean_net_return_pct": None, "median_net_return_pct": None,
            "profit_factor": None, "positive_net_signal_pct": None,
            "cluster_count": 0, "clustered_standard_error_pct": None,
        }
    direction = scored["direction"].to_numpy(dtype=float)
    gross = direction * scored["forward_return"].to_numpy(dtype=float)
    net = gross - float(cost_bps) / 10_000
    losses = abs(net[net < 0].sum())
    se, clusters = _cluster_se(net, scored["time"].to_numpy())
    return {
        "signals": int(len(net)),
        "mean_net_return_pct": round(float(net.mean() * 100), 5),
        "median_net_return_pct": round(float(np.median(net) * 100), 5),
        "profit_factor": round(float(net[net > 0].sum() / losses), 4) if losses else None,
        "positive_net_signal_pct": round(float((net > 0).mean() * 100), 2),
        "cluster_count": clusters,
        "clustered_standard_error_pct": round(se * 100, 5) if se is not None else None,
        "cost_bps_round_trip_assumption": float(cost_bps),
    }


def _cluster_se(values, timestamps, block_hours=72):
    values = np.asarray(values, dtype=float)
    stamps = np.asarray(timestamps, dtype=np.int64)
    if len(values) < 2:
        return None, 0
    groups = np.floor_divide(stamps, block_hours * 3_600_000)
    unique = np.unique(groups)
    if len(unique) < 4:
        return None, int(len(unique))
    mean = float(values.mean())
    sums = np.array([np.sum(values[groups == key] - mean) for key in unique])
    variance = (len(unique) / (len(unique) - 1)) * float(np.sum(sums ** 2)) / len(values) ** 2
    return float(np.sqrt(max(variance, 0.0))), int(len(unique))
