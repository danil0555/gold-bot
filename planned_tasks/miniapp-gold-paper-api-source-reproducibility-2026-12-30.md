# GOLD Paper API source reproducibility audit

**Status:** In progress — external service responds, but clean-branch source reproducibility is incomplete.  
**Created:** 2026-12-30  
**Scope:** source recovery, read-only verification and documentation only. No D1 migrations, Worker deployment, Telegram subscription changes or FadeHost actions are authorized by this plan.

## Verified facts

- `miniapp/gold/index.html` configures `gold-paper-api` to `https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev`.
- `miniapp/gold/gold.js` uses this service for:
  - `GET /api/forecasts?limit=...&offset=...`;
  - `POST /api/entry-check`;
  - `POST /api/telegram/subscribe` and `POST /api/telegram/unsubscribe` for opt-in alerts.
- The service source on `research/telegram-mini-app` includes `miniapp/gold-collector/src/index.js`, supporting modules, D1 migrations `0001`–`0007`, tests and Wrangler configuration.
- Main's `miniapp/gold-collector/` directory is only a partial archive of audit notes and selected scripts/tests. It does not contain the deployable Worker source, full module set, migrations or Wrangler config.
- The clean integration branch intentionally did not import the research branch's Collector service or deployment workflows.
- GET-only live smoke [#52648351112](https://github.com/danil0555/gold-bot/actions/runs/52648351112) passed on `d11cf68287bbb37c099943d548dd982e64bbfb7a`:
  - `/health`: `gold-scalper-shadow-collector`, mode `scheduled-read-only-forecast`;
  - `paper_engine_enabled=false`;
  - `/api/forecasts?limit=1&offset=0`: 311 total rows, one first-page row returned;
  - health reported `telegram_delivery_configured=true`. This means a token is configured in the service, not that any user is subscribed or that a message was actually delivered.
- The smoke used GET only. No D1 writes, POST requests, Telegram subscription changes or paper execution occurred.
- This confirms that the external service and forecast read endpoint responded at the test time. It does not prove the active Worker version, complete D1 integrity, scheduled Cron continuity, actual Telegram delivery, or that the deployed service matches the research branch source.
- Historical `DEPLOYMENT_NOTE_2026-12-23.md` records unresolved D1 access and a Worker Builds branch mismatch; later research README reports migrations `0001`–`0007` applied and later audits. Treat both as historical evidence until current provider state is re-verified.

## Why this remains open

The Mini App can display forecast history while the external Worker is alive, but the clean integration branch cannot reproduce or safely maintain that service from its own source tree. The configured URL is not a substitute for source provenance, migration history or deployment ownership.

## Next steps

1. Re-read current research-branch Collector README, `src/index.js`, imported modules, tests, migration files and deployment workflow. Record exact source HEAD and identify every runtime dependency.
2. Compare the source with the historical D1 migration/deployment records. Do not apply migrations or query/write private tables.
3. Import only the deployable source, tests and migrations into the clean integration branch, preserving existing audit files. Do not import an automatic/manual production deploy workflow.
4. Replace production `wrangler.toml` values with a clearly named example/template containing a placeholder D1 database ID and explicit deployment warning; do not copy live binding identifiers or credentials into the clean branch unless their inclusion is necessary and approved.
5. Keep `GOLD_PAPER_ENGINE_ENABLED=false` in all checked-in examples. Keep Telegram alert delivery separate and opt-in; do not enable subscriptions or invoke POST routes during smoke tests.
6. Add deterministic tests for API response schema and fail-closed states. Keep the existing GET-only external smoke separate from unit tests.
7. Verify only read-only `/health` and `/api/forecasts` after any approved external release. Do not claim Telegram delivery without a real, user-approved delivery check.

## Explicitly out of scope without separate approval

- Cloudflare Worker deploy or rollback.
- D1 migration, write, export or mutation.
- Changing D1 bindings or production environment variables.
- Enabling `GOLD_PAPER_ENGINE_ENABLED`.
- Enabling Telegram delivery, subscribing/unsubscribing a user, or sending test alerts.
- FadeHost, main bot, production SQLite, strategy, risk, account or order changes.

## Completion criteria

- Clean branch contains complete, reviewed Collector source and migrations with provenance.
- No deployment workflow can publish the Collector from this branch without a separately approved release path.
- Unit/contract tests pass on exact HEAD.
- Read-only external health/forecast smoke is green or a clearly documented provider-side blocker exists.
- Paper Engine remains disabled and no Telegram delivery state is changed.
