from __future__ import annotations

import json
from pathlib import Path

from scripts.replay_fixed_horizon_outcomes import audit_reports, _label_window


def candle(open_time: int, low: float = 99.0, high: float = 101.0,
           close: float = 100.0) -> dict:
    return {"open_time": open_time, "open": 100.0, "high": high,
            "low": low, "close": close}


def test_long_target_first_and_markout():
    start = (1_000_000_000_000 // 60_000) * 60_000
    bars = [candle(start + i * 60_000, high=102.0 if i == 1 else 101.0)
            for i in range(3)]
    result = _label_window(bars, start - 1, 100.0, 1, 98.0, 101.5, 3)
    assert result["status"] == "labelled"
    assert result["first_tp1_sl_touch"] == "target_first"
    assert result["first_touch_open_time_ms"] == start + 60_000
    assert result["costs_applied"] is False


def test_short_stop_first():
    start = (1_000_000_000_000 // 60_000) * 60_000
    bars = [candle(start + i * 60_000, high=102.0 if i == 0 else 101.0)
            for i in range(2)]
    result = _label_window(bars, start - 1, 100.0, -1, 102.0, 98.0, 2)
    assert result["first_tp1_sl_touch"] == "stop_first"


def test_same_candle_stop_and_target_is_ambiguous():
    start = (1_000_000_000_000 // 60_000) * 60_000
    bars = [candle(start, low=97.0, high=103.0)]
    result = _label_window(bars, start - 1, 100.0, 1, 98.0, 102.0, 1)
    assert result["first_tp1_sl_touch"] == "ambiguous_same_candle"


def test_gap_or_right_censoring_invalidates_horizon():
    start = (1_000_000_000_000 // 60_000) * 60_000
    bars = [candle(start), candle(start + 120_000)]
    result = _label_window(bars, start - 1, 100.0, 1, 98.0, 102.0, 3)
    assert result == {
        "status": "unavailable",
        "reason": "right_censored_or_missing_future_candles",
    }


def test_artifact_deduplicates_repeated_setup_rows(tmp_path: Path):
    # 01:47:00 UTC is the first full candle after the 01:46:00 decision.
    start = 1_000_000_020_000
    scans = []
    for minute in range(4):
        scans.append({
            "scan_time_utc": "2001-09-09T01:46:00+00:00",
            "bar_1m": candle(start + minute * 60_000),
            "signal": ({"setup_key": "setup-1", "side": "BUY", "entry": 100,
                        "sl": 98, "tp1": 102, "quality_score": 95, "net_rr": 1.5}
                       if minute < 3 else None),
        })
    (tmp_path / "BTC_USDT.json").write_text(json.dumps({
        "status": "completed", "symbol": "BTC-USDT", "scans": scans,
    }), encoding="utf-8")
    result = audit_reports(tmp_path)
    assert result["setup_count"] == 1
    assert result["setups"][0]["setup_key"] == "setup-1"
    assert result["setups"][0]["labels"]["1bar"]["status"] == "labelled"


def test_artifact_preserves_market_context_for_regime_stratification(tmp_path: Path):
    start = 1_000_000_020_000
    context = {"regime": "trend_up", "timeframe": "15m", "adx_15m": 24.0}
    scans = [{
        "scan_time_utc": "2001-09-09T01:46:00+00:00",
        "bar_1m": candle(start),
        "market_context": context,
        "signal": {"setup_key": "regime-setup", "side": "BUY", "entry": 100,
                   "sl": 98, "tp1": 102},
    }]
    (tmp_path / "ETH_USDT.json").write_text(json.dumps({
        "status": "completed", "symbol": "ETH-USDT", "scans": scans,
    }), encoding="utf-8")
    result = audit_reports(tmp_path)
    assert result["setups"][0]["market_context"] == context
