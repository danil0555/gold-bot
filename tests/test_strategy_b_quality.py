"""Regression tests for Strategy B quality-score consistency."""

import os

os.environ.setdefault("BOT_TOKEN", "123456:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi")

import main


def _signal(vol_ratio=1.5):
    return {
        "strategy_version": main.STRATEGY_B,
        "market": "swap",
        "symbol": "BTC-USDT",
        "side": "BUY",
        "entry": 100.0,
        "sl": 98.0,
        "tp1": 103.6,
        "tp2": 106.0,
        "tp": 106.0,
        "rr": 3.0,
        "score": 8,
        "quality_score": main._strategy_b_quality_score(8, 2.1, vol_ratio, 0.01),
        "net_rr": 2.1,
        "entry_mode": "level",
        "vol_ratio": vol_ratio,
        "estimated_fee_pct": 0.1,
        "estimated_slippage_pct": 0.02,
        "status": "ACTIVE",
    }


def _snapshot():
    return {
        "price": 100.0,
        "bid": 99.995,
        "ask": 100.005,
        "spread_pct": 0.01,
        "is_synthetic_spread": False,
    }


def test_strategy_b_live_validation_preserves_volume_quality_bonus():
    signal = _signal(vol_ratio=1.5)

    enriched = main.enrich_signal_with_live_data(signal, _snapshot())

    assert enriched["status"] == "WAITING_LEVEL"
    assert enriched["quality_score"] == 99.8
    assert enriched["quality_score"] == main._strategy_b_quality_score(
        enriched["score"], enriched["net_rr"], enriched["vol_ratio"], enriched["spread_pct"]
    )


def test_strategy_b_live_validation_does_not_award_missing_volume_bonus():
    signal = _signal(vol_ratio=1.49)
    signal.pop("vol_ratio")

    enriched = main.enrich_signal_with_live_data(signal, _snapshot())

    assert enriched["status"] == "WAITING_LEVEL"
    assert enriched["quality_score"] == 96.8


def test_strategy_b_quality_score_caps_at_one_hundred():
    assert main._strategy_b_quality_score(20, 3.0, 2.0, 0.0) == 100.0

def test_strategy_b_volume_bonus_boundary_is_inclusive():
    assert main._strategy_b_quality_score(8, 2.1, 1.499, 0.01) == 96.8
    assert main._strategy_b_quality_score(8, 2.1, 1.5, 0.01) == 99.8
