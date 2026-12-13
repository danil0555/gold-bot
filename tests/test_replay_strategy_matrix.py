from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(SCRIPTS))
spec = importlib.util.spec_from_file_location(
    "replay_strategy_matrix", SCRIPTS / "replay_strategy_matrix.py"
)
matrix = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(matrix)


def test_matrix_extracts_all_four_exact_production_builders():
    namespace, digest = matrix.load_builders(str(ROOT / "main.py"))
    assert len(digest) == 64
    assert namespace["STRATEGY_B"] == "B"
    assert namespace["STRATEGY_C"] == "C_BREAKOUT_RETEST"
    assert namespace["STRATEGY_D"] == "D_IMPULSE"
    assert namespace["STRATEGY_E"] == "E_OVERHEAT_REVERSAL"
    for _, builder in matrix.STRATEGIES.values():
        assert callable(namespace[builder])


def test_signal_payload_keeps_strategy_identity_and_outcome_levels():
    source = {
        "strategy_version": "D_IMPULSE",
        "side": "BUY",
        "entry": 100.0,
        "sl": 99.0,
        "tp1": 101.8,
        "tp2": 103.0,
        "rr": 3.0,
        "net_rr": 2.4,
        "quality_score": 91.0,
        "score": 6,
        "setup_key": "D:swap:BTC-USDT:BUY:123",
        "market_regime": "impulse",
        "reasons": ["volume impulse"],
    }
    result = matrix._signal_payload(source, "D")
    assert result["strategy"] == "D"
    assert result["strategy_version"] == "D_IMPULSE"
    assert result["side"] == "BUY"
    assert result["tp1"] == 101.8
    assert result["setup_key"] == source["setup_key"]


def test_rejected_candidate_remains_none_and_does_not_create_signal():
    assert matrix._signal_payload(None, "E") is None


def test_b_ablation_builders_are_exact_single_gate_clones():
    namespace, digest, builders = matrix.load_b_ablation_builders(str(ROOT / "main.py"))
    assert len(digest) == 64
    assert set(builders) == set(matrix.B_ABLATION_GATES)
    assert len(builders) == 10
    for gate, name in builders.items():
        assert callable(namespace[name])
        assert name.startswith("build_signal_b_ablation_")
    # The original production builder remains present and unmodified in the namespace.
    assert callable(namespace["build_signal_b"])


def test_single_and_pairwise_builders_share_one_runtime_namespace():
    namespace, digest, single, pairs = matrix.load_b_counterfactual_builders(str(ROOT / "main.py"))
    assert len(digest) == 64
    expected = set(single.values()) | set(pairs.values())
    assert expected <= set(namespace)
    assert callable(namespace["build_signal_b"])
    assert all(callable(namespace[name]) for name in expected)


def test_b_pairwise_ablation_builders_bypass_exactly_two_named_rejects():
    namespace, digest, builders = matrix.load_b_pairwise_builders(str(ROOT / "main.py"))
    assert len(digest) == 64
    assert set(builders) == set(matrix.B_PAIRWISE_GATES)
    assert len(builders) == 3
    for pair, name in builders.items():
        assert callable(namespace[name])
        assert name.startswith("build_signal_b_pairwise_")
        gates = matrix.B_PAIRWISE_GATES[pair]
        assert len(gates) == 2
        assert all(gate in matrix.B_ABLATION_GATES for gate in gates)
    assert callable(namespace["build_signal_b"])


def test_market_context_uses_production_regime_classifier():
    import pandas as pd

    frame = pd.DataFrame({
        "close": [100.0, 101.0], "atr": [2.0, 2.0],
        "adx": [21.0, 24.0], "ema20": [99.0, 100.0],
    })
    calls = []
    namespace = {
        "enrich_scalper_series": lambda raw: raw,
        "_detect_market_regime": lambda current, previous, atr, price: calls.append((atr, price)) or "trend_up",
    }
    result = matrix._market_context(namespace, {"15m": frame})
    assert result["regime"] == "trend_up"
    assert result["timeframe"] == "15m"
    assert result["adx_15m"] == 24.0
    assert result["atr_pct_15m"] == 2.0 / 101.0 * 100.0
    assert calls == [(2.0, 101.0)]
