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
