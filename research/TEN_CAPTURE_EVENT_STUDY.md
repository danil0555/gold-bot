# Ten-capture BingX microstructure event study

**Status:** exploratory research only; no event hypothesis approved for production.  
**Validated:** 2026-11-29.  
**Research branch:** `research/capture-v2-4h-run`.  
**Ten-capture integration:** PR #38, merged at `395309327d5ae82f502d57ac51e2fd151e68ad31`; exact-head CI run `46194337528` succeeded.  
**Reproducible CI artifact:** `15282304448` (`capture-v2-ten-artifact-merge-integration`).

## Collection scope

Ten independent four-hour read-only BingX collection sessions for BTC-USDT and ETH-USDT span 2026-11-25 21:36 UTC through 2026-11-28 21:39 UTC: 40 hours of actual collection over approximately 72 hours elapsed. The windows are discontinuous; do not treat them as one uninterrupted time series.

Captures #13 and #14:
- #13: run `46150651693`, 2026-11-28 13:39:16.059–17:39:16.061 UTC; DB artifact `15273753200`; event report `15273514875`.
- #14: run `46150864558`, 2026-11-28 17:39:40.206–21:39:40.208 UTC; DB artifact `15282437618`; event report `15282462502`.

Each of the ten source sessions has a clean stop event, 1,923 provenance observations, 480 feature rows, 482 candles, 960 derivatives snapshots, and six WebSocket subscription acknowledgements. Both symbols are present with 240 feature minutes and 241 candles per session.

## Merge validation

Capture-scoped merged totals:
- 10 sessions
- 19,224 observations
- 4,798 minute features
- 4,816 minute candles
- 9,600 derivatives snapshots
- 110 collector events

SQLite `integrity_check=ok`; `foreign_key_check` is empty. Feature, candle, and derivatives provenance has zero missing and zero orphan links. All ten sessions have clean stop events and exact capture links.

39 of 4,798 feature minutes (0.81%) have zero depth samples: 14 BTC-USDT and 25 ETH-USDT.

### Conflicting boundary candles

The #13 and #14 source databases overlap on two legacy closed-candle keys at 2026-11-28 17:38 UTC: one BTC-USDT row and one ETH-USDT row. Their OHLCV values differ. The merger correctly rejected the initial default merge.

The merger now has an explicit research-only `--exclude-conflicting-legacy-keys` option:
- both conflicting source versions remain preserved in capture-scoped tables with full provenance;
- only the ambiguous keys are omitted from legacy analysis tables;
- no arbitrary winner is selected;
- default behavior remains strict rejection unless the option is explicitly supplied.

The final legacy tables contain 4,812 candles, 4,798 features, and 9,600 derivatives snapshots. The gap-aware event-study panel has 4,794 matched rows and 20 continuous symbol segments; the omitted boundary rows preserve a segment break.

## Event-study method

- Past-only rolling quantile definitions; 120-minute lookback and 60-observation minimum history.
- Directional returns on next closed candles, with LONG/SHORT direction applied explicitly.
- Five-minute per-symbol event thinning.
- Horizons: 1m, 5m, and 15m.
- Fixed 12 bps round-trip cost deduction.
- 24-hour UTC block clustered uncertainty.
- Rolling thresholds, OI deltas, and forward labels reset at every missing/non-consecutive minute.

## Pooled mean net returns

All values below are basis points after the fixed 12 bps cost assumption.

| Hypothesis | Direction | 1m | 5m | 15m |
|---|---:|---:|---:|---:|
| Sell absorption | LONG | -12.689 | -13.402 | -14.719 |
| Buy absorption | SHORT | -12.175 | -10.782 | -9.236 |
| Bid support | LONG | -12.317 | -11.798 | -13.834 |
| OI expansion + sell pressure | SHORT | -11.376 | -9.309 | -6.840 |

All 12 mean net returns are negative. Every event/horizon has exactly four independent 24-hour clusters: the configured minimum, not robust multi-regime validation. Captures #13 and #14 add observations inside the already represented 2026-11-28 UTC block; they do not add a fifth independent day cluster.

## Decision and next gate

No event hypothesis is approved for Strategy B, signal ranking, or live trading. Four clusters are only the minimum. Continue collecting independent UTC-day blocks across different volatility/trend regimes; reserve untouched holdouts and add realistic spread, slippage, funding, latency, and execution simulation before any strategy consideration.

This is research-only. No production code, Strategy B filters/formulas, risk, leverage, TP/SL, production database, credentials, FadeHost deployment, or live orders changed.
