# GOLD SCALPER — normalized input symbol validation


## Reject malformed symbol rows in normalized holdout exports — 2026-12-23
- Dataset completeness audit found a silent-filtering defect: validateNormalizedRows selected target-symbol rows using optional chaining, so null rows, primitive rows, objects without symbol, and blank/non-string symbols were silently discarded before validation. A corrupted or incomplete export could therefore appear valid.
- Updated miniapp/gold-collector/src/holdout-report.js to require every row in all four normalized arrays (m1Candles, m5Candles, quotes, contractSpecsHistory) to be a non-array object with a non-empty string symbol. Valid rows for other symbols remain allowed and are excluded from this fixed-instrument replay.
- Added regression coverage for null, missing, empty, whitespace-only and non-string symbols in every array, plus a valid unrelated-symbol case proving target replay output is unchanged.
- Implementation commit: f77a4d1af15d901dee5cd412bae47b7be26b9db6. Test commit / current code head: 4ea9b65f3bea9615dab623e83b1c7d0c688e6e4d.
- Exact-head Collector CI [51423070896](https://github.com/danil0555/gold-bot/actions/runs/51423070896) SUCCESS. Exact-head Mini App CI [51423070911](https://github.com/danil0555/gold-bot/actions/runs/51423070911) was still installing Chromium/WebKit at documentation time; do not mark it green until completed.
- Deployment workflow was skipped by its manual approval gate. No deployment, Pages publication, remote D1 migration/export, secret change, production bot change or real trading.
- Next: verify Mini App CI on 4ea9b65; continue completeness audit for source/table counts, candle continuity, quote coverage and contract-spec coverage. Real-data holdout remains blocked on separately approved D1 migration/export.



## Strict numeric JSON export validation — 2026-12-23
- The documented normalized export contract says numeric values are JSON numbers, but the validator used `Number(...)` coercion and accepted strings such as `"1000.25"`.
- Updated target-symbol candle, quote and contract metadata validation to reject numeric strings and other non-number values; timestamp fields remain safe-integer epoch milliseconds. Optional maker fee metadata must be numeric and non-negative when present.
- Added regression cases for numeric-string candle close, numeric-string quote Bid and negative maker fee metadata.
- Implementation commit: `b40905645512119917d063cdc8d8399bfd9f0008`; regression-test commit / exact-head: `43e2f0f7a711c52a09ad9c083fe1279ce85816ba`.
- Exact-head Collector CI [51427764565](https://github.com/danil0555/gold-bot/actions/runs/51427764565) SUCCESS. Static preview artifact build [51427764531](https://github.com/danil0555/gold-bot/actions/runs/51427764531) SUCCESS. Mini App CI [51427764642](https://github.com/danil0555/gold-bot/actions/runs/51427764642) was still installing Chromium/WebKit at documentation time; do not mark it green until complete.
- Deployment workflow skipped by approval gate. No Worker deployment, D1 migration/export, production change or real trading.
- Next: validate export source counts against collection_runs, test quote/candle gap thresholds, and review holdout statistical power. The real D1 export remains separately gated.


## Collection-run source reconciliation follow-up — 2026-12-23
- Extended the normalized holdout audit to reconcile the collection-run ledger against persisted quote snapshots and contract metadata history rows. Successful runs must match exactly one quote; per-run metadata-history counts must match persisted rows; every target quote and metadata-history row must be accounted for. Run intervals cannot overlap and start-time gaps above 120 seconds are rejected.
- Regression fixtures were updated for the stricter source ledger, including stale contract metadata, missing/underreported metadata, single-window-only input and source-history gaps. Two previous CI failures were stale fixture expectations/fixtures that did not satisfy the newly required source ledger; the exact failure logs were inspected and tests adjusted. This is not a production or deployment issue.
- Latest code/test head: `fab585c2a664cb79d386a0e01b2ea586095617b6`. Collector CI [51429745363](https://github.com/danil0555/gold-bot/actions/runs/51429745363) queued; preview artifact build [51429745215](https://github.com/danil0555/gold-bot/actions/runs/51429745215) pending; manual Worker deployment gate [51429745275](https://github.com/danil0555/gold-bot/actions/runs/51429745275) skipped. Do not mark the latest head green until Collector CI completes.
- Next: verify this exact-head CI, then continue quote-gap and coverage audit. Remote D1 export remains unapproved and was not performed.


## Final test-fixture correction in this pass — 2026-12-23
- Additional exact CI log review found another stale assertion: a sparse 120-second holdout quote stream is now correctly rejected by the new maximum 90-second quote-gap guard before the downstream candle-coverage gate. Updated that regression expectation accordingly. Also isolated the single-window fixture by providing a matching empty contract-history/run-ledger pair, so it tests the intended missing holdout window rather than failing source reconciliation first.
- Latest code/test SHA: `b1da5496978a11981171def2014d8673afa06835`. Exact-head Collector CI [51429937991](https://github.com/danil0555/gold-bot/actions/runs/51429937991) and Mini App CI [51429937988](https://github.com/danil0555/gold-bot/actions/runs/51429937988) queued at time of record; do not claim green until complete. Deployment gate [51429937922](https://github.com/danil0555/gold-bot/actions/runs/51429937922) skipped.



## D1 source-count manifest and paginated export — 2026-12-23
- Added strict same-snapshot source-count reconciliation for exported `gold_candles`, `gold_quotes`, `contract_specs_history`, and `collection_runs` rows. The normalized holdout runner rejects missing or mismatched counts.
- Added per-run quote and contract-history reconciliation, success/error counter checks, overlapping-run rejection, a 50-second collection duration cap for the one-minute cron, 120-second maximum run-start gap, and 90-second maximum quote-snapshot gap.
- Added read-only paginated D1 history export with one-batch counts/pages, source lookback, closed-candle/persistence filters and a separate Bearer-token gate. The endpoint remains disabled until `GOLD_HISTORY_EXPORT_TOKEN` is configured; no secret or deployment was performed.
- Current code/test head: `c1ebca035c2b3966e1a901f72c4746ba97ed253c`. Collector CI [51433395314](https://github.com/danil0555/gold-bot/actions/runs/51433395314) and Mini App CI [51433395423](https://github.com/danil0555/gold-bot/actions/runs/51433395423) were still running; static preview artifact build [51433395336](https://github.com/danil0555/gold-bot/actions/runs/51433395336) SUCCESS; deployment skipped.
- Next: verify CI, build a paginated export assembler, and keep remote migration/export gated.
