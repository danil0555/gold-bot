import pytest

from scripts.forecast_outcome_resolver import resolve_signal_outcome


HOUR = 3_600_000


def forecast(side="LONG", **overrides):
    base = {
        "generated_at_ms": 1,
        "expires_at_ms": 4 * HOUR,
        "side": side,
        "entry": 100.0,
        "stop": 98.0 if side == "LONG" else 102.0,
        "target": 104.0 if side == "LONG" else 96.0,
        # Synthetic unit fixtures use reference-mid prices on both legs.
        "entry_price_basis": "reference_mid",
        "outcome_price_basis": "reference_mid",
    }
    base.update(overrides)
    return base


def bar(time, high=101, low=99, close=100):
    return {"time": time, "high": high, "low": low, "close": close}


def resolve_hourly(forecast_row, candles, *, observed_at_ms):
    return resolve_signal_outcome(
        forecast_row, candles, observed_at_ms=observed_at_ms, interval_ms=HOUR,
    )


def test_long_target_resolves_at_first_touch_and_deducts_costs():
    rows = [bar(HOUR), bar(2 * HOUR, high=105, low=100, close=104)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=3 * HOUR)
    assert result["status"] == "resolved"
    assert result["outcome"] == "target"
    assert result["exit_price"] == 104
    assert result["gross_return_pct"] == pytest.approx(4.0)
    assert result["net_return_pct"] == pytest.approx(3.88)


def test_short_stop_resolves_with_directionally_correct_return():
    rows = [bar(HOUR), bar(2 * HOUR, high=103, low=99, close=102)]
    result = resolve_hourly(forecast("SHORT"), rows, observed_at_ms=3 * HOUR)
    assert result["outcome"] == "stop"
    assert result["gross_return_pct"] == pytest.approx(-2.0)


def test_both_stop_and_target_in_one_bar_uses_conservative_stop_first():
    rows = [bar(HOUR, high=105, low=95, close=100)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=2 * HOUR)
    assert result["outcome"] == "stop"
    assert result["ambiguous_bar_policy"] == "stop_first"


def test_expiry_uses_first_closed_bar_at_or_after_horizon():
    rows = [bar(HOUR), bar(2 * HOUR), bar(3 * HOUR, high=103, low=99, close=102)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=4 * HOUR)
    assert result["outcome"] == "time_expiry"
    assert result["exit_price"] == 102
    assert result["gross_return_pct"] == pytest.approx(2.0)


def test_straddling_expiry_candle_cannot_trigger_post_expiry_target():
    expiry = 3 * HOUR + 30 * 60 * 1000
    rows = [
        bar(HOUR),
        bar(2 * HOUR),
        # Target is touched in this 3h-4h candle, but expiry is 3h30.
        # OHLC cannot tell whether the touch was before or after expiry.
        bar(3 * HOUR, high=105, low=99, close=101),
    ]
    result = resolve_hourly(
        forecast(expires_at_ms=expiry), rows, observed_at_ms=4 * HOUR,
    )
    assert result["status"] == "resolved"
    assert result["outcome"] == "time_expiry"
    assert result["exit_price"] == 101
    assert result["expiry_bar_policy"] == "close_only_straddling_bar"


def test_straddling_expiry_candle_uses_close_even_if_stop_also_touched():
    expiry = 3 * HOUR + 15 * 60 * 1000
    rows = [
        bar(HOUR),
        bar(2 * HOUR),
        bar(3 * HOUR, high=101, low=97, close=99),
    ]
    result = resolve_hourly(
        forecast(expires_at_ms=expiry), rows, observed_at_ms=4 * HOUR,
    )
    assert result["outcome"] == "time_expiry"
    assert result["exit_price"] == 99


def test_missing_intermediate_bar_is_unresolved_not_a_loss():
    rows = [bar(HOUR), bar(3 * HOUR)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=4 * HOUR)
    assert result["status"] == "unresolved"
    assert result["reason"] == "missing_or_incomplete_candle"


def test_unmatured_forecast_remains_pending():
    result = resolve_hourly(
        forecast(), [bar(HOUR)], observed_at_ms=2 * HOUR,
    )
    assert result["status"] == "pending"


def test_pre_signal_partial_bar_is_never_used():
    rows = [bar(0, high=110, low=90), bar(HOUR)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=2 * HOUR)
    assert result["status"] == "pending"


@pytest.mark.parametrize("side,entry,stop,target", [
    ("LONG", 100, 101, 105),
    ("SHORT", 100, 95, 105),
])
def test_invalid_bracket_geometry_is_rejected(side, entry, stop, target):
    with pytest.raises(ValueError):
        resolve_hourly(
            forecast(side, entry=entry, stop=stop, target=target),
            [bar(HOUR)], observed_at_ms=2 * HOUR,
        )


def test_uses_persisted_round_trip_cost_components_when_available():
    row = forecast(
        spread_pct=0.02, estimated_fee_pct=0.10, estimated_slippage_pct=0.03,
    )
    result = resolve_hourly(
        row, [bar(HOUR, high=105, low=100, close=104)], observed_at_ms=2 * HOUR,
    )
    assert result["cost_bps"] == pytest.approx(15.0)
    assert result["cost_source"] == "persisted_signal_estimates"
    assert result["net_return_pct"] == pytest.approx(3.85)


def test_falls_back_to_explicit_cost_assumption_when_components_missing():
    result = resolve_hourly(
        forecast(), [bar(HOUR, high=105, low=100, close=104)], observed_at_ms=2 * HOUR,
    )
    assert result["cost_bps"] == pytest.approx(12.0)
    assert result["cost_source"] == "fallback_assumption"


def test_cancelled_signal_is_never_counted_as_a_market_outcome():
    result = resolve_hourly(
        forecast(status="CANCELLED", cancel_reason="stale quote"),
        [bar(HOUR, high=105, low=95, close=100)], observed_at_ms=2 * HOUR,
    )
    assert result["status"] == "not_scored"
    assert result["reason"] == "signal_cancelled_before_publication"


def test_level_entry_mode_is_not_misreported_as_market_execution():
    result = resolve_hourly(
        forecast(entry_mode="level"), [bar(HOUR)], observed_at_ms=2 * HOUR,
    )
    assert result["status"] == "not_scored"
    assert result["reason"] == "entry_mode_requires_execution_model"


def test_bad_duplicate_candle_timestamp_fails_closed():
    rows = [bar(HOUR), bar(HOUR)]
    result = resolve_hourly(forecast(), rows, observed_at_ms=2 * HOUR)
    assert result["status"] == "unresolved"
    assert result["reason"] == "duplicate_candle"



def test_default_interval_matches_eight_minute_strategy_ttl():
    minute = 60_000
    generated = 15 * minute + 30_000
    expires = generated + 8 * minute
    rows = [bar(m * minute) for m in range(16, 23)]
    # The 23:00-24:00 candle straddles expiry at 23:30. Its high
    # crosses target, but that could have happened after the signal expired.
    rows.append(bar(23 * minute, high=105, low=99, close=101))
    result = resolve_signal_outcome(
        {
            "generated_at_ms": generated,
            "expires_at_ms": expires,
            "side": "LONG",
            "entry": 100,
            "stop": 98,
            "target": 104,
        },
        rows,
        observed_at_ms=24 * minute,
    )
    assert result["status"] == "resolved"
    assert result["outcome"] == "time_expiry"
    assert result["exit_price"] == 101
    assert result["expiry_bar_policy"] == "close_only_straddling_bar"


def test_signal_created_exactly_at_candle_open_can_use_that_full_candle():
    row = forecast(generated_at_ms=HOUR, expires_at_ms=3 * HOUR)
    rows = [bar(HOUR, high=105, low=100, close=104), bar(2 * HOUR)]
    result = resolve_hourly(row, rows, observed_at_ms=2 * HOUR)
    assert result["status"] == "resolved"
    assert result["outcome"] == "target"


def test_signal_created_mid_candle_skips_that_partial_candle():
    row = forecast(generated_at_ms=HOUR + 1, expires_at_ms=3 * HOUR)
    rows = [bar(HOUR, high=105, low=95, close=100), bar(2 * HOUR)]
    result = resolve_hourly(row, rows, observed_at_ms=3 * HOUR)
    assert result["status"] == "resolved"
    assert result["outcome"] == "time_expiry"



def test_unknown_or_mismatched_price_basis_withholds_net_return():
    row = forecast(entry_price_basis="entry_executable_side", outcome_price_basis="mark")
    result = resolve_hourly(
        row, [bar(HOUR, high=105, low=100, close=104)], observed_at_ms=2 * HOUR,
    )
    assert result["status"] == "resolved"
    assert result["gross_return_pct"] == pytest.approx(4.0)
    assert result["net_return_pct"] is None
    assert result["net_status"] == "unscored_cost_basis"
    assert result["cost_bps"] == pytest.approx(12.0)


def test_missing_price_basis_withholds_net_return_even_with_persisted_costs():
    row = forecast(
        entry_price_basis="unknown", outcome_price_basis="unknown",
        spread_pct=0.02, estimated_fee_pct=0.10, estimated_slippage_pct=0.03,
    )
    result = resolve_hourly(
        row, [bar(HOUR, high=105, low=100, close=104)], observed_at_ms=2 * HOUR,
    )
    assert result["gross_return_pct"] == pytest.approx(4.0)
    assert result["net_return_pct"] is None
    assert result["net_status"] == "unscored_cost_basis"
    assert result["cost_source"] == "persisted_signal_estimates"
