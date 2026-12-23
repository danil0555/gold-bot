# GOLD SCALPER — independent holdout accounting disclosure

Date: 2026-12-23
Branch: `feature/gold-scalper-module`

## Finding
The chronological holdout builder calls `replayShadowHistory` independently for development and holdout. Each replay initializes its own balance from the same configured initial balance (default 100 USDT) and position notional (default 10 USDT). The prior report exposed each window's performance but did not explicitly state that positions and realized PnL do not cross the split.

## Change
- Added top-level `accounting` metadata with mode `independent_window_replay`.
- Report now explicitly states that both windows start with a fresh configured balance, no open trade crosses the split, and development PnL is not carried into holdout.
- Added regression checks for defaults (100/10 USDT) and custom account parameters (250/25 USDT), verifying both report windows start with the configured balance.

## Commits and CI
- Implementation: `fab79b7bea54b6938c6b053f64a6b7eeacbe91b5`.
- Regression test / branch head: `21c1d03b61d9dfd0065d759c9ab727fbec05eaea`.
- Collector CI [51420757452](https://github.com/danil0555/gold-bot/actions/runs/51420757452): queued on implementation SHA; not yet exact-head.
- Mini App CI [51420758388](https://github.com/danil0555/gold-bot/actions/runs/51420758388): in progress on implementation SHA; not yet exact-head.

## Interpretation
This is an independent-window OOS accounting convention, not a continuous account simulation. The holdout begins with a fresh initial balance, so it must not be described as compounding from development performance. No profitability claim is made.

## Safety
No changes to live trading, Strategy A/B, `main.py`, production DB, remote D1, secrets, Worker deployment, Pages publication or real orders. D1 migration/export remains separately approval-gated.

## Next
Verify both workflows on the exact regression-test head, then continue offline replay/export validation.
