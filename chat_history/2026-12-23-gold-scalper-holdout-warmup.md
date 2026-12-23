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


## Normalized historical export validation — 2026-12-23
- Added fail-closed validation of every GOLD SCALPER row in imported normalized exports before replay, not only the candles around the split boundary.
- Candles: enforce matching 1m/5m interval, epoch-ms safe integer/aligned open time, persisted collection time at or after candle close, finite positive OHLC, coherent high/low envelope, nonnegative volume, and no duplicate interval/open-time keys.
- Quotes: enforce safe integer collection/observation timestamps, observation no more than 5s in the future, collection delay no more than 15s, positive uncrossed Bid/Ask, positive displayed quantities, and no duplicate collection/observation timestamps.
- Contract history: enforce valid positive contract size/minimums, integer precision 0..12, nonnegative finite taker fee when present, and unique collection timestamps.
- Added regression coverage for malformed OHLC outside the warm-up tail, locked quotes, duplicate quote timestamps and invalid contract metadata. Updated fixtures to include the persisted candle collected_at field and adjusted expected errors to the earlier validation layer.
- Implementation commit: cbcb9b03fca1c30cafa380059f91a6d7d682fcc4. Fixture and validation test commits: 57cc6e3e5bb758c1a1e2b7b2920c24d437e830bd and 96e65183142ada19398cab25f6142bb5ecfbcf64 (latest code head at checkpoint).
- Exact-head Collector validation run 51417223610 SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51417223610. All collector source, replay, D1 schema and deployment-safety checks passed.
- Exact-head Mini App validation run 51417223599 was still in progress at checkpoint. Do not claim it passed until complete.
- Intermediate Collector runs 51417050156 / 51417057366 / 51417077868 failed on tests before the final test/fixture corrections; logs were inspected and failures were assertion/fixture expectation mismatches, not hidden runtime regressions. Final exact-head run is green.
- No remote D1 migration, Worker deploy, Pages publication, secrets change or production bot modification was performed.
- Next: verify Mini App CI on 96e65183142ada19398cab25f6142bb5ecfbcf64, then add coverage summary/quality diagnostics to holdout reports and prepare a documented export schema. Real-data replay still requires an authorized D1 export or user-supplied normalized export.


## Export format documentation — 2026-12-23
- Added a README contract for the normalized JSON export: exact top-level arrays, required row fields, Unix-millisecond timestamp semantics, validation/rejection rules and CLI invocation.
- Clarified that the runner is offline and does not export D1; a consistent read-only export still requires user authorization after the schema is initialized. Preserve the source export and checksum; never tune on holdout.
- Documentation commit: a2ed06d33d12b484f1e8448be52c300010b625c0.
- Latest code head remains 96e65183142ada19398cab25f6142bb5ecfbcf64. Collector CI 51417223610 passed exact head. Mini App CI 51417223599 remained in progress at this checkpoint (Chromium browser smoke was running).
- Next: verify Mini App CI; then prepare a non-invasive local export validation utility/checksum manifest and wait for an authorized real D1 export before any empirical strategy assessment.


## Replay input provenance checksum — 2026-12-23
- The holdout CLI now hashes the exact input file bytes with SHA-256 and embeds `provenance.inputSha256` plus `provenance.inputBytes` in the generated report. No wall-clock timestamp is added, preserving deterministic reports for identical input bytes and split.
- Added a CLI regression assertion that independently calculates and compares the SHA-256 and byte count.
- Runner commit: 2bddfb5aa299606f26ba3489717e335991e98fee. Regression-test / exact current code head: 5b75893e950a3d8da9516e1e9c3c49ffa0da63a4.
- Exact-head Collector CI run 51417555684 SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51417555684. All collector source/replay, schema and deployment-safety checks passed.
- Exact-head Mini App CI run 51417555668 was still running browser dependency installation at checkpoint. Earlier Mini App validation on the preceding code-equivalent head 96e65183142ada19398cab25f6142bb5ecfbcf64 passed run 51417223599.
- README documents the provenance fields (documentation commit e1e6ec68cb2d132aa401fecfebb881be5c231b2d).
- No D1 export, remote migration, Worker deployment, Pages publication or production bot modification was performed.
- Next: verify Mini App CI on 5b75893e950a3d8da9516e1e9c3c49ffa0da63a4; then consider a read-only export/manifest handoff once D1 migration and export are explicitly authorized.
