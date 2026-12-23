# GOLD SCALPER — candle availability and look-ahead guard

Date: 2026-12-23
Branch: `feature/gold-scalper-module`

## Previous CI closure
- Strict split-boundary code head `f2a398d1674e935c4eb58683368e1366adbc5553` passed Collector [51418334373](https://github.com/danil0555/gold-bot/actions/runs/51418334373) and Mini App [51418334370](https://github.com/danil0555/gold-bot/actions/runs/51418334370).

## Finding
Historical replay and the live shadow engine selected candles using interval close time but did not require the candle's persisted `collected_at` to be no later than the decision timestamp. A late-arriving candle could therefore be used before it was available, creating look-ahead bias.

## Changes
- `src/historical-replay.js`: require both candle close <= quote decision time and candle collected_at <= decision time for M1/M5 indicator inputs; also apply collection-time availability to M1 ambiguous-bar exit inspection.
- `src/shadow-engine.js`: live D1 queries now constrain `collected_at <= now`.
- `test-historical-replay.mjs`: delayed latest M1/M5 rows are excluded from replay.
- `test-shadow-engine.mjs`: SQLite-backed live engine must not forecast using delayed persisted candles.
- Commits: `28483ff564c793569705bb729512248356112b84`, `f2e291b91fa629c6de4b79c3b3a24ea9d848f299`, `4a9116d2746b3ecbc49fd64ee308b8477d9c736a`, current code head `e32fef3c54b74ed57824b93efc228741ebb9fb3d`.

## CI checkpoint
- Collector [51418909466](https://github.com/danil0555/gold-bot/actions/runs/51418909466): queued.
- Mini App [51418909379](https://github.com/danil0555/gold-bot/actions/runs/51418909379): in progress at Chromium/WebKit installation.
- No exact-head success claimed until both complete.

## Safety boundary
No remote D1 export/migration, Worker deployment, Pages publication, secret change, production DB/runtime or real trading changes.

## CI follow-up
- Exact-head Collector [51418909466](https://github.com/danil0555/gold-bot/actions/runs/51418909466) completed SUCCESS on `f2e291b91fa629c6de4b79c3b3a24ea9d848f299`; all replay/live-engine/schema/safety validation steps passed.
- Exact-head Mini App [51418909379](https://github.com/danil0555/gold-bot/actions/runs/51418909379) remained IN_PROGRESS at Chromium/WebKit installation at this checkpoint.


## Follow-up: quote and contract availability timestamps
- Tightened temporal integrity after identifying that the former 5-second future-clock tolerance could admit a quote observation or contract metadata timestamp later than the decision time.
- Live D1 quote query now filters both `collected_at <= now` and `observed_at <= now`; contract query filters `collected_at <= now`. Candidate validation also fails closed on any future timestamp.
- Historical replay rejects any quote with `observed_at > collected_at`/decision time or future collection timestamp. This prevents a future quote from filling or closing a trade.
- Regression tests added for +1ms future quote and contract metadata. The delayed-candle test now correctly expects `SKIPPED` with `INSUFFICIENT_CLOSED_CANDLES`.
- Commits: `3c159fc18618fab12ae1698e1766137ba56de4a1`, `8abfc7171778b5ea87f594acc7becf0b303e1d10`, `113eba35443b99b4989f8f909d0fa3e05ce46730`, latest code/test head `98b02df0dc48154c92d3118b361e5b9e65597b33`.
- Collector CI [51419338115](https://github.com/danil0555/gold-bot/actions/runs/51419338115) SUCCESS on the exact latest code head.
- Mini App CI [51419338081](https://github.com/danil0555/gold-bot/actions/runs/51419338081) was still in progress at this update; no success claimed.
- Earlier Collector CI [51418925290](https://github.com/danil0555/gold-bot/actions/runs/51418925290) failed only on the incorrect expected status (`NO_SETUP` vs actual `SKIPPED`); the corrected exact-head run is green.
- No remote migration/export, deployment, Pages publication, secret or production runtime changes were performed.


## Normalized export timestamp alignment
- Tightened `holdout-report.js`: imported quote observations later than their collection timestamp are now invalid, including a +1ms offset. This aligns export validation with the strict live engine and replay availability rule.
- Added a regression test for +1ms future-observed quote input.
- Implementation `3be84aad9092ea26bdcd7830f5d5381d4a488130`; test/current code head `ff23dd6bf90fd4b0ffd4b5711048eec728b73902`.
- Collector CI [51419575687](https://github.com/danil0555/gold-bot/actions/runs/51419575687) queued; Mini App CI [51419575859](https://github.com/danil0555/gold-bot/actions/runs/51419575859) in progress at checkpoint. No final result claimed.
- Previous exact-head Collector run [51419338115](https://github.com/danil0555/gold-bot/actions/runs/51419338115) passed on `98b02df0dc48154c92d3118b361e5b9e65597b33`.

- Collector CI [51419575687](https://github.com/danil0555/gold-bot/actions/runs/51419575687) completed SUCCESS on the exact code head `ff23dd6bf90fd4bffd4b5711048eec728b73902`.
- Mini App CI [51419575859](https://github.com/danil0555/gold-bot/actions/runs/51419575859) remained in progress during browser dependency installation; no success claimed.


## Holdout warm-up collection-time availability — 2026-12-23
- Found that the chronological holdout builder's continuous warm-up gate checked candle close time and OHLCV shape, but omitted `collected_at <= holdout boundary`. A candle closed before the boundary but persisted after it could count toward the required 22-bar warm-up despite being unavailable to the model.
- `continuousWarmup` now requires a valid safe-integer collection timestamp no later than the split boundary.
- Regression tests reject both cases: last six M1 bars collected at boundary +1ms and last two M5 bars collected at boundary +1ms, each leaving fewer than 22 available consecutive bars.
- Implementation commit `1af302160b7da11592e34c14d3e1542a66c72c0d`; test/current code head `4b08e87ae76c78e1ea90d9edeac4b2b55934cdf6`.
- Collector CI [51419970055](https://github.com/danil0555/gold-bot/actions/runs/51419970055) passed on implementation commit; exact-head Collector CI [51419976931](https://github.com/danil0555/gold-bot/actions/runs/51419976931) passed on test commit/current code head.
- Exact-head Mini App CI [51419976933](https://github.com/danil0555/gold-bot/actions/runs/51419976933) still in progress at Chromium/WebKit installation; no success claimed.
- This is a validation-tool correction, not a change to the live trading model or deployment.


## Holdout report implementation provenance — 2026-12-23
- Added SHA-256 provenance for the exact runner, holdout report builder and historical replay source files to each CLI report, alongside the existing normalized input SHA-256 and byte count.
- CLI regression test independently hashes all three source files and checks the emitted values.
- Runner commit `75dc6f6437c197fd5d1e3234c53ca797cf841d74`; test/current code head `6ef375443dc04abfd0b0d386e2cf55a3d7d7b29a`.
- Exact-head Collector CI [51420266322](https://github.com/danil0555/gold-bot/actions/runs/51420266322) SUCCESS on the current code head.
- Exact-head Mini App CI [51420266285](https://github.com/danil0555/gold-bot/actions/runs/51420266285) still running browser dependency installation; no success claimed.
