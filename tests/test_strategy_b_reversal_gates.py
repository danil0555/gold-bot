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



def _aligned_buy_frames(monkeypatch, *, m5_overrides=None, m15_overrides=None,
                        m15_previous_overrides=None, m1_overrides=None):
    raw = {}
    enriched = {}
    for timeframe in ("1m", "5m", "15m", "1h", "4h"):
        frame = pd.DataFrame([{}] * main.MIN_CANDLE_ROWS)
        frame.attrs["timeframe"] = timeframe
        raw[timeframe] = frame
        enriched[timeframe] = pd.DataFrame([_row(), _row()])

    enriched["1h"] = pd.DataFrame([
        _row(close=110.0, ema200=100.0, ema20=105.0, ema50=103.0),
        _row(close=110.0, ema200=100.0, ema20=105.0, ema50=103.0),
    ])
    enriched["4h"] = pd.DataFrame([
        _row(close=99.0, ema200=100.0, ema20=101.0, ema50=100.5),
        _row(close=99.0, ema200=100.0, ema20=101.0, ema50=100.5),
    ])
    enriched["15m"] = pd.DataFrame([
        _row(**({"swing_high_prev": 100.4} | (m15_previous_overrides or {}))),
        _row(**({
            "close": 100.5, "high": 100.6, "low": 100.3, "atr": 0.2, "adx": 20.0,
            "ema20": 100.2, "ema50": 100.0, "vwap": 100.3, "vol_ratio": 1.3,
            "swing_high_prev": 101.0, "range_high_20": 101.0, "range_low_20": 99.0,
        } | (m15_overrides or {}))),
    ])
    enriched["5m"] = pd.DataFrame([
        _row(close=100.3, ema20=100.2, ema50=100.0,
             macd=0.2, macd_signal=0.1, rsi=60.0),
        _row(**({
            "close": 100.3, "ema20": 100.2, "ema50": 100.0,
            "macd": 0.2, "macd_signal": 0.1, "rsi": 60.0,
        } | (m5_overrides or {}))),
    ])
    enriched["1m"] = pd.DataFrame([
        _row(close=100.3, ema20=100.2, macd=0.2, macd_signal=0.1),
        _row(**({
            "close": 100.3, "ema20": 100.2, "macd": 0.2, "macd_signal": 0.1,
        } | (m1_overrides or {}))),
    ])

    monkeypatch.setattr(
        main, "enrich_scalper_series",
        lambda frame: enriched[frame.attrs["timeframe"]].copy(),
    )
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")
    return raw


def test_strategy_b_5m_rsi_boundaries_are_inclusive(monkeypatch):
    for rsi in (50.0, 72.0):
        frames = _aligned_buy_frames(monkeypatch, m5_overrides={"rsi": rsi})
        signal = main.build_signal_b("swap", "BCH-USDT", frames)
        assert signal is not None
        assert signal["side"] == "BUY"


def test_strategy_b_5m_rsi_outside_boundary_rejects_buy(monkeypatch):
    for rsi in (49.99, 72.01):
        frames = _aligned_buy_frames(monkeypatch, m5_overrides={"rsi": rsi})
        diagnostics = {}
        signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)
        assert signal is None
        assert "5m_bull=NO" in diagnostics["trend_checks"]


def test_strategy_b_5m_macd_equal_to_signal_does_not_confirm_buy(monkeypatch):
    frames = _aligned_buy_frames(monkeypatch, m5_overrides={"macd": 0.1})
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert "5m_bull=NO" in diagnostics["trend_checks"]


def test_strategy_b_accepts_bos_and_sweep_as_alternative_structure_triggers(monkeypatch):
    bos_frames = _aligned_buy_frames(monkeypatch)
    bos = main.build_signal_b("swap", "BCH-USDT", bos_frames)
    assert bos is not None
    assert any("BOS" in reason for reason in bos["reasons"])

    sweep_frames = _aligned_buy_frames(
        monkeypatch,
        m15_previous_overrides={"swing_high_prev": 101.0},
        m15_overrides={"low": 98.8, "range_low_20": 99.0},
    )
    sweep = main.build_signal_b("swap", "BCH-USDT", sweep_frames)
    assert sweep is not None
    assert any("sweep вниз" in reason for reason in sweep["reasons"])


def test_strategy_b_rejects_when_neither_bos_nor_sweep_is_present(monkeypatch):
    frames = _aligned_buy_frames(
        monkeypatch,
        m15_previous_overrides={"swing_high_prev": 101.0},
        m15_overrides={"high": 100.8, "range_high_20": 101.0},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "нет подтверждения структуры BOS/sweep"


def test_strategy_b_vwap_and_volume_boundaries(monkeypatch):
    wrong_vwap = _aligned_buy_frames(monkeypatch, m15_overrides={"vwap": 100.6})
    diagnostics = {}
    assert main.build_signal_b("swap", "BCH-USDT", wrong_vwap, diagnostics=diagnostics) is None
    assert diagnostics["reason"] == "цена не на нужной стороне VWAP"

    at_volume_floor = _aligned_buy_frames(monkeypatch, m15_overrides={"vol_ratio": main.MIN_VOLUME_RATIO})
    assert main.build_signal_b("swap", "BCH-USDT", at_volume_floor) is not None

    below_volume_floor = _aligned_buy_frames(
        monkeypatch, m15_overrides={"vol_ratio": main.MIN_VOLUME_RATIO - 0.001}
    )
    diagnostics = {}
    assert main.build_signal_b("swap", "BCH-USDT", below_volume_floor, diagnostics=diagnostics) is None
    assert diagnostics["reason"] == "объём ниже минимального порога"


def test_strategy_b_rejects_net_rr_below_threshold(monkeypatch):
    frames = _aligned_buy_frames(monkeypatch)
    diagnostics = {}

    signal = main.build_signal_b(
        "swap", "BCH-USDT", frames,
        quote={"spread_pct": 5.0},
        diagnostics=diagnostics,
    )

    assert signal is None
    assert diagnostics["reason"] == "Gross RR или предварительный Net RR ниже порога"


def test_strategy_b_raw_score_threshold_is_applied_after_prior_gates(monkeypatch):
    frames = _aligned_buy_frames(monkeypatch)
    diagnostics = {}
    monkeypatch.setattr(main, "MIN_SCALPER_RAW_SCORE", 10.1)

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "сырой балл стратегии ниже минимального"



def _aligned_sell_frames(monkeypatch, *, m5_overrides=None, m15_overrides=None,
                         m15_previous_overrides=None, m1_overrides=None):
    raw = {}
    enriched = {}
    for timeframe in ("1m", "5m", "15m", "1h", "4h"):
        frame = pd.DataFrame([{}] * main.MIN_CANDLE_ROWS)
        frame.attrs["timeframe"] = timeframe
        raw[timeframe] = frame
        enriched[timeframe] = pd.DataFrame([_row(), _row()])

    enriched["1h"] = pd.DataFrame([
        _row(close=90.0, ema200=100.0, ema20=95.0, ema50=97.0),
        _row(close=90.0, ema200=100.0, ema20=95.0, ema50=97.0),
    ])
    enriched["4h"] = pd.DataFrame([
        _row(close=90.0, ema200=100.0, ema20=95.0, ema50=97.0),
        _row(close=90.0, ema200=100.0, ema20=95.0, ema50=97.0),
    ])
    enriched["15m"] = pd.DataFrame([
        _row(**({"swing_low_prev": 100.0} | (m15_previous_overrides or {}))),
        _row(**({
            "close": 99.5, "high": 99.7, "low": 99.3, "atr": 0.3, "adx": 20.0,
            "ema20": 99.8, "ema50": 100.0, "vwap": 99.7, "vol_ratio": 1.3,
            "swing_low_prev": 99.0, "range_high_20": 101.0, "range_low_20": 99.0,
        } | (m15_overrides or {}))),
    ])
    enriched["5m"] = pd.DataFrame([
        _row(close=99.7, ema20=99.8, ema50=100.0,
             macd=-0.2, macd_signal=-0.1, rsi=40.0),
        _row(**({
            "close": 99.7, "ema20": 99.8, "ema50": 100.0,
            "macd": -0.2, "macd_signal": -0.1, "rsi": 40.0,
        } | (m5_overrides or {}))),
    ])
    enriched["1m"] = pd.DataFrame([
        _row(close=99.6, ema20=99.8, macd=-0.2, macd_signal=-0.1),
        _row(**({
            "close": 99.6, "ema20": 99.8, "macd": -0.2, "macd_signal": -0.1,
        } | (m1_overrides or {}))),
    ])

    monkeypatch.setattr(
        main, "enrich_scalper_series",
        lambda frame: enriched[frame.attrs["timeframe"]].copy(),
    )
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")
    return raw


def test_strategy_b_short_5m_rsi_boundaries_are_inclusive(monkeypatch):
    for rsi in (28.0, 50.0):
        frames = _aligned_sell_frames(monkeypatch, m5_overrides={"rsi": rsi})
        signal = main.build_signal_b("swap", "BCH-USDT", frames)
        assert signal is not None
        assert signal["side"] == "SELL"


def test_strategy_b_short_5m_rsi_outside_boundary_rejects_sell(monkeypatch):
    for rsi in (27.99, 50.01):
        frames = _aligned_sell_frames(monkeypatch, m5_overrides={"rsi": rsi})
        diagnostics = {}
        signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)
        assert signal is None
        assert "5m_bear=NO" in diagnostics["trend_checks"]


def test_strategy_b_short_macd_equal_to_signal_does_not_confirm_sell(monkeypatch):
    frames = _aligned_sell_frames(monkeypatch, m5_overrides={"macd": -0.1})
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert "5m_bear=NO" in diagnostics["trend_checks"]


def test_strategy_b_short_accepts_bos_and_sweep_as_alternative_structure_triggers(monkeypatch):
    bos_frames = _aligned_sell_frames(monkeypatch)
    bos = main.build_signal_b("swap", "BCH-USDT", bos_frames)
    assert bos is not None
    assert bos["side"] == "SELL"
    assert any("BOS" in reason for reason in bos["reasons"])

    sweep_frames = _aligned_sell_frames(
        monkeypatch,
        m15_previous_overrides={"swing_low_prev": 99.0},
        m15_overrides={"high": 101.2, "range_high_20": 101.0},
    )
    sweep = main.build_signal_b("swap", "BCH-USDT", sweep_frames)
    assert sweep is not None
    assert sweep["side"] == "SELL"
    assert any("sweep вверх" in reason for reason in sweep["reasons"])


def test_strategy_b_short_rejects_when_neither_bos_nor_sweep_is_present(monkeypatch):
    frames = _aligned_sell_frames(
        monkeypatch,
        m15_previous_overrides={"swing_low_prev": 99.0},
        m15_overrides={"high": 100.8, "range_high_20": 101.0},
    )
    diagnostics = {}

    signal = main.build_signal_b("swap", "BCH-USDT", frames, diagnostics=diagnostics)

    assert signal is None
    assert diagnostics["reason"] == "нет подтверждения структуры BOS/sweep"


def test_strategy_b_short_vwap_and_volume_boundaries(monkeypatch):
    wrong_vwap = _aligned_sell_frames(monkeypatch, m15_overrides={"vwap": 99.4})
    diagnostics = {}
    assert main.build_signal_b("swap", "BCH-USDT", wrong_vwap, diagnostics=diagnostics) is None
    assert diagnostics["reason"] == "цена не на нужной стороне VWAP"

    at_volume_floor = _aligned_sell_frames(
        monkeypatch, m15_overrides={"vol_ratio": main.MIN_VOLUME_RATIO}
    )
    assert main.build_signal_b("swap", "BCH-USDT", at_volume_floor) is not None

    below_volume_floor = _aligned_sell_frames(
        monkeypatch, m15_overrides={"vol_ratio": main.MIN_VOLUME_RATIO - 0.001}
    )
    diagnostics = {}
    assert main.build_signal_b("swap", "BCH-USDT", below_volume_floor, diagnostics=diagnostics) is None
    assert diagnostics["reason"] == "объём ниже минимального порога"


def test_strategy_b_live_quote_revalidation_adjusts_short_entry_and_levels(monkeypatch):
    frames = _aligned_sell_frames(monkeypatch)
    signal = main.build_signal_b("swap", "BCH-USDT", frames)
    assert signal is not None
    base_risk = signal["sl"] - signal["entry"]
    snapshot = {
        "price": signal["entry"],
        "bid": signal["entry"] - 0.01,
        "ask": signal["entry"] + 0.01,
        "spread_pct": 0.02,
        "is_synthetic_spread": False,
    }

    final_signal = main.enrich_signal_with_live_data(signal, snapshot)

    assert final_signal["status"] != "CANCELLED"
    assert final_signal["entry"] == snapshot["bid"]
    assert final_signal["sl"] == snapshot["bid"] + base_risk
    assert final_signal["tp1"] < final_signal["entry"]
    assert final_signal["tp2"] < final_signal["tp1"]
    assert final_signal["net_rr"] >= main.MIN_NET_RR


def test_strategy_b_live_quote_revalidation_rejects_synthetic_spread(monkeypatch):
    frames = _aligned_sell_frames(monkeypatch)
    signal = main.build_signal_b("swap", "BCH-USDT", frames)
    assert signal is not None

    final_signal = main.enrich_signal_with_live_data(signal, {
        "price": signal["entry"],
        "bid": signal["entry"] - 0.01,
        "ask": signal["entry"] + 0.01,
        "spread_pct": 0.02,
        "is_synthetic_spread": True,
    })

    assert final_signal["status"] == "CANCELLED"
    assert "реального bid/ask" in final_signal["cancel_reason"]


def test_strategy_b_extension_limit_is_strictly_greater_than_threshold(monkeypatch):
    # With ATR=0.25 and price=100, EMA20=99.45 gives exactly 2.2 ATR.
    # Equality must pass the extension gate; only a value above the limit rejects.
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")

    at_limit = _frames(
        monkeypatch,
        m15_current={"atr": 0.25, "ema20": 99.45},
    )
    at_limit_diagnostics = {}
    assert main.build_signal_b(
        "swap", "BCH-USDT", at_limit, diagnostics=at_limit_diagnostics
    ) is None
    assert "trend_checks" in at_limit_diagnostics
    assert at_limit_diagnostics["reason"].startswith("нет согласования тренда/импульса")

    above_limit = _frames(
        monkeypatch,
        m15_current={"atr": 0.25, "ema20": 99.449},
    )
    above_limit_diagnostics = {}
    assert main.build_signal_b(
        "swap", "BCH-USDT", above_limit, diagnostics=above_limit_diagnostics
    ) is None
    assert above_limit_diagnostics["reason"] == (
        "цена слишком далеко от EMA20 или режим exhaustion"
    )
    assert "trend_checks" not in above_limit_diagnostics



def test_strategy_b_atr_percent_boundaries_are_inclusive(monkeypatch):
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")
    # Isolate the ATR% gate: fixed execution costs can independently reject
    # the minimum-ATR fixture because the minimum SL-distance floor dominates.
    monkeypatch.setattr(main, "DEFAULT_SYNTHETIC_SPREAD_PCT", 0.0)
    monkeypatch.setattr(main, "TAKER_FEE_RATE", 0.0)
    monkeypatch.setattr(main, "DEFAULT_SLIPPAGE_PCT", 0.0)

    common = {
        "close": 100.0, "high": 100.1, "low": 99.9,
        "ema20": 99.9, "ema50": 99.8, "vwap": 99.9,
        "swing_high_prev": 99.9,
    }
    for atr in (main.MIN_ATR_PCT, main.MAX_ATR_PCT):
        frames = _aligned_buy_frames(
            monkeypatch,
            m15_overrides=(common | {"atr": atr}),
            m15_previous_overrides={"swing_high_prev": 99.9},
        )
        diagnostics = {}
        signal = main.build_signal_b("swap", "BTC-USDT", frames, diagnostics=diagnostics)
        assert signal is not None, diagnostics
        assert signal["side"] == "BUY"

    for atr in (main.MIN_ATR_PCT - 0.001, main.MAX_ATR_PCT + 0.001):
        frames = _aligned_buy_frames(
            monkeypatch, m15_overrides=(common | {"atr": atr})
        )
        diagnostics = {}
        signal = main.build_signal_b(
            "swap", "BTC-USDT", frames, diagnostics=diagnostics
        )
        assert signal is None
        assert diagnostics["reason"] == "ATR% вне допустимого диапазона"


def test_strategy_b_adx_minimum_boundary_is_inclusive(monkeypatch):
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")

    at_boundary = _aligned_buy_frames(
        monkeypatch, m15_overrides={"adx": main.MIN_SCALPER_ADX}
    )
    signal = main.build_signal_b("swap", "BTC-USDT", at_boundary)
    assert signal is not None
    assert signal["side"] == "BUY"

    below_boundary = _aligned_buy_frames(
        monkeypatch, m15_overrides={"adx": main.MIN_SCALPER_ADX - 0.001}
    )
    diagnostics = {}
    signal = main.build_signal_b(
        "swap", "BTC-USDT", below_boundary, diagnostics=diagnostics
    )
    assert signal is None
    assert diagnostics["reason"] == "ADX ниже минимального порога"


def test_strategy_b_regime_classifier_boundaries_and_precedence():
    base = _row(open=100.0, close=100.0, adx=20.0, vol_ratio=1.0)
    previous = _row(vol_ratio=1.0)

    # Impulse takes precedence when current volume and candle body cross
    # their existing strict/inclusive boundaries.
    impulse = _row(open=100.0, close=100.221, adx=20.0, vol_ratio=1.6)
    assert main._detect_market_regime(impulse, previous, 0.2, 100.0) == "impulse"

    at_body_boundary = _row(open=100.0, close=100.22, adx=20.0, vol_ratio=1.6)
    assert main._detect_market_regime(
        at_body_boundary, previous, 0.2, 100.0
    ) == "trend"

    exhaustion_previous = _row(vol_ratio=1.5)
    exhaustion_current = _row(vol_ratio=0.899, adx=18.0)
    assert main._detect_market_regime(
        exhaustion_current, exhaustion_previous, 0.2, 100.0
    ) == "exhaustion"

    at_exhaustion_volume_boundary = _row(vol_ratio=0.9, adx=20.0)
    assert main._detect_market_regime(
        at_exhaustion_volume_boundary, exhaustion_previous, 0.2, 100.0
    ) == "trend"

    trend_boundary = _row(adx=20.0)
    assert main._detect_market_regime(
        trend_boundary, previous, 0.15, 100.0
    ) == "trend"

    below_trend_boundary = _row(adx=19.999)
    assert main._detect_market_regime(
        below_trend_boundary, previous, 0.15, 100.0
    ) == "range"

    assert main._detect_market_regime(
        base, previous, 0.149, 100.0
    ) == "range"


def test_strategy_b_stop_and_take_profit_geometry_is_directionally_consistent(monkeypatch):
    monkeypatch.setattr(main, "_detect_market_regime", lambda *args: "trend")

    atr = 0.3
    cases = (
        (lambda: _aligned_buy_frames(monkeypatch, m15_overrides={"atr": atr}), "BUY", 100.5),
        (lambda: _aligned_sell_frames(monkeypatch, m15_overrides={"atr": atr}), "SELL", 99.5),
    )
    for frame_factory, side, entry in cases:
        frames = frame_factory()
        signal = main.build_signal_b("swap", "BTC-USDT", frames)
        assert signal is not None
        assert signal["side"] == side
        expected_risk = max(1.35 * atr, entry * 0.0015)
        assert signal["entry"] == entry
        if side == "BUY":
            assert signal["sl"] < entry < signal["tp1"] < signal["tp2"]
        else:
            assert signal["tp2"] < signal["tp1"] < entry < signal["sl"]
        assert abs(abs(entry - signal["sl"]) - expected_risk) < 1e-9
        assert abs(abs(signal["tp1"] - entry) / expected_risk - main.TP1_R) < 1e-9
        assert abs(abs(signal["tp2"] - entry) / expected_risk - main.TP2_R) < 1e-9
        assert abs(signal["rr"] - main.TP2_R) < 1e-9


def test_indicator_and_structure_features_do_not_read_future_candles():
    count = 40
    rows = []
    for index in range(count):
        close = 100.0 + index * 0.05 + (0.1 if index % 2 else -0.1)
        rows.append({
            "open_time": index * 60_000,
            "open": close - 0.02,
            "high": close + 0.08,
            "low": close - 0.08,
            "close": close,
            "volume": 10.0 + index,
        })
    source = pd.DataFrame(rows)
    cutoff = 30

    prefix = main.enrich_scalper_series(source.iloc[:cutoff].copy())
    full = main.enrich_scalper_series(source.copy())

    causal_columns = (
        "ema20", "ema50", "ema200", "rsi", "atr", "adx",
        "plus_di", "minus_di", "macd", "macd_signal", "vol_ma20",
        "vol_ratio", "vwap", "swing_high_prev", "swing_low_prev",
        "range_high_20", "range_low_20",
    )
    for column in causal_columns:
        left = float(prefix.iloc[-1][column])
        right = float(full.iloc[cutoff - 1][column])
        assert abs(left - right) < 1e-10, column

    # The current candle must not enter its own prior-structure references.
    prior = main.enrich_scalper_series(source.iloc[:cutoff].copy()).iloc[-1]
    changed_current = source.iloc[:cutoff].copy()
    changed_current.loc[changed_current.index[-1], "high"] += 50.0
    changed_current.loc[changed_current.index[-1], "low"] -= 50.0
    changed = main.enrich_scalper_series(changed_current).iloc[-1]
    for column in ("swing_high_prev", "swing_low_prev", "range_high_20", "range_low_20"):
        assert float(prior[column]) == float(changed[column]), column
