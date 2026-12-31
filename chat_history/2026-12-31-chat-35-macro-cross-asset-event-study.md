# 2026-12-31 — чат №35: первичный macro / cross-asset event study

## Dataset and method
- Source: verified public BingX M1 LAST_PRICE archive from Actions artifact `18318026137`, SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`.
- Period: 2026-09-27 23:14 UTC to 2026-12-26 23:13 UTC.
- For each scheduled event, inspect the five M1 candles whose open_time begins at the official release minute; return is from prior close to fifth candle close; range is max(high)-min(low) over those five candles, normalized by prior close.
- Baseline distribution for GOLD rolling five-minute range: median 7.79 bps, p90 18.90, p95 24.06, p99 39.05, p99.9 72.59.
- Volume is BingX candle volume units, not independently verified dollar notional.
- This is an event-window association screen, not proof of causation. We selected scheduled releases first; no matched control/event-study regression yet.

## Scheduled US macro windows aligned to extreme GOLD ranges
All six BLS release windows below fell between the 99.94th and 99.99th percentile of GOLD 5m range over the 90-day archive:
| Event (UTC) | GOLD 5m return | 5m range | Range percentile | 5m volume percentile |
| 2026-10-02 12:30 — US employment | +84.2 bps | 93.8 bps | 99.95 | 96.54 |
| 2026-10-14 12:30 — US CPI | -89.1 bps | 92.7 bps | 99.94 | 98.60 |
| 2026-11-06 13:30 — US employment | -22.3 bps | 91.3 bps | 99.94 | 94.18 |
| 2026-11-10 13:30 — US CPI | -66.2 bps | 104.1 bps | 99.96 | 99.70 |
| 2026-12-04 13:30 — US employment | +179.8 bps | 189.1 bps | 99.99 | 99.72 |
| 2026-12-10 13:30 — US CPI | -45.1 bps | 186.9 bps | 99.99 | 98.53 |
- BLS release schedules confirm dates/times; times shown in official calendar are Eastern Time. In October, 08:30 ET = 12:30 UTC (EDT); in November/December, 08:30 ET = 13:30 UTC (EST).
- Official BLS schedule: https://www.bls.gov/schedule/2026/
- Official results:
  - Sep employment, Oct 2: https://www.bls.gov/news.release/empsit.htm (29k payroll gain, unemployment 4.2%); CME consensus context: https://www.cmegroup.com/education/events/econoday/667026
  - Sep CPI, Oct 14: https://www.bls.gov/news.release/archives/cpi_10142026.htm (CPI +0.6% m/m).
  - Oct employment, Nov 6: https://www.bls.gov/news.release/archives/empsit_11062026.htm (+165k payrolls).
  - Oct CPI, Nov 10: https://www.bls.gov/news.release/archives/cpi_11102026.htm (+0.4% m/m).
  - Nov employment, Dec 4: https://www.bls.gov/news.release/empsit.htm (-6k payrolls; unemployment 4.0%).
  - Nov CPI, Dec 10: https://www.bls.gov/news.release/archives/cpi_12102026.htm (-0.1% m/m; +3.7% y/y).
- Important: event direction was not uniform. Weak payrolls on Oct 2 and Dec 4 coincided with sharp GOLD gains; strong Oct payrolls and hot CPI dates coincided with drops; Nov CPI headline fell yet GOLD also dropped. Do not reduce this to a one-line directional rule. Need inspect core components, USD, yields, revisions, expectations and positioning.

## FOMC windows
- Oct 28, 18:00 UTC statement: GOLD -17.5 bps over 5m, range 58.3 bps (99.78th percentile); statement kept rate at 3.75–4.00%, with two dissenters preferring a hike. Official: https://www.federalreserve.gov/newsevents/pressreleases/monetary20261028a.htm
- Dec 9, 19:00 UTC statement: GOLD -93.0 bps over 5m, range 99.8 bps (99.95th percentile); all 14 crypto symbols in archive also closed lower in that five-minute window. FOMC raised target range by 25 bps to 4.00–4.25%. Official: https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm
- Dec 9 press conference begins 19:30 UTC; it showed another volatile GOLD window, but cross-asset directions were mixed (7/14 same direction), unlike the statement window.
- Official FOMC calendar: https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm

## Cross-asset synchronisation
- At the six BLS release windows, the number of 14 crypto instruments whose five-minute close-to-close return had the same sign as GOLD was 13/14, 14/14, 10/14, 14/14, 14/14 and 14/14 respectively.
- At the Dec 9 FOMC statement window, 14/14 crypto instruments closed in the same direction as GOLD (down).
- This supports a common macro/risk shock hypothesis for these windows; it does not prove that the event alone caused every instrument's move. The same instrument set and exchange feed may share correlated microstructure effects.

## Weekend deleveraging case: Nov 14
- At 2026-11-14 20:50 UTC, GOLD fell 123.7 bps in five minutes; five-minute range 134.0 bps (99.98th percentile). All 14 crypto symbols also closed lower in the same window.
- Public reporting describes a broad crypto sell-off, heavy leveraged-long liquidations and thin weekend trading around Nov 14:
  - https://www.coindesk.com/markets/2026/11/13/bitcoin-hits-12-week-low-as-dollar-rallies-on-interest-rate-outlook-liquidations-top-usd1-6-billion
  - https://cryptowatchdesk.com/news/market-read-14-nov-bitcoin-65760-lowest-since-19-august-thin-saturday-trade-ether-1837
  - https://economictimes.indiatimes.com/news/international/us/november-crypto-sell-off-intensifies-as-bitcoin-price-crashes-below-66000-and-ethereum-loses-1850-236-million-liquidated-in-60-minutes-is-a-bigger-crash-coming/articleshow/135836820.cms
- Interpretation: this is consistent with a broad risk-off / leveraged deleveraging episode, not a GOLD-only catalyst. The precise causal chain for the BingX GOLD contract is not established; spot gold market was closed over the weekend and BingX perpetual pricing may have its own liquidity/index dynamics.


## Same-weekday / same-clock matched controls
- To reduce time-of-day selection bias, each event's 5m window was compared with non-event dates sharing the same weekday and the same 08:30 ET or 14:00 ET release clock over the same 90-day archive. Each control group contains 10–11 dates; small n, so this is a screening check, not formal statistical inference.
- Every one of the six BLS 08:30 ET event windows had a larger GOLD 5m range than every matched non-event control:
  - Oct 2: 93.8 bps vs control median 20.7 / max 58.2.
  - Oct 14: 92.7 vs median 31.4 / max 52.6.
  - Nov 6: 91.3 vs median 20.7 / max 58.2.
  - Nov 10: 104.1 vs median 18.7 / max 36.5.
  - Dec 4: 189.1 vs median 20.7 / max 58.2.
  - Dec 10: 186.9 vs median 24.4 / max 55.8.
- Both FOMC statement windows at 14:00 ET also exceeded all 10 same-weekday non-event controls:
  - Oct 28: 58.3 bps vs control median 10.9 / max 28.9.
  - Dec 9: 99.8 vs median 10.9 / max 28.9.
- This is a more meaningful comparison than comparing against all minutes, but only 2 FOMC events and 6 BLS events are available. It still cannot establish a predictive strategy or causality. Controls are not adjusted for broader market volatility regime.

## Research implications
1. The best explanatory variables to acquire next are timestamped USD index / Treasury yield changes, macro surprise vs consensus (not just actual values), and crypto liquidation/spot-vs-perp flow around the same windows.
2. Build matched controls at the same time-of-day on non-release days, plus pre-event windows, to test whether event windows are statistically exceptional rather than cherry-picked examples.
3. Separate scheduled macro shocks, Fed communication, crypto-native liquidation shocks, geopolitical headlines and instrument-specific dislocations.
4. Require the precursor to exist before the first large candle. Post-event news is explanation only, not a predictive input.
5. Keep all findings offline-only. No strategy/signal changes, no exchange execution, no production or Mini App deployment.
