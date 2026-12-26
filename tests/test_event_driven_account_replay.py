import pytest

from scripts.event_driven_account_replay import simulate_isolated_margin_account


def trade(symbol="BTC-USDT", direction="LONG", entry=100.0, exit=101.0,
          entry_time=1, exit_time=5, **extra):
    return {
        "symbol": symbol, "direction": direction,
        "entry_time": entry_time, "exit_time": exit_time,
        "entry_bid": entry - 0.01, "entry_ask": entry + 0.01,
        "exit_bid": exit - 0.01, "exit_ask": exit + 0.01,
        **extra,
    }


def test_long_enters_ask_and_exits_bid_and_charges_both_fees():
    result = simulate_isolated_margin_account(
        [trade()], taker_fee_rate=0.0005, slippage_bps=0.0
    )
    row = result["closed_trades"][0]
    assert row["entry_quote"] == pytest.approx(100.01)
    assert row["exit_quote"] == pytest.approx(100.99)
    assert row["gross_pnl"] > 0
    assert row["entry_fee"] > 0 and row["exit_fee"] > 0
    assert row["net_pnl"] == pytest.approx(row["gross_pnl"] - row["entry_fee"] - row["exit_fee"])
    assert result["trades_closed"] == 1


def test_short_enters_bid_and_exits_ask():
    result = simulate_isolated_margin_account(
        [trade(direction="SHORT", entry=100, exit=99)],
        taker_fee_rate=0.0, slippage_bps=0.0,
    )
    row = result["closed_trades"][0]
    assert row["entry_quote"] == pytest.approx(99.99)
    assert row["exit_quote"] == pytest.approx(99.01)
    assert row["gross_pnl"] > 0


def test_concurrent_positions_reserve_current_account_margin():
    rows = [trade(f"S{i}-USDT", entry_time=1, exit_time=10) for i in range(7)]
    result = simulate_isolated_margin_account(
        rows, max_positions=5, margin_fraction_per_position=0.2,
        taker_fee_rate=0.0, slippage_bps=0.0,
    )
    assert result["max_concurrent_positions"] == 5
    assert result["trades_closed"] == 5
    assert result["skipped"]["capacity"] == 2


def test_free_margin_prevents_sizing_beyond_available_collateral():
    rows = [
        trade("BTC-USDT", entry_time=1, exit_time=10),
        trade("ETH-USDT", entry_time=2, exit_time=11),
    ]
    result = simulate_isolated_margin_account(
        rows, leverage=2, margin_fraction_per_position=0.8,
        max_positions=5, taker_fee_rate=0.0, slippage_bps=0.0,
    )
    margins = [x["margin"] for x in result["closed_trades"]]
    assert sum(margins) <= 100.0
    assert result["max_concurrent_positions"] == 2


def test_stop_gap_uses_worse_open_not_optimistic_stop_price():
    row = trade(entry=100, exit=100, stop_price=95,
                mark_bars=[{
                    "time": 2, "mark": 93, "bid_open": 92,
                    "bid_high": 94, "bid_low": 91,
                    "ask_open": 92.1, "ask_high": 94.1, "ask_low": 91.1,
                }])
    result = simulate_isolated_margin_account(
        [row], taker_fee_rate=0.0, slippage_bps=0.0,
        maintenance_margin_rate=0.0,
    )
    closed = result["closed_trades"][0]
    assert closed["exit_reason"] == "stop"
    assert closed["exit_quote"] == pytest.approx(92.0)


def test_funding_is_applied_only_at_settlement_times_inside_position():
    row = trade(funding=[
        {"funding_time": 1, "funding_rate": 0.01, "mark_price": 100},
        {"funding_time": 3, "funding_rate": 0.001, "mark_price": 100},
        {"funding_time": 6, "funding_rate": 0.01, "mark_price": 100},
    ])
    result = simulate_isolated_margin_account(
        [row], taker_fee_rate=0.0, slippage_bps=0.0,
    )
    assert result["closed_trades"][0]["funding_cost"] == pytest.approx(0.09999, rel=1e-4)


def test_account_equity_never_goes_negative_after_isolated_margin_loss():
    row = trade(entry=100, exit=1)
    result = simulate_isolated_margin_account(
        [row], leverage=5, margin_fraction_per_position=0.2,
        taker_fee_rate=0.0, slippage_bps=0.0,
    )
    assert result["ending_equity"] >= 0
    assert result["closed_trades"][0]["isolated_loss_capped"] is True


def test_overlapping_same_symbol_is_skipped_until_first_position_closes():
    rows = [
        trade("BTC-USDT", entry_time=1, exit_time=10),
        trade("BTC-USDT", entry_time=2, exit_time=11),
        trade("BTC-USDT", entry_time=10, exit_time=12),
    ]
    result = simulate_isolated_margin_account(
        rows, taker_fee_rate=0.0, slippage_bps=0.0
    )
    assert result["trades_closed"] == 2
    assert result["skipped"]["duplicate_symbol"] == 1


def test_invalid_spread_and_side_fail_closed():
    with pytest.raises(ValueError):
        simulate_isolated_margin_account([{
            **trade(), "entry_bid": 101, "entry_ask": 100,
        }])
    with pytest.raises(ValueError):
        simulate_isolated_margin_account([trade(direction="BUY")])


def test_funding_after_early_stop_is_not_charged():
    row = trade(entry=100, exit=100, stop_price=95,
                mark_bars=[{
                    "time": 2, "mark": 94, "bid_open": 94,
                    "bid_high": 96, "bid_low": 93,
                    "ask_open": 94.1, "ask_high": 96.1, "ask_low": 93.1,
                }],
                funding=[{"funding_time": 3, "funding_rate": 0.01, "mark_price": 100}])
    result = simulate_isolated_margin_account(
        [row], taker_fee_rate=0.0, slippage_bps=0.0,
        maintenance_margin_rate=0.0,
    )
    closed = result["closed_trades"][0]
    assert closed["exit_reason"] == "stop"
    assert closed["funding_cost"] == pytest.approx(0.0)


def test_slippage_is_adverse_on_both_entry_and_exit_legs():
    row = trade(entry=100, exit=100)
    result = simulate_isolated_margin_account(
        [row], taker_fee_rate=0.0, slippage_bps=10.0,
    )
    closed = result["closed_trades"][0]
    assert closed["entry_fill"] > closed["entry_quote"]
    assert closed["exit_fill"] < closed["exit_quote"]
    short = simulate_isolated_margin_account(
        [trade(direction="SHORT", entry=100, exit=100)],
        taker_fee_rate=0.0, slippage_bps=10.0,
    )["closed_trades"][0]
    assert short["entry_fill"] < short["entry_quote"]
    assert short["exit_fill"] > short["exit_quote"]


def test_maintenance_margin_triggers_liquidation_at_adverse_quote_open():
    row = trade(entry=100, exit=100, mark_bars=[{
        "time": 2, "mark": 79.9, "bid_open": 79.8,
        "bid_high": 81, "bid_low": 79,
        "ask_open": 79.9, "ask_high": 81.1, "ask_low": 79.1,
    }])
    result = simulate_isolated_margin_account(
        [row], taker_fee_rate=0.0, slippage_bps=0.0,
        maintenance_margin_rate=0.005, liquidation_fee_rate=0.0,
    )
    closed = result["closed_trades"][0]
    assert closed["exit_reason"] == "liquidation"
    assert closed["exit_time"] == 2
    assert result["ending_equity"] >= 0
