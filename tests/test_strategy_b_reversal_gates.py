"""Pin the current Strategy B reversal-related gates without changing strategy behavior."""

import os

import pandas as pd

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")
os.environ.setdefault("DB_PATH", "/tmp/trading_bot_strategy_b_gates_test.db")
os.environ.setdefault("BACKUP_DIR", "/tmp/trading_bot_strategy_b_gates_backups")

import main


def _row(**overrides):
    row = {
        "open": 100.0,
        "high": 100.1,
        "low": 99.9,
        "close": 100.0,
        "atr": 0.2,
        "adx": 20.0,
        "ema20": 100.0,
        "ema50": 100.1,
        "ema200": 100.0,
        "macd": -0.2,
        "macd_signal": -0.1,
        "rsi": 40.0,
        "vol_ratio": 1.0,
        "vwap": 99.9,
        "swing_high_prev": 101.0,
        "swing_low_prev": 99.0,
        "range_high_20": 101.0,
        "range_low_20": 99.0,
        "open_time": 1_800_000_000_000,
    }
    row.update(overrides)
    return row


def _frames(monkeypatch, *, m15_current=None, m15_previous=None):
    raw = {}
    enriched = {}
    for timeframe in ("1m", "5m", "15m", "1h", "4h"):
        frame = pd.DataFrame([{}] * main.MIN_CANDLE_ROWS)
        frame.attrs["timeframe"] = timeframe
        raw[timeframe] = frame
        enriched[timeframe] = pd.DataFrame([_row(), _row()])

    # The test isolates strategy gates from indicator implementation. Each
    # timeframe receives explicit deterministic indicator values.
    enriched["1h"] = pd.DataFrame([
        _row(close=110.0, ema200=100.0, ema20=105.0, ema50=103.0),
        _row(close=110.0, ema200=100.0, ema20=105.0, ema50=103.0),
    ])
    enriched["4h"] = pd.DataFrame([
        _row(close=99.0, ema200=100.0, ema20=101.0, ema50=100.5),
        _row(close=99.0, ema200=100.0, ema20=101.0, ema50=100.5),
    ])
    enriched["15m"] = pd.DataFrame([
        _row(**(m15_previous or {})),
        _row(**(m15_current or {})),
    ])
    enriched["5m"] = pd.DataFrame([
        _row(close=99.95, ema20=100.0, ema50=100.1,
             macd=-0.2, macd_signal=-0.1, rsi=40.0),
        _row(close=99.95, ema20=100.0, ema50=100.1,
             macd=-0.2, macd_signal=-0.1, rsi=40.0),
    ])
    enriched["1m"] = pd.DataFrame([
        _row(close=99.9, ema20=100.0, macd=-0.2, macd_signal=-0.1),
        _row(close=99.9, ema20=100.0, macd=-0.2, macd_signal=-0.1),
    ])

    monkeypatch.setattr(
        main,
        "enrich_scalper_series",
        lambda frame: enriched[frame.attrs["timeframe"]].copy(),
    )
    return raw


def test_bearish_lower_timeframes_do_not_override_bullish_one_hour_gate(monkeypatch):
    frames = _frames(
        monkeypatch,
        m15_current={"ema20": 100.05, "ema50": 100.1},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert "1H_bear=NO" in diagnostics["trend_checks"]
    assert "4H_not_bull=OK" in diagnostics["trend_checks"]
    assert "15m_bear=OK" in diagnostics["trend_checks"]
    assert "5m_bear=OK" in diagnostics["trend_checks"]
    assert "1m_bear=OK" in diagnostics["trend_checks"]
    assert diagnostics["reason"].startswith("нет согласования тренда/импульса")


def test_extension_gate_rejects_before_direction_selection(monkeypatch):
    frames = _frames(
        monkeypatch,
        m15_current={"ema20": 99.0},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "цена слишком далеко от EMA20 или режим exhaustion"
    assert "trend_checks" not in diagnostics


def test_exhaustion_gate_rejects_before_direction_selection(monkeypatch):
    frames = _frames(
        monkeypatch,
        m15_previous={"vol_ratio": 1.6},
        m15_current={"vol_ratio": 0.8, "adx": 18.0},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "цена слишком далеко от EMA20 или режим exhaustion"
    assert "trend_checks" not in diagnostics


def test_low_adx_rejects_before_direction_selection(monkeypatch):
    frames = _frames(
        monkeypatch,
        m15_current={"adx": main.MIN_SCALPER_ADX - 0.01},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "ADX ниже минимального порога"
    assert "trend_checks" not in diagnostics
