# 2026-12-27 — Source-equivalent cross-asset context replay: verified results

## Run provenance
- Workflow: `GOLD cross-asset context archive replay`, run #52118615001 — SUCCESS.
- Code commit: `55adaead30214a20c69a052130f8fb3e465ff22e`.
- Inputs were downloaded by the workflow from immutable Actions artifacts #17942160057 (multi-asset M1) and #17868128907 (GOLD 360d M1).
- Output artifact #17979114350, SHA-256 `4e0498c1ec29a32df330d035795c9c34aed1b1be3be20f24d1f4be979cc73ae1`, 35,935,263 bytes; contains five per-asset JSON replay files.
- Runner imports the exact committed `miniapp/gold/movement-detector.mjs` and `miniapp/gold-collector/movement-context.mjs`; no Python reimplementation.

## Event-count reconciliation — now exact
| Asset | Bars | Continuous segments | Detector events | Context unavailable | 5m outcome unavailable |
|---|---:|---:|---:|---:|---:|
| GOLD | 487,734 | 52 | 109,751 | 82 | 61 |
| SUI-USDT | 129,600 | 1 | 31,093 | 1 | 0 |
| DOGE-USDT | 129,600 | 1 | 29,735 | 0 | 1 |
| SOL-USDT | 129,600 | 1 | 33,127 | 1 | 1 |
| ETH-USDT | 129,600 | 1 | 31,128 | 3 | 1 |

All five aggregate detector event totals match the previously recorded source counts exactly, including GOLD 109,751. The 20-event mismatch reported by the separate Python/Numba port was a defect in that independent port, not in the checked-in detector or the committed Node replay. The source-equivalent Node runner resolves it. The earlier per-family GOLD LONG failed-breakout count is 9,580 (not 9,579); the previous report had a one-event transcription/replay discrepancy in that cell.

## Reproduced first-70% family/side diagnostics
These are event rows with point-in-time context and a complete next-five-minute window. MFE10 and MAE5 overlap and are not win/loss or executable trade outcomes.

| Asset | Family | Side | N | MFE10 | MAE5 |
|---|---|---:|---:|---:|---:|
| GOLD | Failed-breakout reversal | LONG | 9,580 | 19.0% | 42.1% |
| GOLD | Failed-breakout reversal | SHORT | 9,192 | 17.0% | 39.4% |
| GOLD | Range breakout | LONG | 12,069 | 21.3% | 43.6% |
| GOLD | Range breakout | SHORT | 11,213 | 21.9% | 46.5% |
| GOLD | Impulse expansion | LONG | 11,892 | 13.8% | 28.6% |
| GOLD | Impulse expansion | SHORT | 11,803 | 14.4% | 30.4% |
| GOLD | Pre-breakout compression | LONG | 2,641 | 11.1% | 28.7% |
| GOLD | Pre-breakout compression | SHORT | 2,186 | 10.9% | 24.2% |
| SUI | Failed-breakout reversal | LONG | 1,829 | 60.6% | 74.5% |
| SUI | Failed-breakout reversal | SHORT | 1,773 | 60.1% | 71.1% |
| SUI | Range breakout | LONG | 5,049 | 55.4% | 76.0% |
| SUI | Range breakout | SHORT | 5,588 | 54.5% | 77.6% |
| SUI | Impulse expansion | LONG | 3,625 | 56.8% | 76.4% |
| SUI | Impulse expansion | SHORT | 3,506 | 56.4% | 75.7% |
| SUI | Pre-breakout compression | LONG | 408 | 47.3% | 69.6% |
| SUI | Pre-breakout compression | SHORT | 492 | 47.2% | 66.5% |
| SOL | Failed-breakout reversal | LONG | 2,206 | 49.4% | 66.0% |
| SOL | Failed-breakout reversal | SHORT | 2,139 | 45.6% | 64.7% |
| SOL | Range breakout | LONG | 4,939 | 45.4% | 68.0% |
| SOL | Range breakout | SHORT | 5,473 | 44.7% | 70.0% |
| SOL | Impulse expansion | LONG | 3,544 | 43.4% | 69.7% |
| SOL | Impulse expansion | SHORT | 3,618 | 44.1% | 67.6% |
| SOL | Pre-breakout compression | LONG | 475 | 39.8% | 54.7% |
| SOL | Pre-breakout compression | SHORT | 553 | 34.7% | 55.3% |
| DOGE | Failed-breakout reversal | LONG | 1,556 | 50.2% | 71.0% |
| DOGE | Failed-breakout reversal | SHORT | 1,439 | 47.2% | 63.7% |
| DOGE | Range breakout | LONG | 4,849 | 44.5% | 69.8% |
| DOGE | Range breakout | SHORT | 5,022 | 44.8% | 72.1% |
| DOGE | Impulse expansion | LONG | 3,817 | 42.0% | 70.1% |
| DOGE | Impulse expansion | SHORT | 3,816 | 43.3% | 68.8% |
| DOGE | Pre-breakout compression | LONG | 523 | 31.7% | 63.3% |
| DOGE | Pre-breakout compression | SHORT | 625 | 35.2% | 60.6% |
| ETH | Failed-breakout reversal | LONG | 2,032 | 41.2% | 60.5% |
| ETH | Failed-breakout reversal | SHORT | 2,042 | 38.8% | 57.4% |
| ETH | Range breakout | LONG | 4,843 | 35.4% | 62.3% |
| ETH | Range breakout | SHORT | 5,424 | 36.0% | 63.2% |
| ETH | Impulse expansion | LONG | 3,689 | 33.7% | 63.1% |
| ETH | Impulse expansion | SHORT | 3,688 | 34.4% | 59.5% |
| ETH | Pre-breakout compression | LONG | 492 | 23.0% | 49.0% |
| ETH | Pre-breakout compression | SHORT | 513 | 25.1% | 47.0% |

## What the descriptive context adds
### Regime heuristic
Share of event rows labelled RANGE in the first 70%:
- GOLD 94.94%
- SUI 96.38%
- SOL 96.14%
- ETH 96.27%
- DOGE 96.09%

The current efficiency-ratio regime heuristic is therefore too coarse to separate trend from range in these samples. Trend-labelled buckets are only around 1.6–2.7% of event rows and several side/family buckets have very small N. Do not use this regime label as a hard filter, ranking feature or scenario probability.

### Momentum relative to event direction
All families pooled, first 70%; aligned/opposed means the signed 3-minute momentum agrees/disagrees with the event side by at least 2 bps. Flat is excluded from this two-way comparison.

| Asset | Momentum aligned: N / MFE10 / MAE5 | Momentum opposed: N / MFE10 / MAE5 |
|---|---:|---:|
| GOLD | 33,007 / 25.2% / 51.8% | 11,468 / 23.9% / 50.8% |
| SUI | 17,869 / 55.2% / 76.4% | 3,575 / 61.3% / 72.9% |
| SOL | 17,441 / 44.8% / 68.6% | 4,000 / 48.2% / 67.1% |
| ETH | 16,754 / 36.1% / 63.2% | 3,685 / 42.3% / 61.8% |
| DOGE | 17,521 / 43.4% / 70.1% | 2,966 / 50.3% / 68.2% |

Counter-momentum events sometimes show higher MFE10 in crypto, particularly reversal and impulse families, but adverse excursion remains very high. This is descriptive and may reflect volatility/family composition; it is not evidence that fading momentum is a profitable strategy.

### Direction-aware channel location
For a diagnostic location split, LONG near the lower third or SHORT near the upper third is called the countertrend edge; the opposite edge is the trend-side edge. First 70%, all families pooled:

| Asset | Countertrend edge N / MFE10 / MAE5 | Trend-side edge N / MFE10 / MAE5 |
|---|---:|---:|
| GOLD | 16,242 / 17.8% / 38.9% | 39,560 / 18.7% / 38.9% |
| SUI | 3,738 / 62.5% / 71.5% | 14,501 / 54.6% / 77.1% |
| SOL | 4,353 / 48.5% / 65.3% | 14,450 / 44.8% / 69.2% |
| ETH | 4,196 / 38.5% / 58.1% | 14,255 / 36.0% / 62.9% |
| DOGE | 3,375 / 48.9% / 67.0% | 14,389 / 43.3% / 71.2% |

This is a potentially useful descriptive location feature for further testing, but the cohorts overlap event families and are from already-inspected archives. It is not a validated entry filter.

## Interpretation
1. The four event families are more informative as a description of the observed price event than the current one-bit RANGE/TREND label.
2. Generic regime and momentum-alignment features do not yet demonstrate stable, asset-independent incremental separation.
3. Channel location shows some descriptive separation on crypto, but not uniformly on GOLD, and adverse excursions remain large.
4. Keep every event visible. No family should be removed, and none of these features should suppress candidate discovery.
5. The current context layer can be used as explanatory annotation only: "price is near a prior range edge", "short-horizon pressure is against the event direction", "range has expanded". Avoid claiming the actual cause or hidden intent.
6. OHLC alone cannot establish why price moved. To describe actual participation/liquidity dynamics, historical trade prints, Bid/Ask and depth snapshots are needed. The available 30-minute captures are too short to calibrate a cross-day model; no new capture is started because forward collection remains paused.

## Validation and safety
- Context was frozen at the event candle close; the next five candles were used only for labels.
- GOLD was segmented into 52 continuous sequences; no feature/outcome window crossed a gap.
- No thresholds were tuned, no event families removed, no probabilities/trade permissions created.
- No live data collection, Worker/D1 write, Telegram, Paper Engine, FadeHost/main, Strategy A/B, Pages production publication, account connection or exchange operation.
- PR #349 remains OPEN/DRAFT on `research/gold-profitability-logic-20261227`, base `research/telegram-mini-app`.

## Additional control: does channel location add information beyond event family?
A follow-up cross-tab within each event family shows why the pooled channel-location differences must not be interpreted as a standalone feature:
- Range-breakout events almost never fall into the countertrend edge cohort (only tens of rows in several crypto samples); they mostly occur at the trend-side edge by construction.
- Failed-breakout reversals dominate the countertrend-edge sample (thousands of rows). Their direction and location are already encoded by the event family.
- Within-family countertrend/trend-side cohorts are often very small or unstable across chronological blocks. For example, SUI first-70 failed-breakout reversal has N=2,832 countertrend-edge versus N=54 trend-side-edge; this imbalance is a consequence of how the event is defined, not evidence that channel position independently predicts the next move.
- Therefore the pooled countertrend-edge advantage on crypto is primarily family-composition/definition overlap. Do not treat it as incremental alpha or add it as a new filter/ranker.

The same caution applies to momentum opposition: failed-breakout reversal events are naturally often counter to the preceding short-horizon pressure. The pooled MFE difference largely reflects the event-family mix; within-family differences are small, inconsistent or based on thin cohorts. The context module currently adds explanatory descriptors, not a validated independent predictor.

## Ordered barrier-touch diagnostic — first 70% chronology
The replay now also records which directional price threshold was touched first in the five candles after an event:
- favorable threshold: +10 bps in the event direction;
- adverse threshold: -5 bps against the event direction;
- if both thresholds are inside the same M1 candle's high/low, the result is `AMBIGUOUS_SAME_CANDLE` because OHLC does not reveal the order within that candle;
- if neither is reached within five minutes, `NO_BARRIER_WITHIN_5M`.

| Asset | N | +10 bps first | -5 bps first | Same candle / ambiguous | Neither within 5m |
|---|---:|---:|---:|---:|---:|
| GOLD | 70,576 | 12.5% | 34.5% | 1.1% | 51.8% |
| SUI | 22,270 | 31.9% | 58.0% | 7.3% | 2.9% |
| SOL | 22,947 | 29.0% | 56.8% | 4.2% | 10.0% |
| DOGE | 21,648 | 27.6% | 58.5% | 4.6% | 9.3% |
| ETH | 22,723 | 22.8% | 52.6% | 3.9% | 20.7% |

This resolves part of the ambiguity in the earlier overlapping MFE/MAE analysis: although many crypto event rows eventually reached +10 bps MFE, more than half touched the smaller -5 bps adverse threshold first. GOLD frequently reached neither threshold within five minutes. This is a useful price-path diagnostic, not a strategy win rate: the barriers are intentionally asymmetric, and the inputs are LAST_PRICE candle highs/lows, not executable Bid/Ask fills.

By family on GOLD, +10 bps first was roughly 14–15% for range breakouts and failed-breakout reversals, about 10% for impulse expansion, and about 9% for compression. Adverse-first was about 38–42% for breakouts/reversals and 23–27% for impulse/compression. Crypto families generally had adverse-first rates around 51–60%, with favorable-first around 26–36%. Same-candle ambiguity is material, especially on SUI (about 7–9% for several families).

No order is inferred within a candle; ambiguous rows are never reassigned to favorable or adverse first. No costs, fills, funding or portfolio state are modeled.

## Final verification checkpoint
- First-touch replay workflow #52119184966: SUCCESS; output artifact #17979802267, SHA-256 `f9d1635734b9536122aaff9bb4b1f168b21c5ea381c70c2f2948de0d23bc84bd`.
- GOLD collector validation after the new barrier labels/tests: #52119245587 SUCCESS.
- Mini App browser validation (Chromium + mobile WebKit): #52119245703 SUCCESS.
- Read-only API validation: #52119245597 SUCCESS.
- Static PR preview: #52119245666 SUCCESS; preview only, no production Pages release.
- The collector test briefly failed due a literal newline escape introduced while editing the test; corrected in commit `6a7cdc8f4c6dc0ee5a01a4f06dd75240475200a7`, after which collector CI passed. No runtime or production service was changed.

## Follow-up: first-touch ordering with symmetric barriers

The original diagnostic used asymmetric barriers: +10 bps favorable and -5 bps adverse. That asymmetry can bias which side is touched first, so the replay was extended to calculate three separate first-touch definitions:
1. Original asymmetric: +10 / -5 bps.
2. Symmetric: +5 / -5 bps.
3. Symmetric: +10 / -10 bps.

For each future M1 candle, if both barriers lie inside that candle's high-low range, the result is marked `AMBIGUOUS_SAME_CANDLE`; OHLC cannot tell which was touched first intraminute. If neither barrier is touched during the five-candle horizon, the result is `NO_BARRIER_WITHIN_5M`.

Workflow #52119633726 SUCCESS, code commit `f95199044c4e447365ea7b2bfa7900b1cfb3431e`, artifact #17979449487 (37,111,263 bytes; SHA-256 `a63d3b2e604e323a7f7940704a7f962030a389c9543ca30f5bf6d73bf64c8e97`). Detector counts remained source-equivalent; no candles were added or changed. Test coverage for favorable-first, adverse-first and same-candle ambiguity passed in Mini App validation #52119652228.

First chronological 70% of event rows:

| Asset (N) | Barrier definition | Favorable first | Adverse first | Same-candle ambiguous | Neither in 5m |
|---|---|---:|---:|---:|---:|
| GOLD (70,637) | +10 / -5 bps | 12.5% | 34.5% | 1.1% | 51.8% |
| GOLD (70,637) | +5 / -5 bps | 28.0% | 28.9% | 3.0% | 40.2% |
| GOLD (70,637) | +10 / -10 bps | 15.6% | 15.2% | 0.5% | 68.7% |
| SUI (22,270) | +10 / -5 bps | 31.9% | 58.0% | 7.3% | 2.9% |
| SUI (22,270) | +5 / -5 bps | 40.8% | 43.3% | 15.2% | 0.6% |
| SUI (22,270) | +10 / -10 bps | 42.7% | 45.6% | 3.8% | 7.9% |
| SOL (22,947) | +10 / -5 bps | 29.0% | 56.8% | 4.2% | 10.0% |
| SOL (22,947) | +5 / -5 bps | 42.9% | 44.2% | 9.4% | 3.6% |
| SOL (22,947) | +10 / -10 bps | 37.2% | 39.2% | 2.0% | 21.5% |
| DOGE (21,648) | +10 / -5 bps | 27.6% | 58.5% | 4.6% | 9.3% |
| DOGE (21,648) | +5 / -5 bps | 41.1% | 45.4% | 10.1% | 3.4% |
| DOGE (21,648) | +10 / -10 bps | 36.5% | 40.1% | 2.2% | 21.3% |
| ETH (22,723) | +10 / -5 bps | 22.8% | 52.6% | 3.9% | 20.7% |
| ETH (22,723) | +5 / -5 bps | 38.6% | 42.4% | 8.0% | 11.1% |
| ETH (22,723) | +10 / -10 bps | 29.8% | 31.9% | 1.8% | 36.6% |

### What this does and does not show
- The original +10/-5 definition predictably favors the smaller adverse threshold. The symmetric tests are a fairer diagnostic of direction-of-first-touch.
- With symmetric ±5 bps, adverse-first remains slightly more frequent than favorable-first on SUI, SOL, DOGE and ETH; GOLD is nearly balanced. With symmetric ±10 bps, crypto is again modestly adverse-first, while GOLD is nearly balanced.
- Same-candle ambiguity is material, especially at ±5 bps on crypto (8.0–15.2%). Minute OHLC cannot resolve intraminute ordering. A tick/trade replay is needed to classify these cases.
- These are overlapping event rows, not independent trials. Multiple events may share the same candle and future five-minute path.
- These thresholds are diagnostics only; they are not the bot's TP/SL, an optimized risk model, an execution simulation or evidence of expected profitability. Spread, fees, funding, slippage, queue position and actual fills are absent.

This strengthens the reason to keep movement detection and safe-entry assessment separate. It does not justify suppressing any event or adding a direction filter.

## Multi-horizon context alignment audit
The replay was extended to calculate a past-only M1/M5/M15/H1 context at every event close, then compare the event side with the net direction of the prior M15 and H1 windows. This is a descriptive alignment check, not a forecast.

First 70% of the chronology, available contexts only:

| Asset | Horizon | Direction aligned N / MFE10 / MAE5 | Direction opposed N / MFE10 / MAE5 |
|---|---|---:|---:|
| GOLD | M15 | 34,185 / 17.7% / 37.8% | 34,142 / 16.1% / 35.5% |
| GOLD | H1 | 32,057 / 16.7% / 35.6% | 31,432 / 15.8% / 35.3% |
| SUI | M15 | 10,942 / 55.8% / 77.2% | 11,176 / 56.1% / 74.0% |
| SUI | H1 | 10,942 / 55.9% / 75.5% | 11,143 / 55.8% / 75.5% |
| SOL | M15 | 11,341 / 45.0% / 68.3% | 11,554 / 44.4% / 66.9% |
| SOL | H1 | 11,111 / 44.2% / 68.7% | 11,617 / 45.1% / 66.5% |
| DOGE | M15 | 10,525 / 43.8% / 70.7% | 10,939 / 43.8% / 68.4% |
| DOGE | H1 | 10,437 / 43.7% / 70.3% | 10,964 / 43.8% / 68.6% |
| ETH | M15 | 10,930 / 36.7% / 63.2% | 11,706 / 34.2% / 58.8% |
| ETH | H1 | 10,888 / 35.7% / 61.7% | 11,662 / 35.1% / 60.1% |

The symmetric ±5 bps first-touch distributions are similarly close between aligned and opposed groups. Small differences change direction by asset/horizon; no consistent improvement appears. The current higher-timeframe direction label therefore belongs in explanatory context, not in a hard filter, ranker or forecast probability.

Context availability is high in crypto (about 99% for H1) and lower in GOLD due to its 52 historical continuous segments and warm-up after gaps. GOLD H1 context is available for about 90% of first-70 event rows. Missing context is reported, not imputed.

Replay workflow #52120988576 SUCCESS on commit `e85046ac5cef0b567e0270740943c050ea66e52a`; output artifact #17979963727, SHA-256 `c2625b3b780ddfdbd8611514cb6864ffd7dc4bd2c8f27b98c6a85b4cdf5dee2c`. GOLD collector validation #52120988552 SUCCESS, including the multi-horizon alignment regression test.
