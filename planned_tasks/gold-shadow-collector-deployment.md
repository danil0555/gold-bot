# GOLD SCALPER shadow collector — deployment checklist

**Updated:** 2026-12-23  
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
