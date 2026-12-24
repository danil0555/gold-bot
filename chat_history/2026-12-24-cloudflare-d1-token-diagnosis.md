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
