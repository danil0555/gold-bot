# GOLD SCALPER — preview integration review

Date: 2026-12-23
Branch: feature/gold-scalper-module



## Preview integration boundary — 2026-12-23
- The feature branch and research/telegram-mini-app contain parallel GOLD implementations with incompatible paper APIs and engine/schema variants: feature uses GET /api/v1/paper/snapshot + runShadowEngine + 0003 schema with paper_engine_runs/contract_specs_history; research uses GET /api/paper/state + runPaperCycle. Do not merge the two branches wholesale or deploy a mixed pair.
- PR #309 was opened for a broad comparison but closed unmerged after GitHub reported 433 commits, 58 changed files and mergeable=false. No code was merged by that PR.
- Treat feature/gold-scalper-module as the canonical isolated GOLD SCALPER implementation for this workstream because it contains the tested shadow-engine, chronological replay, and matching UI/API contract. Keep research branch implementation untouched until a minimal, deliberate integration is prepared.
- Added .github/workflows/gold-scalper-preview-pages.yml: approval-gated static-only publication from the feature branch. It packages the current root Mini App and feature-branch GOLD UI; it deliberately excludes Worker code and collector/D1. It does not publish automatically; default approval is false and an explicit workflow_dispatch boolean or [publish-approved-gold-preview] commit marker is required.
- Live market proxy passed the exact-head Mini App CI smoke test on code SHA 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d (run 51423070911). The scheduled collector and server paper ledger are still not deployed; the preview will show market data/local shadow forecast while server-ledger API remains unavailable until the separate D1 migration and Worker deployment are approved.

## Current exact code validation
- Collector CI: 51423070896 SUCCESS on 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d.
- Mini App CI: 51423070911 SUCCESS on 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d, including Chromium, mobile WebKit, live read-only market proxy smoke test and static/security checks.
- Preview workflow added at cf3e46298ce26bb3f8aadffe5be51d7033663968; validation workflow and docs are being updated on the feature branch.

## Explicit non-actions
- PR #309 was closed without merging; its 433-commit/58-file diff was not safe to merge wholesale.
- No remote D1 migration, Worker deployment, Pages publication, production changes, secret changes or real trading.

## Next
- Verify exact-head CI after preview workflow/docs changes.
- Ask for explicit approval before public Pages publication and before applying migration 0003 + deploying the scheduled isolated collector.
- Continue data completeness audit (candle continuity, quote coverage, contract-spec coverage, source counts).


## Read-only preview approval and holdout coverage hardening — 2026-12-23
- User explicitly requested combining the currently completed GOLD SCALPER functionality into a working demonstration and opening it for observation only, with no trading. This authorizes the static read-only GitHub Pages preview; it does not authorize Worker/D1 deployment, remote migrations, production changes, or real trading.
- Preview remains strictly static: root Mini App plus `miniapp/gold/**` UI/engine/forecast stream. Collector source, Worker source, D1 data and credentials are excluded from the Pages artifact. The public page uses the already deployed read-only market proxy and will be available under `/gold/` after publication.
- The GOLD screen is visibly labeled `РУЧНАЯ ТОРГОВЛЯ`; the engine is local deterministic analysis, and the forecast stream persists locally in browser storage. The separate server paper-ledger API points at a Worker not yet deployed, so server-backed persistent balance/trade history must remain marked unavailable until separate approval.
- Added bidirectional M1 and M5 quote/candle coverage metrics to `holdout-report.js`: reports now quantify both expected candle closes represented by quotes and quote minutes backed by candle closes; each split must meet the configured 90% gates. Tests cover insufficient M1 and M5 coverage.
- Exact-head Collector CI [51425307729](https://github.com/danil0555/gold-bot/actions/runs/51425307729) SUCCESS on `ba5db0d1c30510b7930af3a46a626c25955e49e3`.
- Exact-head Mini App CI [51425307109](https://github.com/danil0555/gold-bot/actions/runs/51425307109) was still running browser dependency installation at documentation time; do not mark it green until complete.
- Earlier Collector CI failure on `1690e63992031ef551e1faa7b2d5ee5e942cd483` was caused by a stale-metadata test fixture that collapsed timestamps to one duplicate value. The fixture was corrected to use a single stale metadata row; subsequent Collector CI passed on `45e0c053164a76188f2473b4e82a9ac431e6e2bc`, before the additional bidirectional coverage checks.
- Next: wait for Mini App CI on `ba5db0d1`; if green, publish the static-only preview using the explicit `[publish-approved-gold-preview]` commit marker. Then continue dataset source completeness and longer holdout statistical-power review. Do not deploy the shadow collector or apply D1 migration 0003.


## User-authorized static preview publication
- User explicitly requested a working demonstration and confirmed it is for observation only, not trading. The static-only Pages publication is therefore authorized.
- Publication commit is deliberately marked `[publish-approved-gold-preview]`; the workflow still requires its live read-only contract and M1 feed smoke checks to pass before uploading the static artifact.
- The artifact contains only `miniapp/index.html`, `styles.css`, `app.js`, the required static research JSON and `miniapp/gold/{index.html,gold.css,gold.js,engine.js,forecast-stream.js}`. It excludes the collector and Worker, and does not apply D1 migrations.
- The GOLD UI now explicitly marks the server paper ledger `НЕ РАЗВЁРНУТ`, labels the 100 USDT as a planned deposit, and explains that only public market data and local analysis are currently available. This avoids repeated requests to a not-yet-deployed Worker and prevents the planned deposit from appearing as an active server balance.
- Mini App CI on `f945837b00c52c32386132a58594a85df33bfab1` was still running browser dependency installation when this publication trigger was prepared. Previous full Chromium/WebKit and live proxy validation passed on `4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d`; the current publication workflow independently rechecks the live contract and M1 feed.

- Static preview build job [51426008371](https://github.com/danil0555/gold-bot/actions/runs/51426008371) SUCCESS on `b845b9ffee999f0fb27e3d6e656aeb7a43a99245`: verified live contract identity/status/full execution metadata, live M1 history freshness/length, checked that the pinned root shell links to `/gold/`, assembled the shell plus isolated GOLD module, excluded Worker/collector, and uploaded the Pages artifact. Publish was correctly skipped because this validation commit did not carry the approval marker.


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


## Static-only Pages publication completed — 2026-12-23
- Canonical workflow `.github/workflows/gold-scalper-static-pages.yml` was triggered by the user-authorized `[publish-approved-gold-preview]` commit.
- Deployment commit: `2a9064117666f4dd3b4ac0557c32e238e0f45fd0`.
- Exact GitHub Actions run [51428776735](https://github.com/danil0555/gold-bot/actions/runs/51428776735) completed with both `build` and `publish` jobs SUCCESS. The deploy-pages log confirms: artifact ID `17702594805`, Pages build version `2a9064117666f4dd3b4ac0557c32e238e0f45fd0`, “Reported success!”, and evaluated environment URL `https://danil0555.github.io/gold-bot/`.
- User-facing GOLD route: `https://danil0555.github.io/gold-bot/gold/`.
- The published artifact is static-only: current Mini App shell plus GOLD SCALPER UI. It calls the existing public read-only market proxy for live market data; it does not contain the collector or Worker runtime.
- The combined Mini App/Worker publication workflow skipped both `deploy_worker` and `publish`; the dedicated collector deployment workflow was also skipped. No D1 migration/export, Worker deployment, secret change, private account API, or exchange order occurred.
- The UI is explicitly observation-only. The server paper ledger is not deployed; 100 USDT is a planned deposit, not an active balance. Local forecast history stays in the browser.
- Continue normalized source reconciliation and per-collection-run counts, persistence-time-aware M1/M5 coverage, contract metadata completeness, and holdout statistical-power review. Do not enable the server ledger or collector without separate approval.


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
