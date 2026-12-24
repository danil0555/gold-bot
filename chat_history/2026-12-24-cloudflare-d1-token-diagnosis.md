# Cloudflare D1 credential diagnosis — 2026-12-24

## Scope and safety
Read-only diagnostic of the existing Cloudflare credentials used by GitHub Actions for the isolated GOLD collector. No new API token was created. No secrets were printed, changed, or deleted. No D1 writes, migrations, Worker deployment, Cron activation, Pages publication, production bot changes, or real orders occurred.

## Workflow and commit
- Audit workflow fix: commit `ba420c47271547f48aeeb5bde56b36934f7cc81a`.
- Workflow run: [#51651470558](https://github.com/danil0555/gold-bot/actions/runs/51651470558).
- Job: `159658299089`.
- The audit used the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from environment `miniapp-worker-production`; both passed the non-empty preflight.

## Verified outcome
1. Wrangler `whoami` succeeded. Cloudflare identified the credential as an Account API Token associated with `Bespalovdanil21@gmail.com's Account`. The masked Account ID returned by Cloudflare matched the Account ID supplied to Wrangler; no account-identity mismatch was reported.
2. The subsequent read-only command `wrangler d1 migrations list gold-scalper-research --remote` failed against D1 database `8f2c116c-6342-4e90-b34f-70d162207d00` with Cloudflare API error 7403: “The given account is not valid or is not authorized to access this service”.
3. The schema SELECT was skipped because the migration-list step failed. No schema or migration state was read in this run.

## Diagnosis
The existing token is present, accepted by Cloudflare, and associated with the expected account. The failure is isolated to authorization for the D1 operation. The leading explanation is that the token lacks the Account-level D1 Read permission (or otherwise lacks access to this D1 resource). This is strongly indicated but not conclusively proven because the token's permission configuration itself has not been inspected. The previous possibility that the secret was absent or the account login failed is ruled out.

Do not create another token merely to repeat this test. Do not change the existing deployment token blindly. If a later permission change is approved, inspect the existing token's configured permissions first and add only the minimum required D1 Read scope if Cloudflare permits editing it; otherwise explain the exact constraint before creating anything. Keep deployment and audit credentials separate only if there is a concrete security reason and the user explicitly approves the credential change.

## Next steps
- Preserve the existing token and secret values unchanged.
- Before any new token or secret action, establish whether the current token can be edited in place and inspect its permissions through Cloudflare's token settings.
- Once D1 Read authorization is corrected through an explicitly approved credential change, rerun the same read-only migration-list and schema SELECT workflow.
- Continue to keep migrations 0003/0004, Worker deployment, Cron, paper engine, Pages publication and real orders disabled pending separate explicit approval.

## Cloudflare token edit-in-place option
- Current Cloudflare documentation states that an API token can be edited after creation (Create API token, step 10). This supports investigating a minimal permission adjustment on the existing token instead of creating another token.
- Relevant official docs: https://developers.cloudflare.com/fundamentals/api/get-started/create-token/ and https://developers.cloudflare.com/fundamentals/api/reference/permissions/.
- The current credential identifies itself to Wrangler as an Account API Token. Its Account API Tokens entry should be inspected in the account settings; do not assume the separate user-profile token list is the correct list.
- Desired minimal scope, if the existing token is editable and the owner approves: Account → D1 → Read, scoped to the account that owns `gold-scalper-research`. Do not add D1 Edit/Write.
- No UI change has been made. User action is not yet required until the exact existing-token entry and edit controls are confirmed.


## 2026-12-24 — Existing Cloudflare token updated; D1 audit passed

- User inspected the exact Account API Token entry named `CI/CD token for gold-bot-miniapp-market-proxy`. This was identified as the credential used by GitHub Environment `miniapp-worker-production` through correlation with the audit run timestamp; the separate `gold-bot-github-deploy` token was not touched.
- The existing token was edited in place. The reviewed summary showed:
  - Account scope: Entire `Bespalovdanil21@gmail.com's Account`.
  - Added permission: `D1 Read`.
  - Existing permission retained: `Workers → gold-bot-miniapp-market-proxy → Individual Workers Editor`.
  - No `D1 Edit`, no D1 Write, no broad bulk permissions.
  - No expiration; all IP addresses allowed (unchanged).
- User confirmed `Update Token`; no token value was shared in chat and no GitHub secret was changed.
- Re-ran only the failed `audit` job from workflow run [#51651470558](https://github.com/danil0555/gold-bot/actions/runs/51651470558), attempt 2. Final conclusion: **SUCCESS**. Job ID: `159667831236`.
- Verified log outcomes:
  1. `wrangler whoami` succeeded and identified the expected Cloudflare Account API Token/account.
  2. `wrangler d1 migrations list gold-scalper-research --remote` succeeded. Pending migrations: `0003_paper_ledger.sql` and `0004_telegram_alerts.sql`.
  3. Read-only SQL `SELECT name, type FROM sqlite_master WHERE type IN ('table','index') ORDER BY type, name;` succeeded against database `8f2c116c-6342-4e90-b34f-70d162207d00`.
  4. SQL metadata: `rows_read=26`, `rows_written=0`, `changes=0`, `changed_db=false`; schema remains unchanged.
  5. Existing schema currently includes `collection_runs`, `d1_migrations`, `gold_candles`, `gold_quotes` plus indexes; new ledger/forecast/outbox objects from migrations 0003/0004 are not yet present.
- Diagnosis is now confirmed: adding Account-level D1 Read to the existing Account API Token resolved the 7403 authorization failure. No new token or secret was created/changed.
- Safety boundary remains: do not apply migrations 0003/0004, deploy Worker/Cron, enable `GOLD_PAPER_ENGINE_ENABLED`, publish Pages, alter FadeHost/main/production, or enable real orders without separate explicit user approval. Migration 0003 creates paper-ledger schema and seeds a paper account even while the engine is disabled; explain this before requesting any migration approval.
- Next engineering work: inspect migration 0003/0004 and guarded deploy path, design an activation path that supports Telegram forecast notifications without inadvertently activating the paper ledger, and prepare a clear approval gate. Read-only audit is complete.


## 2026-12-24 — Scheduled notification path safety review

- Reviewed the merged Worker scheduler implementation in `miniapp/gold-collector/src/index.js`.
- On each Cron invocation, `runScheduledCycle` performs market collection, then invokes `runForecastOnlyCycle`, then attempts `deliverTelegramOutbox` when the D1 binding exists.
- The virtual trade engine is a separate branch and runs only when `GOLD_PAPER_ENGINE_ENABLED === "true"`. Wrangler config currently sets it to `"false"`.
- The forecast-only cycle test asserts it does not read or write `paper_accounts`, `paper_trades`, or `paper_forecasts`; it stores server-side forecasts and queues no alert unless a Telegram subscription is enabled.
- This confirms the intended notification-only runtime path is already implemented independently of virtual trade execution. It still requires pending D1 migrations 0003/0004, a configured `GOLD_TELEGRAM_BOT_TOKEN` GitHub Environment secret, and the separately approved guarded Worker/Cron deployment.
- No migration, D1 write, secret change, Worker deployment, Cron activation or paper-engine enablement was performed.


## 2026-12-24 — Notification-only migration boundary and Telegram credential preflight

### Code changes on research/telegram-mini-app

- Split the previous combined `0003_paper_ledger.sql` before any remote application:
  - `migrations/0003_contract_specs.sql` now contains only public BingX contract sizing/fee metadata.
  - `migrations/0004_telegram_alerts.sql` contains server forecasts, opt-in subscriptions and Telegram outbox.
  - The virtual ledger DDL and seeded 100 USDT paper account were moved to `optional-paper-ledger/0001_paper_ledger.sql`, outside Wrangler's configured default migrations directory.
- Updated the paper-store and schema tests to apply core market/notification migrations first, assert no paper ledger tables are created by them, then separately apply the optional ledger migration for its isolated tests.
- Updated deployment-workflow wording and validation checks so the default collector deployment explicitly excludes the optional paper ledger.
- Gated `GET /api/paper/state` behind `GOLD_PAPER_ENGINE_ENABLED === "true"`; while disabled it returns 404 rather than exposing a route whose optional schema is intentionally absent.
- Current `wrangler.toml` still has `GOLD_PAPER_ENGINE_ENABLED = "false"`. No remote migrations or deployment were run.

### Validation and remote audit

- GOLD collector validation [run #51655092174](https://github.com/danil0555/gold-bot/actions/runs/51655092174) completed SUCCESS. All source tests, Telegram initData/outbox tests, isolated paper-store tests, migration schema checks, and deploy-workflow safety checks passed.
- Read-only D1 audit [run #51655268954](https://github.com/danil0555/gold-bot/actions/runs/51655268954) completed SUCCESS. Cloudflare identity, remote migration listing and sqlite_master SELECT all passed. Remote pending migrations are now exactly `0003_contract_specs.sql` and `0004_telegram_alerts.sql`; SELECT metadata confirms `rows_written=0` and `changed_db=false`.
- Separate read-only Telegram credential preflight in the same workflow failed because `GOLD_TELEGRAM_BOT_TOKEN` is absent from GitHub Environment `miniapp-worker-production`. No bot token value was accessed or exposed. This is now a confirmed activation blocker, not an assumption.
- The collector validation and static preview workflows did not deploy the Worker or publish Pages; guarded Worker deploy and combined Mini App publish jobs were skipped. Static preview build artifact succeeded only.

### Remaining activation gates

1. User must add the existing Telegram bot token for `@ZolotoAnalitiiikBot` as GitHub Environment secret `GOLD_TELEGRAM_BOT_TOKEN`; then the read-only `getMe` preflight can verify it without exposing the token.
2. Separately approve applying only the default D1 migrations `0003_contract_specs.sql` and `0004_telegram_alerts.sql` and deploying `gold-scalper-shadow-collector` with its minute Cron.
3. Keep `optional-paper-ledger/0001_paper_ledger.sql` unapplied and `GOLD_PAPER_ENGINE_ENABLED=false`. Any future paper-ledger setup requires separate approval.
4. No Pages publish, Telegram Mini App publish, Worker/Cron deployment, D1 writes, paper-engine activation, FadeHost/main production changes or real exchange orders occurred.


## 2026-12-24 — Resume audit and Telegram delivery review

- Re-checked current research branch head: `548f1935134037b6b3c97475caa22a0fb83198ca`. No collector source changes followed the successful validation run; latest branch changes are documentation-only.
- Clarified job-level result for D1 audit [#51655268954](https://github.com/danil0555/gold-bot/actions/runs/51655268954): `audit` job **SUCCESS** including remote migrations and schema SELECT; `telegram-token-preflight` **FAILURE** solely because `GOLD_TELEGRAM_BOT_TOKEN` is missing. The overall workflow is red because these are separate jobs.
- Verified preview [#51655457788](https://github.com/danil0555/gold-bot/actions/runs/51655457788): build succeeded; publish skipped. Worker deploy and combined Mini App publish runs #51655457794 and #51655457875 were skipped. Cloudflare Workers Builds check for the branch head separately reports failure; no deployment is inferred.
- Reviewed Telegram sender implementation and tests. Authenticated opt-in uses fresh Telegram initData; outbox is unique per forecast/user; lease-based claims prevent concurrent sends of the same due row; retry/dead-letter and subscription disable paths are covered. Delivery remains at-least-once if a Worker crashes after Telegram accepts a message but before D1 marks it SENT; a retry may duplicate that message.
- Open PR #338 is documentation-only and remains unmerged. No code, secrets, D1 data/schema, deployment, Pages, FadeHost or trading settings were changed in this resume audit.
- Next required user-side action: add the existing bot token directly to GitHub Environment `miniapp-worker-production` as `GOLD_TELEGRAM_BOT_TOKEN`; never share it in chat. Then run read-only `getMe` preflight. D1 migrations and Worker/Cron activation still require separate explicit approval.
