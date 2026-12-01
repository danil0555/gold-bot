# 2026-12-02 — EVAA outlier source audit checkpoint

## Verified
- PR #117 exact-head workflow run #872 passed on prior head `7369480600f0bf48d7265fff908366282ae33dcf`; artifact #15538321664 downloaded and inspected.
- BingX last-price and mark-price datasets each contain 479 consecutive hourly rows with no hourly gaps in the fetched interval.
- Original audit artifact covered 39/40 EVAA outlier anchors from walk-forward run #867. Cross-check against original artifact #15525326921 found the missing 2026-11-16 04:00 UTC SHORT anchor.
- Manual reconstruction from raw hourly arrays: last-price +41.3409090909%, exactly matching run #867; mark-price +41.4928316772%.
- Across all 40 anchors, mark-price outcomes differ from last-price by at most 0.879680 pp (mean absolute ~0.241784 pp). All 39 scripted last-price reconstructions matched run #867 exactly; the omitted 40th also matches exactly after manual reconstruction.
- Binance USD-M archive returned no EVAA candles. Current BingX contract metadata is not a historical snapshot. OHLC does not represent executable bid/ask fills.
- Conclusion: extreme moves are present in both BingX last and mark series; a last-price-only corruption is unlikely. Root cause remains unresolved; no outliers are dropped and no model is approved for production.

## Corrective action
- PR #117 remains research-only, base `research/market-walkforward-regimes`.
- Added missing anchor `2026-11-16T04:00:00Z` to `scripts/evaa_outlier_source_audit.py`.
- Added regression test requiring 40 anchors and the omitted timestamp.
- Latest PR head: `1229549813d407d64c124bdf20f94a70c615fea9`.
- Run #872 validates only the previous head `7369480600f0bf48d7265fff908366282ae33dcf`; exact-head CI and regenerated artifact for the corrected head are pending. Do not merge PR #117 until verified.

## Safety / production
- No changes to main.py, Strategy B, risk, leverage, SL/TP, DB, credentials, real order execution or FadeHost deployment.
- Keep production Strategy B unchanged, real orders disabled, WS diagnostic-only and REST authoritative.

## Resume point
1. Obtain exact-head CI for PR #117 head `1229549...` and inspect regenerated artifact for all 40 anchors.
2. Merge PR #117 into `research/market-walkforward-regimes` only after exact-head success.
3. Create and validate a docs-only archive PR to main updating context, this index and the research roadmap.
