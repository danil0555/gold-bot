# GOLD SCALPER — replay end-of-window censoring audit

Date: 2026-12-23
Branch: `feature/gold-scalper-module`

## Finding
The replay can finish with an active pending entry or an open virtual position. Those trades are not closed and therefore do not contribute to realized balance or closed-trade performance. The prior output exposed only a combined `openAtEnd` count, which did not distinguish pending from filled positions or clearly state the realized-only accounting basis.

## Changes
- `src/historical-replay.js` now exposes `pendingEntriesAtEnd`, `openPositionsAtEnd`, and `unresolvedTradesAtEnd`, while preserving the prior `openAtEnd` field for compatibility.
- Performance now labels `balanceBasis: realized_closed_trades_only` and sets `unrealizedPnlAtWindowEndUsdt: null`; no unrealized PnL is fabricated.
- Replay limitations explicitly disclose right-censored unresolved trades.
- `src/holdout-report.js` carries a per-window `endOfWindow` object into both development and holdout summaries, including pending/open/unresolved counts and a `rightCensored` flag.
- `test-historical-replay.mjs` verifies pending-entry and open-position end states independently.

## Commits and validation
- Replay implementation: `c2861ad5f944ee1fea27ca21f3ae19f2bed21d3a`.
- Holdout report implementation: `97a1de2279b2fd99f0ddd2a9238d7311ad9b2241`.
- Regression tests / code head: `06ce23643a2df4bbc2c65c428aa89a663881d2db`.
- Collector CI [51421748449](https://github.com/danil0555/gold-bot/actions/runs/51421748449): SUCCESS on exact code head; source checks, holdout/replay tests, D1/schema checks and deployment safety passed.
- Mini App CI [51421748348](https://github.com/danil0555/gold-bot/actions/runs/51421748348): pending at Chromium/WebKit installation when this note was written.

## Earlier checksum test supplied by user
Commit `5b75893e950a3d8da9516e1e9c3c49ffa0da63a4` was confirmed independently: Collector CI [51417555684](https://github.com/danil0555/gold-bot/actions/runs/51417555684) and Mini App CI [51417555668](https://github.com/danil0555/gold-bot/actions/runs/51417555668) both SUCCESS. The deployment workflow was skipped by the approval gate.

## Safety
No remote D1 migration/export, Worker deployment, Pages publication, secret changes, production bot changes or real orders.

## Next
Complete exact-head Mini App validation. Continue offline export/replay audit; do not perform remote D1 migration or data export without separate explicit approval.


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
