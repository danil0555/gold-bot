# 2026-12-01 — full-window label integrity and 180-day walk-forward audit

## Verified checkpoint
- PR #115: https://github.com/danil0555/gold-bot/pull/115
- Research-only branch `research/walkforward-outlier-audit` merged into `research/market-walkforward-regimes`, not production `main`.
- Exact PR head: `4a291236490850d4601a0b92d7d3861412683136`.
- Exact-head Actions run #867: https://github.com/danil0555/gold-bot/actions/runs/46716759790 — completed successfully. Compile/import, deterministic tests, read-only BingX microstructure smoke, event-study smoke, 180-day walk-forward and artifact uploads all succeeded.
- Research merge commit: `16bf637b49895d92e5e00d8ae88d52bf141fbe39`.

## PR #115 changes
- Full expected hourly fetch-window coverage: leading, internal and trailing missing bars, off-grid rows and largest gap.
- Bounded best/worst signal attribution rows per horizon/model.
- Forward target labels now require every candle from next-open entry through horizon close to be present; valid endpoints no longer allow a label to bridge an internal missing candle.
- Regression tests cover 4h and 24h windows with valid endpoints but an internal missing candle.
- Stabilized collector kline test fixture to use one captured wall-clock timestamp and avoid minute-boundary flakiness.
- No production code, Strategy B, DB, credentials, orders or deployment changes.

## Artifact #867 — 180-day findings
- Artifact: `market-walkforward-regimes-180d`, ID `15525326921`; inspected from exact run #867.
- 30 symbols, 4,559 expected hourly rows each, 37 features, 3 expanding walk-forward folds.
- Full-window data quality: 28/30 symbols have no missing/off-grid rows; `NCSINASDAQ1002USD-USDT` has 49 internal missing hours (1.075%, largest gap 49h); `NCSKANTHROPIC2USD-USDT` has 2 internal missing hours (0.044%); no leading/trailing gaps in this fetched window. EVAA has complete hourly coverage.
- At 12 bps: 1h Logistic and HGB produced zero signals.
- 4h Logistic: 805 signals; mean net -0.02310%, winsorized mean +0.01355%, median +0.08678%, PF 0.9777, clustered SE 0.36777%; only fold 2 was a validation candidate, folds 1 and 3 abstained. Not robust.
- 4h HGB: 1,306 signals; mean -0.16944%, median -0.04338%, PF 0.8342; only fold 3 candidate, folds 1 and 2 abstained.
- 12h Logistic: 1,109 signals; mean -1.69105%, median -0.50168%, PF 0.6730; one fold candidate but two abstained. Reject.
- 24h Logistic: 454 signals; mean +6.33905%, winsorized mean +7.77671%, median +1.15160%, P01/P99 -78.36%/+193.62%, min/max -352.63%/+311.41%, clustered SE 8.35944%; 258/454 signals are EVAA. Fold 1 abstained, folds 2 and 3 were candidates. The mean is not robust; the clustered uncertainty exceeds the mean and EVAA concentration/extreme tails remain material.
- 24h HGB and 12h HGB produced zero signals.
- Screening costs 20/30 bps did not change model eligibility; 4h Logistic mean declines to -0.10310% / -0.20310%; 24h Logistic mean remains positive but uncertainty and concentration persist.
- None of the models is approved for production. This remains a research screen, not an executable portfolio/strategy backtest.

## Interpretation and constraints
- EVAA extremes are not explained by missing hourly bars in the report. They may reflect genuine extreme contract price movement or contract/data anomalies; do not silently exclude observations. Next investigation must inspect raw entry/exit prices and contract specifications around the outlier timestamps.
- Current universe is selected using current quote volume and currently listed contracts; survivorship/listing bias remains.
- Historical trade-by-trade order flow, liquidation/OI history, funding cashflows, portfolio sizing, overlapping positions, margin and exchange execution are not simulated.
- Keep production Strategy B unchanged, real orders disabled, WS diagnostic-only and REST candles authoritative. No FadeHost deployment/restart, DB mutation, risk/leverage/SL/TP change.

## Next tasks
1. Inspect EVAA raw hourly OHLC and contract metadata around 2026-11-29 extreme 12h/24h signals; verify whether returns reflect genuine price moves, contract redenomination/listing anomalies or source data discontinuity. Keep raw and sensitivity results.
2. Run a 4-hour read-only microstructure capture for BTC-USDT, ETH-USDT and SOL-USDT; require >=60 minutes before interpreting event study.
3. Repeat bounded historicalTrades cursor probe on ETH-USDT or another symbol/time window; no reconnect backfill from one sample.
4. Evaluate historical universe membership/delisted contracts and later add funding, fees/spread/slippage, sizing, overlap/margin and execution assumptions.
5. Keep research outputs disconnected from production signals.
