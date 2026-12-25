# GOLD leading momentum context — exploratory historical audit

Generated: 2026-12-25
Symbol: `NCCOGOLD2USD-USDT`
Source: immutable BingX historical artifact #17866185054
Artifact SHA-256: `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`
Input: 10,080 closed M1 LAST_PRICE candles, 7 days, no gaps.

## Question

Does signed three-minute momentum help identify periods in which a further same-direction move is more likely, before waiting for a large expansion candle?

This is a broad descriptive diagnostic. It does not alter the opportunity detector, define an alert, or grant entry permission.

## Method

- At each eligible closed-M1 close, calculate signed three-minute close-to-close momentum: positive means movement aligned with the evaluated side (LONG uses price rise; SHORT uses price fall).
- Freeze descriptive bins at <=-1, (-1,0], (0,1], (1,2], >2 bps. The >2 bps bin is not a tuned signal threshold.
- From the current close, inspect the next five complete M1 candles. Record maximum favorable excursion (MFE) and maximum adverse excursion (MAE) using LAST_PRICE highs/lows.
- Compare the first 70% of the chronology with the final 30% as a stability diagnostic. This is not a clean holdout: both portions belong to the same seven-day exploratory period.
- Reproducible Node CLI: `research/analyze-leading-context.mjs`.

## Main result: signed momentum >2 bps

| Side | Portion | Samples | Reached 10 bps favorable excursion | Reached 5 bps adverse excursion | Median MFE | Median MAE |
|---|---|---:|---:|---:|---:|---:|
| LONG | All | 1,850 | 14.2% | 40.8% | 3.81 bps | 4.09 bps |
| LONG | First 70% | 1,301 | 14.7% | 43.7% | 3.77 bps | 4.38 bps |
| LONG | Last 30% | 549 | 13.1% | 33.9% | 4.12 bps | 3.44 bps |
| SHORT | All | 1,879 | 11.8% | 37.5% | 3.91 bps | 3.53 bps |
| SHORT | First 70% | 1,408 | 13.1% | 37.9% | 4.18 bps | 3.66 bps |
| SHORT | Last 30% | 471 | 7.9% | 36.3% | 3.14 bps | 3.30 bps |

For context, across all eligible windows the 10 bps favorable excursion rate was 6.85% LONG and 6.97% SHORT. The >2 bps signed-momentum bins therefore show a higher rate of subsequent favorable excursion, but the result weakens in the final 30%, especially SHORT.

The >2 bps bins represent approximately 18.4% of LONG and 18.6% of SHORT eligible M1 closes. Most such candidate windows still did not reach 10 bps favorable excursion within five minutes. Median MFE remained below 4 bps, while the 5 bps adverse excursion occurred in roughly 34–44% of windows.

## Interpretation

1. Signed momentum is a potentially useful discovery-context feature: it is available at the current close and its strongest bin has more subsequent same-direction excursion than the unconditional baseline.
2. It is not a reliable early-warning signal by itself. Even in the strongest bin, 85.8% of LONG and 88.2% of SHORT windows did not reach 10 bps MFE within five minutes.
3. SHORT results deteriorate in the final 30% (13.1% to 7.9%); this is a warning against assuming stable directional behavior.
4. MFE and MAE are both measured over the same future five-minute window. OHLC cannot determine which occurred first. These statistics are not a stop/target path simulation.
5. A 10 bps LAST_PRICE excursion is not net profit or an executable fill. This archive has no historical Ask/Bid, spread, depth, fees, slippage, funding or fill sequence. The illustrative 10 bps round-trip taker-fee hurdle discussed elsewhere already excludes additional execution costs.

## Decision

- Do not turn signed momentum >2 bps into a live filter, Telegram signal or entry rule.
- Keep it as a research feature for a future high-recall opportunity-ranking layer. Do not let it suppress other event families.
- Next evaluation requires a genuinely new, independently collected period and point-in-time executable-side quotes. Test whether the feature adds incremental recall/precision over the existing candidate families without hiding missed moves.
- No threshold tuning, model training, profitability claim or production integration.

## Reproduction

```bash
node miniapp/gold-collector/research/analyze-leading-context.mjs /path/to/history.json
```

The script validates M1 continuity, uses only past closes for the momentum feature, and emits MFE/MAE counts for the next five complete candles. It is syntax-checked by Collector CI; the full artifact replay was run locally with Node.js. This is descriptive historical research, not a trading backtest.
