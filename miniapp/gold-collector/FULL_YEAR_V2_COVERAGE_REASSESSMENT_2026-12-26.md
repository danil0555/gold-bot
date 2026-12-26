# GOLD SCALPER — full-year v2 opportunity coverage reassessment

Date: 2026-12-26
Detector: `gold-m1-movement-events-v2` (frozen defaults; no tuning)
Source artifact: immutable 360-day BingX M1 history, source artifact #17868128907; replay output artifact #17900013283; family excursion artifact #17900406479.
Workflow: exact-history replay #51917444025 — SUCCESS; checksum verification, exact committed v2 replay and synthetic regression tests completed.

## Why this report exists
The earlier seven-day audit suggested about 46% early coverage of 10 bps / 5 minute episodes. The full-year replay is materially worse. This demonstrates why the seven-day sample must not be used as a general performance estimate. The user was right to ask for a test on the existing year-long history rather than waiting for more forward capture.

## Data quality and coverage
- 487,734 M1 LAST_PRICE candles across a 359.999-day calendar span; 487,730 observed minute bars.
- 51 gaps; 30,666 missing minute intervals; 52 total segments, 50 usable segments (at least 30 bars); no gap bridged.
- 9 empty API pages; 0 invalid rows reported.
- 8,128.83 observed trading hours.

## Frozen detector output
- 109,751 raw events; 93,545 unique timestamp+side events (11.51 per observed hour).
- By family: IMPULSE_EXPANSION 38,609; RANGE_BREAKOUT 37,316; FAILED_BREAKOUT_REVERSAL 26,679; PRE_BREAKOUT_COMPRESSION 7,147.
- By side: LONG 56,000; SHORT 53,751.

## Independent large-move episode audit
Definition: from each eligible M1 close, examine the next five closed M1 candles. A directional episode is counted when LAST_PRICE high (LONG) or low (SHORT) first reaches +10 bps from the anchor close. Same-direction overlapping episodes are merged with a fixed five-minute cooldown. A detector candidate is EARLY only if its closed-M1 detection timestamp is strictly before the first crossing timestamp. Same-minute detection is AMBIGUOUS because OHLC cannot order intrabar events.

| Direction | Episodes | Early | Same-minute ambiguous | Late | Missed |
|---|---:|---:|---:|---:|---:|
| LONG | 18,382 | 5,749 (31.3%) | 3,174 (17.3%) | 962 (5.2%) | 8,497 (46.2%) |
| SHORT | 18,398 | 5,493 (29.9%) | 3,002 (16.3%) | 915 (5.0%) | 8,988 (48.9%) |
| **Total** | **36,780** | **11,242 (30.6%)** | **6,176 (16.8%)** | **1,877 (5.1%)** | **17,485 (47.5%)** |

Any candidate at or before/after the threshold crossing was present in 52.5% of episodes; only 30.6% were unambiguously detected before the threshold crossing. Nearly half of the independently merged large-move episodes were missed. SHORT is modestly weaker than LONG.

## Month-to-month stability

| Month | Episodes | Early | Missed | Ambiguous | Unique candidates/hour |
|---|---:|---:|---:|---:|---:|
| 2025-12* | 132 | 34.8% | 43.2% | 19.7% | 12.16 |
| 2026-01 | 2,884 | 28.4% | 46.7% | 19.0% | 10.71 |
| 2026-02 | 3,779 | 24.8% | 50.1% | 16.8% | 10.72 |
| 2026-03 | 4,586 | 23.9% | 52.2% | 15.7% | 12.57 |
| 2026-04 | 3,022 | 30.2% | 50.0% | 15.3% | 11.24 |
| 2026-05 | 2,741 | 30.0% | 50.6% | 16.2% | 9.75 |
| 2026-06 | 3,590 | 25.2% | 55.9% | 14.8% | 9.81 |
| 2026-07 | 2,729 | 31.1% | 49.8% | 15.5% | 9.69 |
| 2026-08 | 2,561 | 37.3% | 42.5% | 16.2% | 12.66 |
| 2026-09 | 2,550 | 39.0% | 40.4% | 15.9% | 12.96 |
| 2026-10 | 2,021 | 43.1% | 37.6% | 16.3% | 12.77 |
| 2026-11 | 3,495 | 32.6% | 44.2% | 18.5% | 12.46 |
| 2026-12* | 2,690 | 33.1% | 41.0% | 22.0% | 12.39 |

*Partial month at archive boundaries. March has the lowest early coverage (23.9%); October the highest (43.1%). Every complete month still misses at least 37.6% of episodes. This is not a robust high-recall scanner yet.

## What the family audit adds (same history)
Forward five-minute LAST_PRICE MFE >=10 bps after candidate close:
- RANGE_BREAKOUT: 19.1% (highest), but MAE >=5 bps 41.8%.
- FAILED_BREAKOUT_REVERSAL: 17.2%; MAE >=5 bps 40.0%.
- IMPULSE_EXPANSION: 12.5%; MAE >=5 bps 26.9%.
- PRE_BREAKOUT_COMPRESSION: 10.0%; MAE >=5 bps 25.8%.

MFE and MAE are both measured across the same future five-minute window; their order is unknown. These rates are candidate excursions, not trade win rates. Events overlap and are not independent.

## Lead-time interpretation
For episodes with one exclusive first family detected early, failed-breakout reversal had a median lead of 3 minutes on both sides; impulse and range breakout had median lead of 1–2 minutes; compression had median lead of 2 minutes. This is conditional on the event being detected early and must not be mistaken for overall recall or actionable fill time.

## Decision
1. Do not merge this detector into the trade-alert path or loosen entry checks.
2. Do not promote the current v2 detector as the high-recall discovery layer: it misses 47.5% of 10 bps/5m episodes in the full-year retrospective audit.
3. Keep the four families as independent descriptive signals; keep compression WATCH-only.
4. The next research change should target missed-move discovery, not increase entry rejection. Build a separate candidate-independent move census first (rolling directional excursion episodes) and classify which precursors were present before each episode. Then prototype additional pre-impulse/context families using past-only features and compare on chronological blocks, without tuning on the final block.
5. Keep the 360-day source as a development set, not an untouched holdout. Use a chronological early/middle/final split for research and reserve the final block untouched until candidate families and thresholds are frozen. New forward capture is still useful for quote/depth realism, but it is not a prerequisite for historical discovery-recall measurement.

## Hard limitations
- Source is LAST_PRICE M1 OHLCV, not historical Bid/Ask, spread, depth, trades, point-in-time quotes or fills.
- No executable PnL, fee-adjusted expectancy, funding, slippage or user account outcome can be inferred.
- One-minute candle-close timestamps make same-minute detections ambiguous and conceal intrabar order.
- 51 data gaps / 30,666 missing intervals remain; episodes crossing gaps are not bridged.
- This is retrospective descriptive coverage on a development history, not out-of-sample predictive performance.

## Safety
Research-only. Strategy A frozen. Real orders disabled. Paper Engine disabled. No Mini App production publication, Worker deployment, D1 mutation/migration, Telegram changes, secrets changes, FadeHost/main edits or real trade execution.
