"""Nested, chronological Optuna tuning for research-only HGB candidates.

The inner validation block uses a fixed ex-ante probability threshold; outer
validation and test blocks remain untouched for threshold selection and scoring.
This module is never imported by the production bot.
"""
from __future__ import annotations

import math
from typing import Any

import numpy as np
import pandas as pd


def chronological_inner_split(frame: pd.DataFrame, *, horizon_hours: int,
                              validation_fraction: float = 0.20):
    """Split unique hourly timestamps; purge the label horizon before validation."""
    if horizon_hours < 1:
        raise ValueError("horizon_hours must be positive")
    if not 0.10 <= validation_fraction <= 0.40:
        raise ValueError("validation_fraction must be between 0.10 and 0.40")
    times = np.sort(frame["time"].dropna().unique())
    if len(times) < max(80, horizon_hours * 8):
        raise ValueError("not enough unique timestamps for nested tuning")
    split_index = int(len(times) * (1.0 - validation_fraction))
    validation_start = int(times[split_index])
    purge_ms = horizon_hours * 3_600_000
    train = frame.loc[frame["time"] < validation_start - purge_ms].copy()
    valid = frame.loc[frame["time"] >= validation_start].copy()
    if train.empty or valid.empty:
        raise ValueError("inner chronological split is empty after purge")
    return train, valid, {
        "train_end_exclusive_ms": validation_start - purge_ms,
        "validation_start_ms": validation_start,
        "purge_hours": horizon_hours,
        "unique_timestamps": int(len(times)),
    }


def conservative_fixed_threshold_score(probabilities, returns, timestamps, *,
                                        cost_bps: float, threshold: float = 0.58,
                                        minimum_signals: int = 30,
                                        minimum_clusters: int = 4):
    """Net LONG/SHORT outcome at a fixed threshold, penalized by 1 cluster SE."""
    p = np.asarray(probabilities, dtype=float)
    r = np.asarray(returns, dtype=float)
    ts = np.asarray(timestamps, dtype=np.int64)
    if not (len(p) == len(r) == len(ts)):
        raise ValueError("probabilities, returns and timestamps must align")
    direction = np.where(p >= threshold, 1.0,
                         np.where(p <= 1.0 - threshold, -1.0, 0.0))
    mask = direction != 0
    net = direction[mask] * r[mask] - cost_bps / 10_000.0
    if not len(net):
        return {"score": -1.0, "signals": 0, "clusters": 0,
                "mean_net_return": None, "cluster_se": None}
    # Aggregate by non-overlapping UTC 72-hour blocks to reduce pseudo-replication.
    cluster_ids = ts[mask] // (72 * 3_600_000)
    clustered = pd.DataFrame({"cluster": cluster_ids, "net": net}).groupby(
        "cluster", sort=True
    )["net"].mean().to_numpy()
    clusters = int(len(clustered))
    # Weight independent 72-hour blocks equally. Signal-weighting the mean while
    # estimating uncertainty across blocks would mix two different estimands.
    mean = float(clustered.mean())
    se = float(clustered.std(ddof=1) / math.sqrt(clusters)) if clusters > 1 else None
    if len(net) < minimum_signals or clusters < minimum_clusters or se is None:
        score = -1.0
    else:
        score = mean - se
    return {"score": float(score), "signals": int(len(net)),
            "clusters": clusters, "mean_net_return": mean,
            "cluster_se": se}


def tune_hist_gradient_boosting(train: pd.DataFrame, features: list[str], *,
                                label_col: str, return_col: str,
                                horizon_hours: int, cost_bps: float,
                                trials: int = 20, seed: int = 17) -> dict[str, Any]:
    """Tune HGB only on an inner purged split; return auditable trial ledger."""
    if not 5 <= trials <= 50:
        raise ValueError("trials must be between 5 and 50")
    import optuna
    from sklearn.ensemble import HistGradientBoostingClassifier
    from sklearn.impute import SimpleImputer
    from sklearn.pipeline import make_pipeline

    inner_train, inner_valid, split = chronological_inner_split(
        train, horizon_hours=horizon_hours
    )
    if inner_train[label_col].nunique() < 2:
        raise ValueError("inner training split contains only one class")

    def objective(trial):
        params = {
            "max_iter": trial.suggest_int("max_iter", 60, 220, step=20),
            "learning_rate": trial.suggest_float("learning_rate", 0.02, 0.12, log=True),
            "max_leaf_nodes": trial.suggest_int("max_leaf_nodes", 7, 31, step=4),
            "l2_regularization": trial.suggest_float("l2_regularization", 0.1, 10.0, log=True),
            "min_samples_leaf": trial.suggest_int("min_samples_leaf", 10, 50, step=5),
            "max_bins": trial.suggest_categorical("max_bins", [64, 128, 255]),
        }
        model = make_pipeline(
            SimpleImputer(strategy="median"),
            HistGradientBoostingClassifier(random_state=seed, **params),
        )
        model.fit(inner_train[features], inner_train[label_col].astype(int))
        classes = list(model[-1].classes_)
        if len(classes) < 2 or 1 not in classes:
            return -1.0
        prob = model.predict_proba(inner_valid[features])[:, classes.index(1)]
        report = conservative_fixed_threshold_score(
            prob, inner_valid[return_col].to_numpy(),
            inner_valid["time"].to_numpy(), cost_bps=cost_bps,
        )
        trial.set_user_attr("signals", report["signals"])
        trial.set_user_attr("clusters", report["clusters"])
        trial.set_user_attr("mean_net_return_pct",
                            None if report["mean_net_return"] is None
                            else report["mean_net_return"] * 100)
        trial.set_user_attr("cluster_se_pct",
                            None if report["cluster_se"] is None
                            else report["cluster_se"] * 100)
        return report["score"]

    study = optuna.create_study(
        direction="maximize",
        sampler=optuna.samplers.TPESampler(seed=seed),
        study_name=f"hgb_inner_{horizon_hours}h",
    )
    study.optimize(objective, n_trials=trials, n_jobs=1, show_progress_bar=False)
    ledger = [{
        "number": trial.number, "value": trial.value,
        "params": trial.params, "state": trial.state.name,
        "user_attrs": trial.user_attrs,
    } for trial in study.trials]
    return {
        "status": "candidate" if study.best_value > -1.0 else "no_supported_candidate",
        "best_params": study.best_params if study.best_value > -1.0 else None,
        "best_inner_score_pct": round(study.best_value * 100, 6),
        "fixed_probability_threshold": 0.58,
        "cost_bps": cost_bps,
        "horizon_hours": horizon_hours,
        "trial_count": len(ledger),
        "inner_split": split,
        "trials": ledger,
        "warning": "Inner tuning score is selection data, not an out-of-sample performance estimate. Outer validation/test must decide whether the candidate survives.",
    }
