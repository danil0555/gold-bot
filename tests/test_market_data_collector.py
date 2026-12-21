import gzip
import json
import sqlite3

from scripts.market_data_collector import (
    BingXRateLimitError,
    MarketMinuteAggregator,
    _rate_limit_retry_after,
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


def test_kline_diagnostics_count_timestamp_shapes_and_acceptance():
    agg = MarketMinuteAggregator(":memory:")
    try:
        aligned = {"T": 1_800_000_000_000, "o": "100", "h": "101",
                   "l": "99", "c": "100", "v": "1"}
        explicit = {"K": {"t": 1_800_000_000_000, "T": 1_800_000_059_999,
                          "o": "100", "h": "101", "l": "99", "c": "100", "v": "1"}}
        malformed = {"T": "not-a-timestamp"}
        agg.record_ws_message("BTC-USDT@kline_1m")
        agg.record_ws_message("BTC-USDT@kline_1m")
        agg.record_kline("BTC-USDT", aligned, True)
        agg.record_kline("BTC-USDT", explicit, True)
        agg.record_kline("BTC-USDT", malformed, False, "fallback")
        assert agg.kline_stats["BTC-USDT"] == {
            "messages": 3, "accepted": 2, "rejected": 1,
            "explicit_open_ts": 1, "aligned_T_only": 1,
            "nonaligned_T_only": 0, "missing_T": 1,
            "fallback_messages": 1,
        }
        assert agg.ws_message_total == 2
        assert agg.ws_message_counts == {"BTC-USDT@kline_1m": 2}
    finally:
        agg.close()


def test_kline_diagnostics_summary_records_persisted_counts_and_pending_symbols():
    import json

    agg = MarketMinuteAggregator(":memory:")
    try:
        agg.pending_klines["BTC-USDT"] = {
            "minute_ts": 1_800_000_000_000,
            "values": [100.0, 101.0, 99.0, 100.0, 1.0],
        }
        agg.ws_reconnect_epochs = 2
        agg.pending_t_only_discarded_by_epoch = {"ETH-USDT": 3}
        # Force the serialized summary beyond the routine event() 1,000-char
        # detail limit; diagnostics must retain every symbol and counter.
        for index in range(20):
            symbol = f"ALT{index}-USDT"
            agg.record_ws_message(f"{symbol}@kline_1m")
            agg.record_kline(symbol, {"T": 1_800_000_000_000}, True)
        summary = agg.write_diagnostics_summary(["BTC-USDT", "ETH-USDT"])
        assert summary["ws_reconnect_epochs"] == 2
        assert summary["persisted_closed_candles_by_symbol"] == {
            "BTC-USDT": 0, "ETH-USDT": 0
        }
        assert summary["pending_t_only_symbols_at_summary"] == ["BTC-USDT"]
        assert summary["pending_t_only_discarded_by_epoch"] == {"ETH-USDT": 3}
        detail = agg.db.execute(
            "SELECT detail FROM collector_events WHERE event_type='ws_kline_diagnostics_summary'"
        ).fetchone()[0]
        assert len(detail) > 1_000
        assert json.loads(detail) == summary
    finally:
        agg.close()



def test_normalize_rest_kline_accepts_bingx_documented_array_shape():
    from scripts.market_data_collector import normalize_rest_kline

    row = [1_800_000_000_000, "100", "103", "99", "102", "12.5", 1_800_000_059_999]
    assert normalize_rest_kline(row) == {
        "t": 1_800_000_000_000, "T": 1_800_000_059_999,
        "o": 100.0, "h": 103.0, "l": 99.0, "c": 102.0, "v": 12.5,
    }


def test_normalize_rest_kline_accepts_object_and_rejects_bad_rows():
    from scripts.market_data_collector import normalize_rest_kline

    row = {"openTime": 1_800_000_000_000, "open": "100", "high": "103",
           "low": "99", "close": "102", "volume": "12.5"}
    normalized = normalize_rest_kline(row)
    assert normalized["T"] == 1_800_000_059_999
    assert normalized["c"] == 102.0
    assert normalize_rest_kline([1, "x", "2", "1", "2", "1", 60_000]) is None


def test_rest_kline_reconciliation_persists_only_closed_bars(monkeypatch):
    import asyncio
    import time
    from scripts.market_data_collector import rest_kline_reconciliation

    class FakeSession:
        pass

    agg = MarketMinuteAggregator(":memory:")
    now_ms = int(time.time() * 1000)
    minute = (now_ms // 60_000 - 2) * 60_000
    current_minute = (now_ms // 60_000) * 60_000
    async def fake_rest_json(session, path, params):
        assert path == "/openApi/swap/v3/quote/klines"
        return [
            [minute, "100", "103", "99", "102", "12.5", minute + 59_999],
            # Current minute is deliberately still forming and must be skipped.
            [current_minute, "102", "104", "101", "103", "8", current_minute + 59_999],
        ]
    monkeypatch.setattr("scripts.market_data_collector._rest_json", fake_rest_json)
    async def no_wait(_):
        raise asyncio.CancelledError()
    monkeypatch.setattr("scripts.market_data_collector.asyncio.sleep", no_wait)
    try:
        try:
            asyncio.run(rest_kline_reconciliation(FakeSession(), agg, ["BTC-USDT"]))
        except asyncio.CancelledError:
            pass
        rows = agg.db.execute(
            "SELECT minute_ts,close,is_closed FROM minute_candles ORDER BY minute_ts"
        ).fetchall()
        assert rows == [(minute, 102.0, 1)]
        assert agg.rest_kline_requests == 1
        # Both valid rows were received; only the completed bar is persisted.
        assert agg.rest_kline_rows == 2
        assert agg.rest_kline_saved == 1
    finally:
        agg.close()



def test_bingx_rate_limit_retry_after_parses_relative_absolute_and_header():
    assert _rate_limit_retry_after("Rate limit exceeded. Please retry after 1797415006153 (in 179s).", now_ms=1797414827153) == 179.0
    assert _rate_limit_retry_after("can retry after time: 1797415006153", now_ms=1797414827153) == 179.0
    assert _rate_limit_retry_after(header="12") == 12.0
    assert _rate_limit_retry_after("unstructured rate limit message") == 300.0


def test_bingx_rate_limit_error_has_minimum_cooldown():
    assert BingXRateLimitError("limited", 0).retry_after == 1.0
