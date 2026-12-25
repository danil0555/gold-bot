# GOLD SCALPER replay readiness audit — 2026-12-25

## Scope

Read-only review of the GOLD research schema, deployed collector persistence path, offline replay harness, challenger and integrated validation. Objective: determine whether the accumulated D1 observations can support an honest incumbent-vs-challenger historical comparison.

## Confirmed

- Integrated Mini App/offline challenger validation run #51679521254 completed SUCCESS on SHA `83d0ec1b1fbfff4f74d73153f1c2860a1654c5cd`.
- Repository migrations 0001–0004 define `gold_candles`, `gold_quotes`, `collection_runs`, latest-value `contract_specs`, `gold_forecasts`, Telegram subscriptions and outbox.
- Active `collect()` persists M1/M5 swap K-lines, public `bookTicker` snapshots and contract metadata.
- Contract metadata is upserted by symbol on each collection cycle. It is not a historical timeline.
- Market-data rows do not carry endpoint, collector version, capture ID or a foreign key to `collection_runs`.
- Active collection does not persist mark-price candles. Mark-price parsing helpers in `src/index.js` are not called from the current `collect()` persistence path; stored `gold_candles` are last-price K-lines.
- Quotes are sampled top-of-book observations, not ticks or exchange-confirmed fills.
- Replay requires contract metadata timestamped no later than each decision boundary. A single latest metadata row cannot be copied backward across the historical dataset without an explicit assumption that would weaken the evidence.

## Documentation correction

Updated `miniapp/gold-collector/READ_ONLY_EXPORT.md` to remove obsolete claims that only migrations 0001/0002 were applied and the collector was not deployed. The corrected guide documents the current tables, safe SELECT-only exports, price-basis and provenance limits, and why the current schema is not yet suitable for a defensible multi-day execution replay.

Commit: `4c89ec8a25f2e18ede7ff5f85cdf92d725ebfbf8`.

## Decision

Do not run the historical replay as a profitability test against the current data shape. Do not invent capture IDs, endpoint metadata, historical contract specs or mark-price history. The data can support read-only inventory, continuity/coverage and forecast-frequency diagnostics, but not a fully defensible multi-day execution replay.

## Next work

1. Design an append-only contract-spec history table and capture-provenance records.
2. Design a read-only D1 export workflow that produces a versioned artifact without printing secrets or writing to D1.
3. Extend the replay report to distinguish verified evidence from explicitly unresolved assumptions.
4. Only after design review, request separate approval for any D1 migration or Worker deployment.

## Safety

No D1 reads or writes were executed by this audit. No migrations, Worker/Cron deploys, Pages publication, FadeHost/main changes, secret changes, Paper Engine activation, real exchange orders or PR merge occurred. `GOLD_PAPER_ENGINE_ENABLED=false` and real trading remains disabled.


## Provenance design proposal

Added `miniapp/gold-collector/REPLAY_PROVENANCE_DESIGN.md` in commit `df58f46aa0035a93e33852685dbf2b64d981dd4a`. The proposal defines append-only contract-spec history and capture lineage mapping tables, collector changes, replay fixture v2, and validation requirements. This is documentation only; no migration or Worker deployment was performed.
