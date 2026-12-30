# GOLD SCALPER shadow collector — clean integration source

## Purpose and safety boundary

This is an isolated Cloudflare Worker for collecting public BingX market data, producing research forecasts and optionally delivering Telegram notifications to users who explicitly subscribe. It uses the dedicated D1 database `gold-scalper-research`, not the main bot's SQLite database. It does not use private BingX account endpoints and does not submit, amend or cancel exchange orders.

**This branch contains source and tests only. It has not been deployed.** No D1 migrations were applied by this integration work, no Cloudflare Worker settings were changed, and no Telegram alert subscription was enabled.

## Provenance

Runtime source, migrations and focused regression tests were selectively imported from `research/telegram-mini-app` at reviewed checkpoint `7d4c1215328b377046b564d6ec2416e337290e86` on 2026-12-30. The pre-existing main-branch research/audit files and test fixtures were preserved. Two stale main-branch test files that referenced an absent older collector implementation were copied into `archive/`; the current Worker test suite now occupies the canonical test filenames.

## Runtime

- Worker: `gold-scalper-shadow-collector`
- Entry: `src/index.js`
- D1 binding: `GOLD_RESEARCH_DB`
- Database: `gold-scalper-research`
- Contract: `NCCOGOLD2USD-USDT`
- Cron: one scheduled cycle per minute
- Paper engine: default `GOLD_PAPER_ENGINE_ENABLED=false`
- Telegram delivery secret: `GOLD_TELEGRAM_BOT_TOKEN` (must be configured as a Worker secret; never commit it)

Forecast generation, Telegram notification delivery and the optional virtual paper engine are separate. The optional paper engine remains disabled by default. Telegram alerts require explicit per-user opt-in, server-side Telegram WebApp HMAC/freshness validation and successful outbox delivery.

## Mini App API contract

The GOLD page configures:
- `gold-api` — public market Worker, used for `/api/v1/gold/*`.
- `gold-paper-api` — this collector Worker, used for:
  - `GET /api/forecasts`
  - `POST /api/entry-check`
  - `POST /api/telegram/subscribe`
  - `POST /api/telegram/unsubscribe`

The collector Worker implements these routes. `POST /api/entry-check` is available only inside Telegram: it requires a fresh signed `initData` payload. Two Cloudflare Rate Limiting bindings cap each Telegram user at 1 check per 10 seconds and the shared per-location allowance at 3 checks per 10 seconds. Cloudflare's binding counters are approximate and local to each Cloudflare location; they are an abuse/availability guard, not a strict global quota. Missing auth secret or limiter bindings fail closed. HTTP 429 responses include `Retry-After: 10`. Tests cover invalid/missing auth and both per-user and shared capacity rejection before any BingX requests. The contract regression test checks client route usage, server route handlers, methods, auth, limiter bindings and the default-off paper-engine flag.

## D1 schema

Migrations `0001_init.sql` through `0007_order_book_depth_history.sql` are checked in. They define market candles, collection runs, quote snapshots, contract metadata, forecast and Telegram subscription/outbox records, capture provenance, forecast evaluation lineage and depth history.

A README on the source branch recorded remote migrations 0001–0007 as applied by 2026-12-26. That is historical repository evidence, not a live check performed in this clean integration. Before any future migration or deployment, inspect the current remote migration journal and schema; never reapply migrations based on this note.

## Validation

The separate workflow `.github/workflows/miniapp-gold-collector-validation.yml` runs syntax, Worker, forecast, Telegram authentication/outbox, schema, provenance and client/server route-contract tests. It has read-only GitHub permissions and no Cloudflare credentials or deploy steps.

Useful local commands:
```sh
node miniapp/gold-collector/test.mjs
node miniapp/gold-collector/test-paper-cycle.mjs
node miniapp/gold-collector/test-forecast-only-cycle.mjs
node miniapp/gold-collector/test-forecast-outcomes.mjs
node --test miniapp/gold-collector/test/telegram-alerts.test.js
node --experimental-sqlite miniapp/gold-collector/test-paper-store.mjs
python3 miniapp/gold-collector/test-paper-schema.py
python3 miniapp/gold-collector/test-capture-provenance.py
node miniapp/gold-collector/test-miniapp-api-contract.mjs
```

Passing these tests does not prove a deployed Worker, current D1 schema, healthy Cron, Telegram delivery, forecast quality or profitability.

## Deployment gate

The existing main-branch `.github/workflows/gold-collector-deploy.yml` historically checks out `feature/gold-scalper-module`, not this clean integration branch. Do not trigger it as part of this integration. Before a future deployment, review and align the deployment workflow with this exact source SHA, verify the Cloudflare token/secret permissions and remote D1 state, keep the paper engine disabled, and obtain separate explicit approval. The old feature branch has a different migration sequence (`0003_paper_ledger`, `0004_history_export_indexes`, `0005_collection_decision_time`) from this source (`0003_contract_specs`, `0004_telegram_alerts`, `0005_capture_provenance`, `0006`/`0007` lineage/depth). It also lacks the current Mini App's `/api/forecasts`, `/api/entry-check` and Telegram subscription routes. Dispatching the old workflow could deploy incompatible code and apply the wrong migration chain. See `planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md`.
