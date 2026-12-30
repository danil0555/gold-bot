# 2026-12-31 — Chat №29: TimesFM experiment plan and Collector 503 recheck

## Scope and permissions
Continued on the isolated integration branch. No Cloudflare credentials/account access, D1 query/migration/write, Worker deployment, Pages publication, FadeHost change, Telegram subscription/delivery mutation, bot DB/runtime, strategy/risk or exchange-order change. PR #355 was not merged.

## Repository state verified at start
- PR #355: open, Draft, unmerged, mergeable=true.
- Base: `main` at `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- Head branch: `integration/miniapp-clean-main-20261230`.
- Head SHA: `fdac8e2f600ae0101ef960477c04a83527a03027`.
- Synthetic PR merge candidate: `c8a70c7c2d901086c3a93ce88cb30c7895753c3a`.

## Exact PR workflow evidence
GitHub associated the following runs with the PR head:
- Python validation #52741642767 — SUCCESS.
- Mini App clean integration validation #52741642557 — SUCCESS.
- Mini App Worker safety validation #52741642561 — SUCCESS.
- GOLD Collector integration validation #52741642682 — SUCCESS.
- GOLD Collector external dependency smoke #52741642723 — FAILURE.

The smoke job was inspected directly. It checked out synthetic merge candidate `c8a70c7...` and its only failing step was the GET-only live dependency check. `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `{"error":"forecast_history_unavailable"}`; no POST or write was attempted. This is a live service/dependency failure, distinct from the successful deterministic Collector integration tests and Mini App browser suite.

## 503 schema hypothesis rechecked
- Canonical migration `0004_telegram_alerts.sql` creates `gold_forecasts` without `outcome_status`.
- Canonical migration `0006_forecast_evaluation_lineage.sql` adds `outcome_status` and outcome metadata.
- Current `GET /api/forecasts` selects `outcome_status` and groups by it.
- Therefore, a remote D1 journal ending before migration 0006 remains a strong explanation for the observed 503.
- This is not a confirmed remote diagnosis: no Cloudflare audit or remote D1 query was performed. Do not apply migration 0006 blindly; verify the entire journal and schema against the canonical 0001–0007 chain first.

## TimesFM research outcome
Created `planned_tasks/timesfm-shadow-forecast-experiment-plan-2026-12-31.md` with the technical architecture, license boundaries, data readiness gate, walk-forward evaluation protocol and safety constraints.

Decision:
- Self-hosted TimesFM 2.5 is the appropriate first research candidate (Apache-2.0 weights).
- Do not self-host TimesFM 3.0 weights for commercial/production use; its downloadable weights carry a non-commercial license. Managed Google Cloud usage requires separate commercial, cost, latency and data-governance review.
- Keep inference outside the browser and Cloudflare Worker in a separate Python environment.
- Start shadow-only with historical GOLD 1m data; never replace the existing detector/strategy or affect live signals without separate evidence and approval.
- Forecast metrics and hypothetical trading metrics must be evaluated separately, with naive baselines, chronological walk-forward splits, no leakage, realistic costs and conservative OHLC outcome handling.
- The Collector history 503 and unverified remote data schema are blockers to a trustworthy experiment.

## Changes
- Added plan: `planned_tasks/timesfm-shadow-forecast-experiment-plan-2026-12-31.md`.
- Plan commit: `a1a90624996ff3248003643edd1371d9c3933e9a`.
- No runtime code, workflow, config, model package or weights changed.

## Safety boundary
PR #355 remains Draft/open/unmerged. Legacy `gold-collector-deploy.yml` remains unsafe and must not be dispatched. The read-only Cloudflare audit remains deferred until the user configures a dedicated least-privilege token/environment and explicitly authorizes it. No production or account state was changed.

## Next step
Continue offline/source-level planning only. When the user is ready, run the separately authorized read-only Cloudflare audit to verify the active Worker and D1 migration journal; do not perform migrations or deployment as part of that audit.
