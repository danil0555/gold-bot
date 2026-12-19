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
