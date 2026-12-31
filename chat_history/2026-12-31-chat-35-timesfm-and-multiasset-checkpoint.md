# 2026-12-31 — чат №35: TimesFM 2.5 result and parallel research checkpoint

## TimesFM 2.5 offline evaluation
- Workflow run #52851665025 completed SUCCESS on exact SHA `c9ae24a1ab7d127dd11c05ce4648c54fe8794c48`.
- Deterministic research tests: SUCCESS (7/7); full Python validation run #52851672749: SUCCESS on the same SHA.
- Model evaluation completed; artifact `timesfm25-gold-walk-forward-results`, ID `18288023380`, ZIP SHA-256 `6c2f740ff4f2cfa51cd2ff9c310adccd69fa95affa896845a4b67b28b30fd74a`.
- Model: `google/timesfm-2.5-200m-pytorch`, pinned revision `1d952420fba87f3c6dee4f240de0f1a0fbc790e3`; package `timesfm[torch]==2.0.2`; pinned weights hash verified by workflow.
- Data: GOLD `NCCOGOLD2USD-USDT`, LAST_PRICE, 424,581 rows in longest uninterrupted segment; no interpolation/concatenation across gaps. Chronological 80/20 split, zero-shot, 1,024 past-only context, 5m/10m horizons, non-overlapping targets.
- 5m (16,982 samples): TimesFM MAE 5.3498 bps / RMSE 8.6842; zero-return last-value baseline MAE 5.2495 / RMSE 8.5166; 5m drift MAE 7.6045 / RMSE 12.0708.
- 10m (8,491 samples): TimesFM MAE 7.6086 / RMSE 12.1711; zero-return baseline MAE 7.4403 / RMSE 11.8459; 5m drift MAE 13.3603 / RMSE 20.9982.
- Derived diagnostics from per-origin samples: directional sign accuracy 48.96% (5m), 49.71% (10m); prediction/actual return correlation -0.0112 (5m), -0.0263 (10m). Mean absolute model prediction 0.836/1.275 bps vs mean absolute actual return 5.249/7.440 bps. These diagnostics indicate forecasts are strongly shrunk and show no useful directional relationship in this holdout.
- q10-q90 interval empirical coverage 80.70% (5m) and 79.74% (10m); this is not evidence of profitable direction or calibrated trading risk.
- Conclusion: TimesFM 2.5 did not beat the simple zero-return baseline on either horizon. Do not integrate into Mini App, signals, strategy or production. Keep as negative offline result; a future experiment needs a clearly justified alternative feature/horizon/data regime and a fresh untouched holdout, not threshold tuning on this holdout.

## Multi-asset 90-day public collection
- User confirmed they launched the manual GitHub Actions workflow.
- Exact run found: #52932330163, workflow_dispatch, main SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`, started 2026-12-31 08:34:30 UTC.
- Deterministic research tests SUCCESS. Public M1 history download/analysis was IN_PROGRESS at latest inspection; artifact upload pending. No result artifact yet. Do not claim collection complete until run finishes and artifact is inspected.
- Job log endpoint temporarily returned BlobNotFound while job was active; no failure evidence.
- Workflow is public-data-only; no Cloudflare, D1, Worker, Pages, Telegram, FadeHost or exchange order operations.

## Mini App / Collector state
- PR #355 remains open, Draft, unmerged; latest observed head `21999642896630f6669ba18f48e7d0eee48ba0db`, base main `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- On that head: Collector integration #52848103836 SUCCESS; Python #52848104100 SUCCESS; Mini App browser validation #52848103870 SUCCESS; Worker safety #52848103945 SUCCESS.
- External GET-only Collector smoke #52848104093 FAILED: `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`. This remains a live dependency/schema issue; static migration 0006 hypothesis is not remotely confirmed. No Cloudflare access or D1 inspection/migration/deployment performed.
- Legacy Collector deploy workflow remains unsafe; do not dispatch. No Mini App publication or PR merge.

## Repository security audit
- Main security workflow #52857534104 FAILED at actionlint/ShellCheck stage; zizmor did not run.
- Exact finding: `.github/workflows/cloudflare-preview-build.yml:24`, ShellCheck SC2034 warning: variable `finished` appears unused (reported at script line 38). This is a lint blocker, not a confirmed security vulnerability. No source change made.

## Safety boundary
- No active signal/strategy/risk changes, no exchange orders, no D1 writes/migrations, no Worker deployment, no Pages publication, no Telegram subscription mutation, no FadeHost changes.
- PR #356 remains open/Draft/unmerged; TimesFM experiment is offline only.

## Next resume point
1. Poll run #52932330163 until terminal; inspect artifact, per-symbol row counts, date coverage, minute gaps and OHLCV integrity before detector replay.
2. Keep the 90-day multi-asset study and GOLD research separate but parallel.
3. Treat TimesFM 2.5 as a negative result; no integration.
4. Keep PR #355 external 503 unresolved pending authorized read-only Cloudflare/D1 evidence; do not apply migration 0006 or deploy.
