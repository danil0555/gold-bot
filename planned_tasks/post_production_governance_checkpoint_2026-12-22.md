# Post-production governance checkpoint — 2026-12-22

## Integration
- PR #238 merged into research/market-walkforward-regimes: BingX REST rate-limit cooldown for REST 100410 and HTTP 418/429. Merge commit d90b12e03da7190d8d0a6a3332e6fbe902195bd7.
- Validation run #50902903897 (commit d90b12e) completed success.
- PR #239 merged into research/telegram-mini-app: read-only Control tab for Execution Risk, Model Lifecycle, LLM structural guard, Decision-Post Audit, Dynamic Ensemble/Replay. Merge commit 4a2b36ca2d8d4e5b9f371164d10f550521b79b8e.
- Mini App prototype validation after merge passed: run #50902993275.
- Detailed implementation contracts: planned_tasks/post_production_governance_layers_2026-12-22.md.
- Runtime APIs for A–E are not connected. Control tab labels them as planned/not connected. Public deployment workflow was skipped because its manual publication confirmation was not invoked; current public Pages build is unchanged.

## Smoke capture after rate-limit fix
Run #50902903897 artifact: bingx-microstructure-smoke.
- 3-minute read-only capture, BTC/ETH only.
- 4,637 WebSocket messages; 6 REST kline requests; 30 REST rows saved; 0 REST errors.
- 14 closed minute candles (7 each), 6 minute_features, 12 derivatives snapshots.
- No BingX 100410 occurred, so the new cooldown branch was not exercised. This is only a short connectivity check, not sustained-load validation.
- Event study artifact had 0 qualifying events and 0 independent 24h clusters; all hypotheses report insufficient evidence.

## 180-day walk-forward result
Run #50902903897 artifact: market-walkforward-regimes-180d.
- 180 days, 29 current BingX contracts, 4,559 expected hourly rows per symbol, 3 rolling folds, assumed 12 bps costs.
- Only 2/29 symbols had small hourly gaps (1 hour and 2 hours).
- Universe includes non-crypto tokenized instruments (gold, index, oil, equity-related contracts); it is not the same as the live 14-coin scanner.
- Feature inputs are hourly OHLCV and aggregate proxies, not historical trade-by-trade flow or order-book replay. No execution/portfolio simulation, funding cashflows, overlapping positions or margin simulation.

No model qualifies for promotion:
- 4h HGB: fold 1 test mean net -1.5354%, PF 0.1421 (83 signals); fold 3 +0.28252%, PF 1.4088 (110 signals). Strong fold instability.
- 12h logistic: two negative test folds (-0.04682%, PF 0.9728; -0.35408%, PF 0.8536), one positive fold (+1.03463%, PF 1.8087). Not stable.
- 24h HGB: only one fold produced signals (+0.18886%, PF 1.1365 at 12 bps); the other folds abstained. At 30 bps the one active fold is near break-even (+0.00886%, PF 1.006).
- All models remain research-only. No strategy/ensemble activation.

## Next gates
1. Run a sustained 2.5–4.5 hour read-only capture on research/market-walkforward-regimes after the REST cooldown merge. Compare 100410 count, WebSocket gaps/reconnects, per-symbol closed-candle coverage and feature counts against Run #13.
2. Do not start slippage quantile training until synchronized trade + sequenced depth coverage is demonstrated over multiple independent windows.
3. Build A's live data-freshness/coverage API first; then add tail-cost estimates only after sufficient execution-like observations.
4. Keep C isolated from signal delivery: LLM guard rejects only the explanation artifact; the original decision remains unchanged.
5. Keep B retirement, D execution-quality feedback and E dynamic ensemble in research/shadow until the full OOS and data-quality gates pass.

Production main, active strategy/risk, production DB, FadeHost and real orders remain unchanged.


## Mini App runtime integration — 00:43 MSK
- PR #241 merged into `research/telegram-mini-app`: https://github.com/danil0555/gold-bot/pull/241
- Merge commit: `0853434536c23cf06df896b18f4467af0cc1e152`.
- Control tab now reads the selected symbol's public BingX REST depth snapshot while the tab is active, polling every 3 seconds.
- Live read-only fields: snapshot age, best bid/ask spread in bps, and top-20 depth notional imbalance.
- Freshness: FRESH <=5s; DEGRADED >5s and <=10s; UNRELIABLE >10s or invalid data. Values are cleared on unreliable state.
- The metric is a static-book diagnostic, not trade-flow toxicity, slippage, CVaR, execution quality or a signal.
- Both PR validation jobs passed: Mini App prototype validation and read-only API/Worker validation. Post-merge validation run #50906220619 is queued; verify it before any publication.
- Pages publish run #50906220526 was skipped by the explicit manual-approval gate. Public Mini App has not changed.
- B/C/D/E remain not connected; their backend data contracts and source systems do not yet exist in the current public read-only Worker. No live model lifecycle, LLM inference or execution feedback is fabricated.

- Public read-only Mini App publication was explicitly authorized previously; after PR #241 validation, trigger the guarded Pages publish using the approved commit marker. No private bot or trading data is included in the Pages artifact.
