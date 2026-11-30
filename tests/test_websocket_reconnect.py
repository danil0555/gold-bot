"""WebSocket reconnect boundaries must discard unclosed trade-built minutes."""

import os

import pandas as pd

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")

import main


def test_disconnect_discards_inflight_minute_but_keeps_closed_diagnostic_frames(monkeypatch):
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
    assert main.ws_1m_frames["BTC-USDT"].equals(closed)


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
