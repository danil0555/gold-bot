# GOLD SCALPER — chronological holdout warm-up hardening

Date: 2026-12-23
Branch: `feature/gold-scalper-module`
Repository: `danil0555/gold-bot`

## Finding
The chronological holdout builder previously counted all candles closed before the split. Twenty-two scattered or stale rows could satisfy that count even though the live engine requires 22 continuous closed M1 and M5 candles and rejects stale candle windows. It also accepted any prior contract metadata, including stale or incomplete records.

## Change
- `miniapp/gold-collector/src/holdout-report.js`: require the latest 22 closed candles to be continuous, valid and fresh at the split boundary (M1 age <= 120 seconds; M5 age <= 360 seconds; 5-second future tolerance). Require valid contract size, fee and precision metadata no older than five minutes.
- `miniapp/gold-collector/test-holdout-report.mjs`: add regressions for a gap in the recent M1 tail, stale candle warm-up and stale contract metadata.
- No production bot files, live trading settings, secrets, remote D1, Worker deployment or Pages publication changed.

## Git commits
- Implementation: `489279c5befcc40a0a469f115f9a394d8df4ffa8`
- Regression tests / current exact code head: `4749511482bacb32f9cb36aaf7a2123beeb71531`

## CI
- Collector validation run: [51412775039](https://github.com/danil0555/gold-bot/actions/runs/51412775039) — queued at checkpoint.
- Mini App validation run: [51412775120](https://github.com/danil0555/gold-bot/actions/runs/51412775120) — queued at checkpoint.
- Manual deploy workflow [51412775056](https://github.com/danil0555/gold-bot/actions/runs/51412775056) — skipped by approval gate, expected.
- Do not claim exact-head validation until both validation runs complete successfully.

## Remaining blocker / next step
The runner is ready for a normalized export, but actual research D1 data cannot be exported until the separately gated migration 0003 and deliberate Worker/D1 operations are approved. Do not apply migration or deploy. Next safe action: validate both CI runs, then improve export/import validation and report data-quality coverage; real OOS replay remains blocked pending approved data access.
