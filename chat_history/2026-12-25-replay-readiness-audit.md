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


## Follow-up — D1 audit #21 and read-only export workflow

- Read-only D1 audit run #21 succeeded: [51733363968](https://github.com/danil0555/gold-bot/actions/runs/51733363968), commit `7e782b66d1d0eac236c8b11407c1b602c92aa0b3`.
- Verified: D1 reports no migrations to apply; Worker API token active and target Worker visible; deployed collector health reports `scheduled-read-only-forecast`, `paper_engine_enabled=false`, Telegram delivery configured; forecast API reachable; Telegram bot identity matches `@ZolotoAnalitiiikBot`.
- D1 inventory at audit time: 2,412 collection runs (1,283 successful); 1,700 M1 candles; 370 M5 candles; 1,283 quote snapshots; 90 forecasts (83 SIGNAL). Post-deploy window: 461 runs, 446 successful, 15 failed.
- Error distribution: 665 legacy `contract_specs_seen` schema failures (latest before the post-deploy window); 103 detailed BingX `100410` K-line rate limits; 53 additional `100410` records; cooldown failures and 11 stale/invalid book-ticker failures. Do not treat this as a strategy-quality or profitability measure.
- Telegram audit: one enabled subscription; 77 outbox rows, all counted as sent by the audit aggregate. No user identifiers exported.
- Static preview build run #368 succeeded and uploaded a `github-pages` artifact; its `publish` job was skipped. No Pages publication occurred.
- Added `miniapp/gold-collector/export-d1-readonly.mjs` and `.github/workflows/gold-collector-d1-export.yml` to create a paginated, SELECT-only research artifact. Telegram subscription/outbox tables are excluded. Export labels last-price candles and latest-only contract metadata as limitations; it does not invent provenance.
- Initial export run #1 failed because the SELECT-only guard was over-escaped. Corrected the guard in commit `7efdacbfd1dd48e9c807a50d7b13a5e2f9cae49d`. Export run #2 is queued at checkpoint: [51733957219](https://github.com/danil0555/gold-bot/actions/runs/51733957219). Do not treat export as complete until this run succeeds and its artifact is inspected.
- Collector validation and static build passed on the first exporter commit. Mini App browser validation was still running at checkpoint. Worker deploy and Pages publish jobs were skipped on both commits.
- No D1 writes, migrations, Worker/Cron deployment, Pages publication, Paper Engine activation, real orders, secret changes, main/FadeHost changes or PR merge.

## Next steps

1. Confirm export run #2 succeeds; inspect artifact row counts and JSON shape, then run offline coverage/gap diagnostics.
2. Keep the replay explicitly PARTIAL/UNVERIFIED where source/capture provenance or historical contract specs are absent.
3. Build/validate additive provenance and contract-spec-history changes on the research branch only. Any remote D1 migration or Worker deployment still requires separate explicit approval.
4. Only after trustworthy chronological data exists, compare incumbent with `gold-m5-volume-challenger-v1` using out-of-sample windows and fee/slippage stress. Do not tune production thresholds or claim profitability from the current sample.


## Export workflow validation correction — 2026-12-25

- Export run #1 [51733865078](https://github.com/danil0555/gold-bot/actions/runs/51733865078) failed on an over-escaped SELECT-only regex. Corrected in commit `7efdacbfd1dd48e9c807a50d7b13a5e2f9cae49d`.
- Export run #2 [51733957219](https://github.com/danil0555/gold-bot/actions/runs/51733957219) successfully queried all six datasets (1,704 M1, 371 M5, 1,287 quotes, 91 forecasts, 2,416 collection runs, one latest contract-spec row) but failed the JSON parse check because the output ended with a literal backslash-n sequence. No artifact was uploaded.
- Corrected the JSON newline in commit `2b14df61092a2e5399e54716fc6486d67cd730e0`. Export run #3 [51734043834](https://github.com/danil0555/gold-bot/actions/runs/51734043834) was in progress at checkpoint; inspect final status and artifact before treating export as complete.
- Mini App validation run #51733851964 passed on exporter commit `f08946d0`. Collector validation run #51733957141 passed on SELECT-guard correction commit `7efdacbfd`. No deployment jobs ran; Worker deploy and Pages publish remain skipped/gated.
