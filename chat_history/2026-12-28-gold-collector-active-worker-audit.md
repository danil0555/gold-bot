# 2026-12-28 — GOLD Collector active Worker mismatch and forecast-history diagnosis

## Executive result

The Mini App's `Серверная история: not_found` is caused by the active Cloudflare Worker running an older/different implementation, not by a missing D1 database or missing D1 binding.

The active Worker deployment serves version **238**, ID `c5317d91-b069-4398-8965-f49aff286cab`, at 100% traffic. Its bindings include:
- `GOLD_RESEARCH_DB` → D1 database `8f2c116c-6342-4e90-b34f-70d162207d00`
- `GOLD_PAPER_ENGINE_ENABLED` → plain-text value `false`
- `GOLD_TELEGRAM_BOT_TOKEN` → secret binding (value never logged)

The active version's public GET routes are `/health`, `/api/v1/history/export`, and `/api/v1/paper/snapshot`. It does **not** implement `GET /api/forecasts`; the live endpoint returns HTTP 404. The current isolated research-branch source `miniapp/gold-collector/src/index.js` (blob SHA `c2f87f1a817754214613925421d43aee10a2e1c0`) does implement `GET /api/forecasts` and reports mode `scheduled-read-only-forecast`. The active version reports `scheduled-shadow-paper-only`.

## D1 and scheduled collection findings (audit #52310797414)

Read-only audit completed successfully:
- Remote D1 migration list: `No migrations to apply!`
- D1 tables exist; foreign-key check returned no violations.
- Market data are fresh at the audit time (2026-12-28 ~14:04 UTC):
  - M1 candles: 5,556 rows; latest open time 14:01 UTC.
  - M5 candles: 1,198 rows; latest open time 13:55 UTC.
  - Quotes: 5,049 rows; latest collection time 14:02:48 UTC.
- Collection runs: 7,236 total; 5,049 successful. Since the checked deployment baseline: 1,643 runs, 1,022 successful and 621 errors. Historical errors include schema/source mismatch and BingX rate limits; do not attribute every failure to one cause.
- Forecasts: 279 total; latest forecast creation time 2026-12-27 13:40 UTC. No new forecast rows were created on 2026-12-28 through the audit time, despite fresh market data and ongoing collection.
- Outcome distribution for SIGNAL rows: 52 TP_HIT, 71 SL_HIT, 35 EXPIRED, 86 AMBIGUOUS, 1 PENDING. These are heuristic candle-based outcomes, not verified fills or net-profit evidence.
- `gold_capture_provenance` latest timestamp is older than the fresh candle/quote tables; treat provenance freshness as a separate gap, not as the market-data freshness indicator.
- Telegram: one subscription row, `enabled=0`; historical outbox has 150 rows marked SENT, latest timestamp 2026-12-25 12:40 UTC. The token identity check only proves the configured token belongs to `@ZolotoAnalitiiikBot`; no current subscription was activated.
- Every D1 query in this audit reported `rows_written: 0`.

## Exact active Worker code and safety

Read-only Cloudflare API inspection identified the active version's bundled module and bindings. The active source contains Paper Engine code, but the binding is exactly `GOLD_PAPER_ENGINE_ENABLED=false`; the scheduled handler gates `runShadowEngine` behind that flag. Therefore Paper Engine is disabled in the active version. Do not infer activation merely from the presence of its code.

The active Worker lacks the forecast-history route and does not run the current forecast-only cycle. This explains both the HTTP 404 and the absence of new `gold_forecasts` rows while market collection continues.

## Audit runs and commits

- `e092ec585745f72b5b3e3b77e7e901ce034c8ea3`: add read-only active deployment metadata inspection.
- `7582b63981b239fb1c76b43373ca4bfe6eb9598b`: inspect active Worker version modules and bindings.
- Run **#52310797414** — full read-only D1 + Worker audit, SUCCESS.
- `8b4ccb44592ecb0d1dc1eb0abd66fcdbfdff5762`: extend D1 audit to print only the non-secret Paper Engine safety flag and route/scheduler gates.
- Run **#52318156235** — stopped at the first D1 command because Cloudflare returned error 7500: the account exceeded the D1 free-tier daily row-read limit. This was a quota failure, not a credential failure. Do not run further D1 queries until the quota resets at midnight UTC.
- `066a51d2f70d8369dd131728ee6936eba3550939`: add a separate Cloudflare-GET-only active Worker config audit that does not query D1.
- Run **#52318265643** — SUCCESS. It confirmed Paper Engine flag `false`, the D1 binding/database ID, active route list and live `/api/forecasts` HTTP 404.
- Static preview run **#52318265332** — build SUCCESS; publish SKIPPED.
- Collector deploy run **#52318265336** — SKIPPED.
- Mini App/SCALPER publish run **#52318265631** — SKIPPED.

## Scope and safety

Only two audit workflow files were changed on `research/telegram-mini-app`:
- `.github/workflows/gold-collector-d1-audit.yml`
- `.github/workflows/gold-collector-worker-config-audit.yml`

No Worker deployment, D1 migration/write, Telegram activation, Paper Engine activation, real exchange order, `main.py`, main branch, FadeHost runtime, or production DB/schema change occurred. The D1 audit exhausted the free-tier daily row-read allowance; avoid additional D1 reads until reset.

## Next step

The technical fix is to deploy the current isolated forecast-only Collector source to the existing `gold-scalper-shadow-collector` Worker, preserving `GOLD_PAPER_ENGINE_ENABLED=false`, with no migrations and no Telegram activation. This is a production Worker deployment and remains blocked pending explicit approval. Before deployment, re-run the required read-only schema/FK preflight after the D1 daily quota resets; do not bypass the deployment workflow's safety gate.


## Follow-up after the audit

- Rechecked GitHub Actions after the report was indexed. Latest history/index commit `60659339dbe5180c7743d5d569a2cf993bb2bb3e` triggered static preview build #52318466164 (SUCCESS; publish SKIPPED), Collector deploy #52318466125 (SKIPPED), and Mini App/GOLD publication #52318466481 (SKIPPED). No production action occurred.
- Reviewed the current deployment workflow. It requires a separately approved deployment dispatch or explicit `[deploy-approved-gold-collector]` marker, runs collector regression tests, checks remote schema and FK integrity, then deploys. It expects the post-deploy health payload to report `scheduled-read-only-forecast`, `paper_engine_enabled=false`, and the dedicated D1 target.
- The current D1 audit workflow is unusually expensive: it runs many independent remote SELECT statements, including full-table aggregates and repeated timeline/outcome queries. Do not rerun this full audit after quota reset. A minimal deployment preflight should check only the exact required schema sentinel and FK check, then stop; no extra historical scans.
- Cloudflare's current documentation confirms Free-tier D1 row-read/write limits reset at 00:00 UTC and queries fail until reset once a daily limit is reached. See https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/ and https://developers.cloudflare.com/d1/platform/pricing/.
- User's latest message was “Продолжай”; it does not explicitly authorize a production Worker deployment. Do not infer approval. Wait for a clear separate approval before any deployment.
