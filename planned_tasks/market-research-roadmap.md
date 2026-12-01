# Market research roadmap — research-only

**Updated:** 2026-12-01  
**Research branch:** `research/market-walkforward-regimes`  
**Latest research head:** `16bf637b49895d92e5e00d8ae88d52bf141fbe39` (PR #115 merged)  
**Production boundary:** No changes to Strategy B, production runtime, DB, credentials, order execution or FadeHost deployment.

## Completed
- [x] Add read-only BingX microstructure capture and event-study pipeline smoke.
- [x] Protect finalized research minutes from late WebSocket trade/depth events (PR #111).
- [x] Regularize hourly candles to exact UTC grid without forward filling; prevent feature/label bridging across missing candles (PR #113).
- [x] Add missing/off-grid diagnostics and robust held-out return-tail metrics (PR #113).
- [x] Extend diagnostics to the full requested fetch window and add bounded best/worst signal attribution (PR #115).
- [x] Require every candle from next-open entry through horizon close to be present before creating forward labels; add 4h/24h internal-gap regression tests (PR #115).
- [x] Stabilize the collector's minute-boundary fixture race (PR #115).
- [x] Complete exact-head run #867 and inspect its 180-day artifact.

## Current evidence and decisions — run #867
- 30 symbols / 4,559 expected hourly rows each. 28 have complete coverage; NCSINASDAQ1002USD-USDT has 49 internal missing hours (1.075%); NCSKANTHROPIC2USD-USDT has 2 (0.044%); no leading/trailing gaps. EVAA has complete hourly coverage.
- At 12 bps: 1h models have zero signals.
- 4h Logistic: 805 signals; mean -0.02310%, winsorized mean +0.01355%, median +0.08678%, PF 0.9777, clustered SE 0.36777%; only 1/3 folds was a validation candidate. Not robust.
- 4h HGB: 1,306 signals, mean -0.16944%, median -0.04338%, PF 0.8342; only 1/3 folds candidate.
- 12h Logistic: 1,109 signals, mean -1.69105%, median -0.50168%, PF 0.6730; reject.
- 24h Logistic: 454 signals, mean +6.33905%, winsorized mean +7.77671%, median +1.15160%, min -352.63%, max +311.41%, clustered SE 8.35944%; EVAA accounts for 258/454 signals. Not robust; uncertainty exceeds mean and tail/symbol concentration remains material.
- 24h HGB and 12h HGB: zero signals.
- No model is approved for production. This is not an executable strategy/portfolio backtest.

## Next tasks
1. [ ] Inspect EVAA raw hourly OHLC and contract metadata around the 2026-11-29 extreme 12h/24h signal timestamps; determine whether returns reflect genuine price movement, redenomination/listing anomaly or source-data discontinuity. Preserve observations and report sensitivity; do not silently drop outliers.
2. [ ] Run 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT; require >=60 minutes before interpreting event study.
3. [ ] Repeat bounded historicalTrades cursor probe on ETH-USDT or another symbol/time window; no reconnect backfill until multiple independent samples support exact cursor/order semantics.
4. [ ] Evaluate historical universe membership and delisted contracts to reduce survivorship/current-volume bias.
5. [ ] Later add funding cashflows, realistic fees/spread/slippage, position sizing, overlap/margin and exchange execution assumptions before calling any model a strategy backtest.
6. [ ] Keep WS diagnostic-only and REST authoritative for production Strategy B until completeness and reconnect recovery are independently established.

## Release gate
Research outputs remain disconnected from live signals. No Strategy B filter/risk/SL/TP change, database migration, credential change, real order or FadeHost deployment without separate explicit authorization and evidence.
