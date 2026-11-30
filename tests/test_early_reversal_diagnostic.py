import importlib.util
from pathlib import Path

import pandas as pd


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "early_reversal_diagnostic.py"
SPEC = importlib.util.spec_from_file_location("early_reversal_diagnostic", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def row(close=100.0, ema20=99.0, ema50=98.0, ema200=95.0, macd=1.0, signal=0.5, rsi=55.0):
    return {
        "close": close, "ema20": ema20, "ema50": ema50, "ema200": ema200,
        "macd": macd, "macd_signal": signal, "rsi": rsi,
        "atr": 0.25, "adx": 25.0,
    }


def test_candidate_requires_bearish_one_minute_and_weakening_five_minute_in_bull_context():
    result = MODULE.classify_snapshot(
        row(close=98, ema20=99, macd=-0.2, signal=0.0),
        row(macd=-0.1, signal=0.0, rsi=49.9),
        row(close=101, ema20=100, ema50=99),
        row(close=110, ema20=105, ema50=102, ema200=100),
    )
    assert result["baseline_1m_bearish"] is True
    assert result["weakening_5m"] is True
    assert result["bullish_15m"] is True
    assert result["bullish_1h"] is True
    assert result["candidate_early_reversal"] is True
    assert result["regime_15m"] == "trend"


def test_candidate_rejects_if_higher_timeframe_context_is_not_bullish():
    result = MODULE.classify_snapshot(
        row(close=98, ema20=99, macd=-0.2, signal=0.0),
        row(macd=-0.1, signal=0.0, rsi=49),
        row(close=98, ema20=100, ema50=99),
        row(close=110, ema20=105, ema50=102, ema200=100),
    )
    assert result["baseline_1m_bearish"] is True
    assert result["candidate_early_reversal"] is False


def test_candidate_uses_strict_rsi_boundary():
    args = (
        row(close=98, ema20=99, macd=-0.2, signal=0.0),
        row(macd=-0.1, signal=0.0, rsi=50.0),
        row(close=101, ema20=100, ema50=99),
        row(close=110, ema20=105, ema50=102, ema200=100),
    )
    assert MODULE.classify_snapshot(*args)["candidate_early_reversal"] is False


def test_event_selection_applies_independent_cooldowns():
    rows = [
        {"timestamp": 0, "baseline_1m_bearish": True, "candidate_early_reversal": True},
        {"timestamp": 59 * 60_000, "baseline_1m_bearish": True, "candidate_early_reversal": True},
        {"timestamp": 60 * 60_000, "baseline_1m_bearish": True, "candidate_early_reversal": True},
    ]
    events = MODULE.select_events(rows, cooldown_minutes=60)
    baseline = [event for event in events if event["event_type"] == "baseline"]
    candidate = [event for event in events if event["event_type"] == "candidate"]
    assert [event["timestamp"] for event in baseline] == [0, 60 * 60_000]
    assert [event["timestamp"] for event in candidate] == [0, 60 * 60_000]


def test_short_forward_return_and_excursions_are_cost_adjusted():
    minute = pd.DataFrame([
        {"open": 100.0, "high": 100.2, "low": 99.8, "close": 100.0},
        {"open": 100.0, "high": 100.1, "low": 99.0, "close": 99.5},
    ])
    event = {"event_type": "candidate", "symbol": "BTC-USDT", "timestamp": 60_000}
    result = MODULE.evaluate_event(event, minute, 0, horizons=(1,))
    assert round(result["net_return_1m_bps"], 3) == 38.0
    assert round(result["mae_1m_bps"], 3) == 10.0
    assert round(result["mfe_1m_bps"], 3) == 100.0
    assert result["lead_time_to_net_positive_minutes"] == 1
    assert result["lead_time_observed_minutes"] == 1


def test_history_coverage_uses_last_fully_closed_candle_not_current_open_bar():
    step = MODULE.INTERVAL_MS["1m"]
    expected_start = 10 * step + 17_000
    expected_end = 500 * step + 41_000
    first_open = (expected_start // step) * step
    last_closed_open = ((expected_end - 2_000) // step) * step - step
    opens = list(range(first_open, last_closed_open + 1, step))
    frame = pd.DataFrame({
        "open_time": opens,
        "close_time": [value + step - 1 for value in opens],
    })
    MODULE.validate_history(frame, "1m", expected_start, expected_end)
