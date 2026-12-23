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

## CI follow-up
- First collector run 51412775039 failed on a stale assertion regex only: the implementation returned the new, more specific rejection text; no runtime/test behavior failure was indicated.
- Updated the assertion in commit `b24faa2f78cc16c414087591e288faf89c3730d2`.
- Exact-head collector run 51412923824: SUCCESS. It includes holdout builder/CLI tests, collector tests, D1 schema/repository tests and deploy safety checks.
- Mini App run 51412923672: in progress at checkpoint; no final result claimed yet.
- Earlier Mini App run 51412775120 still relates to pre-correction code head `4749511482bacb32f9cb36aaf7a2123beeb71531`; it is not used as evidence for current exact code head.


## Holdout candle-shape validation — 2026-12-23
- Follow-up review found the warm-up gate checked positivity of low/close and high >= low, but did not enforce the declared candle interval or a coherent positive OHLC envelope. A malformed candle could therefore contribute to the required 22-bar warm-up tail.
- Tightened continuous warm-up validation: M1 rows must declare `1m`, M5 rows `5m`; open/high/low/close must all be finite and positive; high must cover open/low/close and low must not exceed open/high/close; volume must remain finite and nonnegative.
- Added regression cases for wrong interval, negative open and inconsistent high/close envelope.
- Implementation commit: a58c3b50a3a200f9705029a61196f4ff7bdb91b2. Test commit / exact current code head: b0bc7e105576eaee5e2b8276be63b1c824e1a0d0.
- Exact-head Collector validation run 51416621147 queued; Mini App validation run 51416621215 in progress at documentation checkpoint. Prior source-only Mini App run 51416615455 also in progress. Do not mark either exact-head run passed until completed.
- The previous exact-head baseline b24faa2f78cc16c414087591e288faf89c3730d2 passed both Collector run 51412923824 and Mini App run 51412923672.
- No D1 migration, Worker deployment, Pages publication, secret change or production bot modification was performed.
- Next: verify both exact-head CI workflows, then continue hardening normalized historical export/replay input validation before requesting a real D1 export.


## CI regression-test correction — 2026-12-23
- Collector run 51416621147 failed in the newly added malformed-open test, not in implementation: invalidating only the final candle still left 26 valid consecutive bars, exceeding the 22-bar minimum. The test was corrected to invalidate the final six rows, ensuring the valid tail falls below the threshold.
- The implementation-only Collector run 51416615570 passed on a58c3b50a3a200f9705029a61196f4ff7bdb91b2.
- Corrected regression-test commit / latest code head: 2ed014b502c43e8f4946dcece1c40b4334d21878.
- Exact-head Collector run 51416750232 is queued; exact-head Mini App run 51416749554 is queued/in progress at this update. Earlier Mini App run 51416621215 is still in progress on preceding code head b0bc7e105576eaee5e2b8276be63b1c824e1a0d0. No success is claimed for the latest head yet.
- The prior baseline b24faa2f78cc16c414087591e288faf89c3730d2 remains green in Collector 51412923824 and Mini App 51412923672.
- No remote D1 migration, Worker deploy, Pages publication or production bot modification was performed.
- Next: verify both workflows on 2ed014b502c43e8f4946dcece1c40b4334d21878, then harden historical export/replay validation and coverage diagnostics.
