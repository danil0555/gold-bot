import pandas as pd
import pytest

from scripts.portfolio_replay import replay_portfolio


def frame(rows):
    return pd.DataFrame(rows, columns=["time", "symbol", "probability_up", "threshold", "fwd_4h"])


def test_simultaneous_signals_ranked_by_probability_margin_not_future_return():
    data = frame([
        (0, "BTC-USDT", .90, .70, -.10),
        (0, "ETH-USDT", .80, .70, .02),
        (0, "SOL-USDT", .75, .70, .03),
    ])
    result = replay_portfolio(data, 0, max_positions=2)
    assert result["trades_taken"] == 2
    assert [t["symbol"] for t in result["closed_trades"]] == ["BTC-USDT", "ETH-USDT"]
    assert result["closed_trades"][0]["raw_return"] == pytest.approx(-.10)


def test_portfolio_never_exceeds_five_and_records_capacity_skips():
    rows = [(0, f"S{i}-USDT", .9-i*.01, .7, .01) for i in range(8)]
    result = replay_portfolio(frame(rows), 12, max_positions=5)
    assert result["max_concurrent_positions"] == 5
    assert result["trades_taken"] == 5
    assert result["skipped_capacity"] == 3


def test_same_symbol_cannot_be_opened_twice():
    data = frame([
        (0, "BTC-USDT", .90, .70, .01),
        (3_600_000, "BTC-USDT", .91, .70, .01),
    ])
    result = replay_portfolio(data, 0, max_positions=5)
    assert result["trades_taken"] == 1
    assert result["skipped_duplicate_symbol"] == 1


def test_position_closes_before_new_entry_at_exit_boundary():
    data = frame([
        (0, "BTC-USDT", .90, .70, .01),
        (4*3_600_000, "ETH-USDT", .90, .70, .01),
    ])
    result = replay_portfolio(data, 0, max_positions=1)
    assert result["trades_taken"] == 2
    assert result["skipped_capacity"] == 0


def test_cost_is_deducted_once_as_round_trip_scenario():
    data = frame([(0, "BTC-USDT", .90, .70, .01)])
    result = replay_portfolio(data, 20, initial_equity=100)
    assert result["closed_trades"][0]["net_return"] == pytest.approx(.008)
    assert result["ending_equity"] == pytest.approx(100.16)


def test_invalid_cost_rejected():
    with pytest.raises(ValueError):
        replay_portfolio(frame([(0, "BTC", .9, .7, .01)]), -1)


def test_drawdown_is_explicitly_labeled_realized_only():
    data = frame([(0, "BTC-USDT", .90, .70, -.10)])
    result = replay_portfolio(data, 0)
    assert "max_realized_drawdown_pct" in result
    assert "intratrade mark-to-market" in result["drawdown_limitation"]


def test_non_four_hour_horizon_is_rejected():
    with pytest.raises(ValueError):
        replay_portfolio(frame([(0, "BTC-USDT", .90, .70, .01)]), 0, holding_hours=2)


def test_custom_ranking_column_changes_selection_without_using_future_return():
    data = frame([
        (0, "BTC-USDT", .90, .70, -.10),
        (0, "ETH-USDT", .80, .70, .02),
        (0, "SOL-USDT", .75, .70, .03),
    ])
    data["random_rank"] = [0.1, 0.9, 0.8]
    result = replay_portfolio(data, 0, max_positions=2, ranking_column="random_rank")
    assert [t["symbol"] for t in result["closed_trades"]] == ["ETH-USDT", "SOL-USDT"]


def test_custom_ranking_column_rejects_missing_values():
    data = frame([(0, "BTC-USDT", .90, .70, .01)])
    data["random_rank"] = [float("nan")]
    with pytest.raises(ValueError):
        replay_portfolio(data, 0, ranking_column="random_rank")
