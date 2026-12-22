from __future__ import annotations

import pytest

from scripts.paper_portfolio import replay_portfolio


def trade(name, entry, exit_, net_r, stop=1.0, symbol="BTC-USDT"):
    return {
        "trade_id": name, "symbol": symbol,
        "entry_time_ms": entry, "exit_time_ms": exit_,
        "stop_distance_pct": stop, "net_r": net_r,
        "gross_r": net_r, "fees_r": 0.0, "spread_r": 0.0,
        "slippage_r": 0.0, "funding_r": 0.0,
        "costs_complete": True, "outcome_verified": True,
    }


def test_compounds_risk_from_realized_equity():
    result = replay_portfolio([
        trade("a", 100, 200, 2.0),
        trade("b", 300, 400, -1.0),
    ], initial_equity=100, risk_pct=1, leverage_cap=5)
    assert result["trade_count"] == 2
    assert result["closed_trades"][0]["pnl"] == pytest.approx(2.0)
    assert result["closed_trades"][1]["pnl"] == pytest.approx(-1.02)
    assert result["final_equity"] == pytest.approx(100.98)
    assert result["net_return_pct"] == pytest.approx(0.98)
    assert result["expectancy_r"] == pytest.approx(0.5)
    assert result["average_win_r"] == pytest.approx(2.0)
    assert result["average_loss_r"] == pytest.approx(-1.0)
    assert result["max_losing_streak"] == 1
    assert result["monthly_returns"][0]["return_pct"] == pytest.approx(0.98)


def test_overlapping_positions_reserve_margin_and_reject_excess():
    rows = [
        trade("a", 100, 500, 1.0, stop=0.5, symbol="BTC-USDT"),
        trade("b", 200, 600, 1.0, stop=0.5, symbol="ETH-USDT"),
        trade("c", 300, 700, 1.0, stop=0.5, symbol="SOL-USDT"),
    ]
    result = replay_portfolio(rows, initial_equity=100, risk_pct=1,
                              leverage_cap=5, max_margin_fraction=0.8)
    assert result["trade_count"] == 2
    assert result["rejected_trade_count"] == 1
    assert result["rejected_trades"][0]["trade_id"] == "c"


def test_same_timestamp_exit_is_processed_before_new_entry():
    rows = [
        trade("a", 100, 200, 1.0, stop=1.0),
        trade("b", 200, 300, 1.0, stop=1.0),
    ]
    result = replay_portfolio(rows, initial_equity=100, risk_pct=1,
                              leverage_cap=5, max_margin_fraction=0.2)
    assert result["trade_count"] == 2
    assert result["rejected_trade_count"] == 0


@pytest.mark.parametrize("changes", [
    {"costs_complete": False},
    {"outcome_verified": False},
])
def test_unverified_cost_or_outcome_fails_closed(changes):
    row = trade("bad", 100, 200, 1.0)
    row.update(changes)
    with pytest.raises(ValueError):
        replay_portfolio([row])


def test_duplicate_ids_and_invalid_timestamps_are_rejected():
    row = trade("same", 100, 200, 1.0)
    with pytest.raises(ValueError, match="duplicate"):
        replay_portfolio([row, row])
    bad = trade("bad", 200, 100, 1.0)
    with pytest.raises(ValueError, match="timestamps"):
        replay_portfolio([bad])


def test_same_input_is_deterministic_and_drawdown_is_realized():
    rows = [trade("a", 100, 200, 2.0), trade("b", 300, 400, -0.5)]
    one = replay_portfolio(rows)
    two = replay_portfolio(rows)
    assert one == two
    assert one["max_realized_drawdown_pct"] > 0
    assert "intratrade mark-to-market" in one["assumptions"]["drawdown_basis"]


def test_net_r_must_reconcile_to_explicit_costs():
    row = trade("cost-mismatch", 100, 200, 1.0)
    row.update({"gross_r": 1.5, "fees_r": 0.1, "spread_r": 0.1,
                "slippage_r": 0.1, "funding_r": 0.0})
    with pytest.raises(ValueError, match="does not reconcile"):
        replay_portfolio([row])


def test_loss_beyond_isolated_margin_is_not_guessed_as_a_fill():
    row = trade("liquidation", 100, 200, -30.0, stop=1.0)
    result = replay_portfolio([row], initial_equity=100, risk_pct=1,
                              leverage_cap=5)
    assert result["trade_count"] == 0
    assert result["rejected_trade_count"] == 1
    assert result["rejected_trades"][0]["reason"] == "LIQUIDATION_MODEL_REQUIRED"
    assert result["status"] == "INCOMPLETE_UNMODELLED_OUTCOMES"
    assert result["net_return_pct"] is None
    assert result["final_equity"] is None
    assert result["performance_complete"] is False


def test_default_policy_allows_only_one_open_position_per_symbol():
    rows = [
        trade("first", 100, 500, 1.0, symbol="BTC-USDT"),
        trade("duplicate-symbol", 200, 600, 1.0, symbol="BTC-USDT"),
        trade("other-symbol", 300, 700, 1.0, symbol="ETH-USDT"),
    ]
    result = replay_portfolio(rows, initial_equity=100, risk_pct=1,
                              leverage_cap=5, max_margin_fraction=0.8)
    assert result["trade_count"] == 2
    assert result["rejected_trade_count"] == 1
    assert result["rejected_trades"][0]["reason"] == "MAX_POSITIONS_PER_SYMBOL"


def test_global_concurrency_cap_is_enforced():
    rows = [
        trade("btc", 100, 500, 1.0, symbol="BTC-USDT"),
        trade("eth", 200, 600, 1.0, symbol="ETH-USDT"),
        trade("sol", 300, 700, 1.0, symbol="SOL-USDT"),
    ]
    result = replay_portfolio(rows, max_concurrent_positions=2)
    assert result["rejected_trade_count"] == 1
    assert result["rejected_trades"][0]["reason"] == "MAX_CONCURRENT_POSITIONS"


def test_gap_through_stop_is_excluded_until_execution_model_exists():
    row = trade("gap", 100, 200, -1.2, stop=1.0)
    result = replay_portfolio([row], initial_equity=100, risk_pct=1,
                              leverage_cap=5)
    assert result["trade_count"] == 0
    assert result["rejected_trades"][0]["reason"] == "GAP_THROUGH_STOP_MODEL_REQUIRED"
    assert result["status"] == "INCOMPLETE_UNMODELLED_OUTCOMES"
    assert result["net_return_pct"] is None
    assert result["final_equity"] is None
    assert result["performance_complete"] is False


def test_fractional_millisecond_timestamps_are_rejected():
    row = trade("fractional-time", 100, 200, 1.0)
    row["entry_time_ms"] = 100.5
    with pytest.raises(ValueError, match="integer milliseconds"):
        replay_portfolio([row])


def test_non_integer_position_limits_are_rejected():
    with pytest.raises(ValueError, match="positive integers"):
        replay_portfolio([], max_concurrent_positions=1.5)


def test_trade_level_gross_and_cost_attribution_reconciles():
    row = trade("costs", 100, 200, 1.0)
    row.update({
        "gross_r": 1.5, "fees_r": 0.1, "spread_r": 0.1,
        "slippage_r": 0.2, "funding_r": 0.1,
    })
    result = replay_portfolio([row], initial_equity=100, risk_pct=1)
    item = result["closed_trades"][0]
    assert item["gross_pnl"] == pytest.approx(1.5)
    assert item["fees_pnl"] == pytest.approx(0.1)
    assert item["spread_pnl"] == pytest.approx(0.1)
    assert item["slippage_pnl"] == pytest.approx(0.2)
    assert item["funding_pnl"] == pytest.approx(0.1)
    assert item["pnl"] == pytest.approx(1.0)


def test_configuration_cannot_risk_more_than_equity_at_concurrent_stops():
    with pytest.raises(ValueError, match="cannot exceed 100%"):
        replay_portfolio([], risk_pct=40, max_concurrent_positions=3)


def test_no_verified_trades_does_not_report_zero_percent_performance():
    result = replay_portfolio([])
    assert result["status"] == "NO_VERIFIED_TRADES"
    assert result["trade_count"] == 0
    assert result["net_pnl"] is None
    assert result["net_return_pct"] is None
    assert result["max_realized_drawdown_pct"] is None
    assert result["final_equity"] == 100.0
