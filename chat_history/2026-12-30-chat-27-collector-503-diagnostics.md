# Chat №27 — Collector 503 diagnostics and exact-head validation

Date: 2026-12-30

## Scope and permissions

Continued Mini App / GOLD Collector work without Cloudflare credentials or account access. User explicitly deferred creating Cloudflare token and GitHub Environment secrets until later. No Cloudflare read-only audit was dispatched. No production service, Worker, D1, Pages, FadeHost, Telegram subscription, bot DB/runtime, strategy/risk or exchange-order state was changed.

## Exact repository state at session start

- Repository: `danil0555/gold-bot`.
- Branch: `integration/miniapp-clean-main-20261230`.
- PR #355: Draft, open, unmerged; base `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- HEAD at start: `c0f10c74f47fbef816fb2a700d47b4f5f91d45c9`.
- PR remains code-review/CI only; no merge or publication.

## Exact-head CI evidence at start

Five workflows were associated with PR HEAD `c0f10c74...`:
- Python validation #52728107957 — SUCCESS. The full Python syntax, strategy/reliability/API/scan-diagnostics and persistence regression job completed; optional external/research probes were skipped.
- Mini App clean integration validation #52728107933 — SUCCESS. Frontend/Worker syntax, deterministic tests, Mini App and GOLD SCALPER Chromium + mobile WebKit browser smoke, static artifact assembly and upload passed.
- Mini App Worker safety validation #52728107950 — SUCCESS.
- GOLD Collector integration validation #52728107943 — SUCCESS. Audit workflow YAML/safety contract, Worker routes, Mini App API contract, forecast/freshness, Telegram auth/outbox, D1 schema/provenance, Wrangler config and default-off checks passed.
- GOLD Collector external dependency smoke #52728107984 — FAILURE. Job log confirms GET `/api/forecasts?limit=1&offset=0` returned HTTP 503 `{"error":"forecast_history_unavailable"}`. The smoke script expected 200. No mutation was attempted.

The 503 is an external runtime/dependency issue, not a Mini App build or unit-test failure. It has recurred in earlier smoke runs; do not describe the live Collector as healthy/stable.

## Source diagnosis

At the clean integration source, `miniapp/gold-collector/src/index.js` handles `GET /api/forecasts` by issuing three concurrent D1 reads against `gold_forecasts`:
1. paginated forecast rows (including outcome and source timestamp columns);
2. total row count;
3. grouped status/outcome counts.

Any rejected query is caught and mapped to a generic HTTP 503 `forecast_history_unavailable`. The previous catch discarded the underlying exception, so a public smoke could establish failure but not distinguish a transient D1 problem from schema/query incompatibility. Remote D1 journal/schema is still unverified because Cloudflare access is unavailable and intentionally deferred.

## Changes committed to the isolated integration branch

1. Commit `a56efc376de4a6995101725525a0e4a7fd28c8b6`:
   - Worker now emits a bounded server-side diagnostic event `gold_forecast_history_unavailable` containing only error name and a 240-character error message.
   - Public response remains the same generic 503; internal error details are not returned to callers.
   - No query values, user rows, tokens or secrets are logged.

2. Commit `9b28a6001964021d741116f3319d12d4beb99024`:
   - Added deterministic regression coverage for a simulated D1 schema error.
   - Asserts the endpoint remains HTTP 503, public body remains generic, and exactly one bounded diagnostic is logged.
   - This test protects fail-closed behavior; it does not assert or claim that remote D1 is fixed.

## Validation after changes

- New branch HEAD: `9b28a6001964021d741116f3319d12d4beb99024`.
- Follow-up push-triggered runs on exact source HEAD `9b28a600...`:
  - GOLD Collector integration validation #52740973872 — SUCCESS. The added failure-path regression test and all Collector checks passed.
  - GOLD Collector external dependency smoke #52740973959 — FAILURE again; job log independently confirms GET `/api/forecasts?limit=1&offset=0` returned HTTP 503 with the same generic `forecast_history_unavailable` response.
  - Mini App clean integration validation #52740973892 — SUCCESS. Syntax, deterministic Worker/GOLD module tests, Mini App Chromium + mobile WebKit, GOLD SCALPER Chromium + mobile WebKit, static artifact assembly and upload all passed. Artifact `miniapp-clean-integration-preview` (146,601 bytes) was uploaded as a non-production CI artifact; it was not published to Pages.
- Current PR head subsequently advanced to `b74bb6d3edde60e6293406824c1e9c94a9a3e57e` with documentation-only Chat №27 report/index/state updates. PR #355 remains Draft/open/unmerged and GitHub reports mergeable=true, mergeable_state=clean.
- Do not claim the Mini App browser workflow passed until its final conclusion is checked. The Collector integration regression test is confirmed green; the external 503 remains unresolved.

## Additional schema-contract analysis

- Inspected the complete `GET /api/forecasts` query and canonical migration SQL.
- The endpoint selects and groups by `gold_forecasts.outcome_status`.
- Migration `0004_telegram_alerts.sql` creates `gold_forecasts` but does not define `outcome_status`.
- Migration `0006_forecast_evaluation_lineage.sql` adds `outcome_status` (and outcome metadata) to `gold_forecasts`.
- Therefore, if the live D1 migration journal stops before migration 0006, the current endpoint query will fail with a missing-column error and the route will return the observed generic HTTP 503. This is a strong, concrete schema-drift hypothesis, not a confirmed remote finding: the read-only Cloudflare audit has not been run, and the diagnostic logging added in this branch is not deployed to the live Worker.
- Migration 0006 depends on the earlier provenance migration 0005 and must not be applied blindly. Verify the complete remote journal and table schema against canonical migrations 0001–0007 first. Do not apply a migration or deploy Worker without explicit separate approval.

## Safety boundary

- No Cloudflare API call or read-only audit.
- No environment or secret creation/change.
- No D1 SELECT, DDL, DML or migration from this session.
- No Worker deployment, Pages publication or FadeHost change.
- No Telegram subscription/delivery mutation.
- No main bot DB/runtime, strategy/risk, account API or exchange order changes.
- Legacy `.github/workflows/gold-collector-deploy.yml` remains unsafe and must not be dispatched.

## Next step

Inspect the three new workflow runs on exact HEAD `9b28a600...`. If CI passes, preserve the bounded diagnostic change in PR #355. When the user later configures the dedicated Cloudflare read-only token/environment and explicitly authorizes access, run the existing read-only audit to compare active Worker, Cron and D1 migration journal. Only that remote evidence can identify whether the 503 is caused by D1 schema drift, transient service failure or another runtime issue.
