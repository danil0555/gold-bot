"""Strategy B must not consume incomplete trade-built WebSocket 1m candles."""

import asyncio
import os

import pandas as pd

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")

import main


def _candle_frame(count, step_ms, last_open):
    rows = []
    first_open = last_open - (count - 1) * step_ms
    for index in range(count):
        open_time = first_open + index * step_ms
        rows.append({
            "open_time": open_time,
            "close_time": open_time + step_ms - 1,
            "open": 100.0,
            "high": 101.0,
            "low": 99.0,
            "close": 100.0,
            "volume": 10.0,
        })
    return pd.DataFrame(rows)


def test_strategy_b_keeps_rest_1m_authoritative_when_ws_frame_is_fresh_and_contiguous(monkeypatch):
    now = 1_800_000_000_000
    now = (now // 60_000) * 60_000 + 30_000
    count = max(main.MIN_CANDLE_ROWS, 120) + 1
    rest_frames = {
        interval: _candle_frame(count, 60_000, now - 60_000)
        for interval in ("1m", "5m", "15m", "1h", "4h")
    }
    ws_frame = _candle_frame(count, 60_000, now - 60_000)
    ws_frame["close"] = 999.0

    async def fake_get_klines(market, symbol, interval, limit):
        return rest_frames[interval].copy()

    captured = {}

    def fake_build_signal_b(market, symbol, frames, quote=None, diagnostics=None):
        captured["one_minute_close"] = float(frames["1m"]["close"].iloc[-1])
        return None

    monkeypatch.setattr(main, "get_klines", fake_get_klines)
    monkeypatch.setattr(main, "save_closed_candles", lambda *args, **kwargs: None)
    monkeypatch.setattr(main, "_unavailable_symbols", set())
    monkeypatch.setattr(main, "ws_1m_frames", {"BTC-USDT": ws_frame})
    monkeypatch.setattr(main, "now_ms", lambda: now)
    monkeypatch.setattr(main, "build_signal_b", fake_build_signal_b)

    asyncio.run(main.analyze_market_symbol("swap", "BTC-USDT"))

    assert main._is_usable_ws_1m_frame(ws_frame, now) is True
    assert captured["one_minute_close"] == 100.0
