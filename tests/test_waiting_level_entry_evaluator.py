import pytest

from scripts.waiting_level_entry_evaluator import FIVE_MINUTES_MS, resolve_waiting_level


M = FIVE_MINUTES_MS


def forecast(side="LONG", **overrides):
    base = {
        "generated_at_ms": 0,
        "expires_at_ms": 4 * M,
        "side": side,
        "entry_mode": "level",
        "entry_zone_low": 99.0 if side == "LONG" else 101.0,
        "entry_zone_high": 100.0 if side == "LONG" else 102.0,
        "stop": 98.0 if side == "LONG" else 103.0,
        "target": 104.0 if side == "LONG" else 96.0,
        "status": "ACTIVE",
    }
    base.update(overrides)
    return base


def candle(t, *, high, low, close, bid=100.0, ask=100.1, quote_time=None):
    return {
        "time": t, "high": high, "low": low, "close": close,
        "bid_close": bid, "ask_close": ask,
        "quote_time_ms": t + M if quote_time is None else quote_time,
    }


def test_long_zone_touch_reclaim_uses_ask_and_does_not_claim_fill():
    result = resolve_waiting_level(
        forecast(), [candle(0, high=101, low=99.5, close=100.5, bid=100.4, ask=100.5)],
        observed_at_ms=M,
    )
    assert result["status"] == "confirmed"
    assert result["entry_reference_price"] == pytest.approx(100.5)
    assert result["entry_price_basis"] == "executable_side_quote_reference"
    assert result["measurement_type"] == "simulated_reference_entry_not_execution"
    assert result["net_return_pct"] is None


def test_short_zone_touch_reclaim_uses_bid():
    result = resolve_waiting_level(
        forecast("SHORT"),
        [candle(0, high=101.5, low=100.5, close=100.5, bid=100.4, ask=100.5)],
        observed_at_ms=M,
    )
    assert result["status"] == "confirmed"
    assert result["entry_reference_price"] == pytest.approx(100.4)


def test_zone_touch_without_reclaim_is_not_confirmation():
    result = resolve_waiting_level(
        forecast(), [candle(0, high=100.2, low=99.5, close=99.8)],
        observed_at_ms=M,
    )
    assert result["status"] == "pending"
    assert result["reason"] == "awaiting_confirmation_or_expiry"


def test_stop_invalidation_wins_over_same_candle_reclaim():
    result = resolve_waiting_level(
        forecast(), [candle(0, high=101, low=97.9, close=100.5)],
        observed_at_ms=M,
    )
    assert result["status"] == "not_confirmed"
    assert result["reason"] == "stop_invalidation_before_confirmation"


def test_mid_candle_signal_skips_partial_candle():
    row = forecast(generated_at_ms=1, expires_at_ms=3 * M)
    result = resolve_waiting_level(
        row, [candle(0, high=102, low=97, close=101), candle(M, high=101, low=99.5, close=100.5)],
        observed_at_ms=2 * M,
    )
    assert result["status"] == "confirmed"
    assert result["confirmation_candle_open_ms"] == M


def test_missing_intermediate_bar_is_unresolved_not_a_miss():
    result = resolve_waiting_level(
        forecast(expires_at_ms=3 * M),
        [candle(0, high=101, low=100.5, close=100.7), candle(2 * M, high=101, low=99.5, close=100.5)],
        observed_at_ms=3 * M,
    )
    assert result["status"] == "unresolved"
    assert result["reason"] == "missing_or_incomplete_candle"


def test_stale_quote_withholds_confirmation_price():
    result = resolve_waiting_level(
        forecast(),
        [candle(0, high=101, low=99.5, close=100.5, quote_time=M + 15_001)],
        observed_at_ms=M + 15_001,
    )
    assert result["status"] == "unresolved"
    assert result["reason"] == "stale_confirmation_quote"


def test_quote_must_be_after_candle_close():
    result = resolve_waiting_level(
        forecast(),
        [candle(0, high=101, low=99.5, close=100.5, quote_time=M - 1)],
        observed_at_ms=M,
    )
    assert result["status"] == "unresolved"
    assert result["reason"] == "quote_timestamp_out_of_range"


def test_expiry_without_confirmation_is_not_confirmed():
    result = resolve_waiting_level(
        forecast(expires_at_ms=2 * M),
        [candle(0, high=100.2, low=99.5, close=99.8), candle(M, high=100.2, low=99.5, close=99.8)],
        observed_at_ms=2 * M,
    )
    assert result["status"] == "not_confirmed"
    assert result["reason"] == "expired_without_confirmation"


def test_cancelled_signal_is_not_scored():
    result = resolve_waiting_level(forecast(status="CANCELLED"), [], observed_at_ms=M)
    assert result["status"] == "not_scored"
    assert result["reason"] == "signal_cancelled"


def test_invalid_zone_geometry_is_rejected():
    with pytest.raises(ValueError):
        resolve_waiting_level(forecast(entry_zone_low=100, entry_zone_high=99), [], observed_at_ms=M)


def test_wrong_entry_mode_is_not_applicable():
    result = resolve_waiting_level(forecast(entry_mode="market"), [], observed_at_ms=M)
    assert result["status"] == "not_applicable"


def test_missing_entry_mode_is_not_assumed_to_be_level():
    row = forecast()
    row.pop("entry_mode")
    result = resolve_waiting_level(row, [], observed_at_ms=M)
    assert result["status"] == "not_applicable"
    assert result["reason"] == "entry_mode_unknown"
