# GOLD SCALPER — missed large-move precursor audit

Date: 2026-12-26
Input: immutable 360-day M1 LAST_PRICE archive #17868128907.
Detector: exact v2 rule implementation mirrored for this diagnostic. Its event count (109,751) and the independently merged episode outcomes (36,780; 11,242 early / 6,176 ambiguous / 1,877 late / 17,485 missed) exactly match the committed replay artifact #17900013283. This is a reproducibility cross-check plus an exploratory feature-distribution audit; the new feature tables have not yet been emitted by a committed CI script.

## Question
What was already visible at the anchor M1 close before a later +10 bps / 5 minute directional episode, and how did that context differ between episodes detected early and episodes missed by v2?

## Past-only features inspected
At the episode anchor close, before looking at the following five candles:
- signed 3/5/15/30-minute close-to-close returns, oriented in the eventual episode direction;
- recent five-bar median true range divided by the preceding 20-bar median true range;
- current M1 range divided by preceding 20-bar median true range;
- anchor close position within the prior 15-bar high/low channel;
- anchor M1 volume divided by the median positive volume in the prior 20 bars.

No future values were used in these context features. Episodes were independently defined from subsequent price movement, then classified EARLY / AMBIGUOUS / LATE / MISSED by the frozen v2 event timestamps. This is a retrospective association study, not a causal or predictive test.

## Main result: countertrend moves are disproportionately missed
Define aligned five-minute momentum as prior 5m return multiplied by +1 for LONG episodes and -1 for SHORT episodes. Bucket it before the episode:

| Prior aligned 5m momentum | Episodes | Detected early | Missed | Same-minute ambiguous | Late |
|---|---:|---:|---:|---:|---:|
| Countertrend <= -3 bps | 20,536 | 25.6% | 56.0% | 12.5% | 6.0% |
| Neutral (-3 to +3 bps) | 9,601 | 37.5% | 38.1% | 21.2% | 3.2% |
| Already aligned >= +3 bps | 6,569 | 36.5% | 34.3% | 24.0% | 5.3% |

Side breakdown:
- LONG: countertrend bucket N=10,434; early 26.7%, missed 54.3%. Neutral N=4,675; early 37.3%, missed 37.2%. Aligned N=3,236; early 37.8%, missed 32.4%.
- SHORT: countertrend bucket N=10,102; early 24.4%, missed 57.7%. Neutral N=4,926; early 37.7%, missed 38.9%. Aligned N=3,333; early 35.1%, missed 36.1%.

This is the strongest descriptive clue so far: v2 is particularly weak when a large move starts against the preceding short-term drift. It is not simply a shortage of breakout/impulse labels; a meaningful portion of the missed episodes are likely reversal/transition cases.

## Other anchor-context medians (early vs missed)

| Direction/status | Prior 5m return | Prior 15m return | Prior 15-bar channel position | Volume ratio vs prior 20 bars |
|---|---:|---:|---:|---:|
| LONG early | -2.70 bps | -2.51 bps | 0.31 | 1.17x |
| LONG missed | -6.59 bps | -6.53 bps | 0.29 | 1.08x |
| SHORT early | +2.07 bps | +1.85 bps | 0.64 | 1.13x |
| SHORT missed | +6.20 bps | +5.01 bps | 0.71 | 1.06x |

Range-ratio medians were close to 1.0 in both early and missed groups. A simple universal compression prerequisite is therefore not supported by this comparison. Volume differences are small and should not be turned into a hard filter.

## Research decision
1. Do not tune v2 thresholds against this full-year development sample.
2. Investigate a separate countertrend transition / failed continuation / exhaustion family that can detect the *change in direction* before the 10 bps episode crosses its threshold. This must use only past candles and must not require the impulse candle to have already completed.
3. Keep it as a new independent discovery family. Do not suppress existing families and do not route it to Telegram or the entry validator.
4. Test candidate coverage on chronological blocks, reserving the final block untouched. Report both LONG and SHORT and separate early, ambiguous, late and missed outcomes.
5. Recheck candidate burden/hour and false-positive forward excursions; do not treat countertrend context as a trade signal by itself.

## Limitations
- Retrospective association on the same year used for discovery; not out-of-sample validation.
- 1m LAST_PRICE OHLCV only; no point-in-time Ask/Bid, spread, depth, fills, fees, funding or slippage.
- OHLC cannot resolve intrabar ordering; same-minute detections remain ambiguous.
- 51 gaps / 30,666 missing minute intervals; no gap is bridged.
- Feature medians/buckets are descriptive; no p-values, causal inference or profitability claims.

## Safety
Research-only. Strategy A frozen. Real orders disabled. Paper Engine disabled. No Mini App production publication, Worker deployment, D1 mutation/migration, Telegram changes, secrets changes, FadeHost/main edits or real trade execution.
