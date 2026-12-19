import numpy as np
import pandas as pd
import pytest

from scripts.rule_based_benchmark import generate_rule_signals, summarize_rule_signals


def _panel(n=40):
    close = np.linspace(100, 110, n)
    return pd.DataFrame({
        "time": np.arange(n, dtype=np.int64) * 3_600_000,
        "symbol": ["BTC-USDT"] * n,
        "open": close - 0.1,
        "high": close + 0.2,
        "low": close - 0.2,
        "close": close,
        "volume": np.ones(n),
        "ret_1h": np.full(n, 0.002),
        "ret_12h": np.full(n, 0.02),
        "ret_24h": np.full(n, 0.04),
        "atr_pct_14": np.full(n, 0.01),
        "range_pos_24": np.full(n, 0.5),
        "ema_gap_12_26": np.full(n, 0.002),
        "volume_z_24": np.full(n, 1.0),
        "btc_ret_24h": np.full(n, 0.02),
        "fwd_4h": np.full(n, 0.01),
        "label_4h": np.ones(n),
    })


def test_rule_signals_are_independent_of_future_returns():
    panel = _panel()
    first = generate_rule_signals(panel, 4)
    changed = panel.copy()
    changed["fwd_4h"] = -1000.0
    second = generate_rule_signals(changed, 4)
    for name in first:
        left = first[name][["time", "symbol", "direction"]].to_dict("records")
        right = second[name][["time", "symbol", "direction"]].to_dict("records")
        assert left == right


def test_momentum_and_btc_filter_use_only_causal_current_features():
    panel = _panel()
    # The production feature schema has no ret_4h column. Momentum must derive
    # the exact four-hour return from close rather than silently emit no signals.
    assert "ret_4h" not in panel.columns
    result = generate_rule_signals(panel, 4)
    assert len(result["momentum"]) == len(panel) - 4
    assert (result["momentum"]["direction"] == 1).all()
    assert (result["btc_regime_momentum"]["direction"] == 1).all()
    panel["btc_ret_24h"] = -0.02
    filtered = generate_rule_signals(panel, 4)
    assert filtered["btc_regime_momentum"].empty


def test_breakout_boundary_excludes_current_candle():
    panel = _panel()
    # Current bar's own high must not raise the prior channel and hide the breakout.
    panel.loc[39, "close"] = 120.0
    panel.loc[39, "high"] = 121.0
    panel.loc[39, "volume_z_24"] = 2.0
    result = generate_rule_signals(panel, 4)
    breakout = result["breakout"]
    last_time = int(panel.loc[39, "time"])
    emitted = breakout.loc[breakout["time"] == last_time]
    assert len(emitted) == 1
    assert emitted.iloc[0]["direction"] == 1


def test_mean_reversion_requires_extreme_range_and_flat_ema():
    panel = _panel()
    panel["range_pos_24"] = 0.05
    result = generate_rule_signals(panel, 4)
    assert (result["mean_reversion"]["direction"] == 1).all()
    panel["ema_gap_12_26"] = 0.03
    assert generate_rule_signals(panel, 4)["mean_reversion"].empty


def test_rule_metrics_report_costs_and_clusters():
    scored = pd.DataFrame({
        "time": np.arange(10, dtype=np.int64) * 96 * 3_600_000,
        "direction": [1.0] * 10,
        "forward_return": [0.01] * 10,
    })
    result = summarize_rule_signals(scored, 12)
    assert result["signals"] == 10
    assert result["mean_net_return_pct"] == pytest.approx(0.88)
    assert result["cluster_count"] == 10
