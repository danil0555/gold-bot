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
