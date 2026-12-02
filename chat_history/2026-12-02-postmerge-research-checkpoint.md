# 2026-12-02 — post-merge multi-capture research checkpoint

## Repository and CI
- PR #124 documentation-only archive merged to `main`; merge SHA `ac41310734f15a31940ff4206672527fa06a8027`.
- Exact-head CI #46890496408 passed on PR head `5a961565b530abd525d6f5e0ea1c7932ee3f02a7`.
- PR #123 remains research-only on `research/market-walkforward-regimes`, merge SHA `1afec1539267147bfb11c156f9ff225460e3cb33`. Post-merge workflow #46890032085 passed.

## Artifact inspection
- Artifact 15609575702: 180-day BingX-only walk-forward report, 28 symbols, three expanding train/validation/test folds, 12 bps baseline costs.
- Artifact 15609081265: microstructure event-study smoke report; 6 rows across BTC/ETH, zero detected events, insufficient independent clusters. Pipeline check only.
- Artifact 15607514127: raw microstructure smoke DB.

## 180-day results at 12 bps
- 24h Logistic: 1,451 signals, mean net -0.53862%, PF 0.7716.
- 24h histogram gradient boosting: 3,122 signals, mean net -0.16013%, PF 0.8732.
- 4h histogram gradient boosting: 690 signals, mean net -0.55411%, PF 0.4712.
- 4h Logistic, both 1h families and both 12h families produced no signals.
- 20/30 bps sensitivity worsened results. No candidate passes and no model is approved for production.
- Limitations: current-listed/current-volume universe, survivorship bias, no fully modeled funding cashflows, executable bid/ask, realistic spread/slippage calibration, portfolio overlap, sizing/margin, historical OI/liquidations. Some series have internal/leading hourly gaps; preserve and report them.

## Next
1. User starts one 4-hour read-only BTC-USDT, ETH-USDT, SOL-USDT microstructure capture via GitHub Actions UI. Current GitHub integration does not expose a workflow_dispatch action; no capture is running.
2. Inspect artifact/schema and collector health; one 4h run is exploratory only.
3. Collect separate UTC-day sessions, then use the provenance-safe multi-capture aggregation workflow and chronological holdout.
4. Repeat bounded historicalTrades cursor probe on a second symbol/window when the manual workflow can be started.

## Safety
No production main.py, Strategy B, risk/leverage/SL/TP, DB, credentials, signal delivery, real order execution, FadeHost or deployment changes. Real orders remain disabled.
