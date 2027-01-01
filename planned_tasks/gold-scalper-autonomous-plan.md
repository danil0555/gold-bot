# GOLD SCALPER — implementation plan

Updated: 2026-12-23
Repository: danil0555/gold-bot
Working branch: feature/gold-scalper-module
Branch checkpoint before this documentation update: 6ef375443dc04abfd0b0d386e2cf55a3d7d7b29a

## Hard boundaries
- Work only on the isolated GOLD SCALPER research product, its dedicated Worker/D1 and isolated `miniapp/gold/**` UI.
- Do not modify `main.py`, production `main`, FadeHost runtime, production DB/schema, Strategy A/B, live risk or live-trading settings.
- No private BingX account API, real orders, leverage, secrets changes or Pages publication.
- Remote D1 migrations and deliberate Worker deployment require separate explicit user approval.
- `REAL_TRADING_ENABLED` remains False.

## Product invariants
- Instrument: `NCCOGOLD2USD-USDT`; public market-data API only.
- Forecast cadence: 5 minutes, based only on closed M1/M5 candles.
- Virtual starting balance: 100 USDT; fixed position notional: 10 USDT.
- At most one active virtual trade globally. Opposite forecasts remain observation-only.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Use contract-derived size, precision, minimums and taker fee; missing/stale metadata blocks execution.
- Fees and conservative slippage are charged; TP/SL/timeout; SL-first for ambiguous historical bars.
- Maximum virtual holding time is 10 minutes. NO_TRADE and NOT_FILLED do not change the virtual balance.

## Ordered implementation backlog
1. [done in code] D1 paper-ledger schema with DB-enforced one-active-trade constraint, idempotent event journal, contract snapshots and engine-run journal. Remote migration 0003 is NOT applied.
2. [done in code] D1 repository primitives for forecast creation, pending expiry, fill, close, account snapshot, contract sizing and idempotent P&L.
3. [done in code] Server-side minute engine and experimental v1 forecast model, with closed-candle inputs, fresh quote guards and 10-minute maximum holding time.
4. [done in code] Read-only Worker endpoint `GET /api/v1/paper/snapshot`; public write methods are not exposed.
5. [done in code, not published] Isolated GOLD Mini App reads the server-side paper snapshot; localStorage forecast previews remain separately labelled and are not the virtual-ledger source of truth.
6. [done in code] Timestamped `contract_specs_history` table and collector writes, to preserve contract size/precision/fee metadata for historical replay.
7. [implemented; synthetic fixture coverage only] Deterministic `src/historical-replay.js` for quote-snapshot replay with contract-history selection, Ask/Bid execution, fee/slippage accounting, one-active-trade rule, timeouts, drawdown and quote-gap reporting. It has only synthetic fixture coverage so far; it has not been run on the live D1 dataset.
8. [CI verified through latest integrity fixes] Exact-head Collector and Mini App validation for the replay/live time-integrity changes; actual D1 replay remains blocked on authorized migration/export.
9. [next] Independent out-of-sample validation and limitations report. No profitability claim without evidence.
10. [blocked by explicit approval] Apply D1 migration 0003 and deliberately deploy the Worker only after code, CI and migration plan are reviewed.

## Engine v1 operational rules
- Collector requests 30 M1 and 26 M5 candles. The accepted candle-age window is 3 hours so the complete 26-bar M5 window (130 minutes) is not rejected as stale.
- Engine requires 22 continuous closed M1 and 22 continuous closed M5 candles.
- Quote must be no older than 15 seconds; contract metadata no older than 5 minutes; M1/M5 last-closed candle age limits are 2/6 minutes.
- Candidate model: M5 EMA 8/21 trend alignment + M1 EMA 5/13 momentum + candle direction and volume confirmation. Experimental only, not historically validated.
- Entry zone is ±0.10 ATR around executable Ask/Bid; pending window is 90 seconds.
- TP distance is 1.25 ATR; SL distance is 0.90 ATR; post-fill timeout is 10 minutes.
- LONG entry/exit = Ask/Bid; SHORT entry/exit = Bid/Ask.
- Fee uses the trade's immutable taker-fee snapshot. Slippage is charged as one price tick per side; spread is naturally reflected in Ask/Bid execution.
- Live engine uses fresh quote snapshots for execution decisions. An OPEN trade can still close from its immutable contract snapshot when current contract metadata is stale; pending entries still require fresh quote and contract metadata. The engine does not infer a live fill from candle OHLC. Historical replay resolves SL-first when both levels are crossed in one bar and uses the worse of the stop level and the first stored executable quote after the bar.
- If collection fails, engine still runs expiry checks; fill/close remain blocked unless quote and contract data are fresh.
- Engine decisions are recorded in `paper_engine_runs`; NO_SETUP and data-quality reasons are auditable.
- Replay uses timestamped contract specs, one-minute quotes and closed candles; quote observation/collection and contract/candle availability must be at or before the decision timestamp (no future-data tolerance). If both levels are crossed in one M1 bar, it resolves SL-first and bounds the exit using the worse of the stop level and first post-bar executable quote. This remains an estimate, not tick-verified execution.

## Verified market-data state and limitations
- User-confirmed sample checks: no M1 gaps, no M5 gaps, no duplicate candle keys; 7 complete M5 windows matched their five M1 constituents (0 mismatches).
- Three earlier quote gaps were approximately 120 seconds; each contained two Worker runs and a `bingx_code_100410` error. Root cause is not established.
- One quote snapshot per minute cannot reconstruct tick-level fills, spread path, queue position or intraminute TP/SL ordering.
- No historical replay has been run against the live D1 dataset; no OOS results or profitability claims exist.
- No historical backfill beyond the recent public API window is guaranteed.

## Read-only Mini App API
- `GET /health`
- `GET /api/v1/paper/snapshot?limit=30`
- GET/OPTIONS only; no public mutation endpoint.
- CORS is restricted to `https://danil0555.github.io`.
- Local browser smoke tests deliberately skip the remote paper API rather than weakening production CORS.
- Mini App panel displays server balance, active trade, closed history and aggregate stats. It is not published.

## 2026-12-23 latest code and CI checkpoint
- Added `src/shadow-engine.js`, integrated after each collection attempt in the isolated Worker.
- Added deterministic integration coverage for candidate generation, stale quote/spec guards, SL-first ambiguity, pending forecast, LONG Ask fill, hard 10-minute timeout, LONG Bid stop exit, fees/slippage and D1-backed read-only API.
- Added `paper_engine_runs` and `contract_specs_history` to migration 0003; collector writes timestamped contract metadata on each successful collection.
- Added `src/historical-replay.js` and synthetic replay test for forecast generation, pending/fill lifecycle, Ask entry, Bid stop exit, fees, slippage and balance accounting.
- Added read-only API and server-ledger panel to isolated GOLD Mini App. Local preview disables calls to the deployed paper API when served from localhost/127.0.0.1; production Pages uses the configured dedicated Worker URL.
- Exact-head collector validation run 51357338608 passed on SHA 91a6c75a622c82ca34167dfe0e80667cd7181f4e, covering the engine and read-only API before the historical replay addition.
- Parser-age correction validation run 51357842346 passed on SHA a00eb144bd40e04cea479626cc437ec955928e8e.
- A Mini App WebKit run 51357503187 and a follow-up run 51357972372 failed because local browser smoke tests attempted the remote Worker API, which correctly rejected non-Pages CORS. Fixed by skipping the remote paper API on loopback previews and retaining Pages-only production CORS.
- At documentation time, replay/engine validation runs 51359983674 (SHA 290d50efaf5be1579e5b093031d91191408c9648) and 51359960030 (SHA d24c8fedbaf31936ab42a9c36d5a62f39e957a32) were queued; Mini App validation run 51359977670 was queued on SHA 9404396342ce3353dacdea4ff5c42da5e0a70419. The latest replay metric assertion commit is a9c236b3da0b02826f234fae4453ea06944fb95e; exact-head collector run 51360294028 and Mini App run 51360293982 were queued. Do not mark pending runs passed.
- Protected deploy workflow runs are skipped by the manual-approval gate. Cloudflare Builds may be configured to auto-deploy this branch; current live Worker version cannot be confirmed from this chat. Remote D1 migration 0003 remains unapplied. No Pages publication or deliberate manual deployment was performed.

## Next action
Verify exact-head CI for replay and Mini App local-preview changes. Then use timestamped D1 exports to run the historical quote replay after the remote migration is separately approved. Do not apply migration 0003 or deliberately deploy remotely without separate explicit approval.


The historical replay resolves ambiguous M1 bars SL-first and uses the worse of the stop level and the first stored executable quote after the bar. This is a conservative quote-bound estimate, not a tick-verified intrabar fill.


The replay now resolves ambiguous M1 bars SL-first and bounds the exit at the worse of the stop level and the first stored executable Bid/Ask after the bar. This avoids optimistic stop-level fills after an adverse quote gap, but remains an estimate rather than tick-verified intrabar execution. Open-trade closes use the trade's immutable contract snapshot and require only a fresh executable quote; pending entries still require fresh current contract metadata.


Replay performance reports gross profit factor before fees, net profit factor after costs, and realized-only drawdown from closed-trade equity. A sample with losses but no net wins has net profit factor 0; a sample with no net losses has an undefined (null) denominator.


## BingX 100410 handling checkpoint — 2026-12-23
- Official BingX docs checked 2026-12-23: 100410 imposes a fixed 300-second cooldown scoped to the endpoint; honor Retry-After and the retry timestamp in msg. Repeated requests during cooldown do not extend the block. Sources: https://developers.bingx.com/ and https://bingx.com/en/support/articles/18616973128975
- Added `src/bingx-client.js`: no same-invocation retry for 100410, isolate-local endpoint cooldown of at least 300 seconds, bounded exponential+jitter retry (max two retries) for 100500, HTTP 429/5xx and network failures; 8-second timeout.
- Collector now uses the shared client. Failed collection exits before the atomic market-data insert batch; scheduled handler writes an error run with zero candle/quote counts, so it cannot fabricate a quote.
- Regression tests added for 100410 cooldown/no-retry and 100500 retry bounds.
- Exact code head: 88226cdc5e80f0330e11145d3e6e6fc95db2e4be. Collector CI run 51406393134 queued; Mini App run 51406393229 in progress at checkpoint. Links: https://github.com/danil0555/gold-bot/actions/runs/51406393134 and https://github.com/danil0555/gold-bot/actions/runs/51406393229
- Implementation log: chat_history/2026-12-23-gold-scalper-bingx-backoff.md
- Limitation: cooldown map is isolate-local and best-effort across Worker eviction. BingX enforces its own fixed cooldown; durable local suppression would need a separately reviewed D1 addition. No remote migration/deploy or Pages publication was performed.


## Exact-head follow-up — 2026-12-23
- Collector run 51406576403 passed on SHA b2509add3e2b807f446fdebfb2eafb06114231e2 after correcting the test's expected jitter delays (the implementation delay formula was correct).
- 100410 error message now includes the exact endpoint path for auditability; regression test asserts it.
- Latest code SHA: 3c454a8b05a2f6067aceaff5b95e906ec36c26d2. Exact-head collector run 51406666497 and Mini App run 51406666434 are in progress. Final green status is pending.
- Full session detail: chat_history/2026-12-23-gold-scalper-bingx-backoff.md


## Replay quote-integrity follow-up — 2026-12-23
- Additional review found that replay quote validation allowed locked quotes (Ask == Bid), although the live forecast candidate requires a strictly positive spread. That could allow a malformed quote to affect management of an already-open paper trade.
- Updated `src/historical-replay.js` to reject locked/crossed/zero-price snapshots and quote observation/collection timestamps more than 5 seconds in the future. Invalid snapshots increment staleQuotes and cannot fill or close a trade.
- Added regression cases for locked, crossed, zero-price and future-observed snapshots. Each must leave the open paper trade unchanged.
- Code commit: `c494f7f1bbfec89c651f1a4705ebef039893fe12`; exact collector validation run `51407083877` SUCCESS.
- Regression-test commit / latest code head: `498850554f56067211aae6c0449598c1cc761e88`; exact collector validation run `51407087967` SUCCESS.
- Mini App validation runs `51407083668` (code commit) and `51407088163` (test commit) were still IN_PROGRESS at this update; no success is claimed for them.
- Manual deployment workflows were SKIPPED by their approval gates. No D1 migration 0003, deliberate Worker deployment, Pages publication or secret change was performed.
- Next: build a reproducible chronological holdout runner that consumes explicit research exports, preserves pre-holdout indicator warm-up while restricting execution quotes to the holdout window, and emits a machine-readable report. Real D1 export/replay remains blocked until migration 0003 and data export are separately approved/available.


## Chronological holdout runner — 2026-12-23
- Added `src/holdout-report.js` and `run-historical-holdout.mjs` to produce a machine-readable development/holdout report from an explicit normalized JSON export.
- Split is strictly chronological: quotes before the supplied UTC/epoch boundary belong to development; quotes at or after it belong to holdout. The report requires both windows and at least 22 closed M1 and M5 warm-up candles plus prior contract metadata.
- Both replay windows receive the full candle/spec history, but the replay engine only uses candles closed and contract metadata timestamped at or before each quote timestamp. Execution quotes are strictly restricted to the relevant window. This preserves indicator warm-up without using future candles/specs for decisions.
- Report includes split metadata, data ranges, counts, PnL/performance metrics, quote-gap/staleness diagnostics and execution limitations. It explicitly warns against tuning on holdout and makes no profitability claim.
- Added regression coverage for split boundary inclusivity, warm-up requirements, missing windows, invalid timestamp and actual CLI JSON file-in/file-out smoke test.
- Files: `miniapp/gold-collector/src/holdout-report.js`, `miniapp/gold-collector/run-historical-holdout.mjs`, `miniapp/gold-collector/test-holdout-report.mjs`, `.github/workflows/gold-collector-validation.yml`.
- Module commit: `82f92bad9113263bf9570e064104b450e4f7445d`; runner commit: `6c9a536109b54020a385004eb309f8781791b535`; test commit: `3501408b420cfb59cf379e5f2b2011d5c34f2244`; CI integration commit: `bb48eccb41c6552267cb0d9e34135b1f948f4d78`; CLI smoke-test commit / latest code head: `fe9b78eae6d17d7969e9742d95b920c3681b38c8`.
- Exact-head collector validation run `51407951274` SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51407951274. It runs the holdout builder tests, CLI smoke test, collector tests, D1 schema/repository tests and deployment-safety checks.
- Mini App browser validation run `51407951280` was still IN_PROGRESS at this update. No result is claimed; no frontend files changed in this increment.
- Next: use a user-approved D1 export (or a supplied normalized export) to execute the new runner on real observations; then report sample coverage and limitations before any OOS interpretation. Remote migration 0003 and deliberate Worker deployment remain approval-gated.


## Holdout warm-up hardening — 2026-12-23
- Found that holdout warm-up validation counted all pre-boundary candles, so scattered/stale candles could pass even though the live engine requires a fresh continuous tail.
- Updated the builder to require 22 valid consecutive closed M1 candles no older than 120s and 22 M5 candles no older than 360s at the split (5s future-clock tolerance). Contract metadata must be valid and no older than five minutes.
- Added regression tests for a recent M1 gap, stale candle window and stale contract metadata.
- Implementation commit: 489279c5befcc40a0a469f115f9a394d8df4ffa8. Regression tests/current code head: 4749511482bacb32f9cb36aaf7a2123beeb71531.
- Exact-head collector CI run 51412775039 and Mini App CI run 51412775120 were queued at checkpoint. Manual deploy run 51412775056 was skipped by its approval gate.
- Detail: chat_history/2026-12-23-gold-scalper-holdout-warmup.md.
- Next: verify both exact-head CI runs. Then validate normalized export format/data-quality coverage. Actual D1 replay remains blocked until the user separately approves migration 0003 and data export/deployment operations.

- CI follow-up: first run 51412775039 failed because one old assertion regex did not match the improved error text; corrected in test commit b24faa2f78cc16c414087591e288faf89c3730d2. Exact-head collector run 51412923824 then passed. Mini App run 51412923672 was still running at this update.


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

## Holdout split timestamp validation — 2026-12-23
- Code review found the split parser accepted fractional and negative epoch-millisecond boundaries. The replay split must be an exact, positive, safe-integer millisecond timestamp so quote partitioning and ISO serialization cannot be ambiguous.
- Updated `src/holdout-report.js` to reject non-integer, unsafe, zero/negative and out-of-Date-range split boundaries; ISO-8601 inputs are still accepted after parsing.
- Added regression cases for zero, negative, fractional, unsafe integer and numeric-decimal boundaries.
- Implementation commit: `d7daa8f10a2a433ab3f3cace4b738b57f390f7da`.
- Initial regression run on intermediate commit `c22cf220a52b9ae04e3624404238e4480251c866` failed only because an existing assertion still expected the old error text. Inspected job log: failure was at the invalid-date assertion, not implementation behavior.
- Corrected assertion in commit / latest code head: `f2a398d1674e935c4eb58683368e1366adbc5553`.
- Exact-head Collector run `51418334373` SUCCESS on `f2a398d1674e935c4eb58683368e1366adbc5553`: https://github.com/danil0555/gold-bot/actions/runs/51418334373. All collector source/replay, local D1 schema and deployment-safety checks passed.
- Exact-head Mini App run `51418334370` remains IN_PROGRESS while installing Chromium/WebKit; no final result claimed: https://github.com/danil0555/gold-bot/actions/runs/51418334370.
- No D1 export, migration, Worker deployment, Pages publication or production bot modification occurred.
- Next: verify both exact-head workflows, then continue offline export/replay auditability. Real-data OOS assessment remains blocked on authorized D1 migration/export.

## Replay/live candle availability — look-ahead guard — 2026-12-23
- Confirmed exact-head CI for strict holdout boundary commit `f2a398d1674e935c4eb58683368e1366adbc5553`: Collector run `51418334373` SUCCESS and Mini App run `51418334370` SUCCESS.
- Code audit identified a temporal leakage risk: replay/live engine selected candles by interval close time only, even when persisted `collected_at` was later than the decision timestamp. Such a late-arriving candle was not actually observable at that time and could contaminate indicators or ambiguous-bar resolution.
- Fixed historical replay to require both candle close time <= decision time and `collected_at` <= decision time, including M1 bars used for conservative ambiguous exit checks.
- Fixed live D1 engine candle queries to include `collected_at <= now`, so a delayed write cannot be consumed before it exists.
- Added regression tests in both historical replay and SQLite-backed live engine tests: latest closed M1/M5 bars collected one millisecond after decision must not produce a forecast.
- Commits: replay `28483ff564c793569705bb729512248356112b84`; live engine `f2e291b91fa629c6de4b79c3b3a24ea9d848f299`; replay test `4a9116d2746b3ecbc49fd64ee308b8477d9c736a`; live engine test / current code head `e32fef3c54b74ed57824b93efc228741ebb9fb3d`.
- Exact-head Collector run `51418909466` SUCCESS on `f2e291b91fa629c6de4b79c3b3a24ea9d848f299`: https://github.com/danil0555/gold-bot/actions/runs/51418909466. Replay, live engine, D1 schema and safety checks passed.
- Exact-head Mini App run `51418909379` remains IN_PROGRESS at Chromium/WebKit installation: https://github.com/danil0555/gold-bot/actions/runs/51418909379. No success claimed yet.
- No D1 remote export/migration, Worker deployment, Pages publication, secret change or production bot modification occurred.
- Next: verify both exact-head workflows, inspect any failures, then continue replay integrity audit (availability/coverage and contract metadata timing). Real-data OOS assessment remains blocked on authorized D1 export.


## Strict quote and contract timestamp availability — 2026-12-23
- Follow-up audit found that quote observations and contract metadata up to 5 seconds in the future were still accepted under a clock-skew tolerance. Even a future-dated observation is not available at the decision timestamp, so this could introduce a small but real temporal look-ahead.
- Live engine now queries only quotes with both `collected_at <= now` and `observed_at <= now`, and only contract metadata with `collected_at <= now`. The candidate validator independently rejects any future quote or spec timestamp.
- Historical replay now rejects quote snapshots whose observation or collection timestamp is after the quote decision timestamp; this also blocks future-observed snapshots from managing an open paper trade.
- Regression tests cover quote/spec timestamps one millisecond in the future and assert that delayed candle warm-up produces the correct `SKIPPED / INSUFFICIENT_CLOSED_CANDLES` outcome (not a false `NO_SETUP` expectation).
- Commits: live engine `3c159fc18618fab12ae1698e1766137ba56de4a1`; replay `8abfc7171778b5ea87f594acc7becf0b303e1d10`; engine test `113eba35443b99b4989f8f909d0fa3e05ce46730`; replay regression test / code head `98b02df0dc48154c92d3118b361e5b9e65597b33`.
- Exact-head Collector CI `51419338115` SUCCESS on `98b02df0dc48154c92d3118b361e5b9e65597b33`: https://github.com/danil0555/gold-bot/actions/runs/51419338115. Includes source checks, replay, shadow engine SQLite tests, paper-store, schema and deployment-safety checks.
- Exact-head Mini App CI `51419338081` was still running browser validation at this checkpoint; no success claimed yet: https://github.com/danil0555/gold-bot/actions/runs/51419338081.
- The previous exact-head Collector run on `e32fef3c54b74ed57824b93efc228741ebb9fb3d` failed because the regression expected `NO_SETUP` where the engine correctly returned `SKIPPED` due to insufficient available candles. The assertion was corrected and the latest exact-head Collector run passed.
- No remote D1 export/migration, Worker deployment, Pages publication, secrets change, production bot modification or real trading was performed.
- Next: finish Mini App CI, then continue audit of replay quote/spec ordering and export coverage. Real-data holdout remains blocked on explicit D1 migration/export approval.


## Normalized export future-observation guard — 2026-12-23
- Aligned normalized export validation with the stricter live/replay contract: quote `observed_at` must not exceed `collected_at`; even +1ms is rejected rather than tolerated by the prior +5s allowance.
- Added a regression test for a +1ms future observation in imported normalized exports.
- Implementation commit: `3be84aad9092ea26bdcd7830f5d5381d4a488130`; test / latest code head: `ff23dd6bf90fd4b0ffd4b5711048eec728b73902`.
- Exact-head Collector validation run `51419575687` completed SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51419575687.
- Exact-head Mini App validation run `51419575859` is in progress: https://github.com/danil0555/gold-bot/actions/runs/51419575859.
- Prior exact-head Collector run `51419338115` passed on `98b02df0dc48154c92d3118b361e5b9e65597b33`; the latest two commits tighten normalized export acceptance only.
- No D1 export/migration, deployment, Pages publication, secret changes or production bot changes.

- Exact-head Collector CI `51419575687` completed SUCCESS on `ff23dd6bf90fd4b0ffd4b5711048eec728b73902`: https://github.com/danil0555/gold-bot/actions/runs/51419575687. The normalized export future-observation guard and all replay, shadow-engine, D1/schema and deployment-safety tests passed.
- Exact-head Mini App CI `51419575859` remains in progress during Chromium/WebKit installation; no success claimed.


## Holdout candle persistence-time correction — 2026-12-23
- Audit found a second holdout-boundary warm-up leak: `continuousWarmup` required candles to be closed by the split, but did not require their `collected_at` persistence timestamp to be at or before the split. Late-persisted historical candles could inflate the warm-up count even though the replay engine would not have had them at decision time.
- Fixed warm-up eligibility to require a safe-integer `collected_at <= boundary`, in addition to interval close <= boundary and valid OHLCV shape.
- Added regression tests where the final six M1 or final two M5 candles are closed by the boundary but only collected at boundary +1ms; the holdout builder must reject both datasets because fewer than 22 actually available continuous candles remain.
- Implementation commit: `1af302160b7da11592e34c14d3e1542a66c72c0d`; regression-test/current code head: `4b08e87ae76c78e1ea90d9edeac4b2b55934cdf6`.
- Collector CI on implementation commit `51419970055` SUCCESS; exact-head Collector CI on regression-test commit `51419976931` SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51419976931.
- Mini App CI `51419976933` is still running browser dependency installation on the exact code head; no success claimed yet.
- Previous exact-head baseline `ff23dd6bf90fd4b0ffd4b5711048eec728b73902` passed both Collector `51419575687` and Mini App `51419575859`.
- No remote D1 export/migration, deployment, Pages publication, secret changes or production bot modifications.


## Reproducible implementation provenance — 2026-12-23
- Extended `run-historical-holdout.mjs` provenance beyond the normalized input SHA-256 and byte count. Each JSON report now also contains SHA-256 hashes for the exact runner, holdout-report builder and historical-replay implementation files used to produce it.
- Regression test independently recomputes all three hashes from the source files and verifies exact equality with the emitted report.
- Commits: runner `75dc6f6437c197fd5d1e3234c53ca797cf841d74`; regression test / current code head `6ef375443dc04abfd0b0d386e2cf55a3d7d7b29a`.
- Exact-head Collector CI `51420266322` SUCCESS: https://github.com/danil0555/gold-bot/actions/runs/51420266322. Holdout builder, CLI JSON smoke test, replay, engine, D1/schema and deployment-safety checks passed.
- Exact-head Mini App CI `51420266285` still in progress at Chromium/WebKit installation; no success claimed.
- The holdout report can now identify both the exact data input and the exact implementation bytes used for its metrics, improving auditability and reproducibility. This does not substitute for real-data holdout evaluation.


## Independent development/holdout accounting disclosure — 2026-12-23
- Audit confirmed the chronological report replays development and holdout in two separate calls to `replayShadowHistory`; each call starts with the configured initial balance, and neither open positions nor development PnL are carried across the split.
- This is a legitimate independent-window evaluation design, but the report previously left the reset semantics implicit. Added an explicit top-level `accounting` block identifying `independent_window_replay`, the shared initial balance/notional, fresh-balance start for both windows, and no position/PnL carryover.
- Added regression assertions for default 100/10 USDT settings and custom 250/25 settings, including both windows' initial balances.
- Implementation commit: `fab79b7bea54b6938c6b053f64a6b7eeacbe91b5`; regression-test/current branch head: `21c1d03b61d9dfd0065d759c9ab727fbec05eaea`.
- Collector CI on implementation commit `51420757452` queued; Mini App CI `51420758388` in progress. These are not exact-head confirmation for the test commit; await exact-head status before marking complete.
- The independent reset does not represent a single continuous account through the split. Holdout metrics are a fresh 100 USDT (or configured) paper account, not compounded development equity. No trading logic, live settings, D1, deployment or production bot files changed.
- Next: verify exact-head CI for `21c1d03...`; continue audit for export reproducibility and replay edge cases. Real D1 export/replay remains blocked on explicit migration/export approval.


## Independent holdout accounting disclosure — 2026-12-23
- The development and holdout windows are replayed independently; each begins at the same configured starting balance and position notional. No open position or realized development PnL carries into holdout.
- Added explicit report accounting metadata and regression coverage for default and custom balances. This clarifies that OOS metrics are from a fresh independent paper account, not a compounded continuation.
- Implementation `fab79b7bea54b6938c6b053f64a6b7eeacbe91b5`; test/current branch head `21c1d03b61d9dfd0065d759c9ab727fbec05eaea`.
- CI on implementation SHA: Collector `51420757452` queued; Mini App `51420758388` in progress. Exact-head test validation pending.
- No live-trading, D1, deployment or production changes.


## Replay end-of-window censoring disclosure — 2026-12-23
- Audit found that pending entries and open positions at the end of a replay window were counted together as `openAtEnd`, while the report's final balance and closed-trade metrics did not explicitly disclose that these unresolved trades were excluded. This can make a short or truncated evaluation window look more complete than it is.
- `src/historical-replay.js` now separately reports `pendingEntriesAtEnd`, `openPositionsAtEnd`, and `unresolvedTradesAtEnd`; it labels the balance basis as `realized_closed_trades_only` and leaves unrealized PnL explicitly unestimated (`null`). The limitations disclose right-censoring.
- `src/holdout-report.js` now surfaces an `endOfWindow` block for each development/holdout window with pending/open/unresolved counts and a boolean `rightCensored` flag.
- `test-historical-replay.mjs` now verifies pending-entry and open-position cases independently, including realized-only balance semantics.
- Commits: replay implementation `c2861ad5f944ee1fea27ca21f3ae19f2bed21d3a`; holdout report `97a1de2279b2fd99f0ddd2a9238d7311ad9b2241`; regression tests / exact code head `06ce23643a2df4bbc2c65c428aa89a663881d2db`.
- Exact-head Collector CI [51421748449](https://github.com/danil0555/gold-bot/actions/runs/51421748449) SUCCESS on `06ce23643a2df4bbc2c65c428aa89a663881d2db`.
- Exact-head Mini App CI [51421748348](https://github.com/danil0555/gold-bot/actions/runs/51421748348) was still installing Chromium/WebKit at this checkpoint; no success claimed.
- User-shared replay checksum provenance test commit `5b75893e950a3d8da9516e1e9c3c49ffa0da63a4` was independently confirmed to have both Collector CI [51417555684](https://github.com/danil0555/gold-bot/actions/runs/51417555684) and Mini App CI [51417555668](https://github.com/danil0555/gold-bot/actions/runs/51417555668) SUCCESS. Its deployment workflow was skipped by the approval gate.
- No D1 migration/export, Worker deployment, Pages publication, secret change, production bot modification or real trading was performed.
- Next: finish exact-head Mini App CI; then continue auditing replay end-of-window treatment and export coverage. Real-data holdout remains blocked on separately approved D1 migration/export.


## Mini App WebKit CI follow-up — 2026-12-23
- Exact-head Collector validation [51421748449](https://github.com/danil0555/gold-bot/actions/runs/51421748449) passed on `06ce23643a2df4bbc2c65c428aa89a663881d2db`.
- Exact-head Mini App validation [51421748348](https://github.com/danil0555/gold-bot/actions/runs/51421748348) failed in mobile WebKit only: Chromium fixture smoke passed, but WebKit reported CORS access-control failures for the ticker and active-signals fixture requests. Frontend/Worker syntax and later static checks were skipped due to the fail-fast test step.
- Inspected the failed job log and compared it with a preceding successful WebKit run [51420772137](https://github.com/danil0555/gold-bot/actions/runs/51420772137). The failure is in the local Playwright fixture CORS response, not the GOLD replay code or the production Worker CORS policy.
- Updated only `miniapp/browser-smoke.mjs` so local fixture responses use wildcard ACAO (non-credentialed test fixtures) rather than an ephemeral loopback origin value. Production Worker CORS remains unchanged.
- Test-harness commit: `e0b4b99ec2598d6e19e1a90f0a8696b7462a775e`. Mini App rerun [51422086713](https://github.com/danil0555/gold-bot/actions/runs/51422086713) is in progress; result not yet known. Do not mark Mini App CI green until this rerun completes.
- Next: inspect the rerun's WebKit result; if still failing, capture request/preflight diagnostics before changing the harness again. No deployment, Pages publication, D1 migration/export or production changes.


## Normalized replay input uniqueness and order invariance — 2026-12-23
- Audited `validateNormalizedRows` and replay ordering. Target-symbol M1/M5 candles are keyed by interval + open_time; quote snapshots by collected_at and observed_at; contract metadata by collected_at. Duplicate keys already fail closed. Replay sorts all four input streams chronologically; holdout warm-up and quote partitioning also sort their inputs.
- Added regression cases proving duplicate M1 candle keys, duplicate M5 candle keys and duplicate contract-spec timestamps are rejected, including conflicting row payloads rather than only byte-identical duplicates.
- Added an order-invariance regression: reversing all four input arrays must produce a deeply identical chronological holdout report.
- Test commit / current code head: `f300ac46f7496ba8fd562be0e8ef1b8053451659`.
- Exact-head Collector CI [51422629965](https://github.com/danil0555/gold-bot/actions/runs/51422629965) and Mini App CI [51422629993](https://github.com/danil0555/gold-bot/actions/runs/51422629993) were still running at this checkpoint; no pass claimed.
- This task adds regression coverage to existing validation; it does not change the replay model or trade rules. No deployment, Pages publication, remote D1 migration/export or production change.
- Next: verify both exact-head CI runs. Then audit malformed/omitted symbol rows and completeness of dataset export metadata; do not treat synthetic tests as a real-data holdout.


## Duplicate-key regression correction — 2026-12-23
- First test commit `f300ac46f7496ba8fd562be0e8ef1b8053451659` correctly triggered CI but one M1 duplicate fixture was malformed (its altered close made the OHLC envelope invalid before duplicate-key detection). Collector CI [51422629965](https://github.com/danil0555/gold-bot/actions/runs/51422629965) therefore failed at the new assertion; this was a test-fixture defect, not a production replay defect.
- Corrected the conflicting duplicate M1 fixture by changing only volume while preserving a valid OHLC envelope. Corrected test commit / exact code head: `1e729a05aaefd5319120d7c8fb58e1e44bc2ef85`.
- Exact-head Collector CI [51422757559](https://github.com/danil0555/gold-bot/actions/runs/51422757559) SUCCESS, including all holdout/replay tests, D1/schema checks and deployment safety gates.
- Exact-head Mini App CI [51422757603](https://github.com/danil0555/gold-bot/actions/runs/51422757603) still running at this checkpoint, during Chromium/WebKit installation; no result claimed.
- The duplicate-key tests now exercise conflicting-but-valid M1/M5/spec rows and full report invariance under reversing all input arrays. The earlier failed test is retained transparently in CI history.


## Reject malformed symbol rows in normalized holdout exports — 2026-12-23
- Dataset completeness audit found a silent-filtering defect: validateNormalizedRows selected target-symbol rows using optional chaining, so null rows, primitive rows, objects without symbol, and blank/non-string symbols were silently discarded before validation. A corrupted or incomplete export could therefore appear valid.
- Updated miniapp/gold-collector/src/holdout-report.js to require every row in all four normalized arrays (m1Candles, m5Candles, quotes, contractSpecsHistory) to be a non-array object with a non-empty string symbol. Valid rows for other symbols remain allowed and are excluded from this fixed-instrument replay.
- Added regression coverage for null, missing, empty, whitespace-only and non-string symbols in every array, plus a valid unrelated-symbol case proving target replay output is unchanged.
- Implementation commit: f77a4d1af15d901dee5cd412bae47b7be26b9db6. Test commit / current code head: 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d.
- Exact-head Collector CI [51423070896](https://github.com/danil0555/gold-bot/actions/runs/51423070896) SUCCESS. Exact-head Mini App CI [51423070911](https://github.com/danil0555/gold-bot/actions/runs/51423070911) was still installing Chromium/WebKit at documentation time; do not mark it green until completed.
- Deployment workflow was skipped by its manual approval gate. No deployment, Pages publication, remote D1 migration/export, secret change, production bot change or real trading.
- Next: verify Mini App CI on 4ea9b65; continue completeness audit for source/table counts, candle continuity, quote coverage and contract-spec coverage. Real-data holdout remains blocked on separately approved D1 migration/export.


## Preview integration boundary — 2026-12-23
- The feature branch and research/telegram-mini-app contain parallel GOLD implementations with incompatible paper APIs and engine/schema variants: feature uses GET /api/v1/paper/snapshot + runShadowEngine + 0003 schema with paper_engine_runs/contract_specs_history; research uses GET /api/paper/state + runPaperCycle. Do not merge the two branches wholesale or deploy a mixed pair.
- PR #309 was opened for a broad comparison but closed unmerged after GitHub reported 433 commits, 58 changed files and mergeable=false. No code was merged by that PR.
- Treat feature/gold-scalper-module as the canonical isolated GOLD SCALPER implementation for this workstream because it contains the tested shadow-engine, chronological replay, and matching UI/API contract. Keep research branch implementation untouched until a minimal, deliberate integration is prepared.
- Added .github/workflows/gold-scalper-preview-pages.yml: approval-gated static-only publication from the feature branch. It packages the current root Mini App and feature-branch GOLD UI; it deliberately excludes Worker code and collector/D1. It does not publish automatically; default approval is false and an explicit workflow_dispatch boolean or [publish-approved-gold-preview] commit marker is required.
- Live market proxy passed the exact-head Mini App CI smoke test on code SHA 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d (run 51423070911). The scheduled collector and server paper ledger are still not deployed; the preview will show market data/local shadow forecast while server-ledger API remains unavailable until the separate D1 migration and Worker deployment are approved.


## Read-only preview approval and holdout coverage hardening — 2026-12-23
- User explicitly requested combining the currently completed GOLD SCALPER functionality into a working demonstration and opening it for observation only, with no trading. This authorizes the static read-only GitHub Pages preview; it does not authorize Worker/D1 deployment, remote migrations, production changes, or real trading.
- Preview remains strictly static: root Mini App plus `miniapp/gold/**` UI/engine/forecast stream. Collector source, Worker source, D1 data and credentials are excluded from the Pages artifact. The public page uses the already deployed read-only market proxy and will be available under `/gold/` after publication.
- The GOLD screen is visibly labeled `РУЧНАЯ ТОРГОВЛЯ`; the engine is local deterministic analysis, and the forecast stream persists locally in browser storage. The separate server paper-ledger API points at a Worker not yet deployed, so server-backed persistent balance/trade history must remain marked unavailable until separate approval.
- Added bidirectional M1 and M5 quote/candle coverage metrics to `holdout-report.js`: reports now quantify both expected candle closes represented by quotes and quote minutes backed by candle closes; each split must meet the configured 90% gates. Tests cover insufficient M1 and M5 coverage.
- Exact-head Collector CI [51425307729](https://github.com/danil0555/gold-bot/actions/runs/51425307729) SUCCESS on `ba5db0d1c30510b7930af3a46a626c25955e49e3`.
- Exact-head Mini App CI [51425307109](https://github.com/danil0555/gold-bot/actions/runs/51425307109) was still running browser dependency installation at documentation time; do not mark it green until complete.
- Earlier Collector CI failure on `1690e63992031ef551e1faa7b2d5ee5e942cd483` was caused by a stale-metadata test fixture that collapsed timestamps to one duplicate value. The fixture was corrected to use a single stale metadata row; subsequent Collector CI passed on `45e0c053164a76188f2473b4e82a9ac431e6e2bc`, before the additional bidirectional coverage checks.
- Static-only preview is now published successfully; see the verified Pages deployment section below. Continue dataset source reconciliation and longer holdout statistical-power review. Do not deploy the shadow collector or apply D1 migration 0003.


## Persistence-time-aware coverage audit — 2026-12-23
- Dataset completeness review found that bidirectional M1/M5 quote-candle coverage matched by close-minute only. A candle persisted after the matching quote could therefore be counted as if it were already available at decision time.
- `miniapp/gold-collector/src/holdout-report.js` now matches each quote minute only when the corresponding closed M1/M5 candle has `collected_at <= quote.collected_at`. Close-time alignment without persistence-time availability is not accepted.
- Regression tests delay holdout M1 and M5 candle persistence independently and require each corresponding coverage gate to reject the window.
- Exact-head Collector CI [51427206117](https://github.com/danil0555/gold-bot/actions/runs/51427206117) SUCCESS on `6b13e121fd7250179c4faea505038167ec037844`.
- This is an integrity gate only. Real D1 table counts and full historical export reconciliation remain unverified until separately approved remote export/migration work.


## Static preview deployment verified — 2026-12-23
- Dedicated static-only Pages workflow completed successfully: [run 51427962646](https://github.com/danil0555/gold-bot/actions/runs/51427962646), commit `85d84b34bb7d14fe8d261c0545f0980ca47b7639`.
- Build verified the exact live GOLD contract (`NCCOGOLD2USD-USDT`), `execution_metadata_ready`, and fresh M1 candle history; the artifact contains the existing Mini App shell and `/gold/index.html` module only.
- `actions/deploy-pages` reported `Reported success!`; evaluated Pages base URL: `https://danil0555.github.io/gold-bot/`. GOLD module path in the uploaded artifact: `https://danil0555.github.io/gold-bot/gold/`.
- Post-merge Mini App CI [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) SUCCESS on merge commit `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- The existing combined publication workflow's `publish` and `deploy_worker` jobs were skipped. Dedicated collector deployment remains skipped. No Worker deployment, D1 migration, secrets, private account API, or real trading was performed.
- Current demo is observation-only: public market data, local analysis and browser-local shadow forecasts. Persistent server ledger/virtual trade history is not yet available; planned balance is not an active balance.
- Next work: continue normalized dataset/source-count and candle/quote/contract coverage audit; real-data holdout remains gated on a separately approved D1 export/migration.



## Strict normalized JSON numeric types — 2026-12-23
- Follow-up dataset audit found that the normalized holdout validator coerced numeric strings with `Number(...)`, despite the documented export contract requiring JSON numbers. This could accept a non-canonical or malformed export and make source provenance ambiguous.
- Target-symbol M1/M5 candle, quote and contract metadata fields now require actual finite JSON numbers; timestamps must remain safe-integer milliseconds. Optional maker fee metadata is also rejected when non-numeric or negative.
- Added regression tests for numeric-string candle and quote fields and negative maker fee metadata.
- Collector CI [51427764565](https://github.com/danil0555/gold-bot/actions/runs/51427764565) SUCCESS on exact code/test head `43e2f0f7a711c52a09ad9c083fe1279ce85816ba`. Static preview artifact build [51427764531](https://github.com/danil0555/gold-bot/actions/runs/51427764531) SUCCESS; deployment skipped. Mini App CI [51427764642](https://github.com/danil0555/gold-bot/actions/runs/51427764642) remained in browser dependency installation at documentation time.
- Next: reconcile normalized export rows with collection-run source records and assess quote/candle gap gating. Remote D1 source counts remain unverified until separately approved export.


## Static GOLD SCALPER preview published — 2026-12-23
- User-authorized static-only publication completed through the canonical research-branch Pages workflow.
- Exact deployment commit: `2a9064117666f4dd3b4ac0557c32e238e0f45fd0`.
- GitHub Actions run [51428776735](https://github.com/danil0555/gold-bot/actions/runs/51428776735): build SUCCESS and publish SUCCESS. The deployment action reported “Reported success!” and evaluated the Pages URL as `https://danil0555.github.io/gold-bot/`.
- Direct GOLD SCALPER route: `https://danil0555.github.io/gold-bot/gold/`.
- Artifact ID: `17702594805`; Pages build version matches the deployment commit.
- The static artifact contains the existing Mini App shell and integrated `miniapp/gold/**` UI only. It uses the already deployed public read-only market proxy and verifies active exact contract identity plus fresh M1 candles.
- The combined Mini App/Worker publish workflow and dedicated GOLD shadow collector deployment workflow were skipped. No Worker deployment, D1 migration, D1 export, secret change, private BingX account API, or exchange order was performed.
- Preview limitations are explicit in the UI: observation only, no exchange orders, server paper ledger not deployed, and 100 USDT is a planned deposit rather than an active balance. Forecast history is browser-local.
- Next: continue holdout source reconciliation schema v3, per-run source-count validation, candle/quote persistence coverage, and statistical-power review. Real-data holdout remains blocked on a separately approved remote D1 export/migration.


## Collection-run / quote / contract-history reconciliation audit — 2026-12-23
- Continued the dataset integrity audit beyond strict JSON types. The holdout report now reconciles each successful collection run to exactly one stored quote and the declared per-run contract-metadata history count; it rejects orphaned quote/spec rows and inconsistent source counts. It also checks collection-run interval overlap and >120-second run-history gaps.
- Added/expanded regression fixtures for stale contract metadata, missing metadata rows, underreported metadata run counts, one-window-only datasets and quote-history gaps. Several earlier failures were stale fixture expectations after the validator became stricter; they are test-fixture/expectation issues, not evidence that the underlying replay code passed. Latest exact feature head `fab585c2a664cb79d386a0e01b2ea586095617b6`; Collector CI `51429745363` is queued and must be checked before declaring this batch green. Preview artifact build `51429745215` pending; deployment gate `51429745275` skipped.
- Continue with quote-history gap/coverage thresholds and source schema semantics; do not infer real D1 source completeness without an approved export.


- Follow-up CI triage: exact-head Collector runs exposed stale test expectations as stricter source-ledger and 90-second quote-gap guards were introduced. Updated fixtures to model source-ledger counts correctly and expect the quote-gap guard when sparse 120-second quote intervals are supplied. That earlier b1da run was superseded by subsequent source-reconciliation and export-boundary fixes. Current export code/test SHA is `a3c186dffdd6f13bf6887e2751b44a24510cdb67`; exact-head Collector CI `51432450768` is queued, not yet verified.


## Holdout v3 source reconciliation and quote continuity — 2026-12-23
- Holdout report v3 now requires a complete `collectionRuns` source history and reconciles every stored quote to exactly one successful run. It rejects missing/orphaned quote or contract-history rows, duplicate metadata rows assigned to one run, mismatched per-run `contract_specs_seen` / `contract_specs_history_seen` counters, overlapping run intervals, and collection-run start gaps over 120 seconds.
- Both development and holdout separately require at least 60 quotes, at least 60 M1 and 12 M5 close intervals, >=90% bidirectional M1 quote/candle coverage, >=90% M5 close/quote coverage, no quote gap over 90 seconds, and >=90% fresh contract metadata coverage (max age five minutes).
- Candle coverage is persistence-time aware: `candle.collected_at <= quote.collected_at` is required. Late-persisted candles cannot be counted as available at a quote/decision time.
- D1 migration 0003 adds per-run `contract_specs_seen` and `contract_specs_history_seen` fields. The collector records them and the SQLite schema test verifies them. Migration 0003 remains unapplied remotely; no remote D1 operation was performed.
- Exact-head Collector CI [51430306798](https://github.com/danil0555/gold-bot/actions/runs/51430306798) SUCCESS on `c86c7d6191e8f966c5470bfce4e7ba9f66bd7150`, including source reconciliation, replay tests, D1 migration/schema validation and deployment safety checks.
- Real-data holdout is still blocked on a separately authorized consistent D1 export and migration. These checks establish export integrity, not profitability or statistical power.


## Read-only D1 history export — 2026-12-23
- Added a code-only `GET /api/v1/history/export` endpoint for the five normalized source streams: M1 candles, M5 candles, Bid/Ask quotes, contract-spec history, and collection-run ledger. It returns total counts, source counts, per-table cursors, page counts, and a range manifest.
- Export is protected by a dedicated `GOLD_HISTORY_EXPORT_TOKEN` bearer secret (minimum 24 characters). No secret was created or changed; without it the endpoint returns 503 and remains disabled. No Worker deployment was performed.
- Export reads are SELECT-only and use one D1 `batch()` so counts and rows within each page share a database snapshot. It limits each request to 90 days and 1,000 rows per table, requires the exclusive end to be at least five minutes old, and uses bounded source lookbacks so collection runs and quote/spec rows reconcile across the start boundary.
- M1/M5 export includes warm-up bars whose close time reaches the source start and excludes bars not closed by the end boundary or persisted after that boundary. Collection runs must be completed before the end boundary. Quote/run pagination uses composite cursors to avoid skipping tied timestamps.
- Added local migration `0004_history_export_indexes.sql` for quote persistence-time and collection-run keyset queries; added SQLite schema assertions. Migration 0004 is source-only and unapplied remotely. Migration 0003 is also still unapplied remotely.
- Regression tests cover bearer-token gating, CORS preflight, invalid ranges, missing D1, read-only SQL, stable counts, pagination cursors, closed-bar boundaries, and source lookback. The exact-head Collector CI [51432450768](https://github.com/danil0555/gold-bot/actions/runs/51432450768) on code SHA `a3c186dffdd6f13bf6887e2751b44a24510cdb67` was queued at documentation time; do not mark it green until completed.
- The CLI downloader that combines pages into a reproducible normalized JSON file is not yet implemented. Real-data holdout remains blocked on a separately approved remote migration/export and token setup. No D1 export, secret update, Worker deployment, private BingX account API, or exchange order has occurred.
- Next: verify exact-head CI, implement/test the paginated CLI downloader with cross-page count and duplicate-key checks, then continue source coverage and independent holdout validation without applying remote changes.


## Decision-time versus quote-collection-time audit — 2026-12-23
- A further temporal-alignment issue was found during collector review. In `src/index.js`, the run start timestamp is captured before the market-data fetches; candle rows are currently stamped with that early `now`, the quote is stamped later with `quoteCollectedAt`, the D1 batch commits after both, and `runShadowEngine` is invoked only after the batch with a fresh `Date.now()`.
- Historical replay currently uses each quote's `collected_at` as its decision timestamp, and the holdout validator compares candle persistence against quote collection time. That does not exactly represent the later live shadow-engine decision time and can understate quote age / misstate candle availability.
- This is a code-only research-branch issue; the collector Worker is not deployed, so the published static preview is unaffected. No remote D1 operation or trading action occurred.
- Planned correction: persist an explicit per-run `decision_at` timestamp captured immediately before `runShadowEngine`; export it with `collection_runs`; validate it against `completed_at`; use it as replay time and as the reference for quote freshness and candle/contract availability. Update candle collection timestamps to reflect their actual fetch time, and ensure the replay processes the same decision events as the live engine.
- This correction is prioritized before any real-data holdout or shadow-collector deployment. The exact-head history-export CI is still queued; do not mark it green until completed.



## D1 history export and source-ledger reconciliation — 2026-12-23
- The normalized holdout contract now requires a same-snapshot `sourceCounts` manifest for `gold_candles` (combined M1+M5), `gold_quotes`, `contract_specs_history`, and `collection_runs`; array lengths must match exactly.
- Holdout input also requires collection-run records. Every stored quote must reconcile to one successful run; contract metadata history counts/rows must reconcile to the run persistence flags; run intervals must not overlap or exceed 50 seconds; run-start gaps over 120 seconds and quote gaps over 90 seconds fail closed.
- The collector's successful collection window is capped at 50 seconds, below its one-minute cron cadence, to prevent overlapping collection-run records. The same exported constant drives the history export lookback.
- Added read-only paginated `GET /api/v1/history/export`. It returns source counts and table pages from one D1 batch snapshot, includes M1/M5 warmup bars closing at the source-range boundary, excludes candles not closed by `to` or persisted after `to`, includes successful collection runs crossing the source lookback only when their quote is included, and excludes unfinished runs. `to` must be at least five minutes old.
- Export is disabled unless `GOLD_HISTORY_EXPORT_TOKEN` is configured (minimum 24 characters) and the request supplies a matching Bearer token. No token was created and no Worker was deployed.
- Exact code/test head at the time of this note: `c1ebca035c2b3966e1a901f72c4746ba97ed253c`. Collector CI [51433395314](https://github.com/danil0555/gold-bot/actions/runs/51433395314) was IN_PROGRESS; Mini App CI [51433395423](https://github.com/danil0555/gold-bot/actions/runs/51433395423) was IN_PROGRESS; static preview artifact build [51433395336](https://github.com/danil0555/gold-bot/actions/runs/51433395336) SUCCESS. Worker deployment [51433395562](https://github.com/danil0555/gold-bot/actions/runs/51433395562) was SKIPPED.
- Next: verify exact-head CI, finish the paginated export-to-file client, then wait for separate approval of D1 migrations and export token before attempting a real-data holdout.


## 2026-12-24 checkpoint — decision-time export and remote schema gate

- Active development branch head before this checkpoint: `43436db308b80cb80143c854def5f53a9f0e6902`; user-provided Actions/build list corresponds to the latest decision-time export/test batch. Current branch head after a CI-only assertion correction: `f8993e1e74ac18cde1056bbb01a39bf24791c15e`.
- Decision-time replay/export work now explicitly uses `collection_runs.decision_at`, not quote collection time. The export returns a declared `decisionTimeBasis`, reconciles all five source streams and same-snapshot source counts, and refuses runs missing decision timestamps. Replay/holdout splits and range metrics use decision-event timestamps. Relevant files: `src/history-export.js`, `src/holdout-report.js`, `src/historical-replay.js`, `run-historical-holdout.mjs`.
- Migration inventory on the feature branch: `0003_paper_ledger.sql` adds `contract_specs_seen`, `contract_specs_history_seen`, contract metadata tables, engine journal and paper-ledger tables/account seed; `0004_history_export_indexes.sql` adds export indexes; `0005_collection_decision_time.sql` adds `decision_at` and its index. The user's latest D1 migration query showed only `0001_init.sql` and `0002_quotes.sql` applied remotely.
- Root cause of the recurring D1 error is now directly verified: current feature collector inserts `contract_specs_seen` and `contract_specs_history_seen` into `collection_runs`; current scheduled handler later updates `decision_at`. The remote schema shown by the user has neither set of columns. This exactly explains the `no column named contract_specs_seen` failure and means the decision-time export cannot run against the current remote schema.
- Important safety coupling: applying `0003` is not merely a harmless counter-column patch. It also creates/seeds the paper ledger, while the Worker code invokes `runShadowEngine` after collection. Do not apply `0003` or later migrations, enable history-export secrets, or deploy a new Worker until the paper-engine activation boundary is explicitly reviewed and approved. `0004` alone cannot fix the missing columns; `0005` alone cannot fix them either.
- User-observed D1 rows (409 M1, 93 M5, 336 quotes, 653 collection runs at query time) establish that scheduled collection attempts had been writing to this database during that observed interval; they do not prove current health. The sampled latest errors were predominantly the missing-column schema mismatch, with a separate BingX 100410 rate-limit sample.
- CI on prior branch head `43436db...`: read-only preview artifact run `51437186752` SUCCESS; Mini App validation run `51437186647` FAILED in a static assertion after browser tests, JS syntax, and live proxy smoke all passed; collector deployment run `51437186658` SKIPPED. Failure was a stale assertion expecting `actions/configure-pages` in the pinned research Pages workflow, which uses upload/deploy Pages actions without that step.
- Corrected the stale assertion in `.github/workflows/miniapp-validation.yml` (replace the obsolete configure-pages expectation with the actual pinned upload-pages artifact action). Correction commit: `f8993e1e74ac18cde1056bbb01a39bf24791c15e`. Exact-head preview artifact run `51535644536` SUCCESS; exact-head Mini App run `51535644557` was still running at this checkpoint; guarded collector deployment run `51535644586` SKIPPED.
- No D1 migration, Worker deployment, Pages publication, export token/secret change, paper-cycle activation, or real trading action was performed.
- Next: verify exact-head Mini App run `51535644557`; continue the offline decision-time/export code review and implement/test the paginated local export downloader. Keep remote migration/deployment gated.


## 2026-12-24 follow-up — paginated export downloader

- Added `miniapp/gold-collector/download-history-export.mjs`: token-authenticated, HTTPS-only paginated downloader for `GET /api/v1/history/export`. It keeps independent M1/M5/quote/spec/run cursors, validates the decision-time basis and stable source-count/range manifest across pages, rejects cursor stalls and duplicate rows, reconciles final array lengths to D1 source counts, and creates the output with exclusive `wx` semantics to prevent overwriting an immutable export.
- Added `test-history-export-downloader.mjs` for bearer authorization, multi-page cursor progression, manifest drift, duplicate pages, HTTPS requirement and request failures. Added downloader syntax/test and migrations 0004/0005 assertions to Collector CI. Documented CLI usage in `miniapp/gold-collector/README.md`.
- Exact code/test head `df01cae45b33bb2846756a47d4edce89fcd3a377`: Collector validation [51536386014](https://github.com/danil0555/gold-bot/actions/runs/51536386014) SUCCESS; static preview artifact [51536386021](https://github.com/danil0555/gold-bot/actions/runs/51536386021) SUCCESS; Mini App validation [51536385976](https://github.com/danil0555/gold-bot/actions/runs/51536385976) still IN_PROGRESS at checkpoint; guarded collector deploy [51536386033](https://github.com/danil0555/gold-bot/actions/runs/51536386033) SKIPPED.
- CI caught two stale/invalid test expectations while implementing this: missing-decision SQL assertion used an obsolete table alias; ambiguous-bar replay fixture had its M1 bar start before the simulated fill and then introduced a >90s quote gap when moved after entry. Corrected the SQL assertion and aligned the fixture with a subsequent closed M1 bar plus a continuous one-minute quote/decision sequence. The resulting exact-head Collector CI is green.
- Documentation-only follow-up commit: `acf7b2b1e90fa33ccaac398cf0703dce75d66e7c` (README downloader instructions). It does not alter Worker code or deployment configuration.
- The downloader is implemented and CI-tested but cannot retrieve live D1 rows yet: the remote Worker endpoint/token are not confirmed deployed/configured, and remote D1 still has only migrations 0001/0002. No D1 migration, Worker deployment, Pages publication, export-token secret, paper-cycle activation or exchange order was performed.
- Next: verify Mini App validation run 51536385976; then review the D1 migration activation plan and downloader against a deployed endpoint only after separate authorization. Do not treat the successful static preview artifact as a publication or Worker deployment.


## 2026-12-24 safety hardening — paper engine is now explicit opt-in

- Code review of `src/index.js` confirmed that the scheduled handler previously called `runShadowEngine` unconditionally. Since migration 0003 creates/seeds `paper_accounts`, applying migrations could have caused the scheduled Worker to create/manage virtual trades without a separate activation step.
- Added `isPaperEngineEnabled(env)`: only exact string `GOLD_PAPER_ENGINE_ENABLED === "true"` enables the engine. Missing, false, differently cased, or Boolean values remain disabled. Scheduled collection and `decision_at` audit update are independent of this gate. No Worker environment variable was set.
- Added exact-value unit assertions in `test.mjs`, CI source assertions in `.github/workflows/gold-collector-validation.yml`, and documented the activation boundary in the collector README.
- Code commit `222f285aa1da8212cb0a2ec9ff6e3163e0fdadab` fixed the scheduled handler after the initial guard edit; follow-up test commit `8b62c70b732c8141b349d187bc856f4fe35b817e`; documentation/CI commits `646999b11589221c19e8cd16627ae29d3e494088` and `edc160cb6da42b77abdba5daf34bc54505e0a769`.
- At time of check, latest exact-head validation run `51539194540` was in progress; Mini App run `51539194495` and static preview artifact `51539194506` were also in progress. Guarded collector deploy run `51539194696` was skipped. Await final outcomes before treating the guard as CI-validated.
- No D1 migrations, Worker deployment, Pages publication, export token configuration, paper engine activation, or exchange order was performed.


### Additional deployment-default hardening

- Added `[vars] GOLD_PAPER_ENGINE_ENABLED = "false"` to `miniapp/gold-collector/wrangler.toml`, so a Worker deployment explicitly pins the experimental engine off rather than relying only on an absent dashboard variable.
- Collector CI now asserts both the exact-string runtime gate and the checked-in false deployment default. Commits: `3999d609eaae00c9448db29d163d5f7d393f3e1b` (Wrangler config), `b9f582e1d56b9a9352e8ed655a0dbcfdeb3406c7` (CI), `e4c38061bbc50fac9adcdeda30560c4303d3bc1e1` (README).
- This remains source-only; no Worker deployment or remote variable change.


## Final CI confirmation — 2026-12-25
- Corrected two test-only issues found by CI: (1) legacy cooldown test expected the old return shape; (2) instant-throttle delay assertion did not account for injected random=0 jitter factor (0.5x). Also corrected a real regex escaping defect in the persisted timestamp parser, and added a regression for old persisted messages containing the server's `retry after <epoch-ms>` timestamp.
- Final code/test SHA: `e360c582137c703916eb298ecaf0726aebcfaac2`.
- Exact-head GOLD shadow collector validation [51828408905](https://github.com/danil0555/gold-bot/actions/runs/51828408905): SUCCESS, including collector source tests, D1 schema/paper-ledger validation and deployment safety assertions.
- Exact-head Mini App validation [51828408964](https://github.com/danil0555/gold-bot/actions/runs/51828408964): still in progress at the time of this documentation update; not required to validate the collector retry implementation. Preview artifact [51828408929](https://github.com/danil0555/gold-bot/actions/runs/51828408929): status to be checked separately. Guarded deploy [51828408932](https://github.com/danil0555/gold-bot/actions/runs/51828408932): SKIPPED.
- Collector CI proved the new unit/regression suite passes on the exact code/test SHA. It did not exercise a live BingX 100410 response or a deployed Worker/D1. No deployment/migration was done.


## 2026-12-28 — read-only D1 structural audit
- Extended `d1_readonly_schema_audit.py` from table-name inventory to fixed `sqlite_master` metadata for tables, indexes, views and triggers with non-null SQL.
- Local expected objects are produced by applying migrations only to an ephemeral SQLite database. Remote DDL is never executed.
- Comparison includes object type/name/owning table and DDL normalized by whitespace only; string literals and identifier case are preserved. Formatting/version differences may produce conservative mismatches.
- Regression tests cover missing/extra objects, changed column type, missing index, whitespace normalization, zero-write verification and duplicate object rejection.
- Files changed: `miniapp/gold-collector/d1_readonly_schema_audit.py`, `test_d1_readonly_schema_audit.py`, `D1_READ_ONLY_SCHEMA_AUDIT.md`.
- Commits in sequence: implementation `756738e6ce7247c7a747884d0411e9bfdb8dac18`; first tests `ba8c9b6c99a973db0c3935c8374829a726e1a4ba`; audit guide `a1cbb75ff1d3697a6c8f8ee9397bcbc57fbc01b0`; corrected test placement `661a7bced02ddbbf9efaef418a3112776f49305c`; DDL whitespace normalizer fix / current reported head `f728f1bb042eb2479a618ed7531547dda004339e`.
- Exact-head Actions lookup for `f728f1b...` returned no runs; CI is NOT yet verified. Do not claim tests passed.
- No D1 read token was used; no remote query, migration, Worker deployment, Pages publication or paper-engine activation occurred.
- Next: verify Collector Validation on exact head; correct any failures; then the manual read-only D1 audit can compare full stored schema-object DDL once the user supplies the dedicated least-privilege token.

## 2026-12-28 — D1 schema audit output hardening
- Re-read current plan, history index, D1 audit code/tests/docs and branch/PR state before work.
- Clarified report output key from `tables` to `schema_objects`, because it includes indexes, views and triggers as well as tables.
- Updated the D1 audit test name to describe full DDL comparison rather than table-inventory-only behavior.
- Current branch head after code/test commits: `53cb94c494a825019f41d57656c6f3e5e1d97ee3`.
- Commits in this slice: `10f6af59b825a52d2e9945db5be2bec2bfb76816` (report field), `53cb94c494a825019f41d57656c6f3e5e1d97ee3` (test naming).
- Preview artifact run `52181036037` completed SUCCESS on prior code head `3fba8646e06460ac42a6f63ddbaf2562b52a177c`; it verifies live GOLD contract/M1 feed and static preview assembly, but not the final D1 audit commits.
- Deployment run `52181036041` completed with deploy job SKIPPED. No Worker deployment.
- No Actions runs were returned for exact head `53cb94c...`; Collector validation is NOT verified on the exact head. Do not claim tests passed.
- Read-only D1 audit remains blocked on dedicated `CLOUDFLARE_D1_READ_TOKEN`; no remote D1 query, export, migration, Worker deployment, Pages publication or paper-engine activation occurred.
- Branch comparison against `main` reports a large divergence (1235 ahead / 289 behind) and includes a `main.py` difference relative to main. This run did not edit `main.py`; do not attempt a broad merge/rebase or clean-up under this task.
- Next: obtain exact-head Collector Validation evidence; then, once the dedicated D1 Read token is supplied, run the manual read-only schema audit and review its artifact before any export or migration request.


## 2026-12-28 — D1 schema audit follow-up
- Corrected `miniapp/gold-collector/D1_READ_ONLY_SCHEMA_AUDIT.md` Interpretation text to describe all compared schema objects (tables, indexes, views, triggers) and DDL, rather than only table names/CREATE TABLE SQL.
- Implementation already returns `schema_objects` and compares local ephemeral SQLite schema against remote fixed-SELECT metadata for all supported object types; no remote DDL is executed.
- Collector Validation run `52183565563` SUCCESS on exact documentation/code-containing commit `588a603c27b0f21315f22030c0c679c317723b1a`; all seven validation steps passed, including source/regression tests, D1 migration/paper-ledger checks, read-only audit safety and deployment gates. Preview artifact `52183565551` SUCCESS; guarded Worker deployment `52183565616` SKIPPED.
- Mini App prototype validation `52183565567` was still IN_PROGRESS at last check. Later plan/index/log-only commits do not modify collector code.
- Dedicated `CLOUDFLARE_D1_READ_TOKEN` is still absent; remote schema audit/export/migration and deployment remain blocked. No secrets, production systems, main.py, Pages publication or paper-engine activation changed.
- Session detail: `chat_history/2026-12-28-gold-scalper-d1-schema-audit-followup.md`.


## 2026-12-28 — autonomous checkpoint: exact CI and deployment boundary
- Revalidated branch ref through GitHub: `feature/gold-scalper-module` currently points to `74f3e5f336df1d207a15de36ec41e7ff12c5b152`. PR #279 is CLOSED and MERGED (merge commit `ac08b0ed44521bf1cbb165587868579df9a50b37`); continue on the feature branch, not by reopening or rewriting the merged PR.
- Exact collector validation: [run 52183565563](https://github.com/danil0555/gold-bot/actions/runs/52183565563), SUCCESS on `588a603c27b0f21315f22030c0c679c317723b1a`. All seven validation steps passed, including Node source/regression tests, D1 migration and paper-ledger checks, read-only audit safety checks, and manual deployment gates.
- Exact Mini App prototype validation: [run 52183565567](https://github.com/danil0555/gold-bot/actions/runs/52183565567), SUCCESS on the same tested code/documentation commit. Chromium and mobile WebKit fixture tests, JavaScript syntax, live read-only market-proxy smoke, static/API/security checks all passed.
- Current branch-head static preview build: [run 52183637177](https://github.com/danil0555/gold-bot/actions/runs/52183637177), SUCCESS on exact branch HEAD `74f3e5f336df1d207a15de36ec41e7ff12c5b152`. Its build steps verified the live GOLD contract and M1 feed and uploaded a static artifact; artifact `github-pages`, ID `18004318999`, SHA-256 `3950ed27207a46c6f45e1de51c924e1040543a059710aef403d0822ac0989aeb`. This is not a Pages publication and is not a deployed Worker.
- Guarded collector deployment run [52183637176](https://github.com/danil0555/gold-bot/actions/runs/52183637176) was SKIPPED. No Worker deployment, remote D1 migration, D1 export, secret change, Pages publication or paper-engine activation occurred.
- Fresh official BingX documentation reviewed 2026-12-28: [API common error codes](https://developers.bingx.com/) distinguish instant 100410 throttling (bounded exponential backoff with jitter) from an endpoint/IP/UID block carrying an unblock timestamp and/or `Retry-After`; during the latter, polling must stop until the supplied boundary. [BingX FAQ](https://bingx.com/en/support/articles/18616973128975) also warns that repeated invalid requests can cause a temporary endpoint restriction and advises fixing invalid requests, reducing request volume and using queues/caching/WebSocket where appropriate. Current `bingx-client.js` already implements the two classes separately, records the server boundary, avoids retrying during a timed block, and uses bounded retries for instant throttles. This review found no justified code change to that path.
- Current hard blocker: the dedicated `CLOUDFLARE_D1_READ_TOKEN` is not configured, so the manual fixed-SELECT D1 schema audit cannot be run. This blocks confirmation of remote schema parity and any safe path to immutable history export/replay. The observed legacy remote schema previously contained only migrations 0001+0002; do not infer it has changed.
- Next: user must create a Cloudflare token scoped to D1 Read only and add it as GitHub repository secret `CLOUDFLARE_D1_READ_TOKEN`, then manually run [the read-only schema audit workflow](https://github.com/danil0555/gold-bot/actions/workflows/gold-d1-read-only-schema-audit.yml) on `feature/gold-scalper-module`. The workflow is fixed-SELECT-only and must report `rows_written = 0`. Review the artifact before considering any export/migration. Do not apply migrations 0003–0005 or deploy/enable the paper engine as part of this audit.


## 2026-12-29 — autonomous continuation checkpoint
- Confirmed `feature/gold-scalper-module` still exists and PR #279 remains CLOSED/MERGED; latest recorded branch head from the previous checkpoint is `74f3e5f336df1d207a15de36ec41e7ff12c5b152`. This run's branch-search connector did not expose a live ref SHA, so do not treat that recorded SHA as independently re-confirmed current tip.
- Rechecked Collector Validation `52183565563` SUCCESS on `588a603c...`, Mini App Validation `52183565567` SUCCESS on the same source commit, preview artifact `52183637177` SUCCESS on recorded head `74f3e5f...`, and guarded deployment `52183637176` SKIPPED. The fresh run lookup for `74f3e5f...` did not return Collector Validation; exact-head Collector/Mini App validation is therefore not newly established.
- Re-audited official BingX 100410 guidance on 2026-12-29 and inspected current `src/bingx-client.js`. Instant throttles use bounded jittered retries and a short local guard; timed blocks preserve the server retry boundary and are not retried during cooldown. No justified implementation change found.
- Reviewed the read-only D1 audit code, tests, workflow and guide. It uses a fixed `sqlite_master` SELECT, verifies `rows_written = 0`, compares schema objects/DDL to local migrations 0001–0005, and has offline regression coverage.
- Dedicated `CLOUDFLARE_D1_READ_TOKEN` remains unavailable. No remote query/export/migration, Worker deployment, paper-engine activation, Pages publication or secret change occurred.
- Session report: `chat_history/2026-12-29-gold-scalper-autonomous-checkpoint.md`.
- Next: user configures a Cloudflare token scoped to D1 Read only as `CLOUDFLARE_D1_READ_TOKEN` and manually runs [the read-only schema audit workflow](https://github.com/danil0555/gold-bot/actions/workflows/gold-d1-read-only-schema-audit.yml). Require `rows_written = 0` and review the artifact before any separate export/migration approval.


## 2026-12-30 — public API semantics and exact workflow recheck
- Fresh official BingX API docs and FAQ reviewed 2026-12-30: https://developers.bingx.com/ and https://bingx.com/en/support/articles/18616973128975. Current semantics distinguish instant 100410 throttling (bounded exponential backoff with jitter) from timed endpoint/IP/UID blocks with server retry boundary and/or HTTP Retry-After (stop polling until the boundary); WebSocket request throttling is separate. The FAQ also describes 100410 as too many invalid requests and advises fixing the request and pausing/reducing traffic.
- Re-read `miniapp/gold-collector/src/bingx-client.js`: current implementation distinguishes timed and instant throttles, parses server retry time/Retry-After, and bounds instant retries. No code change was justified by the fresh documentation.
- Clarified prior plan wording: a universal 300-second wait is not correct for all 100410 responses; timed blocks follow the server boundary, while instant throttles use bounded jitter and a short local guard.
- Branch exists; compare against recorded base `74f3e5f336df1d207a15de36ec41e7ff12c5b152` reports six commits ahead. Exact current branch-tip SHA is not exposed by the available branch search response and is not guessed.
- Preview artifact run `52584136608` SUCCESS and guarded Worker deployment run `52584136708` SKIPPED, both associated with `57b663c1fbf9af2536e1eb32cfcb5b52675dc479`. No exact-head Collector/Mini App success is claimed.
- D1 Read-only token remains an unverified prerequisite. No remote query/export/migration, Worker deployment, paper-engine activation, Pages publication or secret change occurred.
- Next: continue offline normalized-export/replay validation; when the D1 Read-only token is separately configured, manually run the fixed-SELECT audit and require `rows_written = 0`.


## 2026-12-31 — export downloader hardening
- Added `redirect: "error"` to authenticated history export requests; unexpected redirects now fail closed and the bearer token is not carried into a redirected request.
- Added safe-integer validation for `maxPages` before network access; regression tests cover redirect policy and invalid page bound.
- Implementation SHA: `907451136c36fd40ea4c28333fb375eff300ae94`; test SHA: `842043e75892383e1fc7922e0e2244e7fcde0b42`.
- Exact-head Collector Validation lookup for the test SHA returned no runs at checkpoint; tests are NOT yet CI-verified on this SHA.
- No D1 read, export, migration, Worker deployment, Pages publication, secret change or paper-engine activation.
- Next: verify exact-head Collector Validation, then proceed with remote read-only audit only after the dedicated D1 Read token is configured and manually triggered.


## 2027-01-01 — exact-head validation and fresh BingX review
- Re-read this plan and `chat_history/INDEX.md`; confirmed feature branch and merged PR #279.
- Code/test SHA `842043e75892383e1fc7922e0e2244e7fcde0b42`: Collector Validation run `53015254023` SUCCESS; Mini App Validation `53015254065` SUCCESS; read-only preview artifact `53015254003` SUCCESS; guarded Worker deployment `53015253959` SKIPPED.
- Docs/index SHA `138134ed43a34132621b28ce85fe8f7ee19b7cbc`: preview artifact `53015295738` SUCCESS; guarded Worker deployment `53015295708` SKIPPED.
- Fresh official BingX docs reviewed 2027-01-01: instant 100410 uses bounded exponential backoff+jitter; timed REST restrictions require stopping requests until Retry-After/unblock timestamp; WebSocket request throttling is separate. Current `src/bingx-client.js` already implements these distinctions; no speculative edit made.
- The history-export downloader hardening and synthetic replay regression suite are covered by exact-head Collector Validation SUCCESS on the code/test SHA.
- Real D1 export/replay/OOS remains blocked by missing confirmed `CLOUDFLARE_D1_READ_TOKEN`; no remote D1 operation, migration, Worker deployment, Pages publication or secret change.
- Detailed evidence: `chat_history/2027-01-01-gold-scalper-autonomous-checkpoint.md`.
- Next: continue offline chronological holdout and replay robustness; do not claim empirical performance until real timestamped D1 data is lawfully exported and independently checked.
