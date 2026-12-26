# GOLD movement discovery — monthly stability audit

Date: 2026-12-25  
Branch: `research/gold-opportunity-discovery-20261225`  
Source history artifact: run #51836199617 / artifact #17868128907  
Replay artifact: run #51838537166 / artifact #17868918862  
Replay SHA-256: `cb517799ff06c92a8810d546820cdd4b7a93496cfc37ef3ca89444dfa42480e2`

## Method

- Uses the exact committed movement detector v2 and the same fixed diagnostic: 10 bps favorable LAST_PRICE excursion within the next five complete M1 candles, with a five-minute same-side episode merge.
- All replay is segmented at every missing M1 interval. No candles are synthesized and no episode or candidate window crosses a gap.
- Monthly event attribution uses the UTC month of the candidate candle; episode attribution uses the UTC month of the anchor candle.
- Rates use observed M1 hours, not calendar hours. Monthly sample counts are not independent trades because episodes and candidate windows overlap.
- This is a retrospective coverage/stability audit, not a holdout or profitability test. No threshold was changed.

## Monthly combined LONG + SHORT coverage

| Month | Episodes | Strictly early | Same-close ambiguous | Late | Missed | Unique events/hour |
|---|---:|---:|---:|---:|---:|---:|
| 2026-01 | 2,884 | 28.4% | 19.0% | 5.9% | 46.7% | 10.71 |
| 2026-02 | 3,779 | 24.8% | 16.8% | 8.2% | 50.1% | 10.72 |
| 2026-03 | 4,586 | 23.9% | 15.7% | 8.2% | 52.2% | 12.57 |
| 2026-04 | 3,022 | 30.2% | 15.3% | 4.5% | 50.0% | 11.24 |
| 2026-05 | 2,741 | 30.0% | 16.2% | 3.2% | 50.6% | 9.75 |
| 2026-06 | 3,590 | 25.2% | 14.8% | 4.1% | 55.9% | 9.81 |
| 2026-07 | 2,729 | 31.1% | 15.5% | 3.6% | 49.8% | 9.69 |
| 2026-08 | 2,561 | 37.3% | 16.2% | 3.9% | 42.5% | 12.66 |
| 2026-09 | 2,550 | 39.0% | 15.9% | 4.7% | 40.4% | 12.96 |
| 2026-10 | 2,021 | 43.1% | 16.3% | 3.0% | 37.6% | 12.77 |
| 2026-11 | 3,495 | 32.6% | 18.5% | 4.7% | 44.2% | 12.46 |
| 2026-12* | 2,690 | 33.1% | 22.0% | 3.9% | 41.0% | 12.39 |

* December 2026 is partial through December 25. December 2025 is also partial and excluded from the table above: 1,174 observed bars, 132 episodes, 34.8% early / 19.7% ambiguous / 2.3% late / 43.2% missed. It is not comparable to full months.

## Quarterly weighted diagnostic

| Period | Episodes | Strictly early | Ambiguous | Late | Missed |
|---|---:|---:|---:|---:|---:|
| 2026 Q1 | 11,249 | 25.4% | 16.9% | 7.6% | 50.1% |
| 2026 Q2 | 9,353 | 28.2% | 15.4% | 4.0% | 52.5% |
| 2026 Q3 | 7,840 | 35.7% | 15.9% | 4.0% | 44.3% |
| 2026 Q4* | 8,206 | 35.4% | 19.1% | 4.0% | 41.5% |

* Q4 includes only October 1–December 25.

## Interpretation

1. **The detector is regime-sensitive.** Strict early coverage ranges from 23.9% (March) to 43.1% (October); missed share ranges from 37.6% to 55.9%. No month has a majority of episodes strictly detected early.
2. **Candidate frequency alone does not solve the miss problem.** Unique candidate rates are broadly similar, about 9.7–13.0 timestamp+side events per observed hour, while early recall changes materially. Increasing event count or loosening the execution gate is not supported.
3. **Q1/Q2 are weak; Q3/Q4 improve, but the recent 7-day window is still unusually favorable.** The 7-day strict early coverage was 45.99%, compared with 30.57% for the full-year aggregate. The latest week should not be used as the system-wide expectation.
4. **LONG/SHORT both remain weak.** Monthly side-specific rates vary; no stable universal side advantage is established here.
5. The current detector remains a research coverage baseline. Do not send all candidates as Telegram entries; do not promote the compression family or alter execution validation.

## Next research

- Attribute early detections by the first candidate family, not only family presence within an episode, to see which families actually lead and which mostly arrive at/after the move.
- Test rolling trade-flow imbalance and acceleration on a longer time-aligned GOLD WebSocket tape. The current short compatibility samples are not enough for predictive claims.
- Preserve chronological separation when evaluating any new feature. Do not tune on the same full-year sample and call it out-of-sample.


## Which family is first when detection is strictly early?

A follow-up replay (#51839030369, artifact #17869248252, SHA-256 `f1f57258410d6be2a79f0a2a5adfdba55c38839030f2c2fef557f9aa8914c9da`) records the earliest candidate timestamp before the first 10bps crossing. If several families emit at that same earliest timestamp, they are marked as co-first; exclusive counts below exclude those ties.

| Side | Exclusive first-family episodes | Failed-breakout reversal | Range breakout | Impulse expansion | Pre-breakout compression | Co-first ties among all early episodes |
|---|---:|---:|---:|---:|---:|---:|
| LONG | 5,169 | 2,125 (41.1%) | 1,427 (27.6%) | 1,321 (25.6%) | 296 (5.7%) | 580 / 5,749 (10.1%) |
| SHORT | 4,909 | 1,905 (38.8%) | 1,453 (29.6%) | 1,279 (26.1%) | 272 (5.5%) | 584 / 5,493 (10.6%) |

Failed-breakout reversal is the most frequent exclusive first family (~40% combined); compression contributes only ~5.6%. This is descriptive attribution within the same retrospective detector/episode framework, not evidence that a family predicts profit. The synthetic replay fixture confirms a compression watch can be identified as the unique first family before a later threshold crossing. Do not tune thresholds from this attribution.
