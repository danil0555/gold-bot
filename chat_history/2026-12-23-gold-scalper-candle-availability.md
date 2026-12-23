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
