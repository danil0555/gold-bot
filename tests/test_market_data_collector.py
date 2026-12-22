import asyncio
import gzip
import json
import sqlite3
import time
from pathlib import Path

import pytest
import scripts.market_data_collector as collector

from scripts.market_data_collector import (
    MarketMinuteAggregator,
    decode_ws_payload,
    depth_snapshot_features,
    RestRequestGate,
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


def test_t_only_kline_transition_within_two_seconds_of_boundary_persists_previous_bar(monkeypatch):
    agg = MarketMinuteAggregator(":memory:")
    try:
        minute_open = 1_800_000_000_000
        # The first update for the next minute arrives only one second after
        # the boundary. That new T proves the previous minute is closed.
        monkeypatch.setattr(
            collector.time, "time",
            lambda: (minute_open + 61_000) / 1000,
        )
        first = {
            "T": minute_open,
            "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
        }
        next_minute = dict(
            first, T=minute_open + 60_000,
            o="102", h="104", l="101", c="103", v="8",
        )
        assert agg.save_candle("BTC-USDT", first) is True
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0
        assert agg.save_candle("BTC-USDT", next_minute) is True
        row = agg.db.execute(
            "SELECT minute_ts,close_ts,open,high,low,close,volume,is_closed "
            "FROM minute_candles"
        ).fetchone()
        assert row == (
            minute_open, minute_open + 59_999,
            100.0, 103.0, 99.0, 102.0, 12.5, 1,
        )
        assert agg.pending_klines["BTC-USDT"]["minute_ts"] == minute_open + 60_000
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
        stats = agg.ws_kline_stats["BTC-USDT"]
        assert stats["received"] == 2
        assert stats["accepted"] == 1
        assert stats["rejected"] == 1
        assert stats["last_received_ms"] == now_ms
        assert stats["last_T"] == minute_open + 59_999
        assert stats["last_T_minute_aligned"] is False
        assert stats["T_change_count"] == 1
    finally:
        agg.close()


def test_rest_request_gate_cooldown_extends_shared_next_allowed_time():
    gate = RestRequestGate(min_interval=0)
    try:
        asyncio.run(gate.cooldown(0.05))
        assert gate.next_allowed >= time.monotonic() + 0.04
    finally:
        # No background task or network request is created by this test.
        pass


def test_rest_json_applies_shared_cooldown_on_bingx_100410():
    class FakeGate:
        def __init__(self):
            self.cooldown_seconds = None

        async def get_json(self, session, url, params=None):
            return {"code": 100410, "msg": "Too many requests, please retry later"}

        async def cooldown(self, seconds):
            self.cooldown_seconds = seconds

    gate = FakeGate()

    async def run():
        try:
            await collector._rest_json(None, "/test", rate_gate=gate)
        except RuntimeError as exc:
            assert "100410" in str(exc)
        else:
            raise AssertionError("BingX rate-limit response must fail closed")

    asyncio.run(run())
    assert gate.cooldown_seconds == 60


def test_rest_kline_poll_aborts_remaining_symbols_after_first_100410(monkeypatch):
    agg = MarketMinuteAggregator(":memory:")
    calls = []

    async def fake_rest_json(session, path, params=None, rate_gate=None):
        calls.append(params["symbol"])
        raise RuntimeError("BingX REST error 100410: Too many requests")

    async def stop_polling(delay):
        raise asyncio.CancelledError()

    monkeypatch.setattr(collector, "_rest_json", fake_rest_json)
    monkeypatch.setattr(collector.asyncio, "sleep", stop_polling)

    async def run():
        try:
            await collector.rest_kline_poll(
                object(), agg, ["BTC-USDT", "ETH-USDT", "SOL-USDT"], 60
            )
        except asyncio.CancelledError:
            pass

    try:
        asyncio.run(run())
        assert calls == ["BTC-USDT"]
        events = agg.db.execute(
            "SELECT event_type,detail FROM collector_events ORDER BY id"
        ).fetchall()
        assert any(row[0] == "rest_kline_rate_limited" for row in events)
    finally:
        agg.close()


def test_ws_t_only_kline_diagnostics_track_timestamp_progress_and_persistence():
    agg = MarketMinuteAggregator(":memory:")
    try:
        now_ms = int(time.time() * 1000)
        first_minute = (now_ms // 60_000 - 2) * 60_000
        first = {
            "T": first_minute,
            "o": "100", "h": "103", "l": "99", "c": "102", "v": "12.5",
        }
        next_minute = dict(
            first, T=first_minute + 60_000,
            o="102", h="104", l="101", c="103", v="8",
        )
        assert agg.record_ws_kline("BTC-USDT", first, now_ms)
        assert agg.db.execute("SELECT count(*) FROM minute_candles").fetchone()[0] == 0
        assert agg.record_ws_kline("BTC-USDT", next_minute, now_ms + 1)
        row = agg.db.execute(
            "SELECT minute_ts,open,high,low,close,volume,is_closed FROM minute_candles"
        ).fetchone()
        assert row == (first_minute, 100.0, 103.0, 99.0, 102.0, 12.5, 1)
        stats = agg.ws_kline_stats["BTC-USDT"]
        assert stats["T_change_count"] == 2
        assert stats["last_T"] == first_minute + 60_000
        assert stats["last_T_minute_aligned"] is True
    finally:
        agg.close()


def test_refuses_existing_non_sqlite_file_without_modifying_it(tmp_path):
    path = tmp_path / "not-a-database.sqlite3"
    path.write_bytes(b"not a sqlite database")
    before = path.read_bytes()
    with pytest.raises(ValueError, match="not a valid SQLite database"):
        MarketMinuteAggregator(str(path))
    assert path.read_bytes() == before


def test_refuses_production_database_filename_before_creating_it(tmp_path):
    path = tmp_path / "trading_bot_v9.db"
    with pytest.raises(ValueError, match="production bot database"):
        MarketMinuteAggregator(str(path))
    assert not path.exists()


def test_refuses_configured_production_db_path_alias(tmp_path, monkeypatch):
    path = tmp_path / "private.sqlite3"
    monkeypatch.setenv("DB_PATH", str(path))
    with pytest.raises(ValueError, match="configured DB_PATH"):
        MarketMinuteAggregator(str(path))
    assert not path.exists()


def test_refuses_existing_database_with_production_tables(tmp_path):
    path = tmp_path / "existing.sqlite3"
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE signals(id INTEGER PRIMARY KEY)")
    before = path.read_bytes()
    with pytest.raises(ValueError, match="production bot tables"):
        MarketMinuteAggregator(str(path))
    assert path.read_bytes() == before


@pytest.mark.parametrize(
    "values",
    [
        (-1.0, 180, 20, 5_000_000.0),
        (float("nan"), 180, 20, 5_000_000.0),
        (float("inf"), 180, 20, 5_000_000.0),
        (1.0, 0, 20, 5_000_000.0),
        (1.0, 180, 0, 5_000_000.0),
        (1.0, 180, 20, -1.0),
        (1.0, 180, 20, float("nan")),
    ],
)
def test_collector_settings_reject_invalid_bounds(values):
    with pytest.raises(ValueError):
        collector.validate_collector_settings(*values)
