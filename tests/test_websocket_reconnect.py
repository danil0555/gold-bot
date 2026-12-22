"""WebSocket reconnect boundaries must discard unclosed trade-built minutes."""

import asyncio
import json
import os
from types import SimpleNamespace

import aiohttp

import pandas as pd

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")

import main


def test_disconnect_discards_inflight_minute_and_previous_epoch_frames(monkeypatch):
    closed = pd.DataFrame([{
        "open_time": 60_000,
        "close_time": 119_999,
        "open": 100.0,
        "high": 101.0,
        "low": 99.0,
        "close": 100.5,
        "volume": 12.0,
    }])
    partial = {
        "open_time": 120_000,
        "open": 100.5,
        "high": 102.0,
        "low": 100.5,
        "close": 101.5,
        "volume": 3.0,
    }
    monkeypatch.setattr(main, "ws_1m_frames", {"BTC-USDT": closed})
    monkeypatch.setattr(main, "ws_current_minute", {"BTC-USDT": partial.copy()})

    discarded = main._reset_ws_connection_state()

    assert discarded == 1
    assert main.ws_current_minute == {}
    assert main.ws_1m_frames == {}




def test_ws_diagnostic_buffer_never_inherits_rest_candles(monkeypatch):
    rest = pd.DataFrame([{
        "open_time": 0,
        "close_time": 59_999,
        "open": 90.0,
        "high": 91.0,
        "low": 89.0,
        "close": 90.5,
        "volume": 100.0,
    }])
    monkeypatch.setattr(main, "candle_cache", {("swap", "BTC-USDT", "1m"): rest})
    monkeypatch.setattr(main, "ws_1m_frames", {})
    monkeypatch.setattr(main, "ws_status", {"candles_closed": 0, "last_message": None})

    main._append_closed_ws_candle("BTC-USDT", {
        "open_time": 60_000,
        "open": 100.0,
        "high": 101.0,
        "low": 99.0,
        "close": 100.5,
        "volume": 2.0,
    })

    frame = main.ws_1m_frames["BTC-USDT"]
    assert frame["open_time"].tolist() == [60_000]
    assert len(frame) == 1


def test_disconnect_clears_closed_frames_for_all_symbols(monkeypatch):
    monkeypatch.setattr(main, "ws_1m_frames", {
        "BTC-USDT": pd.DataFrame([{"open_time": 60_000, "close_time": 119_999}]),
        "ETH-USDT": pd.DataFrame([{"open_time": 120_000, "close_time": 179_999}]),
    })
    monkeypatch.setattr(main, "ws_current_minute", {})

    assert main._reset_ws_connection_state() == 0
    assert main.ws_1m_frames == {}


def test_reconnected_stream_starts_with_new_partial_minute(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {
        "BTC-USDT": {
            "open_time": 120_000,
            "open": 100.0,
            "high": 100.0,
            "low": 100.0,
            "close": 100.0,
            "volume": 1.0,
        }
    })
    monkeypatch.setattr(main, "ws_seen_trade_ids", {"BTC-USDT": (main.deque(["old"]), {"old"})})

    main._reset_ws_connection_state()
    main._update_ws_trade("BTC-USDT", {"t": "new", "T": 180_001, "p": "101", "q": "2"})

    assert main.ws_current_minute["BTC-USDT"]["open_time"] == 180_000
    assert main.ws_current_minute["BTC-USDT"]["volume"] == 2.0
    assert "old" in main.ws_seen_trade_ids["BTC-USDT"][1]


def test_late_trade_after_newer_minute_does_not_rewrite_current_minute(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {
        "BTC-USDT": {
            "open_time": 180_000,
            "open": 101.0,
            "high": 101.0,
            "low": 101.0,
            "close": 101.0,
            "volume": 2.0,
        }
    })
    monkeypatch.setattr(main, "now_ms", lambda: 240_001)

    main._update_ws_trade("BTC-USDT", {"t": "late", "T": 179_999, "p": "99", "q": "4"})

    assert main.ws_current_minute["BTC-USDT"]["open_time"] == 180_000
    assert main.ws_current_minute["BTC-USDT"]["close"] == 101.0
    assert main.ws_current_minute["BTC-USDT"]["volume"] == 2.0


def test_subscription_ack_requires_matching_request_id_and_success_code():
    pending = {"req-1": "BTC-USDT@trade"}

    assert main._consume_ws_subscription_ack(
        {"id": "other", "code": 0}, pending
    ) is False
    assert pending == {"req-1": "BTC-USDT@trade"}

    assert main._consume_ws_subscription_ack(
        {"id": "req-1", "code": 0, "dataType": "BTC-USDT@trade", "msg": ""}, pending
    ) is True
    assert pending == {}


def test_subscription_ack_rejects_nonzero_code_and_wrong_channel():
    pending = {"req-1": "BTC-USDT@trade"}

    try:
        main._consume_ws_subscription_ack(
            {"id": "req-1", "code": 100400, "msg": "ILLEGAL_ARGUMENT"}, pending
        )
    except ConnectionError as exc:
        assert "100400" in str(exc)
    else:
        raise AssertionError("nonzero subscription code must fail")

    try:
        main._consume_ws_subscription_ack(
            {"id": "req-1", "code": 0, "dataType": "ETH-USDT@trade"}, pending
        )
    except ConnectionError as exc:
        assert "ETH-USDT@trade" in str(exc)
    else:
        raise AssertionError("mismatched subscription channel must fail")


class _FakeWs:
    def __init__(self, acknowledge_symbols=None):
        self.messages = []
        self.acknowledge_symbols = set(acknowledge_symbols or [])
        self.sent_json = []
        self.sent_text = []

    async def send_json(self, payload):
        self.sent_json.append(payload.copy())
        symbol = payload["dataType"].split("@", 1)[0]
        if symbol in self.acknowledge_symbols:
            self.messages.append(SimpleNamespace(
                type=aiohttp.WSMsgType.TEXT,
                data=json.dumps({"id": payload["id"], "code": 0, "msg": ""}),
            ))

    async def send_str(self, payload):
        self.sent_text.append(payload)

    async def receive(self):
        if not self.messages:
            await asyncio.sleep(1)
        return self.messages.pop(0)


def test_subscription_handshake_requires_ack_for_every_symbol():
    ws = _FakeWs({"BTC-USDT", "ETH-USDT"})
    acknowledged = asyncio.run(
        main._await_ws_subscription_acks(ws, ["BTC-USDT", "ETH-USDT"], timeout_sec=1)
    )

    assert acknowledged == 2
    assert len(ws.sent_json) == 2


def test_subscription_handshake_processes_trade_frames_before_final_ack(monkeypatch):
    class _EarlyTradeWs(_FakeWs):
        async def send_json(self, payload):
            self.sent_json.append(payload.copy())
            if len(self.sent_json) == 1:
                self.messages.append(SimpleNamespace(
                    type=aiohttp.WSMsgType.TEXT,
                    data=json.dumps({
                        "dataType": "BTC-USDT@trade",
                        "data": [{"s": "BTC-USDT", "t": "early-1", "T": 120_001,
                                  "p": "100.5", "q": "2"}],
                    }),
                ))
            self.messages.append(SimpleNamespace(
                type=aiohttp.WSMsgType.TEXT,
                data=json.dumps({"id": payload["id"], "code": 0, "msg": ""}),
            ))

    monkeypatch.setattr(main, "ws_current_minute", {})
    monkeypatch.setattr(main, "ws_seen_trade_ids", {})
    monkeypatch.setattr(main, "ws_status", {
        "trades_received": 0, "candles_closed": 0, "last_trade_symbol": None,
        "last_message": None,
    })
    ws = _EarlyTradeWs()
    acknowledged = asyncio.run(
        main._await_ws_subscription_acks(ws, ["BTC-USDT", "ETH-USDT"], timeout_sec=1)
    )

    assert acknowledged == 2
    assert main.ws_current_minute["BTC-USDT"]["open_time"] == 120_000
    assert main.ws_current_minute["BTC-USDT"]["open"] == 100.5
    assert main.ws_current_minute["BTC-USDT"]["volume"] == 2.0
    assert main.ws_status["trades_received"] == 1


def test_subscription_handshake_fails_closed_when_one_ack_is_missing():
    ws = _FakeWs({"BTC-USDT"})

    try:
        asyncio.run(
            main._await_ws_subscription_acks(
                ws, ["BTC-USDT", "ETH-USDT"], timeout_sec=0.01
            )
        )
    except TimeoutError as exc:
        assert "ETH-USDT@trade" in str(exc)
    else:
        raise AssertionError("missing subscription acknowledgement must fail closed")




def _ws_frame(open_times):
    return pd.DataFrame([{
        "open_time": ts,
        "close_time": ts + 59_999,
    } for ts in open_times])


def test_ws_frame_requires_minimum_contiguous_closed_minutes():
    start = 1_000_000
    frame = _ws_frame([start + i * 60_000 for i in range(main.MIN_CANDLE_ROWS)])
    current_ms = int(frame["close_time"].iloc[-1]) + 30_000

    assert main._is_usable_ws_1m_frame(frame, current_ms) is True


def test_ws_frame_rejects_one_missing_minute():
    start = 1_000_000
    open_times = [start + i * 60_000 for i in range(main.MIN_CANDLE_ROWS)]
    open_times[main.MIN_CANDLE_ROWS // 2] += 60_000
    frame = _ws_frame(open_times)
    current_ms = int(frame["close_time"].iloc[-1]) + 30_000

    assert main._is_usable_ws_1m_frame(frame, current_ms) is False


def test_ws_frame_rejects_stale_or_not_yet_closed_tail():
    start = 1_000_000
    frame = _ws_frame([start + i * 60_000 for i in range(main.MIN_CANDLE_ROWS)])
    last_close = int(frame["close_time"].iloc[-1])

    assert main._is_usable_ws_1m_frame(frame, last_close + 90_001) is False
    assert main._is_usable_ws_1m_frame(frame, last_close - 1) is False


def test_ws_subscription_diagnostics_show_ack_counts_and_stream_epoch():
    rendered = main.format_ws_subscription_diagnostics({
        "subscriptions_expected": 14,
        "subscriptions_acknowledged": 14,
        "stream_epoch": 3,
    })

    assert "Подписки потока (подтверждено): 14/14" in rendered
    assert "Поколение потока WS: 3" in rendered
    assert "не гарантирует полноту потока данных" in rendered


def test_ws_subscription_diagnostics_handle_missing_and_invalid_values():
    rendered = main.format_ws_subscription_diagnostics({
        "subscriptions_expected": None,
        "subscriptions_acknowledged": "invalid",
        "stream_epoch": -2,
    })

    assert "Подписки потока (подтверждено): 0/0" in rendered
    assert "Поколение потока WS: 0" in rendered



def test_same_minute_out_of_order_trades_keep_open_close_in_event_time_order(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {})
    monkeypatch.setattr(main, "ws_seen_trade_ids", {})
    monkeypatch.setattr(main, "ws_status", {
        "trades_received": 0, "candles_closed": 0, "last_trade_symbol": None,
        "last_message": None,
    })

    # Later exchange event arrives first, followed by an earlier event.
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-late", "T": 120_050, "p": "101", "q": "1",
    })
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-early", "T": 120_040, "p": "99", "q": "2",
    })

    candle = main.ws_current_minute["BTC-USDT"]
    assert candle["open"] == 99.0
    assert candle["close"] == 101.0
    assert candle["high"] == 101.0
    assert candle["low"] == 99.0
    assert candle["volume"] == 3.0
    assert candle["first_trade_time"] == 120_040
    assert candle["last_trade_time"] == 120_050

    # A still later event must become the close even though it arrives third.
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-last", "T": 120_060, "p": "100", "q": "1",
    })
    assert candle["close"] == 100.0
    assert candle["last_trade_time"] == 120_060



def test_ws_trade_diagnostics_count_duplicates_reordering_and_late_events(monkeypatch):
    monkeypatch.setattr(main, "ws_current_minute", {})
    monkeypatch.setattr(main, "ws_seen_trade_ids", {})
    monkeypatch.setattr(main, "ws_symbol_diagnostics", {})
    monkeypatch.setattr(main, "ws_status", {
        "trades_received": 0, "candles_closed": 0, "last_trade_symbol": None,
        "last_message": None, "duplicate_trades": 0,
        "out_of_order_trades": 0, "late_trades": 0,
    })

    main._update_ws_trade("BTC-USDT", {
        "t": "trade-1", "T": 120_050, "p": "101", "q": "1",
    })
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-2", "T": 120_040, "p": "99", "q": "1",
    })
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-2", "T": 120_040, "p": "99", "q": "1",
    })
    main._update_ws_trade("BTC-USDT", {
        "t": "trade-old-minute", "T": 119_999, "p": "98", "q": "5",
    })

    candle = main.ws_current_minute["BTC-USDT"]
    assert candle["open"] == 99.0
    assert candle["close"] == 101.0
    assert candle["volume"] == 2.0
    assert main.ws_status["duplicate_trades"] == 1
    assert main.ws_status["out_of_order_trades"] == 1
    assert main.ws_status["late_trades"] == 1
    assert main.ws_symbol_diagnostics["BTC-USDT"]["duplicate_trades"] == 1
    assert main.ws_symbol_diagnostics["BTC-USDT"]["late_trades"] == 1
    assert main.ws_symbol_diagnostics["BTC-USDT"]["out_of_order_trades"] == 1

    rendered = main.format_ws_trade_quality_diagnostics(
        main.ws_status, main.ws_symbol_diagnostics
    )
    assert "Повторы в потоке: 1" in rendered
    assert "Опоздавшие сделки (отброшены): 1" in rendered
    assert "BTC-USDT" in rendered



def _reconciliation_frame(rows):
    return pd.DataFrame(rows, columns=[
        "open_time", "open", "high", "low", "close", "volume",
    ])


def test_ws_rest_reconciliation_accepts_exact_overlapping_ohlcv():
    start = 1_800_000
    rows = [
        (start, 100, 102, 99, 101, 12.5),
        (start + 60_000, 101, 103, 100, 102, 10.0),
        (start + 120_000, 102, 104, 101, 103, 8.0),
    ]
    result = main.reconcile_ws_rest_1m(
        _reconciliation_frame(rows), _reconciliation_frame(rows)
    )

    assert result["matched"] is True
    assert result["compared_minutes"] == 3
    assert result["missing_ws_minutes"] == []
    assert result["missing_rest_minutes"] == []
    assert result["value_mismatches"] == []


def test_ws_rest_reconciliation_reports_ohlcv_deltas():
    start = 1_800_000
    ws_rows = [
        (start, 100, 102, 99, 101, 12.5),
        (start + 60_000, 101, 103, 100, 102.5, 11.0),
    ]
    rest_rows = [
        (start, 100, 102, 99, 101, 12.5),
        (start + 60_000, 101, 103, 100, 102.0, 10.0),
    ]
    result = main.reconcile_ws_rest_1m(
        _reconciliation_frame(ws_rows), _reconciliation_frame(rest_rows)
    )

    assert result["matched"] is False
    assert result["compared_minutes"] == 2
    assert result["value_mismatches"] == [{
        "open_time": start + 60_000,
        "fields": {
            "close": {"ws": 102.5, "rest": 102.0, "delta": 0.5},
            "volume": {"ws": 11.0, "rest": 10.0, "delta": 1.0},
        },
    }]


def test_ws_rest_reconciliation_reports_missing_minutes_inside_overlap():
    start = 1_800_000
    rest_rows = [
        (start, 100, 102, 99, 101, 12.5),
        (start + 60_000, 101, 103, 100, 102, 10.0),
        (start + 120_000, 102, 104, 101, 103, 8.0),
    ]
    ws_rows = [rest_rows[0], rest_rows[2]]
    result = main.reconcile_ws_rest_1m(
        _reconciliation_frame(ws_rows), _reconciliation_frame(rest_rows)
    )

    assert result["matched"] is False
    assert result["missing_ws_minutes"] == [start + 60_000]
    assert result["missing_rest_minutes"] == []


def test_ws_rest_reconciliation_handles_empty_and_nonoverlapping_frames():
    empty = pd.DataFrame()
    assert main.reconcile_ws_rest_1m(empty, empty)["reason"] == "empty_frame"

    ws = _reconciliation_frame([(1_800_000, 100, 102, 99, 101, 12.5)])
    rest = _reconciliation_frame([(1_920_000, 101, 103, 100, 102, 10.0)])
    result = main.reconcile_ws_rest_1m(ws, rest)

    assert result["matched"] is False
    assert result["reason"] == "no_overlap"
