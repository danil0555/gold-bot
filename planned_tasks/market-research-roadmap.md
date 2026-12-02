# Market research roadmap — research-only

**Updated:** 2026-12-02  
**Research branch:** `research/market-walkforward-regimes`  
**Latest research head:** `1afec1539267147bfb11c156f9ff225460e3cb33` (PR #123 merged; post-merge CI #46890032085 pending)  
**Production boundary:** No changes to Strategy B, production runtime, DB, credentials, order execution or FadeHost deployment.

## Completed
- [x] Add read-only BingX microstructure capture and event-study pipeline smoke.
- [x] Protect finalized research minutes from late WebSocket trade/depth events (PR #111).
- [x] Regularize hourly candles to exact UTC grid without forward filling; prevent feature/label bridging across missing candles (PR #113).
- [x] Add missing/off-grid diagnostics and robust held-out return-tail metrics (PR #113).
- [x] Extend diagnostics to the full requested fetch window and add bounded best/worst signal attribution (PR #115).
- [x] Require every candle from next-open entry through horizon close to be present before creating forward labels; add 4h/24h internal-gap regression tests (PR #115).
- [x] Stabilize the collector's minute-boundary fixture race (PR #115).
- [x] Complete exact-head run #867 and inspect its 180-day artifact.\n- [x] Implement provenance-safe aggregation for current legacy microstructure captures (PR #123).\n- [x] Preserve source hashes, time bounds, per-row provenance and collector-event origins; fail closed on conflicts, duplicate artifacts, incompatible schemas, WAL sidecars and output overwrite.\n- [x] Add four-UTC-date/60-paired-minute coverage gate per symbol and gap diagnostics; do not interpolate missing minutes.\n- [x] Reset rolling event-study windows across missing-minute/capture boundaries.\n- [x] Add chronological latest-date holdout with >=3 earlier dates and 15-minute training purge.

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


## EVAA outlier source audit — 2026-12-02 checkpoint
- [x] Run exact-head read-only EVAA source audit on PR #117 head `7369480600f0bf48d7265fff908366282ae33dcf` (run #872) and inspect artifact `15538321664`.
- [x] Compare BingX last-price and mark-price hourly series; both contain 479 consecutive hourly rows with no gaps in the fetched interval.
- [x] Reconstruct the 39 anchors in the first audit artifact; all last-price returns match run #867 exactly. Manual reconstruction of the omitted 40th anchor (`2026-11-16T04:00:00Z`) from the same raw hourly arrays also matches run #867 exactly (+41.340909%); mark-price result is +41.492832%.
- [x] Confirm mark-price return deviations from last-price are small relative to the extreme moves: max absolute difference across 40 anchors 0.879680 percentage points; mean absolute difference approximately 0.241784 pp.
- [x] Corrected PR #117 includes all 40 anchors and a regression assertion; exact-head run #874 (`46753865352`) passed on `1229549813d407d64c124bdf20f94a70c615fea9`; corrected artifact `15543386986` inspected. PR merged into `research/market-walkforward-regimes` only as `b443382d3675a198e2b669a45a094e920beb4a18`.
- Evidence interpretation: the extreme EVAA price changes are present in both BingX last and mark series, so a last-price-only data glitch is unlikely. Binance USD-M archive has no EVAA data, so no independent Binance comparison is possible. Current contract metadata is not historical; OHLC is not executable bid/ask fills. Cause of repricing is unresolved; retain all outliers and keep all models research-only.
- Next: validate corrected PR #117 exact head; merge into research branch only; then create a docs-only archive PR to main. No production changes or deployment.


## Final EVAA audit outcome — 2026-12-02
- Corrected 40-anchor audit exact-head run #874 passed; artifact #15543386986 inspected.
- 480 consecutive hourly bars each for BingX last and mark series; no hourly gaps. All 40 24h forward labels have complete OHLC windows.
- BingX last-price returns match all 40 original run #867 EVAA raw returns exactly. Mark-price results corroborate the same extreme price paths (max absolute return delta 0.879680 pp; mean absolute 0.241784 pp).
- Binance USD-M archive has no EVAA rows; current BingX contract metadata cannot prove historical terms; OHLC is not executable fill data.
- Interpretation: a last-price-only corruption is unlikely, but the reason for the extreme repricing remains unknown. Retain the observations and reject the 24h model as a production candidate due to EVAA concentration and extreme-tail sensitivity.
- PR #117 merged research-only at `b443382d3675a198e2b669a45a094e920beb4a18`; no production changes. No model is approved for production.
- Documentation PR #118 remains open to archive this result to main after exact-head CI.


## Repository archive completion — 2026-12-02
- [x] PR #117 EVAA source audit merged into research branch only; exact-head run #874 passed and artifact #15543386986 verified.
- [x] PR #119 documentation archive merged to main at `4a239e81c95135fdd34ab83378d0ccd532fbc910`; exact-head CI #879 passed (run #878 duplicate also passed).
- [x] Canonical `BOT_CONTEXT.md`, latest supplement, session index and dated session summary now record the completed EVAA audit and current repository state. PR #118 closed unmerged as a duplicate.
- [ ] Run a 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT; only interpret event study after >=60 usable minutes.
- [ ] Repeat bounded historicalTrades cursor probe on a second symbol/time window (ETH-USDT preferred); do not infer general cursor semantics from one sample.
- [ ] Continue regime-aware walk-forward research with realistic fees, spread, slippage, funding, contract history and portfolio constraints. No model enters production without separate approval and robust out-of-sample evidence.
- Production boundary unchanged: no main.py/Strategy B/risk/leverage/SL/TP/DB/credentials/order execution/FadeHost changes; real orders disabled.


## Directional event-study correction — 2026-12-02
- [x] Corrected a material evaluator defect: all four event families were previously scored as LONG. PR #121 now declares direction per hypothesis and negates SHORT forward returns before costs.
- [x] Added regression tests for SHORT and LONG scoring and explicit inference status requiring at least four independent 24h clusters.
- [x] Exact-head CI #46848013993 passed on PR head `7bd05864f9d2d33f0c50f4b052c9bc348047ef0a`; PR #121 merged research-only at `adeefafa6687e64a505868c55d94345af44f8dc5`.
- [ ] Verify post-merge research workflow #46848242685 on merge SHA before considering the research branch fully green.

## Revised evidence requirements and next execution sequence — after PR #123

1. [x] Implement provenance-safe aggregation for the current capture schema. PR #123 merged research-only at `1afec1539267147bfb11c156f9ff225460e3cb33`; exact-head CI #46889841218 passed on `2392342f3a99cf75379f7a983af66387e7e1124b` (92 deterministic tests + 5 EVAA tests). The merger is read-only, preserves source and row provenance, deduplicates exact overlaps, rejects conflicting overlaps and never overwrites source/output files.
2. [x] Add a minimum coverage gate (four common qualifying UTC dates per symbol, >=60 paired closed candle/feature minutes per date), gap reporting, gap-reset rolling windows and chronological holdout with >=3 earlier dates plus 15-minute purge. This is a minimum screening gate, not four full continuous days and not proof of edge.
3. [ ] Verify post-merge research workflow #46890032085 on merge SHA `1afec1539267147bfb11c156f9ff225460e3cb33`.
4. [ ] After post-merge CI succeeds, run first 4-hour read-only BTC/ETH/SOL capture. Inspect the artifact and schema before requesting additional sessions.
5. [ ] Collect independent UTC-day sessions until all symbols pass the gate; prefer materially more coverage than the minimum. Then launch the multi-capture aggregation workflow using successful capture run IDs and inspect provenance, overlaps, gaps, event study and holdout report.
6. [ ] Compare corrected directional event hypotheses and event-agnostic features after fees, spread, slippage and realistic entry assumptions. Require cross-symbol breadth and multiple market regimes; account for multiple testing.
7. [ ] Only after a robust out-of-sample candidate exists, compare it against production Strategy B in a separate read-only backtest. No production changes or real orders without separate explicit authorization.

**Important:** a 4-hour sample remains exploratory. Four qualifying UTC dates with 60 paired minutes each are a minimum screening threshold, not a guarantee of statistical power, full-day coverage, independence or profitability.
