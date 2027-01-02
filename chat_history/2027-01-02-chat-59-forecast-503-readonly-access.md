# 2027-01-02 — чат №59: GOLD Collector 503, точная граница диагностики

## Подтверждённое состояние

- Product repo: `danil0555/gold-bot`.
- Product branch: `integration/miniapp-clean-main-20261230`.
- PR #355: Draft/open/unmerged; head `b409814bb493b2b170564770dacff0ea0738da12`; base `main`.
- Main: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`, не менялся.
- Exact-head CI:
  - Worker safety #53327707567 SUCCESS.
  - Collector integration #53327707504 SUCCESS.
  - Python validation #53327707657 SUCCESS.
  - Mini App clean integration #53327707530 SUCCESS.
  - External GET smoke #53327707589 FAILURE.
- Failed job #165150806616: health GET passed; `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`.
- Product source `miniapp/gold-collector/src/index.js`, blob `8d0bac869bd70ab2e6574453eb091689a769c2bd`: `/api/forecasts` starts three D1 reads in `Promise.all`; list and grouped outcome queries require `outcome_status`, list query also requires `outcome_at`, `outcome_price`, `outcome_candle_open_time`, `outcome_reason`. Catch logs bounded `gold_forecast_history_unavailable` name/message and returns generic 503.
- Read-only audit workflow `.github/workflows/gold-collector-readonly-audit.yml`, blob `c10a3a185f373097480661313c5f2b07780892f1`, has fixed SELECT-only inspection of migration journal, table names and actual `gold_forecasts` columns through shell-safe `pragma_table_info` query. Contract test `scripts/test_gold_collector_readonly_audit_workflow.mjs`, blob `053888b4490932462e5ce51d338d3244cfa65274`, enforces manual dispatch, main-only, explicit confirmation, dedicated environment, fixed SELECT statements and no mutation/deploy commands.
- Important correction: although the audit job is named as inspecting Worker and D1, current workflow only reads Worker deployment/schedule metadata and D1 schema/migration metadata; it does not yet collect Worker tail logs. The endpoint catch already writes a diagnostic event, but that event has not been read.

## Permission research (official Cloudflare docs, checked 2027-01-02)

- D1 direct remote queries require a D1 permission; Cloudflare distinguishes D1 Read from D1 Edit. The workflow must use D1 Read only, never D1 Edit. Official D1 release notes confirm D1 Edit is required for writes: https://developers.cloudflare.com/d1/platform/release-notes/
- Worker deployment/schedule metadata GET endpoints accept Workers Metadata Read-Only / Workers Scripts Read; Workers Metadata Read-Only is the appropriate least-privilege scope for metadata. Official role matrix: https://developers.cloudflare.com/workers/authorization/
- Worker tail access is separately described as requiring Workers Metadata Read-Only; this can be added only if/when a bounded log-reading step is implemented. No tail/log access was attempted.
- Do not reuse the existing preview diagnostic token because recorded scopes include edit permissions (Builds Configuration Edit and Workers Scripts Edit). Do not use any deployment token.
- Official token creation guide: https://developers.cloudflare.com/fundamentals/api/get-started/create-token/
- No Cloudflare token was created, viewed, transmitted or stored; no GitHub environment secret was changed; audit workflow was not dispatched.

## Safety and scope

- No product source changes in Chat #59.
- No main merge, PR update, production publish, Pages/Worker deploy, D1 write/migration, Telegram/secret/bot runtime change, strategy/risk change, or exchange order.
- Remote D1 schema, migration journal and Worker error logs remain unobserved. Missing migration 0006 remains a hypothesis only; do not apply it blindly.
- No Cloudflare connector/tool is available in this session.

## Next single step

When user is ready, create one dedicated short-lived Cloudflare token scoped to the GOLD account with **Account → D1 → Read** and **Workers → Metadata Read-Only** only; do not add Edit/Write permissions. Then place it and the account ID only into the already dedicated GitHub Environment `miniapp-worker-readonly-audit` secrets `CLOUDFLARE_READONLY_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. User should never paste the token into chat. After the secrets exist and user explicitly approves dispatch, run the manual audit from `main` with exact source SHA `b409814bb493b2b170564770dacff0ea0738da12` and confirmation checkbox enabled. Review output before proposing any mutation or deployment.


## Follow-up: audit token verification endpoint corrected

- Review of current Cloudflare token documentation found a mismatch in the manual audit itself: it called `/accounts/{account_id}/tokens/verify`, which is the verification endpoint for **Account API tokens**. A token created through the normal Profile → API Tokens flow is a **User API token** and must be checked at `/user/tokens/verify`.
- Corrected only the manual read-only audit workflow to call `$base/user/tokens/verify`; added a contract assertion requiring that exact endpoint.
- Workflow blob after correction: `5686f4e940b8fbb288ba2f93516bdc1b77f538fd`.
- Contract-test blob after correction: `f427e23326126a015155326f568ccdce9bbaf51f`.
- Resulting product branch/PR #355 head: `57b6944793b22a778bf54292b53d81e61f34e46c`. PR #355 remains Draft/open/unmerged; base `main`; no merge/deploy. No CI run was yet visible for this new head at the last query; do not claim the correction passed CI until exact-head CI appears and completes.
- Official docs: User token verification endpoint https://developers.cloudflare.com/api/user/tokens/methods/verify/ ; Account token verification endpoint https://developers.cloudflare.com/api/accounts/tokens/methods/verify/ ; token formats https://developers.cloudflare.com/fundamentals/api/get-started/token-formats/ .
- No Cloudflare credential was accessed or created; audit not dispatched. No D1 writes/migrations, Worker/Pages deploy, Telegram, strategy/risk or exchange changes.
- Next: verify CI for `57b6944793b22a778bf54292b53d81e61f34e46c`; then, when user is ready, create a dedicated User API token with D1 Read + Workers Metadata Read-Only only and configure the dedicated GitHub Environment secrets. User must never paste token into chat.
