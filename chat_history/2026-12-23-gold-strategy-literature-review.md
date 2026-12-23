# 2026-12-23 — GOLD strategy literature review and research direction

## User request
Пользователь попросил не терять историю чатов/контекст разработки и вернуться к логике GOLD SCALPER: найти публичные результаты длительных исторических исследований золота, сравнить стратегии и методы анализа, затем отбирать полезное для бота.

## Context retention
- Подтверждено ведение репозиторной истории: `chat_history/`, индекс `chat_history/INDEX.md`, `planned_tasks/`.
- Важные решения, результаты, exact SHA, PR/Actions, ограничения и следующие шаги должны оставаться восстановимыми.
- В этой сессии добавлен research review `research/gold-strategy-literature-review-2026-12-23.md`.
- Commit с research review: `fed97be5eda66729d48922a706cc8168218bf802`.
- Обновление chat index: `cde6f5adcdd18d5590024b2e2b8b0a0d027a18ec`.
- Обновление planned task: `b1236c49ff05d5cae9bf84ec863a5d3dd2c4ef9d`.

## Literature findings (first-pass)
1. Baur et al. (2020), >4,000 seasonal/technical/fundamental timing rules: some apparent timing gains, but not robust to data snooping and restricted to specific subsamples. DOI https://doi.org/10.1016/j.irfa.2018.11.008
2. Batten et al. (2018), 5m spot precious metals 2008–2015, 66,297 MA combinations: conventional parameters not predictive; selected longer settings had some gold predictability, with OOS/bootstrap analysis. DOI https://doi.org/10.1016/j.intfin.2017.06.005
3. Jin (2022), 5m Shanghai gold futures 2018–2021: intraday technical edge did not persist after costs, market conditions and data-snooping controls. DOI https://doi.org/10.1016/j.intfin.2021.101481
4. Cohen (2022), 20 years daily futures; 10y train/optimize + 10y test; linear regression, Darvas Box, Bollinger Bands. Linear regression was strongest of the three for gold; observed win rates around mid-40s and PF roughly 1.06–1.32 for some settings; Bollinger variants sometimes had higher win rate but PF near 1.0–1.25. DOI https://doi.org/10.3390/math10071134
5. Szakmary et al. (2010), 48y monthly data/28 commodity futures: dual moving-average/channel trend-following results positive net costs in at least 22 markets; multi-commodity/monthly evidence, not proof for intraday gold. DOI https://doi.org/10.1016/j.jbankfin.2009.08.004
6. PLOS ONE (2017) precious metals intraday stylized facts: 5m 2000–2015; periodicity in returns/volatility/volume/spread, volume concentrated around European/US session overlap. DOI https://doi.org/10.1371/journal.pone.0174232
7. Iwatsubo et al. (2018): intraday gold futures market microstructure differs by session; informed activity more prevalent in New York day session. DOI https://doi.org/10.1016/j.jcomm.2018.01.002
8. Chicago Fed Letter (2021): inflation expectations, real rates and macro pessimism as gold price drivers. https://www.chicagofed.org/publications/chicago-fed-letter/2021/464

## Conclusions
- No evidence justifies naming one universal best strategy or copying external backtest returns.
- Intraday indicator edges are inconsistent and vulnerable to costs, venue differences and multiple testing.
- Longer-horizon commodity trend following has broader support but cannot be directly extrapolated to 1m/5m leveraged BingX GOLD.
- Win rate alone is not objective; measure net expectancy, PF, drawdown, tail loss, turnover, costs and independent sample size.
- Research candidates only: regime-gated trend/channel, volatility breakout/retest, range-only zone rejection, session/liquidity features, macro-event risk filters, simple lagged-return/regression model, order-flow features only after feed quality validation.

## Required validation protocol
- Longest available target-contract history; do not silently splice COMEX/XAUUSD proxy into BingX series.
- UTC timestamps, closed candles, no look-ahead, point-in-time macro data.
- Walk-forward OOS and untouched final holdout; purge/embargo overlapping labels.
- Bid/ask spread, actual contract fees, slippage, funding, latency, gaps and stressed costs.
- Baselines: always-flat, random entries, simple trend, simple mean reversion.
- Multiple-testing correction, block/cluster bootstrap, long/short and regime splits.
- Offline replay first; shadow markout second. No changes to Strategy A/B, production runtime, risk or real-trading flag.

## GOLD chart PR status at checkpoint
- PR #284 remains Draft; not merged or published.
- Exact-code-head browser run #51312141342 was still running at last poll, installing Chromium/WebKit. No pass/fail conclusion.
- Chart redesign code checkpoint: `76d6b2868e4991d9b476b52ec0349108495311b4`.
- PR #284: https://github.com/danil0555/gold-bot/pull/284
- Run: https://github.com/danil0555/gold-bot/actions/runs/51312141342

## Safety / scope
No production code, DB/schema, Strategy A/B, real orders, account connection, secrets, risk or leverage settings changed. Literature findings are not trading advice and not proof of expected returns.

## Next steps
1. Verify documentation commits and PR head after this documentation update; inspect any triggered exact-head checks.
2. Finish PR #284 exact-head browser validation; do not merge/publish until checks pass and diff is reviewed.
3. Build a common offline benchmark harness for the research candidates. Do not add indicators/strategies to the live GOLD engine before independent OOS evidence.
