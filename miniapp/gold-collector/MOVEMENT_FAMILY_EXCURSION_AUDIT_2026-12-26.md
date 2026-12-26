# GOLD movement-family candidate excursion audit — 2026-12-26

## Source and method

- Same immutable 360-day BingX M1 LAST_PRICE history artifact #17868128907; SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`.
- Exact committed v2 movement detector; 487,734 source candles split into 50 usable continuous segments. No data gap is bridged.
- 109,751 raw detector events. 109,690 have five complete future M1 candles; 61 events at the end of segments/history are excluded from excursion outcomes.
- For each candidate, measure max favorable excursion (MFE) and max adverse excursion (MAE) from the candidate candle close over the next five complete candles, using LAST_PRICE highs/lows.
- Exact replay workflow #51917444025 SUCCESS on PR head `2d786a4c0b7a2bc244ee4eea377b4ed6600a8acc`; source checksum verified; report artifact #17900406479.

## Pooled family comparison

| Family | Candidates | Reached 10 bps MFE | Reached 5 bps MAE | Median MFE | Median MAE |
|---|---:|---:|---:|---:|---:|
| Failed-breakout reversal | 26,653 | 17.2% | 40.0% | 3.88 bps | 3.70 bps |
| Range breakout | 37,299 | 19.1% | 41.8% | 3.42 bps | 3.85 bps |
| Impulse expansion | 38,594 | 12.5% | 26.9% | 1.60 bps | 1.71 bps |
| Pre-breakout compression | 7,144 | 10.0% | 25.8% | 1.96 bps | 2.11 bps |

### Side-specific 10 bps MFE rates

| Family | LONG | SHORT |
|---|---:|---:|
| Failed-breakout reversal | 17.7% (N=13,649) | 16.6% (N=13,004) |
| Range breakout | 19.1% (N=18,888) | 19.2% (N=18,411) |
| Impulse expansion | 12.4% (N=19,632) | 12.6% (N=18,962) |
| Pre-breakout compression | 9.8% (N=3,796) | 10.2% (N=3,348) |

## Interpretation alongside the lead-time audit

- Failed-breakout reversal is the most common exclusive first family and has the longest median lead (3 minutes), but only 17.2% of its candidate events reach 10 bps favorable excursion in the next five minutes.
- Range breakout candidates have the highest 10 bps MFE rate (19.1%), but also the highest 5 bps MAE rate (41.8%) and a shorter median lead (1 minute).
- Impulse expansion is more frequent than failed-breakout reversal but has lower 10 bps MFE rate (12.5%).
- Compression has the weakest 10 bps MFE rate (10.0%). It should remain a WATCH-only research family and must not suppress the other families.
- This supports a two-axis discovery design: preserve early-warning lead time and separately rank the likelihood/size of subsequent excursion. It does **not** justify sending every event as a trade signal or promoting any family into the entry gate.

## Limitations

- MFE and MAE are both measured over the same future five-minute window. M1 OHLC cannot determine which occurred first.
- Events overlap and are not independent; candidate counts are not trades or unique market setups.
- LAST_PRICE only: no historical Ask/Bid, spread, depth, fees, slippage, funding, fills or executable PnL.
- These are retrospective descriptive statistics on the same year used for family discovery, not untouched out-of-sample results.
- Do not interpret 10 bps MFE as net profit. Do not tune thresholds or promote the family on this audit alone.

## Reproduction

```bash
node miniapp/gold-collector/research/analyze-movement-family-excursions.mjs /path/to/history.json
```

The CLI and synthetic regression test are wired into Collector validation and the immutable full-history PR replay workflow. Output artifact: #17900406479.
