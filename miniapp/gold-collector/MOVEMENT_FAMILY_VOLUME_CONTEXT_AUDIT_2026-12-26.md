# GOLD discovery-family relative-volume audit — 2026-12-26

## Question

Does the existing M1 `volumeRatio` diagnostic (current candle volume divided by the median positive volume of the preceding 20 candles) help describe which already-detected movement candidates are more likely to produce a subsequent five-minute excursion?

This is a post-hoc feature audit. Volume is not used to suppress or authorize events.

## Method

- Same immutable 360-day BingX M1 LAST_PRICE artifact #17868128907; source SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`.
- Exact v2 detector events; volume ratio is calculated using only the preceding 20 closed M1 bars.
- Descriptive bins fixed for reporting: <0.5, 0.5–1, 1–2, >=2. These are not tuned thresholds or alert rules.
- Outcome: MFE and MAE over the next five complete closed M1 candles, measured from candidate close using LAST_PRICE high/low.
- Candidate events overlap; these are not independent samples or trades.

## Pooled volume-ratio strata

| Family | Volume ratio | N | Reached 10 bps MFE | Reached 5 bps MAE | Median MFE |
|---|---:|---:|---:|---:|---:|
| Failed-breakout reversal | <0.5 | 1,293 | 15.4% | 33.8% | 3.12 bps |
| | 0.5–1 | 4,591 | 18.4% | 43.1% | 4.19 bps |
| | 1–2 | 8,753 | 19.4% | 44.6% | 4.52 bps |
| | >=2 | 12,016 | 15.3% | 36.1% | 3.33 bps |
| Range breakout | <0.5 | 2,484 | 8.9% | 21.2% | 1.23 bps |
| | 0.5–1 | 5,908 | 16.4% | 38.0% | 3.24 bps |
| | 1–2 | 11,469 | 20.3% | 45.2% | 4.12 bps |
| | >=2 | 17,438 | 20.7% | 43.7% | 3.42 bps |
| Impulse expansion | <0.5 | 4,440 | 2.5% | 6.8% | 0.60 bps |
| | 0.5–1 | 5,723 | 7.6% | 19.9% | 1.19 bps |
| | 1–2 | 10,259 | 14.5% | 31.1% | 2.32 bps |
| | >=2 | 18,172 | 15.3% | 31.6% | 1.97 bps |
| Pre-breakout compression | <0.5 | 2,130 | 7.8% | 21.2% | 1.38 bps |
| | 0.5–1 | 1,959 | 12.2% | 31.8% | 2.61 bps |
| | 1–2 | 1,700 | 12.0% | 29.8% | 2.53 bps |
| | >=2 | 1,355 | 7.7% | 19.3% | 1.45 bps |

All 109,690 candidates with a complete forward window were assigned to a volume-ratio bin; the replay output reports zero unavailable-baseline candidates.

## Interpretation

1. **Volume context is family-dependent.** It is not a universal multiplier. Failed-breakout reversal has its highest MFE10 rate in the 1–2 bin (19.4%), but MAE5 is also high (44.6%). At >=2, its MFE10 rate falls to 15.3%.
2. **Range breakouts benefit most consistently from higher relative volume in this sample.** MFE10 rises from 8.9% below 0.5 to about 20% at ratios >=1, but adverse 5 bps excursion remains 43.7–45.2%.
3. **Impulse expansion candidates with low relative volume have very weak subsequent excursion.** MFE10 is 2.5% below 0.5, versus 14.5–15.3% when ratio is >=1. This is a useful discovery-ranking hypothesis, not a basis to discard low-volume events.
4. **Compression is non-monotonic.** Mid-range volume has better MFE10 than either extreme; there is no simple “more volume is always better” rule.
5. The results support keeping volume ratio as a feature for a separate opportunity-ranking layer, while retaining every family/candidate for coverage accounting. Do not turn these bins into hard gates or entry signals.

## Limitations and decision

- MFE and MAE are both measured over the same future five-minute window; their order is unknown.
- Overlapping candidates are not independent; bin rates are descriptive, not calibrated probabilities.
- LAST_PRICE only: no historical Bid/Ask, spread, depth, fees, slippage, funding, fills or executable PnL.
- This is retrospective analysis on the same history used for discovery, not an untouched holdout. No threshold tuning or strategy promotion.
- The full-history Node CLI replay and synthetic tests completed successfully in workflow #51917698728 on code head `4d377a2904370a464e65734cf790d7ab1b4fe695`; immutable source SHA verified. Volume-stratified output artifact: #17900143137 (`gold-family-candidate-excursions`). Collector validation #51917698669 also passed.

## Next experiment

Evaluate the volume-ratio feature only on a chronological untouched holdout, reporting incremental early-move recall and candidate burden by family. Do not suppress low-volume candidates in the discovery feed; report their volume context separately. Keep the execution gate downstream and unchanged.


## Chronological stability diagnostic (first 70% vs last 30%)
The validated Node replay now emits a first-70% / last-30% split by source-candle chronology. This is a same-history stability diagnostic, **not an untouched out-of-sample test**. The volume/MFE association weakens in the final 30% for every family:

| Family / volume bin | MFE10 first 70% | MFE10 last 30% | MAE5 first 70% | MAE5 last 30% |
|---|---:|---:|---:|---:|
| Failed-breakout, 1–2 | 21.1% (N=5,732) | 16.2% (N=3,021) | 46.2% | 41.6% |
| Failed-breakout, >=2 | 15.9% (N=9,539) | 13.1% (N=2,477) | 37.3% | 31.4% |
| Range breakout, 1–2 | 22.5% (N=6,830) | 17.2% (N=4,639) | 48.1% | 41.0% |
| Range breakout, >=2 | 22.6% (N=12,363) | 16.1% (N=5,075) | 46.8% | 36.1% |
| Impulse, 1–2 | 15.6% (N=6,037) | 12.9% (N=4,222) | 32.2% | 29.7% |
| Impulse, >=2 | 17.4% (N=12,201) | 10.8% (N=5,971) | 35.2% | 24.2% |
| Compression, 0.5–1 | 13.3% (N=1,320) | 9.9% (N=639) | 33.0% | 29.3% |
| Compression, 1–2 | 13.4% (N=1,153) | 9.0% (N=547) | 30.5% | 28.2% |

This weakens the case for using a fixed volume threshold as a persistent ranking rule. Relative volume remains a contextual feature worth tracking, but its relationship to future excursions changes across time. Keep all candidates visible and do not filter low-volume events. The chronological split and full-history report were produced by workflow #51918034437 SUCCESS; artifact #17899434149. Source checksum was verified.
