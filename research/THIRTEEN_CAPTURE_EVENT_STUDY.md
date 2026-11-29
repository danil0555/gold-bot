# Thirteen-capture BingX microstructure event study

**Status:** exploratory research only; no event hypothesis approved for production.  
**Validated:** 2026-11-29.  
**Research branch:** `research/capture-v2-4h-run`.  
**Integration PR:** [#55](https://github.com/danil0555/gold-bot/pull/55).  
**Capture #17 workflow:** [run 46244116950](https://github.com/danil0555/gold-bot/actions/runs/46244116950).  
**Capture #17 database artifact:** `15311352054`; event-study artifact: `15311436446`.  
**Thirteen-capture merge validation:** PR #55 exact-head CI run `46286648212` passed both syntax/research tests and the real-artifact merge integration. The reproducible merged database/report/event-study artifact from that run is `15320084222`.

## Collection scope

Thirteen separate four-hour read-only BingX collection sessions for BTC-USDT and ETH-USDT span 2026-11-25 21:36:49 UTC through 2026-11-29 12:46:00 UTC. This is 52 hours of actual collection over approximately 87 hours 9 minutes elapsed; the windows are discontinuous and must not be treated as one uninterrupted time series.

The thirteen real capture workflow runs integrated by CI are:

`45705897076`, `45770189126`, `45877940222`, `45954722301`, `45987872452`, `46029620348`, `46061561700`, `46062718647`, `46150651693`, `46150864558`, `46194453101` (#15), `46194701689` (#16), and `46244116950` (#17).

Capture #17:
- Started: 2026-11-29 08:46:00.706 UTC; stopped cleanly: 12:46:00.708 UTC.
- Database artifact `15311352054`; event-study artifact `15311436446`.
- 1,921 observations, 480 minute features, 480 closed candles, 960 derivatives snapshots, and 11 collector events.
- Six WebSocket subscription acknowledgements; clean session stop.
- Four feature minutes had zero depth samples: three BTC-USDT and one ETH-USDT.
- SQLite `integrity_check=ok`; `foreign_key_check` empty.

Capture #17 is separated from #16 by a multi-hour gap. It adds one new continuous minute-feature segment per symbol. It occurs within the same UTC day as capture #16, so it does not add a sixth independent UTC-day cluster.

## Thirteen-capture merge validation

Capture-scoped merged totals:
- 13 sessions
- 24,989 observations
- 6,238 minute features
- 6,258 minute candles
- 12,480 derivatives snapshots
- 143 collector events
- 78 WebSocket subscription acknowledgements
- 13 session-start events and 13 clean session-stop events

Independent inspection of the merged artifact:
- SQLite `integrity_check=ok`; `foreign_key_check` is empty.
- Feature, candle, derivatives, and observation rows have zero missing session-provenance links.
- All 13 sessions have a matching clean stop event.
- 46 of 6,238 feature minutes (0.74%) have zero depth samples: 20 BTC-USDT and 26 ETH-USDT.
- Legacy convenience tables contain 6,254 candles, 6,238 features, and 12,480 derivatives snapshots.
- Two identical legacy duplicate candle rows were ignored. Two conflicting legacy closed-candle keys at 2026-11-28 17:38 UTC (one BTC-USDT and one ETH-USDT) from captures #13/#14 remain preserved in capture-scoped tables with provenance but excluded from legacy analysis tables. No arbitrary winner was selected.

The CI merge checks assert all 13 sessions, expected capture-scoped row totals, 78 WebSocket acknowledgements, 13 clean stops, zero missing provenance links, and the 46 zero-depth rows. The event-study panel has 6,232 matched rows across 24 continuous symbol segments, covering 2026-11-25 21:36 UTC to 2026-11-29 12:44 UTC.

## Event-study method

- Past-only rolling quantile event definitions; 120-minute lookback and 60-observation minimum history.
- Directional returns on next closed candles, with LONG/SHORT direction applied explicitly.
- Five-minute per-symbol event thinning.
- Horizons: 1m, 5m, and 15m.
- Fixed 12 bps round-trip cost deduction.
- 24-hour UTC block clustered uncertainty.
- Rolling thresholds, OI deltas, and forward labels reset at every missing/non-consecutive minute.
- 6,232 matched rows across 24 continuous symbol segments.
- Exactly five distinct UTC-day clusters for every event/horizon. Capture #17 adds observations within 2026-11-29, not another independent UTC day.

## Pooled results

All returns below are basis points. `n` is the number of event observations at that horizon. Standard errors are 24-hour block clustered; each event/horizon has exactly five distinct UTC-day clusters.

### Sell absorption — LONG

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 437 | -0.495 | -12.495 | -12.121 | 0.92% | 0.0091 | 5 | 0.208 |
| 5m | 426 | -0.960 | -12.960 | -13.134 | 10.09% | 0.0671 | 5 | 0.687 |
| 15m | 405 | -2.212 | -14.212 | -13.449 | 17.28% | 0.1606 | 5 | 2.241 |

### Buy absorption — SHORT

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 429 | -0.246 | -12.246 | -12.415 | 1.86% | 0.0119 | 5 | 0.221 |
| 5m | 419 | 0.549 | -11.451 | -11.966 | 10.98% | 0.0987 | 5 | 1.215 |
| 15m | 404 | 1.500 | -10.500 | -11.793 | 19.06% | 0.2876 | 5 | 2.201 |

### Bid support — LONG

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 193 | -0.291 | -12.291 | -11.940 | 0.52% | 0.0002 | 5 | 0.235 |
| 5m | 191 | 0.154 | -11.846 | -12.016 | 12.04% | 0.0718 | 5 | 0.233 |
| 15m | 181 | -1.370 | -13.370 | -12.304 | 16.02% | 0.1389 | 5 | 1.346 |

### OI expansion + sell pressure — SHORT

| Horizon | n | Mean gross bps | Mean net bps | Median net bps | Positive net | Profit factor | 24h clusters | Clustered SE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1m | 120 | 0.374 | -11.626 | -11.537 | 3.33% | 0.0270 | 5 | 0.379 |
| 5m | 116 | 1.695 | -10.305 | -10.682 | 14.66% | 0.0853 | 5 | 1.155 |
| 15m | 113 | 3.709 | -8.291 | -11.027 | 24.78% | 0.3955 | 5 | 3.687 |

All 12 mean net returns remain negative after the fixed 12 bps cost assumption. The strongest gross mean is OI expansion + sell pressure SHORT at 15m (+3.709 bps gross), but it remains -8.291 bps net, with five independent clusters and a low profit factor (0.3955). This is not a validated edge.

## Decision and next gate

No event hypothesis is approved for Strategy B, signal ranking, or live trading. Thirteen sessions provide more observations, but only five independent 24-hour clusters because captures #16 and #17 occurred on the same UTC day. The windows remain discontinuous; this analysis is not an untouched holdout and does not include realistic execution simulation.

Continue collecting independent UTC-day blocks across different volatility/trend regimes. Reserve untouched holdouts and model realistic spread, slippage, funding, latency, partial fills, and execution constraints before any strategy consideration. Do not weaken production Strategy B filters or promote these exploratory events into live signals based on this study.

Research-only. No production code, Strategy B formulas/filters, risk, leverage, TP/SL, production database, credentials, FadeHost deployment, or live orders changed.
