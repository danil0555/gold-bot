# 2026-12-27 — Cross-asset point-in-time movement-context replay

## Scope and safety
Offline replay only, using the immutable GitHub Actions source artifacts already recovered. No new market collection, exchange/account access, Worker/D1 operation, Telegram delivery, Paper Engine, FadeHost/main, Strategy A/B, Pages publication or order operation. Multi-asset forward capture remains stopped.

## Source artifacts and integrity
- Multi-asset 90d M1 archive: artifact #17942160057, run #52022756293. Four series, each 129,600 closed M1 bars: SUI-USDT, DOGE-USDT, SOL-USDT, ETH-USDT.
- GOLD 360d LAST_PRICE M1 archive: artifact #17868128907, run #51836199617. 487,734 candles, 51 gaps / 50 continuous segments, 30,666 missing minute intervals.
- Crypto archive schema uses `open_time`; GOLD uses `openTime`. Both were normalized explicitly. GOLD was split into contiguous segments; no feature or outcome window crosses a gap.
- Detector event-count parity against the immutable archive summaries: SUI 31,093; DOGE 29,735; SOL 33,127; ETH 31,128; GOLD 109,751. Counts match the source reports exactly.

## Point-in-time contract
- The shared M1 detector timestamps an event at `detectedAt = event bar open + 60,000 ms`, i.e. after that candle closes.
- Context was evaluated using the 32-candle window ending at that event candle. No candle after the event was passed to the context function.
- Context requires 32 contiguous bars; early events in each segment without enough warm-up were excluded.
- Only after context was frozen were the next five closed candles used to calculate directional LAST_PRICE MFE and MAE. MFE/MAE are separate overlapping excursion labels, not fills or PnL.
- Chronological first-70% / last-30% split is based on elapsed source timestamp across the whole archive, not per-segment local indices.

## Replay coverage
| Asset | Source bars | Detector events | Events with context + full 5m outcome |
|---|---:|---:|---:|
| GOLD | 487,734 | 109,751 | 109,608 |
| SUI | 129,600 | 31,093 | 31,092 |
| DOGE | 129,600 | 29,735 | 29,734 |
| SOL | 129,600 | 33,127 | 33,125 |
| ETH | 129,600 | 31,128 | 31,124 |

GOLD exclusions: 82 events lacked the 32-bar context warm-up after segment boundaries; 61 tail events lacked a complete five-minute forward window. The remainder were evaluated. Crypto exclusions are only a handful of segment-start/tail events.

## Main descriptive results — first 70% of chronology
Rates below mean: among detected event rows with context and a complete next-five-minute window, the share whose directional favorable excursion reached at least 10 bps (MFE10), and the share whose adverse excursion reached at least 5 bps (MAE5). They are not success rates; the two outcomes can both occur in the same five-minute window.

| Asset | Family | Side | N | MFE10 | MAE5 |
|---|---|---:|---:|---:|---:|
| GOLD | Failed-breakout reversal | LONG | 9,579 | 19.0% | 42.1% |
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

## Chronological stability: all event families pooled
| Asset | First 70% N | MFE10 / MAE5 | Last 30% N | MFE10 / MAE5 |
|---|---:|---:|---:|---:|
| GOLD | 70,575 | 17.4% / 37.4% | 39,033 | 12.6% / 30.8% |
| SUI | 22,270 | 56.0% / 75.6% | 8,822 | 56.5% / 76.7% |
| SOL | 22,947 | 44.8% / 67.6% | 10,178 | 51.0% / 72.3% |
| DOGE | 21,647 | 43.9% / 69.5% | 8,087 | 53.8% / 75.7% |
| ETH | 22,723 | 35.4% / 61.0% | 8,401 | 52.8% / 75.3% |

This is a same-archive chronology diagnostic, not independent OOS. The later crypto segments show both higher favorable and higher adverse excursion rates; this is consistent with a different volatility/activity mix, not proof of improved predictability. GOLD's later segment shows lower MFE10 and lower MAE5.

## Regime heuristic audit
The current descriptive efficiency-ratio heuristic labels most crypto event contexts RANGE: roughly 95–98% in each chronology block. GOLD is also mostly RANGE (about 89–95%), with a somewhat larger trend-labelled share late in the archive. Trend-labelled crypto samples are small (usually 1–3%); several trend buckets have very high MAE5 and should not be generalized. This means the current regime feature is too coarse/sparse to act as a decisive classifier. Do not tune the 0.32 threshold on these already-inspected archives; first assess the feature distribution and stability on genuinely new data when collection is later authorized.

## Interpretation and decisions
1. The four discovery families remain useful for describing *what kind* of price event occurred, but their next-five-minute excursion profile is highly asset-dependent. GOLD and crypto percentages must not be compared as trade expectancy: crypto ranges are much larger, and these are LAST_PRICE excursions.
2. On GOLD, range breakout has the highest MFE10 among the four families in both directions, but also high MAE5. Failed-breakout reversal has substantial favorable excursion too, with adverse excursions still common. This does not justify suppressing any family.
3. On crypto, large MFE10 rates coexist with very high MAE5 rates. A high favorable excursion is not evidence that a clean entry existed or that a position could survive the adverse path.
4. Pre-breakout compression has lower five-minute excursion rates in every market, consistent with its role as a watch/precursor observation rather than a directional forecast. Keep it visible; do not promote it to a signal.
5. The regime heuristic currently labels almost everything RANGE, so it is context text only. No hard filter, ranking threshold, scenario probability or entry permission should depend on it.
6. Keep the system layered: broad high-recall discovery -> descriptive context -> later competing scenario hypotheses (only after separate validation) -> independent manual-entry freshness. The Mini App remains read-only; the user decides manually in BingX. No exchange account connection or order automation.

## Limitations
- Both archives were already inspected in prior research. The first-70/last-30 split is retrospective stability, not an untouched holdout or prospective validation.
- MFE and MAE use future LAST_PRICE OHLC highs/lows over the same five-bar window; they overlap and do not reveal which occurred first.
- These are per-event rows, not independent trades. Multiple families and repeated events can cluster around the same movement.
- No historical Bid/Ask, depth, queue, fills, spread, fee, slippage or funding are available in these archives. No net returns, win rate, expectancy, drawdown or profit factor can be inferred.
- The context model is a deterministic descriptive heuristic, not a causal model or calibrated forecast.
- No thresholds were tuned and no candidate family was removed.

## Code and PR state
- PR #349 remains OPEN / DRAFT, base `research/telegram-mini-app`; latest observed head at replay start: `1cac5b5ac6682a75e193bd81b9985de48aabde8d`.
- The archive replay was run in a temporary local harness using the source context/detector logic and immutable artifacts. Event-count parity matched all five archive summary counts. No production code was changed by this analysis.
- Next: add a reproducible offline replay CLI + synthetic tests to PR #349, then rerun the replay from that committed CLI and compare the resulting artifact hash/output. Only after reproducibility should we evaluate whether any context fields add stable separation beyond the event family itself. No fresh capture or deployment.
