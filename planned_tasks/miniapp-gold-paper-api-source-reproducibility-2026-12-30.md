# GOLD Paper API source reproducibility audit

**Status:** Source imported and automated validation passed; provider-state verification and release ownership remain open.  
**Last updated:** 2026-12-30  
**Scope:** source recovery, read-only verification and documentation only. No D1 migrations, Worker deployment, Telegram subscription changes or FadeHost actions are authorized by this plan.

## Verified facts

- miniapp/gold/index.html configures gold-paper-api to https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev.
- miniapp/gold/gold.js uses this service for GET /api/forecasts, POST /api/entry-check, and POST Telegram subscribe/unsubscribe routes.
- Main's original miniapp/gold-collector subtree was a partial archive of audit notes and selected scripts/tests.
- The clean integration branch subsequently imported the deployable Collector runtime, supporting modules, D1 migrations 0001–0007, Wrangler config, canonical tests and Mini App route/method contract tests from the reviewed research checkpoint 7d4c1215328b377046b564d6ec2416e337290e86.
- The original main-branch orphaned collector tests were preserved under miniapp/gold-collector/archive/; canonical tests now match the imported runtime.
- Dedicated PR validation #52649166409 and push validation #52649163487 both passed SUCCESS on exact SHA fe9f048101206465cfbe75a5b862d19d5803e18e. It passed Worker syntax, route/API contract, provenance/capture, forecast-only and paper-cycle tests, TP/SL outcome, execution/manual-entry freshness, Telegram WebApp signed-initData/outbox (13/13), D1 paper-store/schema/capture provenance, migrations and default-off safety assertions.
- Optional paper-ledger schema fixture optional-paper-ledger/0001_paper_ledger.sql was imported because the local paper-store test reads it. It is outside the active Wrangler migrations directory; it has not been applied to remote D1.
- Targeted market Worker safety #52649166509 SUCCESS on the same SHA; confirms the market Worker's protected personal-origin variable remains absent.
- Live Collector GET-only smoke #52649166545 SUCCESS on the same SHA: 311 forecasts, Paper Engine disabled, Telegram delivery secret configured. No POST or D1 write. The overall run #52648351112 remains cancelled, although its GET smoke step itself succeeded.
- GOLD_PAPER_ENGINE_ENABLED=false remains in the checked-in Collector config. Telegram bot token is not checked in; it is expected as a Worker secret. No deploy workflow or D1 mutation step was imported.
- GET-only live smoke #52648351112 passed on d11cf68287bbb37c099943d548dd982e64bbfb7a. /health returned gold-scalper-shadow-collector in scheduled-read-only-forecast mode; paper_engine_enabled=false; /api/forecasts?limit=1&offset=0 returned 311 total rows and one first-page row.
- Health reported telegram_delivery_configured=true. This means a token is configured in the service, not that any user is subscribed or that a message was actually delivered.
- The live smoke used GET only. No D1 writes, POST requests, Telegram subscription changes or paper execution occurred.
- This confirms that the external service and forecast read endpoint responded at the test time. It does not prove the active Worker version, complete D1 integrity, scheduled Cron continuity, actual Telegram delivery, or that the deployed service matches this branch's source.
- Historical DEPLOYMENT_NOTE_2026-12-23.md records unresolved D1 access and a Worker Builds branch mismatch; later research README reports migrations 0001–0007 applied. Treat both as historical evidence until current provider state is re-verified.

## Why this remains open

Source and tests are now present in the clean integration branch and the isolated Collector test workflow passes. Operational provenance is still incomplete: the active Worker version, remote D1 migration history, Cron schedule continuity, deployment ownership and real Telegram delivery have not been independently verified. A configured URL and a green local/CI test do not prove these provider-side states.

## Next steps

1. Preserve the imported Collector source and tests; do not merge the divergent research branch.
2. Review the imported Wrangler config and D1 binding identifier as source metadata. Do not run wrangler deploy, wrangler d1 migrations apply, remote SQL, D1 writes or Cron changes.
3. If provider-state verification becomes necessary, use a read-only Cloudflare account/API inspection only after the user authorizes the required account connection and scope. Verify active Worker version, D1 binding identity, applied migration history and Cron schedule without mutation.
4. Keep GOLD_PAPER_ENGINE_ENABLED=false. Do not add a Worker token to source or expose it in logs.
5. Keep Telegram alert delivery opt-in. Do not call POST routes, subscribe/unsubscribe users or send test alerts without separate user approval.
6. Keep the GET-only /health and /api/forecasts smoke separate from unit tests. Do not claim actual Telegram delivery without a real, user-approved delivery check.

## Explicitly out of scope without separate approval

- Cloudflare Worker deploy or rollback.
- D1 migration, write, export or mutation.
- Changing D1 bindings, secrets or production environment variables.
- Enabling GOLD_PAPER_ENGINE_ENABLED.
- Enabling Telegram delivery, subscribing/unsubscribing a user, or sending test alerts.
- FadeHost, main bot, production SQLite, strategy, risk, account or order changes.

## Completion criteria

- Collector runtime, tests and D1 migrations are present in the clean branch with source provenance.
- Exact-head Collector validation is green (achieved on fe9f048...).
- No deployment workflow can publish the Collector from this branch without a separately approved release path.
- Read-only external health/forecast smoke is green or a clearly documented provider-side blocker exists.
- Remote D1 migration/version and Cron state are verified read-only if account access is approved.
- Paper Engine remains disabled and no Telegram delivery state is changed.
