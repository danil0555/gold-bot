# GOLD SCALPER shadow collector — deployment checklist

**Updated:** 2026-12-24 09:20 Europe/Moscow  
**State:** source validated; Cloudflare deployment blocked on D1 access; alternate Workers Builds route under setup.

## Fixed resources
- Repository: `danil0555/gold-bot`
- Collector branch: `feature/gold-scalper-module`
- Collector branch head at checkpoint: `df44ba815d14984bdcd532104fb1aea929e94819`
- Worker: `gold-scalper-shadow-collector`
- Worker URL: `https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev`
- D1 database: `gold-scalper-research`
- D1 UUID: `8f2c116c-6342-4e90-b34f-70d162207d00`
- Binding: `GOLD_RESEARCH_DB`
- Account ID: `e117f99f700ebcf96c1d1833ac57fe72`

## Completed
- [x] Isolated read-only collector source and tests committed on feature branch.
- [x] Dedicated D1 migrations `0001_init.sql` and `0002_quotes.sql` committed.
- [x] One-minute Cron configured in `wrangler.toml`.
- [x] Collector validation Action #51327814930 passed.
- [x] User explicitly authorized deployment of the isolated collector on 2026-12-23.

## Blocked / not yet completed
- [ ] Apply D1 migrations remotely and verify `d1_migrations` records.
- [ ] Connect existing Worker to GitHub Workers Builds using repository `danil0555/gold-bot`, production branch `feature/gold-scalper-module`, root directory `miniapp/gold-collector`, deploy command `npx wrangler deploy`; set path filters so only collector changes trigger deployment.
- [ ] Confirm deployed `/health` response identifies `gold-scalper-shadow-collector` and `NCCOGOLD2USD-USDT`.
- [ ] Verify first successful Cron run and nonzero rows in `gold_candles` / `gold_quotes`; inspect error rows in `collection_runs` if no data appears.
- [ ] Record deployment version, first successful collection timestamp and sample counts.

## Evidence and failure diagnosis
- Action #51328836011: source validation and credentials presence passed; Cloudflare token was active, but direct GET of the configured D1 database failed with error 10000. Migration, deploy and health-check steps were skipped.
- Action #51328152430: same D1 authorization failure.
- No claim that the collector is running or that data is accumulating.
- Workers Builds auto-generated token permissions currently documented by Cloudflare include Workers Scripts edit but not D1. Do not use it to run migrations; D1 Console is the intended migration path. If Worker deployment itself rejects D1 binding authorization, diagnose exact permission needed before asking the user to edit any token.

## D1 Console migration procedure (execute only after inspecting current schema)
1. Open Cloudflare D1 dashboard: `https://dash.cloudflare.com/?to=/:account/workers/d1/`, then select `gold-scalper-research`.
2. In Console, first inspect existing objects and migration journal:
   ```sql
   SELECT name, type, sql FROM sqlite_master
   WHERE type IN ('table', 'index')
   ORDER BY type, name;
   ```
   If `d1_migrations` exists, inspect it:
   ```sql
   SELECT * FROM d1_migrations ORDER BY id;
   ```
3. Compare the returned journal with exact migration filenames `0001_init.sql` and `0002_quotes.sql`. Do not reapply any already-recorded migration. If schema and journal disagree, stop and reconcile before writing.
4. If the database is genuinely empty, apply the exact SQL from the two repository migration files in order, and record each filename in `d1_migrations` only after that migration's statements succeed. Wrangler's bookkeeping schema is:
   ```sql
   CREATE TABLE IF NOT EXISTS d1_migrations (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT UNIQUE,
     applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
   );
   ```
   Wrangler records migration names as `0001_init.sql` and `0002_quotes.sql`.
5. Verify the table columns, indexes and both migration rows before deployment.

## Safety boundaries
- Public market data only. No private BingX API, account access, orders or real trading.
- Separate research D1 only. No production bot DB/schema, Strategy A/B, leverage/risk, FadeHost, or Pages publication changes.
- One quote snapshot/minute is sparse sampling, not tick data or actual fills.
- Do not infer strategy profitability from collection data.


## 2026-12-24 migration compatibility finding
- The current collector source writes both `collection_runs.contract_specs_seen` and `collection_runs.contract_specs_history_seen` in its success row.
- The deployed D1 migration journal shown by the user contains only `0001_init.sql` and `0002_quotes.sql`; those migrations create `collection_runs` and add only `quotes_seen`. This exactly explains the reported `D1_ERROR: table collection_runs has no column named contract_specs_seen`.
- PR #335 adds migration `0003_collection_run_contract_specs.sql` with both missing NOT NULL counters defaulting to 0 and a regression assertion. PR head: `08864f041925bd9aed01274eef7566d4df8fe1c0`; dedicated Worker test run #51525883136 passed. The broad collector validation job failed on an unrelated existing history-export assertion at test.mjs:231; the Mini App/static integration check also failed at its Python assertion (line 103), and the Workers Builds check failed (build `8ace3ca6-8296-4ef4-9558-24ce0fa74cb9`). The dedicated Worker test passed, but the exact-head PR is not green. Do not merge until all required exact-head checks are green or each failure is corrected/classified with a new fully green exact-head run.
- Do not edit the remote database manually to add these columns and then also apply migration 0003; avoid double application. First inspect `d1_migrations`. If only 0001 and 0002 are recorded, let Wrangler apply 0003 once after D1 API authorization is resolved.
- Deployment remains blocked: run #51328836011 on main SHA `4c580b6aed1fd318dfea48c08c49346bddb591e9` verified the token as active but failed the direct D1 database GET with error 10000; migration/deploy/health steps were skipped. Do not keep retrying unchanged credentials.
- Official Cloudflare Get D1 Database docs state that GET accepts D1 Metadata Read, D1 Read or D1 Write permissions; current API token UI was reported as D1 Edit. The exact mapping/scope and account ownership still need confirmation. See https://developers.cloudflare.com/api/d1/methods/get/ and https://developers.cloudflare.com/d1/cli-commands/.

- The Cloudflare Workers Builds status on PR #335 completed with failure; its dashboard build link is https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/8ace3ca6-8296-4ef4-9558-24ce0fa74cb9. No successful deployment was confirmed.
