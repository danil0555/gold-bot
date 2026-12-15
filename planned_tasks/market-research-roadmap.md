# Market research roadmap — research-only

**Updated:** 2026-12-02  
**Research branch:** `research/market-walkforward-regimes`  
**Latest research head:** `1afec1539267147bfb11c156f9ff225460e3cb33` (PR #123 merged; post-merge workflow #46890032085 passed)  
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


## Authoritative checkpoint — 2026-12-02 (after PR #124 and completed PR #123 research validation)

- GitHub `main` is `ac41310734f15a31940ff4206672527fa06a8027`. PR #124 (documentation-only context/archive) merged successfully as this SHA. Exact-head CI run #46890496408 passed on `5a961565b530abd525d6f5e0ea1c7932ee3f02a7`; all production regression steps completed successfully. PR #124 changed documentation only.
- PR #123 remains research-only on `research/market-walkforward-regimes`, merge SHA `1afec1539267147bfb11c156f9ff225460e3cb33`. Post-merge workflow #46890032085 completed successfully (run updated 2026-12-02 13:27:52 UTC); compile/import, deterministic research tests, EVAA helper tests, 3-minute read-only BingX microstructure smoke, event-study pipeline and 180-day walk-forward report all completed.
- Inspected artifacts from #46890032085: `market-walkforward-regimes-180d` (artifact 15609575702), `microstructure-event-study-smoke` (15609081265), and `bingx-microstructure-smoke` (15607514127). The smoke event study had only 6 rows across BTC/ETH, zero detected events, and insufficient independent clusters; this validates pipeline execution only, not a market edge.
- 180-day BingX-only walk-forward report: 28 symbols, three expanding train/validation/test folds, 12 bps baseline round-trip cost. No model is approved. At 12 bps, 24h Logistic produced 1,451 signals, mean net return -0.53862%, PF 0.7716; 24h HGB produced 3,122 signals, mean net return -0.16013%, PF 0.8732. 4h HGB produced 690 signals, mean net return -0.55411%, PF 0.4712; 4h Logistic and both 1h/12h model families produced no signals. Raising modeled costs to 20/30 bps worsened results. These are directional research screens, not executable portfolio backtests.
- Data limitations remain: current listed universe and current quote-volume selection create survivorship/universe bias; funding cashflows, bid/ask execution, spread/slippage calibration, liquidation/OI history, portfolio sizing, overlap and margin are not fully simulated. Some symbols had missing hourly intervals (including a 49-hour gap in NCSINASDAQ1002USD-USDT and 50 hours in NCSISP5002USD-USDT); BTW-USDT had 256 leading missing hours. Do not silently drop outliers or gaps.
- PR #123 merger/holdout implementation has passed exact-head CI #46889841218 (92 deterministic strategy/research tests + 5 EVAA tests) and post-merge workflow #46890032085. The real multi-capture aggregation workflow has not yet been run on multi-day captures.
- Next: start one 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT using the existing manual GitHub Actions workflow; inspect the artifact/schema and collector coverage before requesting further sessions. A single 4h run is exploratory only. Then gather separate UTC-day captures, run the provenance-safe multi-capture workflow, and evaluate holdout/event-study only after the coverage gate. Repeat the bounded historicalTrades cursor probe on a second symbol/time window when the manual workflow is available.
- Current GitHub integration exposes read-only workflow inspection but no workflow_dispatch action in this session; the user must start the capture from GitHub Actions UI. No capture is running as of this checkpoint.
- Production boundary unchanged: no main.py/Strategy B filter, risk/leverage/SL/TP, production DB, credentials, signal delivery, real-order execution, FadeHost or deployment changes. Real orders remain disabled; no model is approved for production.


## Platform evolution — 2026-12-15

The product direction is now broader than replay-only strategy research: build a lightweight, event-driven multi-horizon market-analysis platform, with asynchronous AI news interpretation and a separately hosted read-only Telegram Mini App. This remains a staged proposal, not authorization to change production.

- Architecture specification: [ai-event-driven-platform-architecture.md](ai-event-driven-platform-architecture.md).
- First slice: read-only audit of actual WebSocket channels, scan scheduling, add-on arbitration, signal persistence/delivery, latency and memory; then deterministic event-queue design/tests.
- Current code subscribes to public `@trade` streams and builds diagnostic 1m candles but the market scan still runs in cycles with a 60s pause after each completed cycle. Verify event semantics and data integrity before using WS events as strategy triggers.
- Do not load a local LLM on FadeHost (256 MB), do not call an LLM per tick, and do not weaken B filters to inflate alert count. External AI news analysis must be asynchronous and fail-open for the market scanner.
- Separate scalp/intraday/swing/position horizons; keep B frozen and C/D/E shadow-only until independent cost-aware validation. Keep Mini App read-only initially and host its static UI separately from the constrained bot runtime.
- No production code, DB/schema, risk, credentials, order execution or deployment changes are authorized by this roadmap update.


## Matrix replay #49635180999 — 2026-12-15 late checkpoint
- [x] Run #49635180999 completed successfully on `main` SHA `225625f2ae67306155a629e5c399c81307c373e2`; artifact ID 16925329424, 6,085,445 bytes.
- [x] Confirmed closed UTC window 2026-12-15 08:00–20:00 UTC; 14/14 symbols and 10,080 evaluations per strategy. Immediately previous run #49502425961 covered 2026-12-14 20:00–2026-12-15 08:00 UTC; windows are exactly contiguous and non-overlapping.
- [x] Archive counts: B 5 unique (26 accepted scan rows), C 34 (170 rows), D 12 (12 rows), E 24 (24 rows). Full strategy/side/horizon summary: `research/multi-strategy-matrix-replay/2026-12-15-run-49635180999.md`.
- Decision: no strategy promotion or filter changes. B remains frozen; C/D/E shadow-only. Outcomes are hypothetical OHLC first-touch labels, not cost-aware fills or PnL.
- [ ] Next matrix replay: dispatch only after 2026-12-16 08:00 UTC / 11:00 Moscow to capture 2026-12-15 20:00–2026-12-16 08:00 UTC without overlap. Workflow uses 4h-aligned closed windows; dispatch earlier repeats/overlaps prior data.
- [ ] Continue Phase 0/1 event-driven research in an isolated branch: offline normalized trade events, signed taker flow from verified `m` semantics, bounded per-symbol accumulator/coalescing queue, gap/reconnect/freshness tests. No production `main.py` integration until deterministic tests and measured resource/latency gates pass.
- [ ] Keep separate asynchronous news analysis and read-only Mini App architecture work outside the critical market scan. No local LLM on 256 MB FadeHost, no LLM per tick, no DB/runtime/deployment changes.


## Event-driven market core checkpoint — 2026-12-15
- [x] PR #181 merged (docs/archive replay #49635180999), CI run #49639684477 passed.
- [x] PR #182 merged to main at `d4fb210f5e152dc0434460deb60b34d1d7735df6`; exact-head full validation #49640585268 passed. Added offline trade normalizer, bounded rolling features, gap/reconnect-safe minute aggregation, pending-event coalescing queue and tests. No production `main.py` change; CI guards this isolation.
- [ ] PR #183 adds single-flight per-symbol scheduling and documented BingX aggressor-flow features; exact-head CI #49641265443 pending. Merge only on full success.
- [ ] After PR #183, benchmark synthetic 14-symbol event load for bounded memory, throughput, queue coalescing and p50/p95/p99 processing latency; do not connect to live runtime yet.
- Protocol: official BingX swap WS docs show `data` as an array and define `m=true` aggressive sell / `m=false` aggressive buy. Unknown flags remain excluded; signed trade flow is not order-book imbalance.
- Production gates unchanged: B frozen, A benchmark, C/D/E shadow-only, real orders off, no DB/schema/risk/deploy change, no local LLM on 256MB FadeHost.
- Next matrix replay: after 2026-12-16 08:00 UTC / 11:00 Moscow, branch main, lookback 12h.


## Event-driven market core — merged checkpoint 2026-12-15
- [x] PR #182 merged to main at d4fb210f5e152dc0434460deb60b34d1d7735df6; exact-head full Python validation #49640585268 passed.
- [x] PR #183 merged to main at b156d2143f44e6e9c88ba34fecbc3385d918998c; exact-head full Python validation #49641265443 passed.
- [x] PR #184 continuity/context documentation merged at b351bee03890c9c49228d8a3381819d60c0d3c39.
- Research core is inert: not imported by main.py and not connected to WS/REST scanner, Telegram, DB or orders. CI explicitly guards this.
- Implemented bounded immutable trade-event normalizer, deduplication, rolling 60s trade features, conservative minute bars, gap/reconnect handling, single-flight scheduler and documented signed aggressor flow with unknown-flag coverage.
- Next: synthetic 14-symbol load benchmark (p50/p95/p99, memory, coalescing/overflow), then feed-health and WS/REST reconciliation. Do not connect live scanner yet.
- Production boundaries unchanged: B frozen; A benchmark; C/D/E shadow-only; real orders off; no DB/schema/risk/SL/TP/deploy change; no local LLM on 256MB FadeHost.
- Next 12h matrix replay: dispatch after 2026-12-16 08:00 UTC / 11:00 Moscow, main, lookback_hours=12.


## Synthetic event-core benchmark — 2026-12-15
- [x] PR #186 merged at 4d85886b3aa200a837df9e40110af45efec3d9e8 after exact-head full Python validation #49642093007 passed.
- [x] Synthetic benchmark: 14 symbols × 1,500 events = 21,000 events; 27,794 events/sec on GitHub runner; p50 0.0216 ms / p95 0.0296 ms / p99 0.0355 ms; tracemalloc peak 3,941,598 bytes including latency sample storage.
- [x] Scheduler coalesced 21,000 events into 14 follow-ups; zero overflow; no pending/running work left. Artifact #16928686182 retained until 2026-12-29.
- Limitation: runner benchmark is not FadeHost performance; no inference about the 256 MB host from these measurements.
- Next: feed-health + stale/reconnect coverage metrics, WS/REST reconciliation and fixture comparison; only after that consider live shadow subscriber. Keep main.py unchanged for now.
- Production boundaries unchanged: B frozen, A benchmark, C/D/E shadow-only, real orders off, no DB/schema/risk/deploy change.


## WS/REST closed-candle reconciliation — merged 2026-12-15
- [x] PR #188 merged at f478b0cad1bc0b8fe3cdb06fac53aa536a79ad44 after exact-head full validation #49642845906 passed.
- Added read-only scripts/ws_rest_reconciliation.py and deterministic tests. Reports closed-candle overlap, missing minutes, invalid/duplicate inputs, OHLC divergence in bps and volume divergence in percent.
- Enforces 2s close grace by default; no source blending, gap filling, or authority promotion. Existing REST path remains authoritative for Strategy B.
- CI guard ensures main.py does not import the reconciliation module.
- Next: per-symbol feed-health state and replayable WS/REST fixtures, then consider separate live shadow-only observer under explicit resource caps.
- Keep B frozen; A benchmark; C/D/E shadow-only; real orders off; no DB/schema/risk/deploy change; no local LLM on 256MB FadeHost.
- Next 12h matrix replay: dispatch after 2026-12-16 08:00 UTC / 11:00 Moscow, main, lookback_hours=12.


## Per-symbol feed health — merged 2026-12-15
- [x] PR #190 merged at 8c62c7c49b3accab5da7831473b22d6c5205c075 after exact-head full Python validation #49643498449 passed.
- Added pure feed-health classifier for no data, stale exchange/receive timestamps, stream epoch mismatch, missing minute intervals, queue backlog, maker-flag coverage and WS/REST reconciliation state.
- Output is diagnostic only: shadow-observation eligibility may be false; trade_authorization is always false. CI ensures main.py does not import it.
- Next: actual replayable WS/REST fixtures and deterministic feed-health event harness, then a separately reviewed shadow-only observer under explicit 256MB resource caps.
- Keep B frozen; A benchmark; C/D/E shadow-only; real orders off; no DB/schema/risk/deploy change; no local LLM.
- Next 12h matrix replay: dispatch after 2026-12-16 08:00 UTC / 11:00 Moscow, main, lookback_hours=12.


## Feed-health replay harness checkpoint — 2026-12-16
- [x] PR #192 merged to main at `7baf81b0e83b82da149d2e771962e8c6f068bfb2`; exact-head CI #49645553181 passed the full required Python validation, including replay tests and main.py isolation guard.
- [x] Bounded offline JSONL feed-health replay implemented and tested; 32 MiB / 100k record caps; counts states/transitions; rejects missing fields and per-symbol time regressions; refuses overwrite; trade authorization always false.
- [ ] Obtain genuine, timestamped WS/REST closed-candle fixtures. Do not invent/synthesize fixture data. Test 2-second close grace, alignment, duplicates, gaps, OHLC bps and volume percentage divergence across supported symbols.
- [ ] Keep WS/REST reconciliation read-only; do not blend sources or feed partial WS candles into Strategy B. No live subscriber until fixture and resource gates pass.
- Production boundaries unchanged: A frozen baseline, B frozen production strategy on REST closed candles, C/D/E shadow-only, real orders off, no DB/schema/risk/deploy change, no FadeHost restart.
- User action: on 2026-12-17 at 11:00 Moscow launch the non-overlapping 12h matrix replay on main with lookback_hours=12 and send the completed run URL.


## WS/REST artifact replay — 2026-12-16
- [x] PR #193 merged: `4468b3605da12e6fe0417bd441bf1ded13eea21c`; exact-head CI #49647410262 passed.
- [x] Added read-only adapter for genuine historical provider-WS SQLite captures and public BingX Swap REST V3 1m candles, with deterministic adapter tests.
- [x] Added manual workflow `.github/workflows/ws-rest-artifact-reconciliation.yml`; default artifact ID `16053276961` (7 symbols × 241 closed candles). Artifact expiry: 2026-12-21.
- [ ] User/operator action: run workflow on branch `main` with artifact ID `16053276961`; inspect uploaded report for coverage/alignment and OHLCV divergence. Then repeat with `15660041942` if valid.
- [ ] Only after real report review: validate timestamp alignment, close grace, duplicate/missing intervals and reconciliation thresholds. No source blending; Strategy B remains REST-only.
- No runtime import, DB/schema, strategy, risk, orders, secrets, FadeHost or deployment changes; no restart.
- Next 12h matrix replay: reminder is set for 2026-12-17 11:00 Moscow, branch `main`, `lookback_hours=12`, only if previous run has finished.
