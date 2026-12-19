import pytest

from scripts.execution_cost_model import (
    conservative_mark_bar_exit,
    funding_cost_fraction,
    parse_funding_history,
    parse_mark_price_klines,
    round_trip_fee_rate,
)


def test_mark_price_kline_parser_uses_open_time_and_sorts():
    payload = {"data": [
        {"openTime": 3_600_000, "open": "101", "high": "103", "low": "100", "close": "102"},
        {"openTime": 0, "open": "99", "high": "102", "low": "98", "close": "101"},
    ]}
    frame = parse_mark_price_klines(payload)
    assert frame["time"].tolist() == [0, 3_600_000]
    assert frame.iloc[0]["close"] == 101


def test_mark_price_parser_fails_closed_on_duplicate_or_bad_ohlc():
    row = {"openTime": 0, "open": "100", "high": "99", "low": "98", "close": "100"}
    with pytest.raises(ValueError):
        parse_mark_price_klines({"data": [row]})
    good = {"openTime": 0, "open": "100", "high": "102", "low": "98", "close": "101"}
    with pytest.raises(ValueError):
        parse_mark_price_klines({"data": [good, good]})


def test_funding_history_parser_and_directional_cashflow():
    payload = {"data": [
        {"fundingTime": 8, "fundingRate": "0.0002"},
        {"fundingTime": 4, "fundingRate": "-0.0001"},
    ]}
    frame = parse_funding_history(payload)
    assert frame["funding_time"].tolist() == [4, 8]
    assert funding_cost_fraction(0.0002, 1) == pytest.approx(0.0002)
    assert funding_cost_fraction(0.0002, -1) == pytest.approx(-0.0002)
    assert funding_cost_fraction(-0.0001, 1) == pytest.approx(-0.0001)


def test_round_trip_fee_sums_both_execution_legs():
    assert round_trip_fee_rate(0.0005, 0.0005) == pytest.approx(0.001)
    assert round_trip_fee_rate(0.0002, 0.0005) == pytest.approx(0.0007)
    with pytest.raises(ValueError):
        round_trip_fee_rate(-0.1, 0.0)


def test_ambiguous_mark_bar_assumes_stop_first_for_both_sides():
    bar = {"high": 105, "low": 95}
    assert conservative_mark_bar_exit(1, 97, 103, bar) == "stop"
    assert conservative_mark_bar_exit(-1, 103, 97, bar) == "stop"
    assert conservative_mark_bar_exit(1, 90, 103, bar) == "target"
    assert conservative_mark_bar_exit(-1, 110, 97, bar) == "target"
