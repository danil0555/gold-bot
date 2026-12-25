# GOLD opportunity-feature interaction audit — 2026-12-25

Branch: `research/gold-opportunity-discovery-20261225`
Source: immutable BingX historical artifact #17866185054, SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`.
Coverage: 10,080 closed M1 LAST_PRICE candles, 7 days, no gaps.

## Question and method

Does combining signed 3-minute momentum with pre-breakout compression and proximity to the prior 15-bar channel edge improve the descriptive discovery context?

The committed CLI `research/analyze-opportunity-interactions.mjs` calculates only past-known features at each closed M1 candle:
- Signed 3-minute close-to-close momentum, oriented LONG/SHORT.
- Compression ratio: median true range over the prior four transitions divided by median true range over the prior 19 transitions; the inherited descriptive cut is <=0.65.
- Distance to the prior 15-bar channel edge divided by channel width; the inherited descriptive cut is 0–0.20.
- Forward MFE/MAE over the next five complete M1 candles, using LAST_PRICE highs/lows.
- First 70% versus last 30% chronology, only as a stability diagnostic, not an independent holdout.

The script uses 10,054 eligible anchors per side. The prior momentum-only report used a slightly different starting index, so its counts are not copied here.

## Results

Rates below are proportions of overlapping five-minute windows, not trade win rates.

| Side / group | N | MFE >=10 bps | MAE >=5 bps | Median MFE | Median MAE |
|---|---:|---:|---:|---:|---:|
| LONG all windows | 10,054 | 6.86% | 22.56% | 1.39 | 1.72 |
| LONG aligned momentum >2 bps | 1,848 | 14.23% | 40.80% | 3.84 | 4.08 |
| LONG edge proximity + momentum | 524 | 15.84% | 39.50% | 4.02 | 4.18 |
| LONG compression + momentum | 100 | 12.00% | 23.00% | 3.23 | 3.44 |
| LONG compression + edge + momentum | 23 | 8.70% | 30.43% | 2.71 | 3.63 |
| SHORT all windows | 10,054 | 6.98% | 21.81% | 1.72 | 1.39 |
| SHORT aligned momentum >2 bps | 1,871 | 11.81% | 37.41% | 3.92 | 3.53 |
| SHORT edge proximity + momentum | 585 | 11.28% | 38.12% | 3.85 | 3.69 |
| SHORT compression + momentum | 149 | 11.41% | 36.24% | 3.70 | 3.16 |
| SHORT compression + edge + momentum | 45 | 11.11% | 44.44% | 3.72 | 3.30 |

MFE/MAE values are bps. The LONG edge+momentum group has a modestly higher MFE10 rate than momentum alone (15.84% vs 14.23%), but the MAE5 rate remains high and this is still the same seven-day exploratory sample. The full three-feature intersection does not improve the LONG MFE10 rate (N=23); SHORT intersection is small (N=45) and has 44.44% MAE5. This is not a robust interaction result.

### Temporal stability warning

- LONG compression+edge+momentum: N=12 first70, N=11 last30; MFE10 8.33% vs 9.09%.
- SHORT compression+edge+momentum: N=40 first70, N=5 last30; MFE10 12.50% vs 0%. The final segment is far too small for inference.
- SHORT edge+momentum MFE10 falls from 13.02% first70 (N=453) to 5.30% last30 (N=132).
- SHORT compression+momentum MFE10 is 11.50% first70 (N=113) and 11.11% last30 (N=36), but MAE5 is 35.40% and 38.89%.

## Decision

**No feature combination is promoted.** Compression+edge+momentum is too sparse and does not consistently improve the forward excursion profile. Edge proximity may slightly improve LONG ranking descriptively, but the result is in-sample, overlapping, and does not establish a profitable trade or an early alert.

Keep opportunity discovery broad and separate from the entry gate. Do not use this result to suppress other event families, loosen execution validation, or send Telegram instructions.

## Limitations

- LAST_PRICE OHLC only: no historical Ask/Bid, spread, depth, fills, fees, slippage or funding.
- MFE and MAE are maxima over the same future five-minute window; candle data cannot determine which occurred first.
- Thresholds are inherited descriptive cuts, not independently validated.
- Overlapping windows are dependent and do not equal independent setups or trades.
- First70/last30 are portions of the same seven-day period, not an untouched out-of-sample test.
- No net expectancy or account PnL can be inferred.

## Reproduction

```bash
node miniapp/gold-collector/research/analyze-opportunity-interactions.mjs /path/to/history.json
```

No Worker, D1, Mini App production, Pages, Telegram, Paper Engine, Strategy A, FadeHost/main, secrets or real-order settings were changed.
