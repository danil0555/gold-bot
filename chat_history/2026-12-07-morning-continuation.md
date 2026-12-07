# 2026-12-07 — morning continuation checkpoint

## User request and long capture
- User asked to continue and had previously asked to start any useful 4h+ BingX collection before sleep.
- Existing workflow `.github/workflows/microstructure-capture.yml` is manual workflow_dispatch, default 4 hours and seven USDT-M symbols. It is read-only.
- This GitHub connector has no workflow-dispatch action; no new run was started. Do not claim collection is running.
- Existing capture run #46935600634 is one qualifying UTC date; at least three more qualifying dates are needed to meet the current four-date coverage gate. A future 4h capture is useful incremental evidence but not enough by itself.
- User-facing workflow URL: https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml

## Fresh CI and PR state (2026-12-07 morning)
- PR #141 docs-only head `2c235903d5ca610bcd20e240377536fd6e7c0cf1`; exact-head CI #1231 run `47715821213` completed successfully. PR remains Draft/open/not merged.
- PR #144 remains Draft, base `research/market-walkforward-regimes`, head branch `research/decision-ledger-v2-validator`; latest old exact-head CI #1195 passed before the new commit. This session added exact-type schema validation: schema_version must have exact Python int type and equal 2. Added tests rejecting 2.0 and True. Commits: validator `5a21e1fd3554c2dd7fd4bd9d740062658fc0fd83`, tests `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`. No new CI run was returned for the new head; do not claim tests passed.
- PR #148 head remains `deeb61e9265b91aaf80c93a6d3120818a63b016a`, old exact-head CI #1215 passed before #144 changes. Retest after #144 base update/merge.
- PR #149 head remains `e1e4c6c94c4e099d28e1110eb933a866c193133f`, exact-head CI #1223 passed on that head. Outstanding writer defects remain: exact int schema version; exact replay must compare denormalized indexed columns to canonical event before acknowledging. Do not merge.
- PR #12 Shadow Prediction Quality Layer remains Draft/open, base `research/market-discovery-engine-v1`, head `research/prediction-quality-layer-v1`, head SHA `b740527e1ce0f461a88d6d666f15c7b7488d2058`. GitHub reports mergeable=false. No CI run was found for this head on either pull_request or push events in this inspection. It touches a broad research surface (prediction quality, execution-cost backtest, Strategy B replay/candidate comparison, pattern mining/rolling/transfer/holdout and validation workflow), so do not merge wholesale or create a parallel AI model. Needs a dedicated audit/rebase and focused CI before any integration.
- PR #12 docs clearly state shadow-only, no Telegram/production DB/order path. It uses OI/price positioning proxies, not actual liquidation prints. Calibration is train-only then frozen for chronological holdout. These are sound safety constraints but not proof of predictive edge.
- Existing branch PR dependency order remains #144 -> #148 -> rebase/retest #149. All research PRs remain Draft.

## Production boundary
- Production main and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No production code, runtime, database, strategy, risk/leverage/SL/TP, add-on activation, credentials or exchange behavior changed.
- No FadeHost Redeploy needed. No live orders enabled.
