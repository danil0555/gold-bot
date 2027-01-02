# Chat #58 — Read-only D1 schema audit hardening (2027-01-02)

## Scope and safety
Continued work on PR #355 without touching production. No Cloudflare credentials were accessed or created. No audit workflow was dispatched. No Worker deployment, D1 mutation/migration, Pages publication, Telegram change, exchange order, or strategy/risk change occurred.

## Source and branch state
- Repository: `danil0555/gold-bot`
- Product branch: `integration/miniapp-clean-main-20261230`
- PR: #355, Draft/open/unmerged, base `main`
- Final product branch / PR head at time of report: `7f9bcc1c0dc38ff407cccffd19f019436e9f69ee`
- Main remains: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`
- PR #355 remains unmerged.

## Work performed
1. Added read-only schema inspection to `.github/workflows/gold-collector-readonly-audit.yml` using SQLite's table-valued `pragma_table_info('gold_forecasts')`; this emits the actual column list for remote D1 without a mutating statement.
2. Strengthened `scripts/test_gold_collector_readonly_audit_workflow.mjs` to require this schema inspection and enforce the expected fixed read-only SQL statement count.
3. Found and fixed a SQLite syntax issue during local validation: `notnull` is a reserved keyword and must be quoted in the projection. Updated query to use `"notnull" AS is_not_null`.
4. Added a static regression assertion to require the quoted column name.

## Commits on product branch after previously validated SHA
- `5ea55b940abc09133347b6174733064f4abb2c29` — audit: inspect forecast history columns read-only
- `968c7229622ce45a3c67c280b718ee033edc13b5` — test: enforce read-only forecast schema inspection
- `19fa438fe03bcad40d6364c7c534cdedd3d295db` — fix: correct read-only D1 schema query
- `f5fed5d952681bd2cb40313f3ac4b3a9048980d5` — test: guard SQLite pragma column quoting
- `7f9bcc1c0dc38ff407cccffd19f019436e9f69ee` — fix: quote SQLite notnull pragma column

Compare from `32f940878fb96236ae46968074bcd846da44506c` to `7f9bcc1c0dc38ff407cccffd19f019436e9f69ee`: ahead 5, behind 0; changed paths are only the audit workflow and its contract test.

## Validation
- Local SQLite check confirmed the unquoted `notnull` projection fails with `near "notnull": syntax error`; quoted `"notnull"` projection executes successfully.
- On exact final head `7f9bcc1c0dc38ff407cccffd19f019436e9f69ee`, checks observed:
  - Worker safety run #53326804172 — SUCCESS.
  - Collector integration run #53326798172 — SUCCESS.
  - GOLD Collector external dependency smoke run #53326804521 — FAILURE: GET `/api/forecasts?limit=1&offset=0` still returns HTTP 503 `forecast_history_unavailable`. The smoke remains GET-only; assertion was not weakened.
  - Python validation run #53326804280 — IN_PROGRESS at report time.
  - Mini App clean integration run #53326804137 — IN_PROGRESS at report time.
- Earlier run set on preceding SHA `19fa438fe03bcad40d6364c7c534cdedd3d295db` had five workflows SUCCESS, including a transiently successful live smoke; this did not reproduce on the latest head. Do not treat it as resolution of the live 503.
- The manual Cloudflare audit workflow itself was not dispatched and has not been validated against the remote account. The static workflow contract tests passing do not prove credentials or remote D1 access.

## Diagnosis status
The API route selects forecast outcome fields introduced by migration `0006_forecast_evaluation_lineage.sql`. Remote schema drift (e.g. 0006 not applied) remains a plausible hypothesis, not a confirmed root cause. The new audit will expose actual columns alongside the migration journal when read-only Cloudflare credentials are available.

## Remaining limitations and one next step
No Cloudflare read-only token/account ID is configured in the GitHub Environment `miniapp-worker-readonly-audit`; no remote migration journal or table schema can be observed yet. Do not apply a migration or modify the Worker to address the 503 without first confirming the remote schema and receiving separate approval for any write.

Next step: after the two in-progress CI runs settle, use the audit workflow from `main` only once the dedicated read-only GitHub Environment credentials are configured and explicitly confirmed; inspect migration journal plus `gold_forecasts` columns, then decide on a separate approved fix.

## Final CI completion update
After the report was first written, both remaining exact-head CI runs completed:
- Python validation #53326804280 — SUCCESS.
- Mini App clean integration #53326804137 — SUCCESS.
The external GET smoke #53326804521 remains the sole failed workflow on this exact head; Worker safety and collector integration are SUCCESS. No retry, assertion weakening, deployment, or live change was made.

## Follow-up: shell-safe schema query correction
- A further review of the workflow found nested double quotes around SQLite's `notnull` identifier inside a shell double-quoted `--command`. The shell would strip those quotes, so the SQL could fail even though the static contract test was green.
- Removed the unnecessary `notnull` projection; the audit now selects only `cid, name, type, dflt_value, pk` from `pragma_table_info('gold_forecasts')`. Updated the contract test to assert this exact shell-safe query.
- Final branch/PR head at this follow-up: `b409814bb493b2b170564770dacff0ea0738da12`; PR #355 remains Draft/open/unmerged; main remains `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Exact-head CI: Worker safety #53327707567 SUCCESS; external GET smoke #53327707589 FAILURE again with `GET /api/forecasts?limit=1&offset=0` → HTTP 503 `forecast_history_unavailable`; Python #53327707657, Mini App #53327707530, and collector integration #53327707504 were still running when checked.
- No Cloudflare audit dispatched; no credentials; no D1/Worker/Pages/Telegram/strategy/trade changes.


## Chat #58 final CI completion and live 503 confirmation — 2027-01-02

- Rechecked exact product head `b409814bb493b2b170564770dacff0ea0738da12` using GitHub Actions runs for the `pull_request` event. All five workflows are now terminal:
  - Worker safety #53327707567 — SUCCESS.
  - GOLD Collector integration #53327707504 — SUCCESS.
  - Python validation #53327707657 — SUCCESS.
  - Mini App clean integration #53327707530 — SUCCESS.
  - GOLD Collector external dependency smoke #53327707589 — FAILURE.
- Inspected failed job #165150806616 logs. Checkout confirms PR #355 synthetic merge SHA `bcb4776d49ac57cbd34eaa47b91c14fdac53eeb3`, merging product head `b409814...` into main `baadab9...`. Health request succeeded; the failing assertion is specifically `GET /api/forecasts?limit=1&offset=0` → HTTP 503 `{"error":"forecast_history_unavailable"}`, expected 200. This is repeatable live evidence, not a local test failure.
- Re-read `miniapp/gold-collector/src/index.js` at the PR branch: the route runs three concurrent D1 reads; the main SELECT requires columns added by migration 0006, and the catch emits bounded `gold_forecast_history_unavailable` error name/message to Worker logs while keeping the public response generic. The audit workflow now reads the D1 migration journal, table list and actual `gold_forecasts` columns via shell-safe `pragma_table_info` SELECT.
- Confirmed PR #355 still Draft/open/unmerged, head `b409814...`, base `main` at `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`. No code changes in this refresh, no audit dispatch, no Cloudflare credentials, no D1 writes/migrations, Worker/Pages deploy, Telegram changes, strategy/risk changes or exchange orders.
- Root cause remains unconfirmed. The remote schema/migration journal and deployed Worker logs cannot be read from the available GitHub connection alone. Do not infer that migration 0006 is missing and do not apply it blindly.
- Next: obtain the dedicated read-only Cloudflare audit access (or an owner-run read-only audit result), then compare deployed Worker/log metadata, D1 migration journal and actual `gold_forecasts` columns before proposing any separate change.
