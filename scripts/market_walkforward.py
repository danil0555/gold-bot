#!/usr/bin/env python3
"""Rolling walk-forward market-regime research using public BingX USDT-M data.

Screening only: no credentials, private endpoints, database, or order placement.
Each test block is strictly later than its training/validation data. Labels are
purged at fold boundaries so their forward holding windows do not cross splits.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import time
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from scripts.portfolio_replay import replay_portfolio
from scripts.rule_based_benchmark import generate_rule_signals, summarize_rule_signals, RULE_NAMES

from scripts.market_research import (
    BINGX_FEATURES,
    INTERVAL_MS,
    _clustered_standard_error,
    _metrics,
    _select_available_features,
    _select_threshold,
    build_panel,
    discover_universe,
    fetch_klines,
)


def make_walk_forward_folds(start_ms, end_ms, train_days=60, validation_days=30, test_days=30, step_days=30):
    """Expanding-window folds with disjoint validation/test blocks."""
    if min(train_days, validation_days, test_days, step_days) <= 0:
        raise ValueError("fold durations must be positive")
    if step_days < test_days:
        raise ValueError("step_days must be >= test_days to avoid overlapping test blocks")
    day = 86_400_000
    folds = []
    first_test = start_ms + (train_days + validation_days) * day
    test_start = first_test
    index = 0
    while test_start + test_days * day <= end_ms:
        validation_start = test_start - validation_days * day
        folds.append({
            "fold": index + 1,
            "train_start_ms": int(start_ms),
            "train_end_ms": int(validation_start),
            "validation_start_ms": int(validation_start),
            "validation_end_ms": int(test_start),
            "test_start_ms": int(test_start),
            "test_end_ms": int(test_start + test_days * day),
        })
        test_start += step_days * day
        index += 1
    return folds


def summarize_hourly_data_quality(frames, expected_start_ms=None, expected_end_ms=None):
    """Report internal and requested-window leading/trailing gaps before indicators."""
    report = {}
    use_expected_window = expected_start_ms is not None and expected_end_ms is not None
    if use_expected_window:
        first_expected = ((int(expected_start_ms) + INTERVAL_MS - 1) // INTERVAL_MS) * INTERVAL_MS
        end_exclusive = (int(expected_end_ms) // INTERVAL_MS) * INTERVAL_MS
        expected_grid = np.arange(first_expected, max(first_expected, end_exclusive), INTERVAL_MS, dtype=np.int64)
    else:
        expected_grid = None
    for symbol, frame in frames.items():
        if frame is None or frame.empty or "time" not in frame:
            expected = int(len(expected_grid)) if expected_grid is not None else 0
            report[symbol] = {
                "observed_rows": 0, "expected_rows": expected,
                "missing_hours": None, "missing_hours_total": expected if expected_grid is not None else None,
                "leading_missing_hours": expected if expected_grid is not None else None,
                "trailing_missing_hours": 0 if expected_grid is not None else None,
                "internal_missing_hours": 0 if expected_grid is not None else None,
            }
            continue
        times = pd.to_numeric(frame["time"], errors="coerce").dropna().astype("int64")
        on_grid_mask = times % INTERVAL_MS == 0
        aligned = times[on_grid_mask].drop_duplicates().sort_values()
        off_grid = int(len(times) - int(on_grid_mask.sum()))
        if expected_grid is not None:
            observed_times = aligned[(aligned >= first_expected) & (aligned < end_exclusive)].to_numpy(dtype=np.int64)
            observed_set = set(observed_times.tolist())
            expected_count = int(len(expected_grid))
            observed_count = len(observed_set)
            missing_total = max(0, expected_count - observed_count)
            if observed_count:
                first_observed = int(observed_times[0])
                last_observed = int(observed_times[-1])
                leading = int(max(0, (first_observed - first_expected) // INTERVAL_MS))
                trailing = int(max(0, (end_exclusive - last_observed) // INTERVAL_MS - 1))
            else:
                leading, trailing = expected_count, 0
            internal = max(0, missing_total - leading - trailing)
            missing_indices = np.array([i for i, stamp in enumerate(expected_grid) if int(stamp) not in observed_set], dtype=np.int64)
            if len(missing_indices):
                breaks = np.where(np.diff(missing_indices) > 1)[0] + 1
                largest_gap = int(max(len(run) for run in np.split(missing_indices, breaks)))
            else:
                largest_gap = 0
            report[symbol] = {
                "observed_rows": observed_count,
                "expected_rows": expected_count,
                "missing_hours": internal,
                "missing_hours_total": missing_total,
                "leading_missing_hours": leading,
                "trailing_missing_hours": trailing,
                "internal_missing_hours": internal,
                "missing_pct": round(missing_total / expected_count * 100, 3) if expected_count else 0.0,
                "off_grid_rows": off_grid,
                "largest_gap_hours": largest_gap,
                "expected_start_utc": _time_text(first_expected) if expected_count else None,
                "expected_end_exclusive_utc": _time_text(end_exclusive) if expected_count else None,
            }
            continue
        if aligned.empty:
            report[symbol] = {
                "observed_rows": 0, "expected_rows": 0,
                "missing_hours": None, "off_grid_rows": off_grid,
            }
            continue
        expected = int((int(aligned.iloc[-1]) - int(aligned.iloc[0])) // INTERVAL_MS + 1)
        observed = int(len(aligned))
        gaps = np.diff(aligned.to_numpy()) // INTERVAL_MS - 1
        report[symbol] = {
            "observed_rows": observed,
            "expected_rows": expected,
            "missing_hours": max(0, expected - observed),
            "missing_pct": round(max(0, expected - observed) / expected * 100, 3),
            "off_grid_rows": off_grid,
            "largest_gap_hours": int(gaps.max()) if len(gaps) else 0,
        }
    return report


def top_signal_outliers(scored, label_col, return_col, cost_bps, limit=20):
    """Return bounded worst/best emitted rows so extreme PnL can be audited."""
    if scored.empty:
        return {"worst": [], "best": []}
    probabilities = scored["probability_up"].to_numpy(dtype=float)
    thresholds = scored["threshold"].to_numpy(dtype=float)
    direction = np.where(probabilities >= thresholds, 1, np.where(probabilities <= 1 - thresholds, -1, 0))
    selected = scored.loc[direction != 0].copy()
    if selected.empty:
        return {"worst": [], "best": []}
    selected["direction"] = np.where(direction[direction != 0] > 0, "LONG", "SHORT")
    selected["raw_forward_return_pct"] = selected[return_col].astype(float) * 100
    selected["net_return_pct"] = (
        direction[direction != 0] * selected[return_col].astype(float).to_numpy() - cost_bps / 10_000
    ) * 100
    selected["time_utc"] = selected["time"].map(_time_text)
    fields = ["symbol", "time_utc", "direction", "probability_up", "threshold",
              "raw_forward_return_pct", "net_return_pct"]
    worst = selected.nsmallest(limit, "net_return_pct")[fields].to_dict("records")
    best = selected.nlargest(limit, "net_return_pct")[fields].to_dict("records")
    return {"worst": worst, "best": best}


def add_cross_sectional_context(panel):
    """Cross-sectional breadth/dispersion available at the same completed hour."""
    out = panel.copy()
    grouped = out.groupby("time", sort=False)["ret_24h"]
    out["market_breadth_24h"] = grouped.transform(lambda values: (values.dropna() > 0).mean() if values.notna().any() else np.nan)
    out["market_dispersion_24h"] = grouped.transform("std")
    return out


def assign_regimes(panel, training_mask):
    """Regime thresholds are estimated only from the current fold's training rows."""
    out = panel.copy()
    train_vol = out.loc[training_mask, "btc_rv_24h"].dropna()
    vol_cut = float(train_vol.quantile(0.70)) if len(train_vol) else math.inf
    out["btc_trend_regime"] = np.select(
        [out["btc_ret_24h"] >= 0.01, out["btc_ret_24h"] <= -0.01],
        ["up", "down"], default="sideways",
    )
    out["btc_vol_regime"] = np.where(out["btc_rv_24h"] >= vol_cut, "high_vol", "normal_vol")
    out["btc_regime"] = out["btc_trend_regime"] + "_" + out["btc_vol_regime"]
    out["breadth_regime"] = np.select(
        [out["market_breadth_24h"] >= 0.60, out["market_breadth_24h"] <= 0.40],
        ["risk_on_breadth", "risk_off_breadth"], default="mixed_breadth",
    )
    return out, vol_cut


def metrics_with_row_thresholds(y_true, probabilities, forward_returns, costs, thresholds, timestamps):
    """Aggregate folds without replacing each fold's selected threshold by an average."""
    y = np.asarray(y_true, dtype=int)
    p = np.asarray(probabilities, dtype=float)
    r = np.asarray(forward_returns, dtype=float)
    t = np.asarray(thresholds, dtype=float)
    direction = np.where(p >= t, 1, np.where(p <= 1 - t, -1, 0))
    mask = direction != 0
    net = direction[mask] * r[mask] - costs
    se, clusters = _clustered_standard_error(net, np.asarray(timestamps)[mask], block_hours=72)
    if len(net):
        q01, q99 = np.quantile(net, [0.01, 0.99])
        clipped_mean = float(np.clip(net, q01, q99).mean())
        positive_sum = float(net[net > 0].sum())
        top_n = max(1, int(math.ceil(len(net) * 0.01)))
        top_positive = float(np.sort(net[net > 0])[-top_n:].sum()) if (net > 0).any() else 0.0
    else:
        q01 = q99 = clipped_mean = positive_sum = top_positive = None
    return {
        "observations": int(len(y)),
        "signals": int(mask.sum()),
        "coverage_pct": round(float(mask.mean() * 100), 2) if len(mask) else 0.0,
        "direction_accuracy_pct": round(float(((p >= 0.5).astype(int) == y).mean() * 100), 2) if len(y) else None,
        "signal_direction_accuracy_pct": round(float((direction[mask] == np.where(r[mask] > 0, 1, -1)).mean() * 100), 2) if mask.any() else None,
        "mean_net_return_pct": round(float(net.mean() * 100), 5) if len(net) else None,
        "winsorized_mean_net_return_pct": round(clipped_mean * 100, 5) if clipped_mean is not None else None,
        "median_net_return_pct": round(float(np.median(net) * 100), 5) if len(net) else None,
        "net_return_p01_pct": round(float(q01) * 100, 5) if q01 is not None else None,
        "net_return_p99_pct": round(float(q99) * 100, 5) if q99 is not None else None,
        "net_return_min_pct": round(float(net.min()) * 100, 5) if len(net) else None,
        "net_return_max_pct": round(float(net.max()) * 100, 5) if len(net) else None,
        "top_1pct_positive_pnl_share_pct": round(top_positive / positive_sum * 100, 3) if positive_sum and positive_sum > 0 else None,
        "positive_net_signal_pct": round(float((net > 0).mean() * 100), 2) if len(net) else None,
        "net_profit_factor": round(float(net[net > 0].sum() / abs(net[net < 0].sum())), 4) if (net < 0).any() and (net > 0).any() else None,
        "uncertainty_method": "72h_time_block_clustered",
        "cluster_count": clusters,
        "clustered_standard_error_pct": round(se * 100, 5) if se is not None else None,
    }


def enforce_validation_abstention(threshold, threshold_report):
    """Do not emit test-period signals when validation has no positive conservative edge."""
    if threshold_report.get("method") != "validation_mean_net_return_minus_one_standard_error":
        return 1.01, {
            **threshold_report,
            "deployment_decision": "abstain",
            "reason": "validation_threshold_not_supported_by_sufficient_signals",
        }
    score = threshold_report.get("validation_score_pct")
    clusters = threshold_report.get("validation_cluster_count", 0)
    if score is None or score <= 0 or clusters < 4:
        return 1.01, {
            **threshold_report,
            "deployment_decision": "abstain",
            "reason": "no_positive_validation_edge_after_uncertainty_penalty_or_too_few_time_clusters",
        }
    return threshold, {**threshold_report, "deployment_decision": "validation_candidate_only"}


def _time_text(value):
    return datetime.fromtimestamp(value / 1000, tz=timezone.utc).isoformat()


def _evaluate_fold(train, valid, test, features, label_col, return_col, cost_bps, fallback_threshold, horizon_hours=0, optuna_trials=0):
    from sklearn.ensemble import HistGradientBoostingClassifier
    from sklearn.impute import SimpleImputer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    models = {
        "logistic": make_pipeline(
            SimpleImputer(strategy="median"), StandardScaler(),
            LogisticRegression(max_iter=1200, class_weight="balanced", C=0.2),
        ),
        "hist_gradient_boosting": make_pipeline(
            SimpleImputer(strategy="median"),
            HistGradientBoostingClassifier(
                max_iter=120, learning_rate=0.05, max_leaf_nodes=15,
                l2_regularization=2.0, random_state=17,
            ),
        ),
    }
    tuning_report = None
    if optuna_trials and horizon_hours == 4:
        from scripts.nested_optuna_tuning import tune_hist_gradient_boosting
        tuning_report = tune_hist_gradient_boosting(train, features, label_col=label_col, return_col=return_col, horizon_hours=horizon_hours, cost_bps=cost_bps, trials=optuna_trials)
        if tuning_report['status'] == 'candidate':
            models['hist_gradient_boosting_optuna'] = make_pipeline(SimpleImputer(strategy='median'), HistGradientBoostingClassifier(random_state=17, **tuning_report['best_params']))
    results = {}
    for name, model in models.items():
        model.fit(train[features], train[label_col].astype(int))
        classes = list(model[-1].classes_)
        if len(classes) < 2:
            results[name] = {"status": "single_class_training_fold"}
            continue
        valid_prob = model.predict_proba(valid[features])[:, classes.index(1)]
        threshold, threshold_report = _select_threshold(
            valid[label_col].to_numpy(), valid_prob, valid[return_col].to_numpy(),
            cost_bps / 10_000, fallback_threshold,
            timestamps=valid["time"].to_numpy(),
        )
        threshold, threshold_report = enforce_validation_abstention(
            threshold, threshold_report
        )
        test_prob = model.predict_proba(test[features])[:, classes.index(1)]
        cost_metrics = {}
        for bps in (cost_bps, 20, 30):
            cost_metrics[f"{bps}bps"] = _metrics(
                test[label_col].to_numpy(), test_prob, test[return_col].to_numpy(),
                bps / 10_000, threshold, timestamps=test["time"].to_numpy(),
            )
        scored = test[["time", "symbol", "btc_regime", "breadth_regime", label_col, return_col]].copy()
        scored["probability_up"] = test_prob
        scored["threshold"] = threshold
        results[name] = {
            "threshold_selection": threshold_report,
            "cost_sensitivity": cost_metrics,
            "scored_rows": scored,
        }
    if tuning_report is not None:
        results['nested_optuna_tuning'] = tuning_report
    return results



def random_ranking_control(scored, cost_bps, *, seeds=100, crypto_only=False):
    """Compare model ordering with random ordering of the exact same eligible signals."""
    pool = scored
    if crypto_only:
        # Exclude tokenized equities/indices (NCS*), tokenized commodities (NCCO*),
        # and gold-backed XAUT so this is a crypto-only universe.
        symbols = pool["symbol"].astype(str)
        pool = pool.loc[~symbols.str.startswith(("NCS", "NCCO"))]
        pool = pool.loc[pool["symbol"].astype(str) != "XAUT-USDT"]
    model_result = replay_portfolio(pool, cost_bps, max_positions=5, holding_hours=4)
    selection_pool = "crypto_only_excluding_NCS_NCCO_and_XAUT" if crypto_only else "all_walk_forward_symbols"
    model_return = float(model_result["total_return_pct"])
    # A model that emits no executable trades has no meaningful percentile
    # against random rankings; never present the degenerate 100% as success.
    if int(model_result["trades_taken"]) == 0:
        return {
            "selection_pool": selection_pool,
            "comparison_status": "no_model_trades_no_ranking_comparison",
            "random_seeds": seeds,
            "random_return_p10_pct": None,
            "random_return_median_pct": None,
            "random_return_p90_pct": None,
            "random_return_mean_pct": None,
            "model_return_pct": round(model_return, 5),
            "random_runs_beaten_by_model_pct": None,
            "model_percentile_vs_random": None,
            "random_trade_count_median": None,
            "model_trades_taken": 0,
            "model_max_concurrent_positions": model_result["max_concurrent_positions"],
            "model_skipped_capacity": model_result["skipped_capacity"],
            "model_skipped_duplicate_symbol": model_result["skipped_duplicate_symbol"],
            "warning": "No executable model trades; percentile comparison is not applicable.",
        }
    random_returns, random_trades = [], []
    for seed in range(seeds):
        ranked = pool.copy()
        ranked["random_rank"] = np.random.default_rng(seed).random(len(ranked))
        result = replay_portfolio(
            ranked, cost_bps, max_positions=5, holding_hours=4,
            ranking_column="random_rank",
        )
        random_returns.append(float(result["total_return_pct"]))
        random_trades.append(int(result["trades_taken"]))
    values = np.asarray(random_returns, dtype=float)
    return {
        "selection_pool": selection_pool,
        "comparison_status": "compared",
        "random_seeds": seeds,
        "random_return_p10_pct": round(float(np.quantile(values, 0.10)), 5),
        "random_return_median_pct": round(float(np.median(values)), 5),
        "random_return_p90_pct": round(float(np.quantile(values, 0.90)), 5),
        "random_return_mean_pct": round(float(values.mean()), 5),
        "model_return_pct": round(model_return, 5),
        "random_runs_beaten_by_model_pct": round(float((values < model_return).mean() * 100), 2),
        "model_percentile_vs_random": round(float((values <= model_return).mean() * 100), 2),
        "random_trade_count_median": round(float(np.median(random_trades)), 1),
        "model_trades_taken": model_result["trades_taken"],
        "model_max_concurrent_positions": model_result["max_concurrent_positions"],
        "model_skipped_capacity": model_result["skipped_capacity"],
        "model_skipped_duplicate_symbol": model_result["skipped_duplicate_symbol"],
        "warning": "Conditional ranking control over the model's own eligible signal pool; it does not test signal generation against no-trade or an independent strategy.",
    }


def run(args):
    now = int(time.time() * 1000)
    evaluation_start = now - args.days * 86_400_000
    fetch_start = evaluation_start - 10 * 86_400_000
    universe = discover_universe(args.universe, args.min_quote_volume)
    frames = {}
    for item in universe:
        symbol = item["symbol"]
        print(f"FETCH {symbol}", flush=True)
        try:
            frame = fetch_klines(symbol, fetch_start, now)
            frame = frame.loc[frame["time"] + INTERVAL_MS <= now].copy().reset_index(drop=True)
            if len(frame) < args.days * 24 * 0.90:
                print(f"SKIP_INCOMPLETE {symbol}: {len(frame)} candles", flush=True)
                continue
            frames[symbol] = frame
        except Exception as exc:
            print(f"SKIP_DATA_ERROR {symbol}: {exc}", flush=True)
    if len(frames) < 5:
        raise RuntimeError(f"Only {len(frames)} symbols have sufficient BingX history; need at least 5")

    panel = build_panel(frames, args.cost_bps / 10_000, {})
    panel = panel.loc[panel["time"] >= evaluation_start].copy()
    panel = add_cross_sectional_context(panel)
    features = list(BINGX_FEATURES) + ["market_breadth_24h", "market_dispersion_24h"]
    folds = make_walk_forward_folds(
        evaluation_start, now, args.train_days, args.validation_days,
        args.test_days, args.step_days,
    )
    if len(folds) < 2:
        raise RuntimeError(f"Only {len(folds)} walk-forward folds fit in {args.days} days; need at least 2")

    all_results = {}
    for horizon in (1, 4, 12, 24):
        label_col, return_col = f"label_{horizon}h", f"fwd_{horizon}h"
        purge_ms = horizon * INTERVAL_MS
        horizon_folds = []
        collected = {"logistic": [], "hist_gradient_boosting": [], "hist_gradient_boosting_optuna": []}
        rule_collected = {name: [] for name in RULE_NAMES}
        rule_fold_reports = {name: [] for name in RULE_NAMES}
        # Compute causal rolling channels once on the full chronological panel.
        # Each fold later selects only its own test rows; preceding candles remain
        # available as warm-up history, without admitting future test observations.
        full_rule_signals = generate_rule_signals(panel, horizon)
        for fold in folds:
            train_mask = (
                (panel["time"] >= fold["train_start_ms"])
                & (panel["time"] < fold["train_end_ms"] - purge_ms)
                & panel[label_col].notna()
            )
            valid_mask = (
                (panel["time"] >= fold["validation_start_ms"])
                & (panel["time"] < fold["validation_end_ms"] - purge_ms)
                & panel[label_col].notna()
            )
            test_mask = (
                (panel["time"] >= fold["test_start_ms"])
                & (panel["time"] < fold["test_end_ms"] - purge_ms)
                & panel[label_col].notna()
            )
            train = panel.loc[train_mask].copy()
            valid = panel.loc[valid_mask].copy()
            test = panel.loc[test_mask].copy()
            if len(train) < 500 or len(valid) < 100 or len(test) < 100:
                horizon_folds.append({
                    "fold": fold["fold"], "status": "insufficient_rows",
                    "train_rows": len(train), "validation_rows": len(valid), "test_rows": len(test),
                })
                continue

            fold_panel, vol_cut = assign_regimes(panel, train_mask)
            train = fold_panel.loc[train_mask].copy()
            valid = fold_panel.loc[valid_mask].copy()
            test = fold_panel.loc[test_mask].copy()
            selected_features, coverage = _select_available_features(
                fold_panel, features, fold["train_end_ms"] - purge_ms, min_coverage=0.60,
            )
            if len(selected_features) < 8:
                horizon_folds.append({
                    "fold": fold["fold"], "status": "insufficient_features",
                    "selected_features": selected_features, "coverage": coverage,
                })
                continue

            # Keep only this fold's test observations while retaining causal
            # pre-test history for rolling breakout boundaries.
            test_keys = pd.MultiIndex.from_frame(test[["time", "symbol"]])
            for rule_name, full_rule_frame in full_rule_signals.items():
                rule_frame = full_rule_frame.loc[
                    pd.MultiIndex.from_frame(full_rule_frame[["time", "symbol"]]).isin(test_keys)
                ].copy()
                if not rule_frame.empty:
                    rule_frame = rule_frame.rename(columns={return_col: "forward_return"})
                    rule_frame["fold"] = fold["fold"]
                    rule_collected[rule_name].append(rule_frame)
                    rule_fold_reports[rule_name].append({
                        "fold": fold["fold"],
                        "signals": int(len(rule_frame)),
                        "metrics_12bps": summarize_rule_signals(rule_frame, args.cost_bps),
                    })
                else:
                    rule_fold_reports[rule_name].append({
                        "fold": fold["fold"], "signals": 0,
                        "metrics_12bps": summarize_rule_signals(rule_frame, args.cost_bps),
                    })

            fold_models = _evaluate_fold(
                train, valid, test, selected_features, label_col, return_col,
                args.cost_bps, args.threshold, horizon_hours=horizon, optuna_trials=args.optuna_trials,
            )
            fold_report = {
                "fold": fold["fold"],
                "train_period_utc": [_time_text(fold["train_start_ms"]), _time_text(fold["train_end_ms"] - purge_ms)],
                "validation_period_utc": [_time_text(fold["validation_start_ms"]), _time_text(fold["validation_end_ms"] - purge_ms)],
                "test_period_utc": [_time_text(fold["test_start_ms"]), _time_text(fold["test_end_ms"] - purge_ms)],
                "train_rows": len(train), "validation_rows": len(valid), "test_rows": len(test),
                "feature_count": len(selected_features), "selected_features": selected_features,
                "training_feature_coverage": coverage, "btc_volatility_cutoff": vol_cut,
                "models": {},
            }
            for name, model_result in fold_models.items():
                if "scored_rows" not in model_result:
                    fold_report["models"][name] = model_result
                    continue
                scored = model_result.pop("scored_rows")
                collected[name].append(scored)
                fold_report["models"][name] = model_result
            horizon_folds.append(fold_report)

        model_aggregates = {}
        rule_aggregates = {}
        for rule_name, chunks in rule_collected.items():
            if not chunks:
                rule_aggregates[rule_name] = {
                    "status": "no_test_signals",
                    "folds": rule_fold_reports[rule_name],
                }
                continue
            rule_scored = pd.concat(chunks, ignore_index=True).sort_values("time")
            cost_sensitivity = {
                f"{bps}bps": summarize_rule_signals(rule_scored, bps)
                for bps in (args.cost_bps, 20, 30, 40)
            }
            portfolio = {}
            if horizon == 4:
                replay_input = rule_scored.rename(columns={"forward_return": "fwd_4h"}).copy()
                for bps in (12, 20, 30, 40):
                    portfolio[f"{bps}bps"] = replay_portfolio(
                        replay_input, bps, max_positions=5, holding_hours=4,
                        initial_equity=100.0,
                    )
                portfolio["random_control_12bps"] = random_ranking_control(
                    replay_input, 12, seeds=100, crypto_only=True,
                )
            rule_aggregates[rule_name] = {
                "folds": rule_fold_reports[rule_name],
                "test_signals": int(len(rule_scored)),
                "cost_sensitivity": cost_sensitivity,
                "portfolio_replay": portfolio,
                "signal_generation": "fixed ex-ante thresholds; no parameter tuning on validation or test",
            }

        for name, chunks in collected.items():
            if not chunks:
                model_aggregates[name] = {"status": "no_valid_test_folds"}
                continue
            scored = pd.concat(chunks, ignore_index=True).sort_values("time")
            threshold = scored["threshold"].to_numpy()
            p = scored["probability_up"].to_numpy()
            y = scored[label_col].astype(int).to_numpy()
            returns = scored[return_col].to_numpy()
            aggregate_costs = {}
            for bps in (args.cost_bps, 20, 30):
                aggregate_costs[f"{bps}bps"] = metrics_with_row_thresholds(
                    y, p, returns, bps / 10_000, threshold,
                    scored["time"].to_numpy(),
                )
            regime_reports = {}
            for col in ("btc_regime", "breadth_regime"):
                regime_reports[col] = {}
                for regime, group in scored.groupby(col):
                    regime_reports[col][str(regime)] = metrics_with_row_thresholds(
                        group[label_col].astype(int).to_numpy(),
                        group["probability_up"].to_numpy(),
                        group[return_col].to_numpy(),
                        args.cost_bps / 10_000, group["threshold"].to_numpy(),
                        group["time"].to_numpy(),
                    )
            symbol_reports = {}
            for symbol, group in scored.groupby("symbol"):
                symbol_reports[str(symbol)] = metrics_with_row_thresholds(
                    group[label_col].astype(int).to_numpy(),
                    group["probability_up"].to_numpy(),
                    group[return_col].to_numpy(),
                    args.cost_bps / 10_000, group["threshold"].to_numpy(),
                    group["time"].to_numpy(),
                )
            outlier_rows = top_signal_outliers(
                scored, label_col, return_col, args.cost_bps, limit=20,
            )
            portfolio_reports = {}
            if horizon == 4:
                for portfolio_cost_bps in (12, 20, 30, 40):
                    portfolio_reports[f"{portfolio_cost_bps}bps"] = {
                        "model_ranked": replay_portfolio(
                            scored, portfolio_cost_bps, max_positions=5,
                            holding_hours=4, initial_equity=100.0,
                        ),
                        "random_control_all_symbols": random_ranking_control(
                            scored, portfolio_cost_bps, seeds=100, crypto_only=False,
                        ),
                        "random_control_crypto_only": random_ranking_control(
                            scored, portfolio_cost_bps, seeds=100, crypto_only=True,
                        ),
                    }
            model_aggregates[name] = {
                "portfolio_replay": portfolio_reports,
                "cost_sensitivity": aggregate_costs,
                "regime_breakdown": regime_reports,
                "symbol_breakdown": symbol_reports,
                "outlier_signal_rows": outlier_rows,
                "fold_count": len(chunks),
                "test_rows": len(scored),
                "test_signals": int(sum(
                    ((scored["probability_up"] >= scored["threshold"])
                     | (scored["probability_up"] <= 1 - scored["threshold"])).to_numpy()
                )),
            }
        all_results[f"{horizon}h"] = {
            "folds": horizon_folds,
            "models": model_aggregates,
            "rule_based_benchmarks": rule_aggregates,
        }

    report = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "method": "BingX-only expanding walk-forward; rolling validation and disjoint test blocks; horizon purge at each boundary; train-only feature coverage and BTC volatility thresholds; validation-only probability threshold; cross-sectional breadth/dispersion; logistic and histogram gradient boosting; 4h signals additionally receive a fixed-notional, max-five-position replay, 100-seed random-ranking controls, and a crypto-only control excluding NCS* tokenized traditional-market products and XAUT; no exchange fill simulation.",
        "evaluation_days": args.days,
        "universe_requested": args.universe,
        "symbols_used": list(frames),
        "symbol_count": len(frames),
        "hourly_data_quality": summarize_hourly_data_quality(
            frames, expected_start_ms=fetch_start,
            expected_end_ms=(now // INTERVAL_MS) * INTERVAL_MS,
        ),
        "fold_configuration_days": {
            "minimum_training": args.train_days,
            "validation": args.validation_days,
            "test": args.test_days,
            "step": args.step_days,
        },
        "feature_set": features,
        "cross_sectional_features": ["market_breadth_24h", "market_dispersion_24h"],
        "cost_bps": args.cost_bps,
        "nested_optuna": {"enabled": args.optuna_trials > 0, "trials_per_fold": args.optuna_trials, "target_horizon": "4h_only", "selection_rule": "fixed 0.58 threshold; net return minus 1 standard error across 72h UTC clusters; minimum 30 signals and 4 clusters", "outer_validation_and_test_are_not_used_for_hyperparameter_search": True},
        "data_limitations": [
            "Current listed contracts only; survivorship/listing-history bias remains.",
            "Hourly candle flow fields are aggregate proxies, not historical trade-by-trade order flow or order-book replay.",
            "Historical liquidation and open-interest history are not reconstructed.",
            "Funding cashflows, portfolio sizing, overlapping positions, margin and exchange-specific execution are not simulated.",
            "The report screens directional predictability and is not an executable strategy backtest.",
            "The universe is selected using current quote volume; historical universe membership is not reconstructed.",
        ],
        "results": all_results,
    }
    os.makedirs(args.output_dir, exist_ok=True)
    output = os.path.join(args.output_dir, "market_walkforward_regimes.json")
    with open(output, "w", encoding="utf-8") as handle:
        json.dump(report, handle, ensure_ascii=False, indent=2)
    print("MARKET_WALKFORWARD_REPORT_BEGIN")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    print("MARKET_WALKFORWARD_REPORT_END")
    print(f"REPORT_PATH={output}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=180)
    parser.add_argument("--universe", type=int, default=30)
    parser.add_argument("--min-quote-volume", type=float, default=5_000_000)
    parser.add_argument("--cost-bps", type=float, default=12.0)
    parser.add_argument("--threshold", type=float, default=0.58)
    parser.add_argument("--optuna-trials", type=int, default=10)
    parser.add_argument("--train-days", type=int, default=60)
    parser.add_argument("--validation-days", type=int, default=30)
    parser.add_argument("--test-days", type=int, default=30)
    parser.add_argument("--step-days", type=int, default=30)
    parser.add_argument("--output-dir", default="research-output")
    args = parser.parse_args()
    if not 120 <= args.days <= 365:
        parser.error("--days must be between 120 and 365")
    if not 5 <= args.universe <= 100:
        parser.error("--universe must be between 5 and 100")
    if not 0.50 <= args.threshold <= 0.90:
        parser.error("--threshold must be between 0.50 and 0.90")
    if args.step_days < args.test_days:
        parser.error("--step-days must be >= --test-days")
    if not 0 <= args.optuna_trials <= 50:
        parser.error("--optuna-trials must be between 0 and 50")
    run(args)
