# Chat #60 — exact-head CI green and GOLD Collector smoke recovery

Date: 2027-01-02

## Verified repository state
- Repository: `danil0555/gold-bot`.
- Product branch: `integration/miniapp-clean-main-20261230`.
- PR #355: https://github.com/danil0555/gold-bot/pull/355 — open, Draft, unmerged, mergeable=true at last metadata read.
- Exact PR head: `57b6944793b22a778bf54292b53d81e61f34e46c`.
- PR base/main SHA: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Last PR metadata synthetic merge SHA: `1009f2227be96cf072364e6ed560897fc3844411` (metadata only; do not treat as a validated run SHA).
- No changes were made to refs or repository source during this chat.

## Exact-head CI
All five pull_request workflows were verified against the exact head `57b6944793b22a778bf54292b53d81e61f34e46c`, terminal SUCCESS:
- Worker safety validation — run #53329579459.
- GOLD Collector external dependency smoke (GET only) — run #53329579454; job #165156760506, step “Verify live GOLD Collector dependency (GET only)” SUCCESS.
- GOLD Collector integration validation — run #53329579456.
- Python validation — run #53329579529.
- Mini App clean integration validation — run #53329579482; job #165156766247. Syntax, deterministic Worker tests, deterministic GOLD tests, Mini App Chromium, Mini App mobile WebKit, GOLD SCALPER Chromium, GOLD SCALPER mobile WebKit, static asset verification and non-production artifact upload all SUCCESS. Final job cleanup completed and run is terminal SUCCESS.

This is the first confirmed successful live GET-only Collector smoke after repeated 503 `forecast_history_unavailable` failures. The result confirms that the smoke endpoint was healthy at the time of this run; it does not prove the root cause of earlier 503s or guarantee ongoing availability.

## Cloudflare audit/token correction
- Prior chat fixed the manual read-only audit workflow to verify a normal Profile → API Tokens User API token at `/user/tokens/verify`, not the Account API token endpoint.
- Workflow blob SHA: `5686f4e940b8fbb288ba2f93516bdc1b77f538fd`.
- Contract test blob SHA: `f427e23326126a015155326f568ccdce9bbaf51f`.
- Exact-head Collector integration and Worker safety validations are SUCCESS, so the endpoint correction is included in the tested branch head.
- The remote D1 audit has NOT been dispatched. No Cloudflare token/secret was created, read or changed. No audit output exists yet; remote migration journal and actual `gold_forecasts` schema remain unverified. Missing migration 0006 remains a hypothesis, not a diagnosis.

## Boundaries observed
- No merge of PR #355 into main; no production Pages publish or Cloudflare Worker deploy.
- No D1 writes/migrations, Telegram changes, bot runtime/FadeHost changes, secrets changes, strategy/risk changes, or exchange orders.
- No live market capture or other long-running data collection.
- Mini App remains manual-signal-only; no exchange order execution.

## Next checkpoint
When the user is ready, configure a dedicated short-lived Cloudflare User API token with Account D1 Read + Workers Metadata Read-Only only, store it and the account ID only in GitHub Environment `miniapp-worker-readonly-audit`, and separately authorize the read-only audit dispatch. Do not paste credentials into chat. Do not apply any migration or deploy until the audit output is reviewed and a separate approval is given.


## Chat #60 follow-up — reuse the existing Cloudflare connection (2027-01-02)

The user clarified that Cloudflare setup had already been completed in earlier work and explicitly wants reuse rather than creating another token.

### Historical configuration recovered
- Existing GitHub Environment: `miniapp-worker-production`.
- Existing secret names used by the production GOLD Collector workflow: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- `.github/workflows/gold-collector-deploy.yml` on main (blob `68f5549ab422baed4afaab0108a3d5015e6bbdad`) binds both secrets from `miniapp-worker-production`; it performs Cloudflare account/D1 reads before its separately gated migration/deploy steps.
- `.github/workflows/miniapp-worker-deploy.yml` on main (blob `f940e2d361884cd9f35b8f941bc7b22c53d25836`) uses the same repository secret names for the Mini App Worker deployment.
- Historical context confirms the user previously configured Cloudflare tokens and a D1 migration token; however, GitHub secret values and current secret validity cannot be read through the available GitHub connection. Do not claim current validity until a workflow tests it.
- Earlier workflow used a separate `CLOUDFLARE_D1_AUDIT_TOKEN` / later `CLOUDFLARE_READONLY_API_TOKEN` proposal; no evidence that a new audit-only secret was ever successfully configured. User explicitly rejects repeating token creation.

### Changes made to product branch only
- Updated `.github/workflows/gold-collector-readonly-audit.yml` to reuse GitHub Environment `miniapp-worker-production` and the existing `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` secrets in every step, including Wrangler D1 reads.
- Removed the User-vs-Account token verification endpoint probe. The audit now validates the existing connection by directly querying Worker deployment/schedule metadata and the configured D1 database identity, then runs only fixed D1 SELECT metadata queries. This avoids repeating the historical token-verification endpoint mismatch.
- Preserved manual-only dispatch, main-only execution, explicit confirmation checkbox, exact source SHA and branch-ancestry validation, bounded HTTP GET requests, three fixed SELECT statements, and no deployment/migration/write commands.
- Updated static contract test to require the existing production Environment/secrets and forbid the proposed new audit token/environment.
- Product branch commits:
  - `f5c40763f54794c5ee76bacd4a7c4bfe52bf000b` — initial reuse wiring.
  - `289a45d5bd358871295f6af92a162cdb96104344` — replace all remaining audit token references.
  - `030710012787c084b553216a2170e5ffdec8260f` — contract test updates.
  - `c45b53e52d542173d7001fe99cdae53e606c63b8` — correct expected GET count after removing token-verification GET.
- Final workflow blob: `c4afbf58cac8c3b78be5c9afcc6504030f88032e`.
- Final contract test blob: `aa9ed112c47c621028bb120a1297ab2e0066b4aa`.
- Exact PR #355 head at last check: `c45b53e52d542173d7001fe99cdae53e606c63b8`; PR remains Draft/open/unmerged; base/main remains `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.

### Validation status on updated head
- Worker safety run #53330605136 SUCCESS.
- GOLD Collector integration PR run #53330605162 SUCCESS; same integration workflow push run #53330599601 SUCCESS.
- Python validation #53330605148 IN_PROGRESS at last check.
- Mini App clean integration #53330605159 IN_PROGRESS at last check.
- External GET-only Collector smoke #53330605141 FAILURE; exact log confirms `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable` (job #165160019806). This remains an intermittent live service problem and is unrelated to the read-only workflow wiring.
- Earlier first integration run #53330510676 failed only because the static test still expected four Cloudflare GETs after the token verify GET had been removed; assertion was corrected to three. The subsequent push integration run and PR integration run both passed.
- No Cloudflare audit dispatch yet. The workflow is main-only and currently exists on the PR branch; it cannot be run as the main-branch audit until the code reaches main. PR #355 must not be merged without separate explicit approval.
- No secret values were accessed or changed; no new token was created. No production deployment, D1 mutation/migration, Telegram change, bot runtime/FadeHost change, strategy/risk change or exchange order.
- Next: finish polling Python and Mini App runs for exact head `c45b53e...`; after the PR is separately approved and merged to main, dispatch the read-only audit using the existing production Environment/secrets only. Do not create a new token or alter D1.

