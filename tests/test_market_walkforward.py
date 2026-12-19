import numpy as np
import pandas as pd
import pytest

from scripts.market_walkforward import (
    add_cross_sectional_context,
    assign_regimes,
    enforce_validation_abstention,
    make_walk_forward_folds,
    metrics_with_row_thresholds,
    random_ranking_control,
    summarize_hourly_data_quality,
    top_signal_outliers,
)


def test_walk_forward_folds_are_expanding_and_non_overlapping():
    day = 86_400_000
    folds = make_walk_forward_folds(
        0, 180 * day, train_days=60, validation_days=30,
        test_days=30, step_days=30,
    )
    assert len(folds) == 3
    assert folds[0]["train_start_ms"] == 0
    assert folds[0]["train_end_ms"] == 60 * day
    assert folds[0]["validation_start_ms"] == 60 * day
    assert folds[0]["test_start_ms"] == 90 * day
    assert folds[-1]["test_end_ms"] == 180 * day
    for left, right in zip(folds, folds[1:]):
        assert left["test_end_ms"] == right["test_start_ms"]


def test_walk_forward_rejects_overlapping_test_windows():
    with pytest.raises(ValueError):
        make_walk_forward_folds(0, 180 * 86_400_000, step_days=15)


def test_cross_sectional_breadth_uses_only_non_missing_same_hour_rows():
    panel = pd.DataFrame({
        "time": [1, 1, 1, 2, 2],
        "ret_24h": [0.02, -0.01, np.nan, 0.01, -0.03],
    })
    out = add_cross_sectional_context(panel)
    assert np.allclose(out.loc[:2, "market_breadth_24h"], 0.5)
    assert np.allclose(out.loc[3:, "market_breadth_24h"], 0.5)
    assert out.loc[:2, "market_dispersion_24h"].notna().all()


def test_regime_volatility_cutoff_comes_only_from_training_rows():
    panel = pd.DataFrame({
        "btc_ret_24h": [-0.02, 0.00, 0.03, 0.04],
        "btc_rv_24h": [0.01, 0.02, 0.03, 100.0],
        "market_breadth_24h": [0.2, 0.5, 0.8, 0.9],
    })
    training_mask = pd.Series([True, True, True, False])
    out, cutoff = assign_regimes(panel, training_mask)
    assert cutoff < 1.0
    assert out.loc[0, "btc_regime"].startswith("down_")
    assert out.loc[1, "btc_regime"].startswith("sideways_")
    assert out.loc[2, "btc_regime"].startswith("up_")
    assert out.loc[0, "breadth_regime"] == "risk_off_breadth"
    assert out.loc[1, "breadth_regime"] == "mixed_breadth"
    assert out.loc[2, "breadth_regime"] == "risk_on_breadth"


def test_aggregate_metrics_apply_each_fold_threshold_to_its_own_rows():
    result = metrics_with_row_thresholds(
        y_true=[1, 0, 1, 0],
        probabilities=[0.70, 0.30, 0.60, 0.40],
        forward_returns=[0.01, -0.01, -0.02, 0.02],
        costs=0.001,
        thresholds=[0.65, 0.65, 0.75, 0.75],
        timestamps=[0, 3_600_000, 7_200_000, 10_800_000],
    )
    assert result["signals"] == 2
    assert result["mean_net_return_pct"] == 0.9



def test_validation_with_negative_conservative_edge_forces_no_signals():
    threshold, report = enforce_validation_abstention(
        0.58,
        {
            "method": "validation_mean_net_return_minus_one_standard_error",
            "validation_score_pct": -0.12,
            "validation_cluster_count": 10,
        },
    )
    assert threshold > 1.0
    assert report["deployment_decision"] == "abstain"


def test_validation_with_too_few_time_clusters_forces_no_signals():
    threshold, report = enforce_validation_abstention(
        0.58,
        {
            "method": "validation_mean_net_return_minus_one_standard_error",
            "validation_score_pct": 0.20,
            "validation_cluster_count": 2,
        },
    )
    assert threshold > 1.0
    assert report["deployment_decision"] == "abstain"


def test_validation_positive_edge_is_only_a_candidate_not_deployment_approval():
    threshold, report = enforce_validation_abstention(
        0.62,
        {
            "method": "validation_mean_net_return_minus_one_standard_error",
            "validation_score_pct": 0.20,
            "validation_cluster_count": 10,
        },
    )
    assert threshold == 0.62
    assert report["deployment_decision"] == "validation_candidate_only"


def test_hourly_data_quality_reports_missing_and_off_grid_rows():
    frame = pd.DataFrame({"time": [0, 3_600_000, 10_800_000, 10_900_000]})
    result = summarize_hourly_data_quality({"BTC-USDT": frame})["BTC-USDT"]
    assert result["observed_rows"] == 3
    assert result["expected_rows"] == 4
    assert result["missing_hours"] == 1
    assert result["off_grid_rows"] == 1
    assert result["largest_gap_hours"] == 1


def test_walkforward_metrics_report_outlier_sensitivity():
    result = metrics_with_row_thresholds(
        y_true=[1, 1, 1, 0],
        probabilities=[0.9, 0.9, 0.9, 0.1],
        forward_returns=[0.01, 0.02, 2.0, -0.01],
        costs=0.001,
        thresholds=[0.7, 0.7, 0.7, 0.7],
        timestamps=[0, 3_600_000, 7_200_000, 10_800_000],
    )
    assert result["net_return_max_pct"] == 199.9
    assert result["winsorized_mean_net_return_pct"] < result["mean_net_return_pct"]
    assert result["top_1pct_positive_pnl_share_pct"] > 50



def test_hourly_data_quality_reports_leading_trailing_and_internal_gaps():
    frame = pd.DataFrame({"time": [3_600_000, 10_800_000]})
    result = summarize_hourly_data_quality(
        {"BTC-USDT": frame}, expected_start_ms=0, expected_end_ms=18_000_000,
    )["BTC-USDT"]
    assert result["expected_rows"] == 5
    assert result["observed_rows"] == 2
    assert result["leading_missing_hours"] == 1
    assert result["internal_missing_hours"] == 1
    assert result["trailing_missing_hours"] == 1
    assert result["missing_hours_total"] == 3
    assert result["largest_gap_hours"] == 1


def test_hourly_data_quality_all_missing_window_is_reported():
    result = summarize_hourly_data_quality(
        {"ETH-USDT": pd.DataFrame(columns=["time"])},
        expected_start_ms=0, expected_end_ms=10_800_000,
    )["ETH-USDT"]
    assert result["expected_rows"] == 3
    assert result["observed_rows"] == 0
    assert result["leading_missing_hours"] == 3
    assert result["missing_hours_total"] == 3


def test_outlier_rows_include_symbol_time_direction_and_net_return():
    frame = pd.DataFrame({
        "time": [0, 3_600_000, 7_200_000],
        "symbol": ["EVAA-USDT", "BTC-USDT", "ETH-USDT"],
        "probability_up": [0.95, 0.05, 0.55],
        "threshold": [0.7, 0.7, 0.7],
        "fwd_24h": [7.2, 3.4, 0.01],
    })
    result = top_signal_outliers(frame, "label_24h", "fwd_24h", cost_bps=12, limit=5)
    assert len(result["best"]) == 2
    assert len(result["worst"]) == 2
    assert result["best"][0]["symbol"] == "EVAA-USDT"
    assert result["best"][0]["direction"] == "LONG"
    assert result["worst"][0]["symbol"] == "BTC-USDT"
    assert result["worst"][0]["direction"] == "SHORT"
    assert result["best"][0]["net_return_pct"] == pytest.approx(719.88)



def test_random_control_does_not_assign_percentile_when_model_has_no_trades():
    scored = pd.DataFrame({
        "time": [0, 3_600_000],
        "symbol": ["BTC-USDT", "ETH-USDT"],
        "probability_up": [0.5, 0.5],
        "threshold": [1.1, 1.1],
        "fwd_4h": [0.01, -0.01],
    })
    result = random_ranking_control(scored, 12, seeds=5)
    assert result["comparison_status"] == "no_model_trades_no_ranking_comparison"
    assert result["model_trades_taken"] == 0
    assert result["model_percentile_vs_random"] is None
    assert result["random_runs_beaten_by_model_pct"] is None
    assert result["random_return_median_pct"] is None
