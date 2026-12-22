from __future__ import annotations

from scripts.paper_signal_outcomes import resolve_market_signal

BASE = {
    "id": 101, "symbol": "BTC-USDT", "side": "BUY", "entry_mode": "market",
    "entry": 100.0, "sl": 99.0, "tp": 102.0,
    "delivered_at": 1766404800.0,
    "expires_at": "2025-12-22 12:10:00",
    "estimated_fee_pct": 0.1, "spread_pct": 0.02,
    "estimated_slippage_pct": 0.06,
}


COSTS = {
    "fees_pct": 0.1, "fees_source": "BingX_taker_fee_schedule_v1",
    "spread_pct": 0.02, "spread_source": "entry_exit_orderbook_snapshots",
    "slippage_pct": 0.06, "slippage_source": "conservative_slippage_model_v1",
    "funding_pct": 0.0, "funding_source": "verified_no_funding_settlement",
}


def bar(ts, open_, high, low, close):
    return {"open_time": ts, "open": open_, "high": high, "low": low, "close": close}


def test_long_target_hit_with_complete_costs_produces_portfolio_trade():
    first = 1766404860000
    result = resolve_market_signal(
        BASE, [bar(first, 100.0, 102.2, 99.8, 102.0)],
        execution_costs=COSTS,
    )
    assert result["status"] == "CLOSED_COSTS_COMPLETE"
    assert result["outcome"] == "TP"
    assert result["trade"]["costs_complete"] is True
    assert result["trade"]["net_r"] < result["trade"]["gross_r"]
    assert result["exit_time_ms"] == first + 60_000


def test_same_candle_stop_and_target_uses_conservative_stop_first():
    first = 1766404860000
    result = resolve_market_signal(BASE, [bar(first, 100.0, 102.2, 98.8, 100.5)])
    assert result["status"] == "CLOSED_COSTS_INCOMPLETE"
    assert result["outcome"] == "SL"
    assert result["exit_reference_price"] == 99.0
    assert result["gross_return_pct"] == -1.0
    assert result["trade"] is None


def test_gap_through_stop_uses_open_and_is_not_favourably_filled_at_stop():
    first = 1766404860000
    result = resolve_market_signal(BASE, [
        bar(first, 100.0, 100.5, 99.8, 100.1),
        bar(first + 60_000, 98.5, 100.0, 98.0, 99.0),
    ])
    assert result["outcome"] == "STOP_GAP"
    assert result["exit_reference_price"] == 98.5
    assert result["gross_return_pct"] < -1.0


def test_entry_drift_and_expiry_are_fail_closed():
    first = 1766404860000
    drift = resolve_market_signal(BASE, [bar(first, 101.0, 101.2, 100.8, 101.0)])
    assert drift["status"] == "ENTRY_DRIFT_EXCEEDED"
    expired_signal = {**BASE, "expires_at": "2025-12-22T12:00:30+00:00"}
    expired = resolve_market_signal(expired_signal, [bar(first, 100.0, 101.0, 99.0, 100.0)])
    assert expired["status"] == "EXPIRED_NO_ENTRY"


def test_missing_funding_prevents_portfolio_ready_net_result():
    first = 1766404860000
    partial_costs = {key: value for key, value in COSTS.items() if not key.startswith("funding_")}
    result = resolve_market_signal(BASE, [bar(first, 100.0, 102.2, 99.8, 102.0)],
                                   execution_costs=partial_costs)
    assert result["status"] == "CLOSED_COSTS_INCOMPLETE"
    assert result["gross_return_pct"] is not None
    assert result["net_return_pct"] is None
    assert result["trade"] is None


def test_missing_future_candle_and_unsupported_entry_mode_are_excluded():
    first = 1766404860000
    gap = resolve_market_signal(BASE, [
        bar(first, 100.0, 100.5, 99.8, 100.2),
        bar(first + 120_000, 100.0, 100.5, 99.8, 100.2),
    ])
    assert gap["status"] == "DATA_GAP"
    level = resolve_market_signal({**BASE, "entry_mode": "level"}, [])
    assert level["status"] == "UNSUPPORTED_ENTRY_MODE"


def test_short_target_is_directionally_symmetric():
    first = 1766404860000
    signal = {**BASE, "side": "SELL", "entry": 100.0, "sl": 101.0, "tp": 98.0}
    result = resolve_market_signal(
        signal, [bar(first, 100.0, 100.2, 97.8, 98.0)],
        execution_costs=COSTS,
    )
    assert result["status"] == "CLOSED_COSTS_COMPLETE"
    assert result["outcome"] == "TP"
    assert result["gross_return_pct"] == 2.0


def test_fractional_candle_timestamp_and_invalid_limits_fail_closed():
    first = 1766404860000
    bad = bar(first + 0.5, 100.0, 102.2, 99.8, 102.0)
    result = resolve_market_signal(BASE, [bad])
    assert result["status"] == "DATA_UNAVAILABLE"
    try:
        resolve_market_signal(BASE, [], max_holding_bars=0)
    except ValueError as exc:
        assert "positive integer" in str(exc)
    else:
        raise AssertionError("invalid holding horizon accepted")


def test_duplicate_candle_timestamps_are_rejected():
    first = 1766404860000
    candle = bar(first, 100.0, 100.5, 99.8, 100.2)
    result = resolve_market_signal(BASE, [candle, candle])
    assert result["status"] == "DATA_GAP"
    assert "duplicate_candle_timestamp" in result["reason"]


def test_naive_iso_expiry_is_rejected_but_production_utc_text_is_supported():
    signal = {**BASE, "expires_at": "2025-12-22T12:10:00"}
    result = resolve_market_signal(signal, [])
    assert result["status"] == "INVALID_SIGNAL"
    assert result["reason"] == "missing_timezone_aware_expiry"


def test_end_of_dataset_is_right_censored_not_a_candle_gap():
    first = 1766404860000
    result = resolve_market_signal(
        BASE, [bar(first, 100.0, 100.5, 99.8, 100.2)],
        max_holding_bars=3,
    )
    assert result["status"] == "RIGHT_CENSORED"
    assert result["trade"] is None


def test_missing_entry_mode_is_not_assumed_to_be_market():
    signal = {key: value for key, value in BASE.items() if key != "entry_mode"}
    result = resolve_market_signal(signal, [])
    assert result["status"] == "UNSUPPORTED_ENTRY_MODE"


def test_future_gap_with_later_data_is_not_right_censored():
    first = 1766404860000
    result = resolve_market_signal(BASE, [
        bar(first, 100.0, 100.5, 99.8, 100.2),
        bar(first + 120_000, 100.0, 100.5, 99.8, 100.2),
    ])
    assert result["status"] == "DATA_GAP"
