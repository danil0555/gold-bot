import numpy as np
import pandas as pd
import pytest

from scripts.nested_optuna_tuning import (
    chronological_inner_split,
    conservative_fixed_threshold_score,
)


def test_inner_split_is_chronological_and_purges_label_horizon():
    frame = pd.DataFrame({
        "time": np.repeat(np.arange(100) * 3_600_000, 2),
        "label": [0, 1] * 100,
    })
    train, valid, report = chronological_inner_split(frame, horizon_hours=4)
    assert train["time"].max() < valid["time"].min()
    assert valid["time"].min() == 80 * 3_600_000
    assert train["time"].max() < 76 * 3_600_000
    assert report["purge_hours"] == 4


def test_inner_split_rejects_too_little_history():
    frame = pd.DataFrame({"time": np.arange(20) * 3_600_000})
    with pytest.raises(ValueError):
        chronological_inner_split(frame, horizon_hours=4)


def test_fixed_threshold_score_counts_signals_and_time_clusters():
    times = np.arange(8) * 72 * 3_600_000
    probabilities = np.array([0.8, 0.2] * 4)
    # Positive return for LONG and negative return for SHORT.
    returns = np.where(probabilities >= 0.58, 0.01, -0.01)
    report = conservative_fixed_threshold_score(
        probabilities, returns, times, cost_bps=10,
        minimum_signals=8, minimum_clusters=4,
    )
    assert report["signals"] == 8
    assert report["clusters"] == 8
    assert report["score"] > 0


def test_fixed_threshold_abstains_when_cluster_support_is_insufficient():
    times = np.arange(8) * 3_600_000
    report = conservative_fixed_threshold_score(
        [0.8] * 8, [0.01] * 8, times, cost_bps=10,
        minimum_signals=1, minimum_clusters=4,
    )
    assert report["clusters"] == 1
    assert report["score"] == -1.0


def test_fixed_threshold_score_weights_independent_time_clusters_equally():
    # One busy block must not dominate three thin but independent blocks.
    probabilities = np.array([0.8] * 33)
    returns = np.array([0.01] * 30 + [-0.02] * 3)
    times = np.array([0] * 30 + [72, 144, 216]) * 3_600_000
    report = conservative_fixed_threshold_score(
        probabilities, returns, times, cost_bps=0,
        minimum_signals=30, minimum_clusters=4,
    )
    assert report["signals"] == 33
    assert report["clusters"] == 4
    assert report["mean_net_return"] == pytest.approx(-0.0125)
    assert report["score"] < 0
