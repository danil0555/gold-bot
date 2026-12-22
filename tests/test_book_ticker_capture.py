import pytest

from scripts.book_ticker_capture import (
    BoundedQuoteBuffer,
    BookTickerQuote,
    normalize_book_ticker,
)


def payload(**overrides):
    row = {
        "s": "BTC-USDT", "b": "100.0", "B": "2.0",
        "a": "100.2", "A": "3.0", "T": 1_000,
    }
    row.update(overrides)
    return {"dataType": "BTC-USDT@bookTicker", "data": row}


def normalized(**kwargs):
    result = normalize_book_ticker(payload(**kwargs), received_ts_ms=1_010)
    assert result.reason == "accepted"
    return result.quote


def test_normalizes_bingx_book_ticker_and_keeps_both_timestamps():
    result = normalize_book_ticker(payload(), received_ts_ms=1_010)
    assert result.reason == "accepted"
    quote = result.quote
    assert quote.symbol == "BTC-USDT"
    assert quote.exchange_ts_ms == 1_000
    assert quote.received_ts_ms == 1_010
    assert quote.feed_latency_ms == 10
    assert quote.mid_price == pytest.approx(100.1)
    assert quote.spread_bps == pytest.approx((0.2 / 100.1) * 10_000)


def test_supports_rest_book_ticker_field_names():
    row = {
        "symbol": "ETH-USDT", "bidPrice": "2000", "bidQty": "1",
        "askPrice": "2001", "askQty": "2", "time": 1_000,
    }
    result = normalize_book_ticker({"data": row}, 1_010)
    assert result.reason == "accepted"
    assert result.quote.symbol == "ETH-USDT"


@pytest.mark.parametrize(
    "raw,received,reason",
    [
        (None, 1_010, "invalid_payload"),
        ({"data": []}, 1_010, "invalid_data"),
        ({"data": {"s": "BTC-USDT"}}, 1_010, "invalid_timestamp"),
        (payload(T=0), 1_010, "invalid_timestamp"),
        (payload(T=1_020), 1_010, "exchange_timestamp_in_future"),
        (payload(b="0"), 1_010, "invalid_price_or_quantity"),
        (payload(B="-1"), 1_010, "invalid_price_or_quantity"),
        (payload(a="nan"), 1_010, "invalid_price_or_quantity"),
        (payload(A="inf"), 1_010, "invalid_price_or_quantity"),
        (payload(b="101", a="100"), 1_010, "crossed_book"),
    ],
)
def test_rejects_bad_payloads_without_guessing(raw, received, reason):
    result = normalize_book_ticker(raw, received)
    assert result.quote is None
    assert result.reason == reason


def test_expected_symbol_guard():
    result = normalize_book_ticker(payload(), 1_010, expected_symbol="ETH-USDT")
    assert result.reason == "symbol_mismatch"


def test_buffer_is_bounded_and_preserves_duplicate_exchange_timestamps():
    buffer = BoundedQuoteBuffer("BTC-USDT", max_quotes=2)
    q1 = normalized()
    q2 = BookTickerQuote("BTC-USDT", 1_000, 1_011, 100, 1, 100.2, 1)
    q3 = BookTickerQuote("BTC-USDT", 1_001, 1_012, 100, 1, 100.2, 1)
    assert buffer.add(q1) == "accepted"
    assert buffer.add(q2) == "accepted"
    assert buffer.add(q3) == "accepted"
    assert len(buffer) == 2
    assert buffer.overflow_drops == 1
    assert len(buffer.recent()) == 2


def test_buffer_rejects_wrong_symbol_and_out_of_order():
    buffer = BoundedQuoteBuffer("BTC-USDT")
    assert buffer.add(normalized()) == "accepted"
    wrong = BookTickerQuote("ETH-USDT", 1_001, 1_012, 100, 1, 100.2, 1)
    old = BookTickerQuote("BTC-USDT", 999, 1_012, 100, 1, 100.2, 1)
    assert buffer.add(wrong) == "wrong_symbol"
    assert buffer.add(old) == "out_of_order"
    assert buffer.wrong_symbol == 1
    assert buffer.out_of_order == 1


def test_latest_fresh_checks_exchange_age_and_feed_delivery_separately():
    buffer = BoundedQuoteBuffer("BTC-USDT")
    assert buffer.add(normalized()) == "accepted"
    quote, status = buffer.latest_fresh(observed_at_ms=1_100)
    assert status == "fresh"
    assert quote.exchange_ts_ms == 1_000
    quote, status = buffer.latest_fresh(observed_at_ms=4_000)
    assert quote is None
    assert status == "stale_exchange_quote"


def test_latest_fresh_rejects_delayed_delivery_and_future_observation():
    buffer = BoundedQuoteBuffer("BTC-USDT")
    delayed = BookTickerQuote("BTC-USDT", 1_000, 4_000, 100, 1, 100.2, 1)
    buffer.add(delayed)
    quote, status = buffer.latest_fresh(observed_at_ms=4_010, max_exchange_age_ms=5_000)
    assert quote is None
    assert status == "stale_feed_delivery"
    quote, status = buffer.latest_fresh(observed_at_ms=3_999, max_exchange_age_ms=5_000)
    assert quote is None
    assert status == "observation_before_receive"


def test_recent_filters_by_exchange_timestamp():
    buffer = BoundedQuoteBuffer("BTC-USDT")
    buffer.add(normalized())
    buffer.add(BookTickerQuote("BTC-USDT", 1_100, 1_110, 100, 1, 100.2, 1))
    assert [q.exchange_ts_ms for q in buffer.recent(since_exchange_ts_ms=1_050)] == [1_100]


def test_constructor_rejects_invalid_capacity():
    with pytest.raises(ValueError):
        BoundedQuoteBuffer("BTC-USDT", max_quotes=0)
