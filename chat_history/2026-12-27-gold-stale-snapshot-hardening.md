# 2026-12-27 — GOLD stale-market snapshot hardening

## Findings
- The integrated audit found a data-freshness gap in the GOLD sub-app: `loadCandles()` previously accepted candle payloads without validating `observed_at`, candle chronology or the age of the latest candle.
- `loadDepth()` previously checked only that `observed_at` parsed as a date; it did not reject stale/future order-book snapshots or validate the bid/ask level values before marking the book OK.
- This could allow stale GOLD market context to remain visible as current even though the root Mini App already enforced strict freshness rules.

## Changes
- `miniapp/gold/gold.js` now requires a fresh candle snapshot (observation time no more than 60 seconds old, no more than 5 seconds in the future), valid OHLCV values, strictly increasing interval-aligned candle timestamps, a fresh latest candle and at least 50 fully closed candles.
- Invalid/stale candle snapshots fail closed: displayed price and candles are cleared, the chart shows an explicit unavailable state, and movement analysis is not calculated from the invalid payload.
- GOLD depth now requires a snapshot no more than 10 seconds old / 5 seconds future-skew, at least five valid bid and ask levels, positive finite prices/quantities and a non-crossed best bid/ask. On failure, depth-derived spread is cleared and the quality state is set to no data.
- Browser fixtures now simulate stale GOLD candles and stale GOLD depth. Smoke tests verify stale depth does not retain a spread, stale candles do not retain a displayed price/chart, and fresh snapshots restore the view.

## Validation / release state
- Code commit: `5f573e88c24078c1eab2e6d931b33289cb3d61c2`.
- Browser regression commit: `f067bbb2cf843af2894a5406684613cdac650a0b`.
- Exact-head workflows for `f067bbb2cf843af2894a5406684613cdac650a0b`:
  - Mini App prototype validation #52134655621: IN_PROGRESS.
  - Push validation #52134649862: IN_PROGRESS.
  - Read-only API validation #52134655604: QUEUED.
  - Static preview build #52134655620: QUEUED.
- No new test result is claimed until these runs complete.
- PR #348 remains OPEN/DRAFT/unmerged. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real order.
- Next: reconcile all exact-head workflows. If browser tests fail, inspect their logs and repair the actual regression before proceeding.
