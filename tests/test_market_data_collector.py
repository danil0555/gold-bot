import gzip
import json
import sqlite3

from scripts.market_data_collector import (
    MarketMinuteAggregator,
    decode_ws_payload,
    depth_snapshot_features,
)


def test_depth_snapshot_calculates_spread_and_book_imbalance():
    result = depth_snapshot_features({
        "bids": [["99", "10"], ["98", "5"]],
        "asks": [["101", "4"], ["102", "6"]],
    })
    assert result is not None
    assert result["spread_bps"] > 0
    assert result["bid5"] == 99*10 + 98*5
    assert result["ask5"] == 101*4 + 102*6
    assert result["imbalance5"] > 0


def test_trade_aggressor_side_and_depth_are_aggregated_into_minute():
    agg = MarketMinuteAggregator(":memory:")
    try:
        minute = 1_800_000_000_000
        agg.process_trade({"s":"BTC-USDT","t":"trade-1","T":minute+1000,"p":"100","q":"2","m":False})
        agg.process_trade({"s":"BTC-USDT","t":"trade-2","T":minute+2000,"p":"101","q":"1","m":True})
        agg.process_depth("BTC-USDT", minute+3000, {
            "bids":[["99","2"]], "asks":[["101","1"]]
        })
        agg.flush_before(minute+60_000)
        row = agg.db.execute(
            "SELECT trades_count,buy_trades,sell_trades,buy_quote_usdt,sell_quote_usdt,cvd_quote_usdt,depth_samples FROM minute_features"
        ).fetchone()
        assert row == (2, 1, 1, 200.0, 101.0, 99.0, 1)
    finally:
        agg.close()


def test_websocket_payload_decoder_supports_gzip_and_plain_text():
    payload = {"dataType":"BTC-USDT@trade","data":[]}
    packed = gzip.compress(json.dumps(payload).encode())
    assert decode_ws_payload(packed) == payload
    assert decode_ws_payload(json.dumps(payload)) == payload
    assert decode_ws_payload("Ping") == "Ping"



def test_minute_candle_updates_are_persisted_and_closed_flag_is_time_based():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(__import__("time").time() * 1000)
        candle = {
            "K": {
                "t": now_ms - 60_000,
                "T": now_ms + 1_000,
                "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
            }
        }
        # Active bars are accepted but not persisted until their close time passes.
        assert agg.save_candle("BTC-USDT", candle) is True
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0

        candle["K"]["T"] = now_ms - 3_000
        assert agg.save_candle("BTC-USDT", candle) is True
        row = agg.db.execute(
            "SELECT is_closed FROM minute_candles WHERE symbol='BTC-USDT'"
        ).fetchone()
        assert row == (1,)
    finally:
        agg.close()


def test_minute_candle_rejects_invalid_ohlcv():
    agg = MarketMinuteAggregator(":memory:")
    try:
        assert agg.save_candle("BTC-USDT", {"K": {
            "t": 1_800_000_000_000, "T": 1_800_000_059_999,
            "o": "100", "h": "98", "l": "99", "c": "101", "v": "1",
        }}) is False
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0
    finally:
        agg.close()



def test_kline_message_matches_bingx_swap_websocket_documented_shape():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(__import__("time").time() * 1000)
        minute_open = (now_ms // 60_000 - 2) * 60_000
        payload = {
            "e": "kline", "E": now_ms, "s": "BTC-USDT",
            "K": {
                "t": minute_open,
                "T": minute_open + 59_999,
                "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
            },
        }
        assert agg.save_candle("BTC-USDT", payload) is True
        row = agg.db.execute(
            "SELECT open,high,low,close,volume FROM minute_candles"
        ).fetchone()
        assert row == (100.0, 103.0, 99.0, 102.0, 12.5)
    finally:
        agg.close()


def test_kline_without_open_timestamp_uses_minute_bucket_of_close_timestamp():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(__import__("time").time() * 1000)
        close_ts = (now_ms // 60_000 - 1) * 60_000 - 1
        payload = {
            "T": close_ts,
            "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
        }
        assert agg.save_candle("BTC-USDT", payload) is True
        row = agg.db.execute(
            "SELECT minute_ts,close_ts,is_closed FROM minute_candles"
        ).fetchone()
        assert row == (close_ts // 60_000 * 60_000, close_ts, 1)
    finally:
        agg.close()



def test_live_swap_kline_without_t_buffers_aligned_T_as_current_minute_until_next_minute():
    agg = MarketMinuteAggregator(":memory:")
    try:
        import time
        now_ms = int(time.time() * 1000)
        minute_open = (now_ms // 60_000 - 2) * 60_000
        first = {
            "T": minute_open,
            "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
        }
        assert agg.save_candle("BTC-USDT", first) is True
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0

        updated = dict(first, h="104", c="103", v="14.0")
        assert agg.save_candle("BTC-USDT", updated) is True
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0

        next_minute = dict(first, T=minute_open + 60_000, o="103", h="105", l="102", c="104", v="8")
        assert agg.save_candle("BTC-USDT", next_minute) is True
        row = agg.db.execute(
            "SELECT minute_ts,close_ts,open,high,low,close,volume,is_closed FROM minute_candles"
        ).fetchone()
        assert row == (minute_open, minute_open + 59_999, 100.0, 104.0, 99.0, 103.0, 14.0, 1)
    finally:
        agg.close()


def test_flush_all_persists_elapsed_minutes_but_discards_active_partial_minute(monkeypatch):
    import time as time_module

    agg = MarketMinuteAggregator(":memory:")
    try:
        current_minute = int(time_module.time() * 1000 // 60_000 * 60_000)
        monkeypatch.setattr("scripts.market_data_collector.time.time", lambda: (current_minute + 30_000) / 1000)
        agg.process_trade({
            "s": "BTC-USDT", "t": "completed", "T": current_minute - 10_000,
            "p": "100", "q": "1", "m": False,
        })
        agg.process_trade({
            "s": "BTC-USDT", "t": "partial", "T": current_minute + 10_000,
            "p": "101", "q": "1", "m": False,
        })
        agg.flush_all()
        rows = agg.db.execute(
            "SELECT minute_ts,trades_count FROM minute_features ORDER BY minute_ts"
        ).fetchall()
        assert rows == [(current_minute - 60_000, 1)]

        # A late event for the already flushed minute must be rejected rather
        # than replacing the saved full aggregate with a one-event fragment.
        agg.process_trade({
            "s": "BTC-USDT", "t": "late-after-flush", "T": current_minute - 5_000,
            "p": "99", "q": "7", "m": True,
        })
        assert agg.late_trade_events == 1
        agg.flush_before(current_minute + 60_000)
        rows_after_late_event = agg.db.execute(
            "SELECT minute_ts,trades_count FROM minute_features ORDER BY minute_ts"
        ).fetchall()
        assert rows_after_late_event == [(current_minute - 60_000, 1)]
    finally:
        agg.close()


def test_late_trade_and_depth_after_flush_do_not_recreate_or_overwrite_minute():
    agg = MarketMinuteAggregator(":memory:")
    try:
        minute = 1_800_000_000_000
        agg.process_trade({
            "s": "BTC-USDT", "t": "first", "T": minute + 1_000,
            "p": "100", "q": "2", "m": False,
        })
        agg.process_trade({
            "s": "BTC-USDT", "t": "second", "T": minute + 2_000,
            "p": "101", "q": "1", "m": True,
        })
        agg.process_depth("BTC-USDT", minute + 3_000, {
            "bids": [["99", "2"]], "asks": [["101", "1"]],
        })
        agg.flush_before(minute + 60_000)
        before = agg.db.execute(
            "SELECT trades_count,buy_quote_usdt,sell_quote_usdt,depth_samples "
            "FROM minute_features WHERE symbol='BTC-USDT' AND minute_ts=?",
            (minute,),
        ).fetchone()
        assert before == (2, 200.0, 101.0, 1)

        agg.process_trade({
            "s": "BTC-USDT", "t": "late-trade", "T": minute + 4_000,
            "p": "98", "q": "9", "m": True,
        })
        agg.process_depth("BTC-USDT", minute + 5_000, {
            "bids": [["97", "3"]], "asks": [["99", "2"]],
        })
        assert agg.late_trade_events == 1
        assert agg.late_depth_events == 1
        assert ("BTC-USDT", minute) not in agg.pending

        after = agg.db.execute(
            "SELECT trades_count,buy_quote_usdt,sell_quote_usdt,depth_samples "
            "FROM minute_features WHERE symbol='BTC-USDT' AND minute_ts=?",
            (minute,),
        ).fetchone()
        assert after == before
    finally:
        agg.close()


def test_flush_all_discards_active_t_only_kline_without_persisting_it():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(__import__("time").time() * 1000)
        minute_open = (now_ms // 60_000 - 2) * 60_000
        payload = {
            "T": minute_open,
            "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
        }
        assert agg.save_candle("BTC-USDT", payload) is True
        assert agg.pending_klines
        agg.flush_all()
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0
        assert agg.pending_klines == {}
    finally:
        agg.close()


def test_book_ticker_quote_is_saved_with_exchange_and_receive_times():
    agg = MarketMinuteAggregator(":memory:")
    try:
        payload = {
            "dataType": "BTC-USDT@bookTicker",
            "data": {
                "s": "BTC-USDT", "b": "100.0", "B": "2.0",
                "a": "100.2", "A": "3.0", "T": 1_000,
            },
        }
        assert agg.save_book_ticker(payload, 1_050) == "accepted"
        row = agg.db.execute(
            "SELECT symbol,bucket_ts_ms,exchange_ts_ms,received_ts_ms,"
            "bid_price,ask_price,feed_latency_ms FROM book_ticker_quotes"
        ).fetchone()
        assert row == ("BTC-USDT", 1_000, 1_000, 1_050, 100.0, 100.2, 50)
    finally:
        agg.close()


def test_book_ticker_keeps_latest_sample_per_symbol_per_receive_second():
    agg = MarketMinuteAggregator(":memory:")
    try:
        def message(exchange_ts, bid):
            return {
                "dataType": "BTC-USDT@bookTicker",
                "data": {
                    "s": "BTC-USDT", "b": str(bid), "B": "1",
                    "a": str(bid + 0.2), "A": "1", "T": exchange_ts,
                },
            }
        assert agg.save_book_ticker(message(1_000, 100), 1_050) == "accepted"
        assert agg.save_book_ticker(message(1_100, 101), 1_150) == "accepted"
        rows = agg.db.execute(
            "SELECT count(*),max(exchange_ts_ms),max(bid_price) FROM book_ticker_quotes"
        ).fetchone()
        assert rows == (1, 1_100, 101.0)
        assert agg.book_ticker_saved == 2
    finally:
        agg.close()


def test_book_ticker_rejects_bad_quote_and_tracks_reason():
    agg = MarketMinuteAggregator(":memory:")
    try:
        payload = {
            "dataType": "BTC-USDT@bookTicker",
            "data": {
                "s": "BTC-USDT", "b": "101", "B": "1",
                "a": "100", "A": "1", "T": 1_000,
            },
        }
        assert agg.save_book_ticker(payload, 1_050) == "crossed_book"
        assert agg.book_ticker_rejected == {"crossed_book": 1}
        assert agg.db.execute("SELECT count(*) FROM book_ticker_quotes").fetchone()[0] == 0
    finally:
        agg.close()

def test_rest_closed_candles_are_stored_separately_from_websocket_candles():
    agg = MarketMinuteAggregator(":memory:")
    try:
        minute = 1_800_000_000_000
        row = {
            "time": minute,
            "open": "100", "high": "103", "low": "99",
            "close": "102", "volume": "12.5",
        }
        assert agg.save_rest_candle("BTC-USDT", row, now_ms=minute + 120_000) == "saved"
        rest = agg.db.execute(
            "SELECT minute_ts,close_ts,open,high,low,close,volume,is_closed "
            "FROM rest_minute_candles"
        ).fetchone()
        assert rest == (minute, minute + 59_999, 100.0, 103.0, 99.0, 102.0, 12.5, 1)
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0
    finally:
        agg.close()


def test_rest_active_candle_is_not_persisted_before_close_grace():
    agg = MarketMinuteAggregator(":memory:")
    try:
        minute = 1_800_000_000_000
        row = {
            "time": minute,
            "open": "100", "high": "103", "low": "99",
            "close": "102", "volume": "12.5",
        }
        assert agg.save_rest_candle("BTC-USDT", row, now_ms=minute + 60_500) == "active"
        assert agg.db.execute("SELECT count(*) FROM rest_minute_candles").fetchone()[0] == 0
    finally:
        agg.close()


def test_rest_candle_rejects_invalid_ohlcv_and_unaligned_timestamp():
    agg = MarketMinuteAggregator(":memory:")
    try:
        valid = {
            "time": 1_800_000_000_000,
            "open": "100", "high": "103", "low": "99",
            "close": "102", "volume": "12.5",
        }
        invalid_ohlc = dict(valid, high="98")
        unaligned = dict(valid, time=valid["time"] + 1)
        assert agg.save_rest_candle("BTC-USDT", invalid_ohlc, now_ms=1_800_000_120_000) == "invalid"
        assert agg.save_rest_candle("BTC-USDT", unaligned, now_ms=1_800_000_120_000) == "invalid"
        assert agg.db.execute("SELECT count(*) FROM rest_minute_candles").fetchone()[0] == 0
    finally:
        agg.close()


def test_websocket_kline_counters_track_received_accepted_and_rejected_rows():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(__import__("time").time() * 1000)
        minute_open = (now_ms // 60_000 - 2) * 60_000
        valid = {
            "K": {
                "t": minute_open, "T": minute_open + 59_999,
                "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
            }
        }
        assert agg.record_ws_kline("BTC-USDT", valid, now_ms) is True
        assert agg.record_ws_kline("BTC-USDT", {"K": {"T": "bad"}}, now_ms) is False
        assert agg.ws_kline_stats["BTC-USDT"] == {
            "received": 2, "accepted": 1, "rejected": 1, "last_received_ms": now_ms,
        }
    finally:
        agg.close()
