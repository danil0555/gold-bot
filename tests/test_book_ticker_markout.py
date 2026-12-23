import pytest

from scripts.book_ticker_markout import evaluate_book_ticker_markouts


def q(ts, bid, ask, received=None):
    return {"exchange_ts_ms": ts, "received_ts_ms": ts if received is None else received,
            "bid_price": bid, "ask_price": ask}


def test_long_uses_ask_entry_bid_exit_and_explicit_costs():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.2), q(61_000, 101, 101.2)],
        horizons_ms=[60_000], round_trip_fee_bps=10)
    row = result["horizons"][0]
    assert row["entry_price"] == pytest.approx(100.2)
    assert row["entry_price_basis"] == "ask"
    assert row["exit_price"] == pytest.approx(101)
    assert row["exit_price_basis"] == "bid"
    assert row["net_return_bps"] == pytest.approx(row["gross_return_bps"] - 10)
    assert row["measurement_type"] == "hypothetical_executable_side_markout_not_execution"


def test_short_uses_bid_entry_ask_exit():
    result = evaluate_book_ticker_markouts(
        side="SHORT", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.2), q(61_000, 99, 99.2)],
        horizons_ms=[60_000], round_trip_fee_bps=0)
    row = result["horizons"][0]
    assert row["entry_price"] == 100
    assert row["entry_price_basis"] == "bid"
    assert row["exit_price"] == 99.2
    assert row["exit_price_basis"] == "ask"
    assert row["gross_return_bps"] == pytest.approx(80)


def test_pre_decision_quote_cannot_be_used_as_entry():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=2_000,
        quotes=[q(1_000, 100, 100.1), q(2_001, 100, 100.1)],
        horizons_ms=[60_000])
    assert result["entry_exchange_ts_ms"] == 2_001
    assert result["rejected_quote_counts"]["pre_decision"] == 1
    assert result["horizons"][0]["status"] == "unresolved"


def test_delayed_feed_quote_is_excluded():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.1, received=5_000)],
        horizons_ms=[60_000], max_feed_latency_ms=2_000)
    assert result["status"] == "unresolved"
    assert result["rejected_quote_counts"]["delayed_feed"] == 1


def test_horizon_uses_first_quote_at_or_after_target_and_reports_actual_elapsed():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.1), q(60_999, 101, 101.1), q(61_500, 102, 102.1)],
        horizons_ms=[60_000], round_trip_fee_bps=0)
    row = result["horizons"][0]
    assert row["exit_exchange_ts_ms"] == 61_500
    assert row["actual_elapsed_ms"] == 60_500


def test_missing_horizon_quote_remains_unresolved_not_zero_return():
    result = evaluate_book_ticker_markouts(
        side="SHORT", decision_time_ms=1_000, quotes=[q(1_000, 100, 100.1)],
        horizons_ms=[60_000])
    assert result["horizons"][0]["status"] == "unresolved"
    assert "net_return_bps" not in result["horizons"][0]


def test_out_of_order_samples_are_rejected():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.1), q(2_000, 100, 100.1), q(1_500, 99, 99.1)],
        horizons_ms=[1_000])
    assert result["rejected_quote_counts"]["out_of_order"] == 1


@pytest.mark.parametrize("side", ["bad", "", "BULL"])
def test_invalid_side_fails_closed(side):
    with pytest.raises(ValueError):
        evaluate_book_ticker_markouts(side=side, decision_time_ms=1_000, quotes=[])


def test_negative_cost_assumption_is_rejected():
    with pytest.raises(ValueError):
        evaluate_book_ticker_markouts(
            side="LONG", decision_time_ms=1_000, quotes=[], round_trip_fee_bps=-1)


def test_late_entry_quote_is_unresolved_instead_of_scoring_from_delayed_price():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(61_000, 110, 110.1), q(62_000, 111, 111.1)],
        horizons_ms=[60_000], max_entry_delay_ms=2_000)
    assert result["status"] == "unresolved"
    assert result["reason"] == "entry_quote_too_late"
    assert result["entry_delay_ms"] == 60_000


def test_entry_after_short_horizon_is_not_reused_as_its_own_exit():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.1), q(61_000, 101, 101.1)],
        horizons_ms=[1_000], max_entry_delay_ms=2_000)
    assert result["horizons"][0]["status"] == "unresolved"
    assert result["horizons"][0]["reason"] == "exit_quote_too_late"
    assert result["horizons"][0]["exit_delay_ms"] == 59_000


def test_entry_delay_is_reported_for_scored_markout():
    result = evaluate_book_ticker_markouts(
        side="SHORT", decision_time_ms=1_000,
        quotes=[q(2_000, 100, 100.1), q(61_000, 99, 99.1)],
        horizons_ms=[60_000], max_entry_delay_ms=2_000)
    assert result["entry_delay_ms"] == 1_000
    assert result["horizons"][0]["entry_delay_ms"] == 1_000


def test_entry_delay_uses_local_receive_time_not_only_exchange_timestamp():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(2_000, 100, 100.1, received=5_000), q(61_000, 101, 101.1)],
        horizons_ms=[60_000], max_entry_delay_ms=2_000, max_feed_latency_ms=5_000)
    assert result["status"] == "unresolved"
    assert result["reason"] == "entry_quote_too_late"
    assert result["entry_delay_ms"] == 4_000
    assert result["entry_exchange_delay_ms"] == 1_000


def test_exit_quote_beyond_tolerance_is_unresolved():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[q(1_000, 100, 100.1), q(64_000, 101, 101.1)],
        horizons_ms=[60_000], max_exit_delay_ms=2_000)
    row = result["horizons"][0]
    assert row["status"] == "unresolved"
    assert row["reason"] == "exit_quote_too_late"
    assert row["exit_delay_ms"] == 3_000



def test_entry_quote_received_after_horizon_is_unresolved_even_if_exchange_time_is_early():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[
            q(1_500, 100, 100.1, received=3_000),
            q(2_000, 101, 101.1, received=3_001),
        ],
        horizons_ms=[1_000], max_entry_delay_ms=2_000, max_feed_latency_ms=2_000,
    )
    row = result["horizons"][0]
    assert row["status"] == "unresolved"
    assert row["reason"] == "entry_quote_at_or_after_horizon"
    assert row["entry_delay_ms"] == 2_000


def test_exit_receive_time_must_also_be_within_horizon_tolerance():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[
            q(1_000, 100, 100.1),
            q(2_000, 101, 101.1, received=5_000),
        ],
        horizons_ms=[1_000], max_feed_latency_ms=5_000, max_exit_delay_ms=2_000,
    )
    row = result["horizons"][0]
    assert row["status"] == "unresolved"
    assert row["reason"] == "exit_quote_too_late"
    assert row["exit_delay_ms"] == 0
    assert row["exit_receive_delay_ms"] == 3_000


def test_receive_timestamp_regression_is_rejected_even_when_exchange_time_increases():
    result = evaluate_book_ticker_markouts(
        side="LONG", decision_time_ms=1_000,
        quotes=[
            q(1_000, 100, 100.1, received=1_100),
            q(2_000, 101, 101.1, received=1_050),
            q(61_000, 102, 102.1, received=61_100),
        ],
        horizons_ms=[60_000],
    )
    assert result["rejected_quote_counts"]["out_of_order"] == 1
