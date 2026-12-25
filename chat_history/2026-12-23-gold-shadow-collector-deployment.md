# 2026-12-23 — GOLD shadow collector deployment continuation

## Authorization and scope
- On 2026-12-23 the user explicitly authorized proceeding with all permissions requested for the isolated GOLD shadow collector deployment.
- Authorization applies to public market-data collection into the separate Cloudflare D1 research database and deployment of the dedicated Worker. It does not authorize real orders, private BingX account/API access, or changes to the main bot, Strategy A/B, leverage/risk controls, FadeHost, production DB, or Mini App Pages publication.
- Do not ask the user to create a new Cloudflare API token again unless all lower-friction options fail and the user is told exactly why.

## Verified GitHub state
- Repository: `danil0555/gold-bot`.
- Main head: `4c580b6aed1fd318dfea48c08c49346bddb591e9`.
- Isolated collector branch head: `df44ba815d14984bdcd532104fb1aea929e94819`.
- Collector Worker: `gold-scalper-shadow-collector`; current Cloudflare dashboard state previously confirmed by user as Ready with a placeholder Hello World deployment.
- Dedicated D1: `gold-scalper-research`, UUID `8f2c116c-6342-4e90-b34f-70d162207d00`.
- Wrangler config file `miniapp/gold-collector/wrangler.toml` declares Worker name, entry point, one-minute Cron, D1 binding `GOLD_RESEARCH_DB`, exact database UUID and migrations directory.
- Collector source `miniapp/gold-collector/src/index.js` collects only public BingX GOLD contract metadata, trading schedule, closed 1m/5m candles and one top-of-book snapshot; no account endpoints or order endpoints.
- Migrations: `0001_init.sql` creates candle/run tables; `0002_quotes.sql` adds quote count and top-of-book table.
- Exact collector validation run #51327814930 passed.
- Last guarded deployment run #51328836011 failed at read-only D1 database access preflight with Cloudflare error 10000. Migration, Worker deployment and health check were skipped. Earlier run #51328152430 failed at the same gate.
- No migration has been confirmed applied; no collector deployment has been confirmed; no minute data has been confirmed in D1.

## Deployment route being pursued
- Avoid reusing the failing GitHub Environment token path.
- Cloudflare Workers Builds supports connecting an existing Worker to GitHub under Worker Settings > Builds, with root directory set to `miniapp/gold-collector`, production branch `feature/gold-scalper-module`, deploy command `npx wrangler deploy`, and watch paths limited to the collector directory.
- Official Cloudflare docs confirm Wrangler config is the source of truth for Worker runtime bindings and Cron Triggers; Workers Builds uses the selected root directory and deploy command. The automatically generated Builds token currently includes Workers Scripts edit but does not include D1 permission. Therefore do not assume it can apply migrations.
- Planned safer order: inspect the dedicated D1 database in Dashboard; execute the exact two SQL migrations through D1 Console while preserving Wrangler's `d1_migrations` bookkeeping records; verify schema and migration records; then connect the existing Worker to GitHub Builds with the isolated branch/root path and deploy. If Builds cannot deploy the D1 binding because its token lacks D1 access, stop and request only the minimum additional permission after identifying the exact failing step.
- Wrangler's migration bookkeeping table schema is `d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)`. Each migration is recorded by its filename after its SQL succeeds. Never manually mark a migration as applied before all its statements succeed.
- Cloudflare D1 Console supports executing multiple SQL statements. Use a preflight query first to inspect whether `d1_migrations` or collector tables already exist; do not assume the database is empty.
- Dashboard navigation can use `https://dash.cloudflare.com/?to=/:account/workers/d1/`; the known account/database URL form is `https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/d1/databases/8f2c116c-6342-4e90-b34f-70d162207d00/metrics`. Verify the page loads before giving any SQL write instructions.
- Worker health endpoint expected after deployment: `https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev/health`. Health alone does not prove D1 writes; verify `collection_runs`, `gold_candles`, and `gold_quotes` in D1 after at least one Cron cycle.

## Next action
- The assistant has no direct Cloudflare dashboard control in this session. Give the user one exact Cloudflare D1 link and a single first action: open the database and confirm that the Console tab is visible. Then guide the preflight query, inspect its result, and only then run migration SQL. Do not claim to have clicked or deployed anything in Cloudflare.


## 2026-12-24 continuation — schema mismatch isolated
- Current feature branch head at start: `43436db308b80cb80143c854def5f53a9f0e6902`.
- User-reported D1 failure: `collection_runs` has no `contract_specs_seen` column; the remote journal had only `0001_init.sql` and `0002_quotes.sql`.
- Source inspection confirmed the collector writes two counters: `contract_specs_seen` and `contract_specs_history_seen`. Migration 0001 creates the table without either; migration 0002 adds only `quotes_seen`.
- Opened PR #335: https://github.com/danil0555/gold-bot/pull/335. It adds migration 0003 for both counters and test assertions. Head SHA `08864f041925bd9aed01274eef7566d4df8fe1c0`.
- Exact-head check run #51525883136 passed dedicated Worker tests. Check run #51525883031 failed in the pre-existing broader collector test at `test.mjs:231` (`history export fails closed when a completed run has no recorded decision timestamp`), unrelated to migration 0003. Check run #51525883029 was still running browser integration at last poll. No merge.
- Current deployment preflight run #51328836011 verified token status active, then direct D1 GET failed with error 10000. Migration, deploy and health checks skipped. No claim of Worker deployment or data collection.
- Official Cloudflare D1 GET API docs specify accepted permissions D1 Metadata Read, D1 Read, D1 Write. User had reported adding D1 Edit in token UI. Confirm permission mapping and account ownership; don't rotate token or repeatedly rerun without new evidence.
- Next: finish PR #335 checks; separately resolve Cloudflare D1 authorization. Once authorized, inspect remote migration journal. If it contains only 0001 and 0002, apply 0003 exactly once and verify both columns before enabling the collector.

- Final poll of PR #335 exact-head checks: dedicated Worker tests #51525883136 passed; broad collector validation #51525883031 failed at existing history-export assertion `test.mjs:231`; Mini App/static integration #51525883029 failed at a Python assertion (line 103); Cloudflare Workers Builds check `8ace3ca6-8296-4ef4-9558-24ce0fa74cb9` failed. No merge and no successful deployment confirmed.
