# 2026-12-02 — EVAA outlier source audit

## Exact-head validation
- PR #117 corrected head: `1229549813d407d64c124bdf20f94a70c615fea9`.
- Exact-head GitHub Actions run #874: https://github.com/danil0555/gold-bot/actions/runs/46753865352 — success. Compile/import, deterministic strategy/research tests, EVAA source-audit regression tests, read-only historical price-source audit and artifact upload all passed.
- Corrected artifact #15543386986 inspected. It contains all 40 EVAA outlier anchors from run #867.

## Source and target findings
- BingX last-price and mark-price each returned 480 strictly consecutive hourly OHLC rows; no hourly gaps in the fetched interval.
- All 40 signal-close -> next-hour-open -> 24h-close windows have complete candles and zero invalid OHLC bars.
- All 40 last-price reconstructed returns match run #867 `raw_forward_return_pct` exactly (max absolute difference 0.0).
- Mark-price return differs from last-price by at most 0.879680 percentage points; mean absolute difference 0.241784 pp.
- The corrected omitted 2026-11-16 04:00 UTC SHORT row reconstructs to +41.340909% last-price (exact match to run #867) and +41.492832% mark-price.
- Largest discontinuity: 2026-11-14 14:00 UTC, last close-to-close +69.33%, intrabar range 74.91%; mark close-to-close +69.52%, intrabar range 74.74%.
- Binance USD-M archive returned no EVAA rows. This is not evidence that BingX data is wrong. Current contract metadata is not a historical snapshot. OHLC candles are not executable bid/ask fills.

## Interpretation
Extreme EVAA price changes appear in both BingX last and mark reference series; a last-price-only corruption is unlikely. The root cause (thin liquidity, contract-specific repricing, market event or other market microstructure) remains unresolved. Preserve all observations; do not winsorize/drop them. EVAA concentration and tail risk mean the 24h walk-forward model is not approved for production.

## Merge and production boundary
- PR #117 merged only into `research/market-walkforward-regimes` after exact-head CI, merge SHA `b443382d3675a198e2b669a45a094e920beb4a18`.
- No main.py, Strategy B, risk, leverage, SL/TP, DB, credentials, order-execution or FadeHost deployment changes. Real orders remain disabled.
- PR #118 is the docs-only archive to main; its exact-head CI must pass before merge.

## Resume point
Validate and merge PR #118 after exact-head CI, then verify main SHA. Continue research without changing production strategy.
