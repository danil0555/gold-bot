import pytest

from scripts.ws_rest_reconciliation import reconcile_closed_candles


NOW = 1_800_000_000_000


def candle(open_time, *, close_time=None, open_=100, high=102, low=99, close=101, volume=10):
    return {
        "open_time": open_time,
        "close_time": close_time if close_time is not None else open_time + 59_999,
        "open": open_,
        "high": high,
        "low": low,
        "close": close,
        "volume": volume,
    }


def test_identical_closed_rest_and_ws_candles_match():
    rows = [candle(NOW - 180_000), candle(NOW - 120_000)]
    result = reconcile_closed_candles(rows, rows, now_ms=NOW)
    assert result["status"] == "MATCHED"
    assert result["overlap_count"] == 2
    assert result["max_price_diff_bps"] == 0
    assert result["max_volume_diff_pct"] == 0


def test_missing_ws_minute_is_coverage_gap_not_synthesized():
    rest = [candle(NOW - 180_000), candle(NOW - 120_000)]
    ws = [candle(NOW - 180_000)]
    result = reconcile_closed_candles(rest, ws, now_ms=NOW)
    assert result["status"] == "COVERAGE_GAP"
    assert result["missing_in_ws_count"] == 1
    assert result["ws_closed_count"] == 1


def test_ohlc_and_volume_divergence_are_reported_separately():
    rest = [candle(NOW - 120_000)]
    ws = [candle(NOW - 120_000, close=101.2, volume=12)]
    result = reconcile_closed_candles(
        rest, ws, now_ms=NOW, price_tolerance_bps=1, volume_tolerance_pct=5
    )
    assert result["status"] == "DIVERGENT"
    assert result["price_mismatch_candles"] == 1
    assert result["volume_mismatch_candles"] == 1


def test_unclosed_candles_are_excluded_from_comparison():
    recent = candle(NOW - 1_000, close_time=NOW - 1)
    result = reconcile_closed_candles([recent], [recent], now_ms=NOW, close_grace_ms=2_000)
    assert result["status"] == "NO_OVERLAP"
    assert result["rest_input_counts"]["not_closed"] == 1
    assert result["ws_input_counts"]["not_closed"] == 1


def test_duplicate_open_times_are_counted_and_last_observation_used():
    first = candle(NOW - 120_000, close=101)
    second = candle(NOW - 120_000, close=101.01)
    result = reconcile_closed_candles([first], [first, second], now_ms=NOW)
    assert result["ws_input_counts"]["duplicates"] == 1
    assert result["status"] == "DIVERGENT"


def test_invalid_ohlcv_rows_are_not_used():
    invalid = candle(NOW - 120_000, high=98)
    valid = candle(NOW - 120_000)
    result = reconcile_closed_candles([valid], [invalid], now_ms=NOW)
    assert result["status"] == "NO_OVERLAP"
    assert result["ws_input_counts"]["invalid"] == 1


def test_zero_rest_volume_is_handled_without_division_by_zero():
    rest = [candle(NOW - 120_000, volume=0)]
    ws = [candle(NOW - 120_000, volume=1)]
    result = reconcile_closed_candles(rest, ws, now_ms=NOW)
    assert result["max_volume_diff_pct"] == 100
    assert result["volume_mismatch_candles"] == 1


def test_invalid_tolerances_are_rejected():
    with pytest.raises(ValueError):
        reconcile_closed_candles([], [], now_ms=NOW, price_tolerance_bps=-1)
