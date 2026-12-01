# 2026-12-01 — hourly candle-gap integrity and walk-forward rerun

## Verified work
- Checked GitHub Actions run #856: https://github.com/danil0555/gold-bot/actions/runs/46677622427. Exact head `2b65dab32802a6df6d2bb1b02619d9bfb1895aaa`; all job steps completed successfully.
- Downloaded and parsed artifact `15503718154` (`market-walkforward-regimes-180d`).
- 30 current-volume-selected BingX contracts; 4,559 expected hourly rows each; 37 features; three expanding walk-forward folds (60d minimum training / 30d validation / 30d test / 30d step).
- Data quality: NCSINASDAQ1002USD-USDT has 49 missing hours (1.075%, largest gap 49h); remaining 29 symbols have no missing/off-grid rows between their first and last observed candles. Leading/trailing fetch-window gaps are not covered by this metric.
- At 12 bps: 1h logistic and gradient boosting had zero test signals. 4h logistic had 796 signals (1.24% coverage), mean +0.37177%, winsorized mean +0.40708%, median +0.47378%, 59.8% positive, PF 1.4107; 72h-clustered SE 0.37819%, so uncertainty is as large as the mean. Only one of three validation folds selected a candidate. At 30 bps, mean +0.19177%, PF 1.1955. Candidate only, not deployable.
- 12h logistic was negative (924 signals, mean -1.88825%, median -0.65212%, PF 0.6639).
- 24h logistic headline mean +7.82443% is not robust: winsorized mean +6.23898%, median +0.99558%, max +710.0126%, min -331.43254%, top 1% positive PnL share 36.808%, clustered SE 9.67371%. Investigate outlier/contract anomalies; do not treat as an edge.
- Histogram gradient boosting had zero held-out signals on all horizons. Event-study smoke had only 6 rows / ~2 minutes and zero event observations; this is a pipeline smoke test only.
- PR #113 merged into research branch `research/market-walkforward-regimes` at `aec4d46becb9ffc4cc6ee50535a4aa176c6fbd0e`, expected head checked. It regularizes hourly frames without filling missing candles, prevents pct_change bridging, excludes missing signal candles from labels, and adds data quality / per-symbol / robust-tail diagnostics.
- Main remains `e028f50cabe80d062e35035b6129ffa2ba0d4795`; no production main.py, Strategy B, DB, credentials, orders or FadeHost changes. Deployed runtime SHA remains unverified beyond prior user evidence.

## Decisions and next steps
1. Keep all research models disconnected from production Strategy B. No production filter/risk/TP/SL change.
2. Run a 4-hour read-only microstructure capture on BTC-USDT, ETH-USDT, SOL-USDT to build at least 60 minutes of event-study history.
3. Repeat bounded historicalTrades cursor probe on ETH-USDT or another symbol/time window before any reconnect backfill design.
4. Investigate extreme 24h return tails and current-contract/listing anomalies.
5. Add leading/trailing expected-window coverage to data-quality reporting.
6. Continue preserving REST 1m candles as Strategy B authority; WS remains diagnostic-only.
