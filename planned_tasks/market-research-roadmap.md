# Market research roadmap — research-only

**Updated:** 2026-12-01  
**Research branch:** `research/market-walkforward-regimes`  
**Latest research head:** `aec4d46becb9ffc4cc6ee50535a4aa176c6fbd0e`  
**Production boundary:** No changes to Strategy B, production runtime, DB, credentials, order execution or FadeHost deployment.

## Completed
- [x] Add read-only BingX microstructure capture and event-study pipeline smoke.
- [x] Protect finalized research minutes from late WebSocket trade/depth events (PR #111).
- [x] Regularize BingX/Binance hourly candles to exact UTC grid without forward filling; prevent feature/label bridging across missing candles (PR #113).
- [x] Add missing/off-grid diagnostics, per-symbol held-out metrics and robust return-tail metrics (PR #113).
- [x] Complete exact-head validation and 180-day rerun in Actions #856.

## Current evidence and decisions
- 30 symbols / 4,559 expected hourly bars each; one 49-hour gap in NCSINASDAQ1002USD-USDT; other 29 have no internal gaps or off-grid rows in the observed range.
- 4h logistic is only a research candidate: 796 test signals, 1.24% coverage, mean +0.37177%, winsorized mean +0.40708%, median +0.47378%, PF 1.4107 at 12 bps, but clustered SE +0.37819% and only one validation fold candidate. Not approved.
- 12h logistic is negative; 1h has no test signals.
- 24h logistic has extreme tails (max +710%, min -331%, 36.8% of positive PnL from top 1%) and very high uncertainty; treat headline mean as unreliable until individual outliers and contract anomalies are explained.
- No current model is an executable backtest or a validated production edge. Current universe selection creates survivorship/current-volume bias; funding, portfolio overlap, margin, liquidations and execution are not simulated.

## Next tasks
1. [ ] Run 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT; require >=60 minutes history before interpreting event study.
2. [ ] Repeat bounded historicalTrades cursor probe on ETH-USDT or another symbol/time window; no reconnect backfill until multiple independent samples support exact cursor/order semantics.
3. [ ] Inspect 24h outlier rows and tokenized/index-contract anomalies; report symbol, timestamp, raw entry/exit prices and whether source data contains discontinuity. Do not silently drop observations; document any exclusion rule and rerun sensitivity.
4. [ ] Extend hourly coverage diagnostics to include requested fetch-window start/end, so leading/trailing missing intervals are visible as well as internal gaps.
5. [ ] Evaluate historical universe membership and delisted contracts to reduce survivorship/current-volume bias.
6. [ ] Later add funding cashflows, realistic fees/spread/slippage, position sizing, overlap/margin and exchange execution assumptions before calling any model a strategy backtest.
7. [ ] Keep WS diagnostic-only and REST authoritative for production Strategy B until completeness and reconnect recovery are independently established.

## Release gate
Research outputs remain disconnected from live signals. No Strategy B filter/risk/SL/TP change, database migration, credential change, real order or FadeHost deployment without separate explicit authorization and evidence.
