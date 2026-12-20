# Research plan: independent rule-based benchmark

Date: 2026-12-19
Branch: research/rule-based-benchmark
Base: research/portfolio-random-control-365d
Status: planned; no production changes.

## Verified baseline from 365-day walk-forward artifact

Artifact: GitHub Actions run 50470578213, artifact 17303566837.
Universe: 23 symbols, including 21 crypto instruments and two tokenized traditional assets.
Walk-forward: expanding train >=60d, validation 30d, test 30d, step 30d.
Costs in signal metrics: 12 bps assumed; portfolio scenarios 12/20/30/40 bps.

At 12 bps:
- 1h Logistic: 306 signals, mean net +0.01206%, PF 1.0172, 11 time clusters; at 20 bps mean net -0.06794%.
- 1h HGB: 168 signals, mean net -0.20187%, PF 0.6358.
- 4h Logistic: 2,058 signals, mean net -0.22324%, PF 0.8292.
- 4h HGB: 655 signals, mean net -0.29228%, PF 0.7312.
- 12h HGB: 4,884 signals, mean net +0.08265%, PF 1.0583, clustered SE 0.3731%.
- 24h HGB: 2,052 signals, mean net +0.68465%, PF 1.4465, 22 time clusters, clustered SE 0.50067%; at 20/30 bps mean net +0.60465% / +0.50465%. Signal-level result only; no portfolio replay for 24h in this artifact.

4h HGB portfolio at 12 bps:
- 235 trades, total return -21.68789%, PF 0.58058, realized drawdown -27.84984%, 19 independent 72h clusters.
- Random rank control: model beat 19% of 100 random runs across all symbols; 22% in crypto-only pool.
- At 40 bps return -34.84789%.

Important: signal-level metrics and portfolio-level replay are different tests. Do not mix them.
The prior conversational summary contained incorrect 365d 4h portfolio trade count/return and random medians; the values above are taken directly from the downloaded JSON artifact and supersede those claims.

## Next benchmark objective

Build a separate, deterministic rule-based baseline using the exact same panel, fold boundaries, eligibility rules, execution timing, and cost assumptions as the ML models. Keep all work research-only.

Candidate rules:
1. Momentum/trend: direction from lagged 1h/4h/24h returns, with a volatility-normalized threshold.
2. Mean reversion: direction opposite an extreme lagged deviation from EMA/VWAP or rolling range position, only in non-trending regimes.
3. Breakout: close outside a prior rolling high/low channel, with volume expansion; channel must be shifted so the current candle is excluded.
4. BTC regime filter: permit LONG/SHORT only when BTC trend/volatility regime supports the direction; compare with same rules without the filter.
5. Hybrid: rule-generated candidate plus an independently fitted ML confidence filter; evaluate as a separate arm, not mixed into rule baseline.

## Methodology and safeguards

- Features and decisions at time t may use only data available at or before the completed candle t.
- Every rolling breakout boundary must use prior bars only (shift(1)); assert no current/future bar enters the boundary.
- Entries at next candle open; exits at next-open plus fixed horizon, matching existing target definitions.
- Purge forward-label overlap at train/validation/test boundaries; no tuning on test.
- Tune only a small, pre-registered threshold grid on validation; report all tested variants to expose multiple-testing risk.
- Evaluate 1h, 4h, 12h and 24h separately; do not promote 24h signal metrics as a portfolio result.
- Report per-fold results, regimes, LONG/SHORT, symbols, coverage, trade count, mean/median net return, PF, drawdown, 72h cluster uncertainty, and costs 12/20/30/40 bps.
- Portfolio replay: max 5 concurrent positions, one position per symbol, fixed 20% initial-equity allocation, no leverage/compounding; same execution and tie-break rules as existing replay.
- Random controls must use the exact same eligible candidate pool and capacity constraints; add no-trade and always-long/always-short references where valid.
- Add unit tests for no-lookahead, shifted breakout channels, missing data, duplicate symbol, capacity, and cost accounting.
- Keep Strategy A unchanged, do not enable add-ons, do not edit production main.py, DB, secrets, or FadeHost. Real trading remains disabled.

## Acceptance criteria

A candidate is not considered viable unless it:
- beats random ranking and simple unconditional baselines in most independent test folds;
- remains positive after 20 and 30 bps, with 40 bps sensitivity reported;
- has adequate independent time clusters and does not rely on one symbol or one regime;
- survives portfolio constraints and does not show unacceptable drawdown;
- has reproducible tests and a complete artifact.

If no rule passes, report that honestly; do not tune repeatedly against the same test period.


## Results update — 2026-12-19, 365-day run #50482759900

- CI completed successfully at commit c9f5e143; artifact id 17308806964, generated 2026-12-19T12:06:34Z; 23 symbols, 365 days, 9 test folds.
- Rule baselines at assumed 12 bps round-trip were negative overall:
  - 1h momentum -0.12189%, PF 0.6919 (92,664 signals); mean reversion -0.12709%, PF 0.6305 (14,787); breakout -0.10669%, PF 0.7842 (6,665); BTC-regime momentum -0.12590%, PF 0.6921 (50,927).
  - 4h momentum and BTC-regime momentum emitted no test signals. Mean reversion -0.12523%, PF 0.7907 (14,708); breakout -0.19631%, PF 0.7812 (6,649).
  - 12h momentum -0.03946%, PF 0.9649 (97,915); mean reversion -0.04467%, PF 0.9529 (14,533); breakout -0.19030%, PF 0.8621 (6,592); BTC-regime momentum -0.06700%, PF 0.9405 (69,348).
  - 24h mean reversion -0.00837%, PF 0.9938 (14,276), still negative; all others negative.
- All these are signal-level screens, not fills or executable portfolio returns. Costs are flat assumed round-trip deductions, not verified account fees.
- The 4h portfolio replay results must not be interpreted as realistic account P&L: current replay has fixed notional from initial equity, no margin/liquidation model, no mark-to-market, and can show negative ending equity. E.g. mean-reversion replay ending equity -57.51 from 100. Treat as a diagnostic only until capital/margin constraints are modeled.
- Code improvements made after this run:
  - Compute causal rolling breakout channels on the full chronological panel, then select only each fold's test rows; this supplies pre-test warm-up without using future candles.
  - Use rule-specific evidence for ranking momentum, mean reversion, breakout, and BTC-regime momentum.
  - Strengthen breakout test to assert the exact final timestamp and LONG direction; future-return invariance test now changes returns without making labels missing.
- Changes are on research/rule-based-benchmark; production/main unchanged.
- Validation run #50485946883 queued/in progress for commit 3872f80fd454653c10f29f5470400aadeafdb7e3. Do not rely on code changes until CI passes.
- Next: verify this CI; then add tests/logic to diagnose why 4h momentum emits zero signals and redesign portfolio replay with explicit capital, margin and mark-to-market assumptions before comparing account-level profitability.


## Follow-up audit — 2026-12-19, 12:52 UTC

- Confirmed root cause of zero 4h Momentum / BTC-regime Momentum signals: rule module requested `ret_4h`, but `market_research.py` feature schema has no `ret_4h` (it has 1h/3h/6h/12h/24h). Missing column became NaN.
- Fixed in `scripts/rule_based_benchmark.py` commit `d57dea4e45cb6a9d2d3200a3d0e50fb0e7a54488`: exact horizon momentum now derives from per-symbol close `pct_change(horizon)`, using only completed bars.
- Regression test in `tests/test_rule_based_benchmark.py` verifies no `ret_4h` field is present and 4h Momentum/BTC-regime signals are emitted; latest test commit `9d5e6d797c0f04993c0fc9bd76fcd574d751272a`.
- Latest CI run #50489585653: compile, safe-default import, deterministic strategy/research tests, and EVAA helper tests passed. 365-day BingX walk-forward step is still running; artifact not yet uploaded. Earlier queued commits were auto-cancelled by newer commits; latest run is the one to track.
- Rechecked target timing in `market_research.py`: signal after candle t close, entry next candle open (t+1), exit close of candle t+h (actual close time t+h+1). Portfolio replay's stated exit timestamp t+(h+1) is consistent.
- Remaining portfolio replay limitation: fixed 20% initial-equity notional per trade with no margin/maintenance-margin/liquidation or intratrade mark-to-market. It can produce negative equity and is diagnostic only; must not be used as account P&L or strategy acceptance evidence.
- Next: wait for #50489585653, parse its 365-day report, verify 4h rule signal counts/fold distribution and cost sensitivity; then design a separate explicit margin/liquidation replay with conservative assumptions and intrabar OHLC path checks. No production changes.


## Verified 365-day rerun after 4h momentum fix — CI #50489798665

- Run: https://github.com/danil0555/gold-bot/actions/runs/50489798665 — success; all deterministic tests passed and the 365-day BingX report uploaded (artifact 17312196575).
- Artifact generated 2026-12-19T13:40:05Z; 365 days, 23 symbols, 9 walk-forward test folds. Universe includes one tokenized gold product (NCCOGOLD2USD-USDT), so it is not strictly crypto-only.
- 4h Momentum bug is fixed: 94,709 test signals across folds; all nine folds negative at 12bps. Aggregate mean net -0.13262%, PF 0.8167, median -0.17292%, 72h clusters 91, cluster SE 0.02401%. At 20/30/40bps mean net -0.21262/-0.31262/-0.41262%, PF 0.7239/0.6240/0.5395.
- 4h BTC-regime Momentum: 58,361 signals; mean net -0.17379%, PF 0.7705 at 12bps; 8/9 folds negative (fold 7 alone +0.07193%). At 20bps mean -0.25379%.
- 4h Mean Reversion: 14,246 signals; mean net -0.11289%, PF 0.8139; only folds 2 and 3 slightly positive, all other seven negative. At 20bps mean -0.19289%.
- 4h Breakout: 6,820 signals; mean net -0.19063%, PF 0.7906; only fold 6 positive (+0.09398%), remaining eight negative. At 20bps mean -0.27063%.
- Across all 4h rule baselines, none has positive aggregate expectancy even at the 12bps assumed round-trip cost. Therefore none qualifies for further tuning/deployment in current form. This is a valuable negative result: the simple causal rules do not solve the edge problem.
- 24h Mean Reversion is the only rule with a slightly positive signal-level aggregate at 12bps (+0.02565%, PF 1.0188, 13,836 signals, 91 clusters), but it degrades to -0.05435% at 20bps and -0.15435% at 30bps; clustered SE 0.14264% is far larger than the mean. Fold results vary widely (four positive, five negative); not robust and not deployable.
- 12h Momentum and BTC-regime momentum are negative at 12bps (-0.04085%, PF 0.9642; -0.06343%, PF 0.9443). 12h Mean Reversion -0.02201%, PF 0.9771. Breakout -0.19731%.
- 1h all four rules are materially negative at 12bps (means -0.116 to -0.127%, PF 0.65-0.77).
- 24h Momentum -0.13501%, PF 0.921; Breakout -0.22632%, PF 0.8811; BTC regime -0.15403%, PF 0.9086.
- Important replay warning: fixed 20%-of-initial-equity notional, no compounding, no leverage/margin/liquidation, and no intratrade mark-to-market. Several 4h rule replays cross below zero (e.g. Momentum ending equity -100.06 from 100 at 12bps). These are mathematically unconstrained diagnostic sums, NOT feasible account equity or return estimates. Do not compare them as deployable portfolio performance.
- Random ranking controls are conditional on each rule's own eligible signal pool, so they answer only whether ranking helps selection; they do not validate the signal-generation edge. Example 4h Breakout control: model return -45.82%, random median -48.19%, model beats 63% random runs, but this shares the same infeasible replay assumptions and cannot rescue negative expectancy.
- Decision: freeze these four simple rule baselines (no parameter optimization). Next research direction should be diagnosing the actual source of negative expectancy and execution mismatch, not adding more unvalidated rules: verify exact BingX fee tier/round-trip convention, entry/exit prices and candle timestamps, then build a risk-bounded replay with hourly OHLC mark-to-market, capital reservation, bankruptcy stop, funding and conservative adverse intrabar path. Keep ML 24h HGB as a separate holdout candidate only; it is not approved.


## Official BingX cost / liquidation audit — 2026-12-19

- Official BingX perpetual futures fee schedule currently states 0.05% taker and 0.02% maker per execution; fees apply on both opening and closing a perpetual position. Thus a taker-in/taker-out round trip is 0.10% = 10 bps before spread, slippage, funding, or other execution effects. Source: BingX Perpetual Futures Fee Schedule (updated 2025-09-17), https://bingxservice.zendesk.com/hc/en-001/articles/11263240298255-Perpetual-Futures-Fee-Schedule
- Research cost scenario of 12 bps round trip therefore implicitly leaves only ~2 bps for combined spread/slippage if both legs are taker at the public base rate. It is not a conservative all-in assumption for every symbol/market condition. Account-specific rates can differ; BingX API FAQ says to use the account's actual fee rate and product/order type, not a generic rate: https://bingx.com/en/support/articles/18616973128975
- BingX documents funding settlement three times daily at 00:00, 08:00, 16:00 UTC+8 (16:00, 00:00, 08:00 UTC). Funding applies only if a position is open at settlement. 12h/24h holds can cross one or more funding points; current walk-forward labels omit funding, so longer-horizon net returns are overstated/under-specified. Same fee schedule above.
- BingX public fee schedule describes forced liquidation when margin rate <= maintenance margin rate + taker fee; maintenance margin rate stated as 0.5%, with liquidation at bankruptcy price and loss of initial margin in the described case. This is not sufficient alone to reproduce liquidation: need actual mark-price path, leverage, margin mode, position tier, and exchange liquidation rules. No liquidation simulation should be invented from this single rule.
- Official BingX API FAQ states account-specific USDⓢ-M trading commission can be queried through the trading fee rate endpoint. Future read-only validation may use a narrowly scoped read-only API credential only if user explicitly chooses to connect it; never request secrets in chat and never enable order permissions.
- Consequence: 12bps is a low optimistic scenario, not a proven all-in cost. Before further strategy search, establish fee-rate basis (maker/taker per leg), spread/slippage model, funding inclusion, and mark-price liquidation data. Do not tune thresholds against assumed 12bps until the cost convention is pinned down.

## Latest 365-day refresh — CI #50498090400 (2026-12-19 15:08 UTC)

- Run: https://github.com/danil0555/gold-bot/actions/runs/50498090400 — success; artifact 17314799677; generated 2026-12-19T15:08:13Z; 23 symbols, 9 folds.
- This is a refreshed rolling 365-day window, not a byte-for-byte reproduction of the earlier report. The selected signal thresholds are learned on each fold's validation set; aggregate signal metrics below must be read together with fold eligibility.
- 4h Logistic:
  - Only fold 9 passed validation (validation_candidate_only); folds 1–8 abstained and emitted zero test signals.
  - Fold 9 produced all 482 test signals: mean net +0.51598%, PF 1.411, clustered SE 0.25395%, 10 time clusters at assumed 12 bps.
  - The 4h portfolio replay then took 134 trades and lost 9.23021% from 100 initial equity; PF 0.81571, realized-only drawdown -21.68856%, 10 clusters. This replay still omits intratrade mark-to-market and actual margin/liquidation. The positive signal-level fold does not translate into a positive constrained portfolio.
- 24h HistGradientBoosting:
  - Only folds 2 and 9 passed validation and emitted test signals; folds 1 and 3–8 abstained.
  - Fold 2: 1,529 test signals, mean net -0.32655%, PF 0.7797.
  - Fold 9: 803 test signals, mean net +2.31845%, PF 3.8027.
  - Aggregate: 2,332 signals, mean net +0.58423%, PF 1.4649, clustered SE 0.56752%, 20 clusters at 12 bps. At 20/30 bps mean net remains +0.50423%/+0.40423%, but this aggregate combines one negative and one very positive 30-day test fold. No portfolio replay exists for this 24h model.
- Decision: both results remain research-only. The 4h Logistic result is one-fold-only and loses under the existing portfolio constraint; 24h HGB is two-fold-only and highly regime-dependent. Neither meets the acceptance criteria. Do not deploy or tune on these same test periods.
- The execution-cost primitives and data collector are separate research work. They are not integrated into this walk-forward report and do not yet alter the above PnL calculations.
- The 365-day run is now manual-only on this branch (workflow_dispatch); ordinary commits run fast tests without repeating the full data pull.



## Independent artifact re-audit — run #50498090400, artifact 17314799677

Downloaded and parsed the ZIP directly on 2026-12-20. Generated UTC 2026-12-19T15:08:13Z. This section supersedes any conversational figures not matching this artifact.

Universe/data:
- 23 instruments, 22 crypto pairs plus NCCOGOLD2USD-USDT tokenized gold; 365d window, 9 disjoint 30d test folds, 91 nominal 72h time blocks in aggregate.
- BTC and ETH each have 8,999/8,999 hourly rows, no missing/off-grid rows. Tokenized gold has 8,315/8,999 rows (684 missing hours, 7.601%, largest gap 49h). Cross-sectional universe is therefore not uniformly complete.
- Report is generated from code version at artifact run; latest branch head later contains docs-only commit 3c8cdc3. No active run remained on the branch at re-audit.

Rule signal-level results, all 12 bps assumed round-trip:
- 1h:
  - Momentum: 93,412 signals, mean -0.12442%, PF 0.6726, SE 0.00783%; positive folds 0/9. Fold means: -0.10691, -0.10528, -0.14064, -0.14273, -0.14445, -0.11996, -0.13830, -0.08061, -0.13977.
  - Mean reversion: 14,900, -0.12098%, PF 0.6381, SE 0.01325%; 0/9. Folds: -0.17835, -0.12199, -0.07355, -0.07793, -0.12519, -0.13646, -0.08692, -0.18822, -0.06702.
  - Breakout: 6,576, -0.11559%, PF 0.7604, SE 0.02689%; 0/9. Folds: -0.04214, -0.06129, -0.11084, -0.22768, -0.11861, -0.03131, -0.16703, -0.17064, -0.14166.
  - BTC regime momentum: 51,442, -0.12780%, PF 0.6768, SE 0.01282%; 0/9. Folds: -0.11777, -0.13218, -0.13722, -0.14330, -0.14976, -0.10889, -0.10867, -0.08331, -0.16943.
- 4h:
  - Momentum: 94,627, -0.13001%, PF 0.8100, SE 0.02470%; 0/9. Folds: -0.05685, -0.15778, -0.12674, -0.26521, -0.13168, -0.09293, -0.00921, -0.14860, -0.18079.
  - Mean reversion: 14,828, -0.11337%, PF 0.8048, SE 0.03199%; 2/9. Folds: -0.17838, +0.00947, +0.01832, -0.06173, -0.15445, -0.12919, -0.26148, -0.11577, -0.13375.
  - Breakout: 6,549, -0.19145%, PF 0.7813, SE 0.07458%; 1/9. Folds: -0.13857, -0.30085, -0.08844, -0.52289, -0.08737, +0.15661, -0.28224, -0.55970, -0.04283.
  - BTC regime momentum: 58,564, -0.17179%, PF 0.7624, SE 0.03855%; 1/9. Folds: -0.21611, -0.23687, -0.14446, -0.29529, -0.16243, -0.10346, +0.07470, -0.31168, -0.16593.
- 12h:
  - Momentum: 97,613, -0.03213%, PF 0.9702, SE 0.08158%; 3/9. Folds: -0.29727, -0.15611, +0.06125, -0.14417, -0.10543, +0.48093, +0.27625, -0.28401, -0.11510.
  - Mean reversion: 14,654, -0.02857%, PF 0.9689, SE 0.08005%; 4/9. Folds: +0.13710, +0.21080, +0.32808, -0.13284, -0.09565, -0.17146, -0.44743, +0.06191, -0.24094.
  - Breakout: 6,508, -0.23299%, PF 0.8289, SE 0.13525%; 3/9. Folds: -0.33619, -0.45961, +0.16241, -0.57574, -0.20624, +0.33972, +0.25244, -0.85824, -0.78623.
  - BTC regime momentum: 70,219, -0.05693%, PF 0.9476, SE 0.11195%; 3/9. Folds: -0.60285, -0.31417, +0.30898, -0.11410, -0.16140, +0.50553, +0.34970, -0.46999, -0.05144.
- 24h:
  - Momentum: 98,340, -0.12793%, PF 0.9215, SE 0.16067%; 4/9. Folds: -0.81157, -0.19116, +0.39378, +0.08546, -0.23054, +0.25065, +0.25192, -0.43207, -0.44661.
  - Mean reversion: 14,414, +0.04499%, PF 1.0347, SE 0.13445%; 4/9. Folds: +0.82008, +0.25196, +0.31399, -0.20310, -0.01281, -0.24059, -0.57215, +0.06214, -0.37386.
  - Breakout: 6,401, -0.23585%, PF 0.8706, SE 0.21963%; 3/9. Folds: -0.82676, -0.63062, +0.34231, -0.14968, -0.29589, +0.93510, +0.12921, -0.80363, -1.20522.
  - BTC regime momentum: 81,451, -0.14759%, PF 0.9087, SE 0.19590%; 4/9. Folds: -1.03249, -0.27957, +0.67546, +0.10012, -0.25951, +0.30289, +0.20925, -0.60764, -0.38885.

Cost sensitivity (signal-level mean net return, bps are flat round-trip deductions):
- 12h mean reversion: -0.02857 / -0.10857 / -0.20857 / -0.30857% at 12/20/30/40 bps.
- 24h mean reversion: +0.04499 / -0.03501 / -0.13501 / -0.23501%.
- All other rule/horizon combinations are already negative at 12bps and decline by 0.08/0.18/0.28 percentage points at 20/30/40 bps respectively.
- No rule qualifies for deployment. 24h mean reversion is only a weak research lead; SE (0.13445%) exceeds mean (+0.04499%), only 4/9 folds positive, and it turns negative at 20bps.

4h portfolio replay — explicitly diagnostic, NOT feasible account P&L:
- All runs have max concurrent positions 5, fixed notional 20% of initial equity per trade, no compounding, no leverage/margin/maintenance margin/liquidation, and no intratrade mark-to-market. Because fixed notional is not reduced with equity and losses are not bounded by margin, ending equity can become negative. Do not interpret these as realizable returns or drawdowns.
- Momentum: 8,055 trades; -223.259% at 12bps; PF 0.80943; realized drawdown -220.254%. At 20/30/40bps: -352.139/-513.239/-674.339%.
- Mean reversion: 5,111 trades; -160.219% at 12bps; PF 0.74887; drawdown -165.687%. At 20/30/40bps: -241.995/-344.215/-446.435%.
- Breakout: 3,235 trades; -46.829% at 12bps; PF 0.90677; drawdown -62.027%. At 20/30/40bps: -98.589/-163.289/-227.989%.
- BTC regime momentum: 7,191 trades; -205.162% at 12bps; PF 0.80320; drawdown -208.546%. At 20/30/40bps: -320.218/-464.038/-607.858%.
- Random ranking controls are run on a crypto-only subset of each rule's eligible pool, while the top-level portfolio replay above includes the full 23-symbol panel. Therefore model_return_pct in random_control_12bps is NOT directly comparable with the top-level portfolio result. Within that crypto-only conditional control: momentum model -194.861%, beat 59% of 100 random rankings; mean reversion -148.864%, beat 36%; breakout -47.626%, beat 52%; BTC regime momentum -199.656%, beat 36%. These still inherit the invalid unconstrained replay and only test ranking conditional on already-generated signals, not signal edge. Random medians: -199.562%, -147.399%, -47.833%, -192.100% respectively.
- Portfolio replay exists only for 4h. No account-level portfolio results for 1h/12h/24h are present. Do not imply that each horizon had a portfolio replay.

Research decisions:
1. Freeze all four rule families; do not tune against these same 9 test folds.
2. Do not use any existing portfolio replay as account-level evidence. A valid simulator requires explicit notional vs margin semantics, leverage, maintenance margin and liquidation tiers, mark-price intrabar path, capital reservation, concurrent exposure and stop gap handling. Do not invent these values; obtain exchange product/account settings or keep a conservative unlevered research scenario clearly labeled.
3. Prioritize a separate shadow-execution capture and a risk-bounded replay after the actual fee-rate convention, spread/slippage and funding treatment are pinned down.
4. Keep 24h mean reversion as a frozen hypothesis only; validate on a genuinely new future holdout after costs and execution are modeled. No parameter tuning/deployment.
5. The random-control comparison is conditional on rule eligibility and has a universe mismatch versus the main replay. Fix that mismatch before future comparisons.
