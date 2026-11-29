# Twelve-capture BingX microstructure event study

**Status:** exploratory research only; no event hypothesis approved for production.  
**Validated:** 2026-11-29.  
**Research branch:** `research/capture-v2-4h-run`.  
**Integration PR:** [#46](https://github.com/danil0555/gold-bot/pull/46), merged at `ad1d51a259719a173afcba8ea1c9a0fe533e735e`.  
**Exact-head CI:** run `46244011478` passed both `syntax` and `real-capture-merge-integration`.  
**Reproducible artifact:** `15303426432` (`capture-v2-twelve-artifact-merge-integration`).

## Collection scope

Twelve independent four-hour read-only BingX collection sessions for BTC-USDT and ETH-USDT span 2026-11-25 21:36:49 UTC through 2026-11-29 06:01:27 UTC. This is 48 hours of actual collection over approximately 80 hours 25 minutes elapsed; the windows are discontinuous and must not be treated as one uninterrupted time series.

The twelve real capture workflow runs integrated by CI are:

`45705897076`, `45770189126`, `45877940222`, `45954722301`, `45987872452`, `46029620348`, `46061561700`, `46062718647`, `46150651693`, `46150864558`, `46194453101` (#15), and `46194701689` (#16).

Captures #15 and #16:
- #15: 2026-11-28 22:01:00.930–2026-11-29 02:01:00.933 UTC; DB artifact `15290409089`; event-study artifact `15290334632`.
- #16: 2026-11-29 02:01:27.705–06:01:27.708 UTC; DB artifact `15297773664`; event-study artifact `15298601000`.

The #15 and #16 sessions are adjacent with a 26.8-second wall-clock gap. Their minute-feature rows are consecutive at the session boundary for each symbol; the event-study panel therefore treats them as a continuous segment per symbol.

## Twelve-capture merge validation

Capture-scoped merged totals:
- 12 sessions
- 23,068 observations
- 5,758 minute features
- 5,778 minute candles
- 11,520 derivatives snapshots
- 132 collector events
- 72 WebSocket subscription acknowledgements
- 12 clean session stop events

Independent artifact inspection:
- SQLite `integrity_check=ok`; `foreign_key_check` is empty.
- Feature, candle, and derivatives provenance has zero missing and zero orphan links.
- All source rows carry the expected capture ID; all 12 sessions have a clean stop event.
- 42 of 5,758 feature minutes (0.73%) have zero depth samples: 17 BTC-USDT and 25 ETH-USDT.

The final legacy convenience tables contain 5,774 candles, 5,758 features, and 11,520 derivatives snapshots. Two identical legacy duplicate candle rows were ignored. The two conflicting legacy closed-candle keys at 2026-11-28 17:38 UTC (one BTC-USDT and one ETH-USDT) from captures #13/#14 remain preserved in capture-scoped tables with provenance but are excluded from legacy analysis tables. No arbitrary winner was selected; default merger behavior remains strict rejection unless the research-only exclusion option is explicitly supplied.

## Event-study method

- Past-only rolling quantile event definitions; 120-minute lookback and 60-observation minimum history.
- Directional returns on next closed candles, with LONG/SHORT direction applied explicitly.
- Five-minute per-symbol event thinning.
- Horizons: 1m, 5m, and 15m.
- Fixed 12 bps round-trip cost deduction.
- 24-hour UTC block clustered uncertainty.
- Rolling thresholds, OI deltas, and forward labels reset at every missing/non-consecutive minute.
- Final panel: 5,754 matched rows across 22 continuous symbol segments.

All reported returns below are basis points. `n` is the number of event observations at that horizon. Standard errors are 24-hour block clustered; each event/horizon has exactly five independent UTC-day clusters.

## Pooled results

### Sell absorption — LONG

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 409 | -0.563 | -12.563 | -12.169 | 0.73% | 0.0040 | 5 | 0.160 |
| 5m | 399 | -1.035 | -13.035 | -13.157 | 9.27% | 0.0555 | 5 | 0.682 |
| 15m | 380 | -2.117 | -14.117 | -13.602 | 16.32% | 0.1482 | 5 | 2.427 |

### Buy absorption — SHORT

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 398 | -0.130 | -12.130 | -12.295 | 1.51% | 0.0118 | 5 | 0.195 |
| 5m | 389 | 0.908 | -11.092 | -11.899 | 10.28% | 0.0986 | 5 | 1.096 |
| 15m | 375 | 1.821 | -10.179 | -11.769 | 18.13% | 0.2855 | 5 | 2.159 |

### Bid support — LONG

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 184 | -0.311 | -12.311 | -12.012 | 0.54% | 0.0002 | 5 | 0.242 |
| 5m | 182 | -0.085 | -12.085 | -12.277 | 10.99% | 0.0572 | 5 | 0.343 |
| 15m | 172 | -1.585 | -13.585 | -12.371 | 13.95% | 0.1116 | 5 | 1.317 |

### OI expansion + sell pressure — SHORT

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 112 | 0.420 | -11.580 | -11.537 | 2.68% | 0.0210 | 5 | 0.380 |
| 5m | 108 | 1.924 | -10.076 | -10.480 | 14.81% | 0.0925 | 5 | 1.044 |
| 15m | 106 | 3.597 | -8.403 | -10.955 | 24.53% | 0.3846 | 5 | 3.972 |

All 12 mean net returns remain negative after the fixed 12 bps cost assumption. The strongest gross mean in this panel is OI expansion + sell pressure SHORT at 15m (+3.597 bps gross), but it remains -8.403 bps net, with only five independent clusters and a low profit factor (0.3846). This is not a validated edge.

## Decision and next gate

No event hypothesis is approved for Strategy B, signal ranking, or live trading. Five independent 24-hour clusters are an improvement over the prior four but remain a small sample and do not establish robustness across market regimes. The 12 sessions are discontinuous, and this analysis does not constitute an untouched holdout or realistic execution simulation.

Continue collecting independent UTC-day blocks across different volatility/trend regimes. Reserve untouched holdouts and model realistic spread, slippage, funding, latency, partial fills, and execution constraints before any strategy consideration. Do not weaken production Strategy B filters or promote these exploratory events into live signals based on this study.

Research-only. No production code, Strategy B formulas/filters, risk, leverage, TP/SL, production database, credentials, FadeHost deployment, or live orders changed.
