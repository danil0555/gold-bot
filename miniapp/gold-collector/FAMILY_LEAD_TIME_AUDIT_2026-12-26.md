# GOLD detector-family lead-time audit — 2026-12-26

## Source and reproducibility

- Symbol: `NCCOGOLD2USD-USDT`; 360-day BingX M1 LAST_PRICE artifact, 487,734 rows, 51 gaps, 50 usable continuous segments, 487,730 observed bars, 8,128.83 observed hours.
- Immutable source: workflow run #51836199617, artifact #17868128907, `history.json` SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`.
- Replay uses the exact v2 detector thresholds, 10 bps favorable excursion within five complete future M1 candles, five-minute same-side episode merge, and never bridges missing intervals.
- Independent Python vectorized reproduction of the committed detector/audit logic matched the stored replay exactly for LONG and SHORT episode counts, all four classification counts, exclusive first-family counts and co-first ties. This is a parity check, not an independent market sample.

## Episode coverage parity

| Side | Episodes | Strictly early | At crossing ambiguous | Late | Missed | Strict early recall |
|---|---:|---:|---:|---:|---:|---:|
| LONG | 18,382 | 5,749 | 3,174 | 962 | 8,497 | 31.28% |
| SHORT | 18,398 | 5,493 | 3,002 | 915 | 8,988 | 29.86% |
| Combined | 36,780 | 11,242 | 6,176 | 1,877 | 17,485 | 30.57% |

## Which family is exclusively first?

If multiple families emit at the same earliest M1 close, that episode is a co-first tie and is excluded from the exclusive counts below. There are 1,164 co-first tied episodes (580 LONG, 584 SHORT). The 10,078 exclusive first-family attributions are:

| First family | LONG | SHORT | Combined | Share of exclusive firsts | Share of all raw detector events |
|---|---:|---:|---:|---:|---:|
| Failed-breakout reversal | 2,125 | 1,905 | 4,030 | 40.0% | 24.3% |
| Range breakout | 1,427 | 1,453 | 2,880 | 28.6% | 34.0% |
| Impulse expansion | 1,321 | 1,279 | 2,600 | 25.8% | 35.2% |
| Pre-breakout compression | 296 | 272 | 568 | 5.6% | 6.5% |

Failed-breakout reversal is overrepresented as the exclusive first event relative to its share of raw detector events (40.0% vs 24.3%). That makes it the strongest current *early-coverage attribution lead*, not a proven profitable strategy. The comparison is descriptive: event counts and episode counts have different denominators, and episodes/events overlap.

## Lead time before the 10 bps crossing

Lead time is the difference between the first candidate's closed-M1 detection timestamp and the first candle-close timestamp at which the forward 10 bps excursion threshold is crossed. It is candle-resolution timing, not intrabar execution timing.

| Exclusive first family | LONG n / median (p25–p75) | SHORT n / median (p25–p75) | Combined n / median (p25–p75) |
|---|---:|---:|---:|
| Failed-breakout reversal | 2,125 / 3 min (2–4) | 1,905 / 3 min (2–4) | 4,030 / 3 min (2–4) |
| Range breakout | 1,427 / 1 min (1–3) | 1,453 / 1 min (1–3) | 2,880 / 1 min (1–3) |
| Impulse expansion | 1,321 / 2 min (1–3) | 1,279 / 2 min (1–3) | 2,600 / 2 min (1–3) |
| Pre-breakout compression | 296 / 2 min (1–4) | 272 / 2 min (1–4) | 568 / 2 min (1–4) |

The lead-time result is stable between LONG and SHORT in this historical sample: failed-breakout reversal has a median three-minute lead, while range breakout has a median one-minute lead. The detector's current compression watch does not lead more than failed-breakout reversal on median.

## Interpretation and next experiment

1. Preserve all four families in the discovery layer. The family with the largest early-attribution count is not necessarily the family with best precision, net expectancy or execution quality.
2. Investigate failed-breakout/reclaim structure in a separate challenger, without changing frozen Strategy A or replacing the broad discovery layer.
3. Next test must compare the failed-breakout family against a price-only baseline on a chronological untouched holdout and report both missed-move recall and false-candidate burden. Include lead-time distribution, not just event counts.
4. Add point-in-time Bid/Ask, spread, depth, funding and realistic fees/slippage only for downstream entry validation. LAST_PRICE OHLC cannot establish executable return.
5. No threshold tuning, signal promotion, Telegram integration, Paper Engine, production deployment or real trading.

## Implementation

- `research/replay-extended-m1-opportunity.mjs` now emits per-family first-detection lead-time quantiles for exclusive first events and co-first ties, both overall and monthly.
- `test-replay-extended-m1-opportunity.mjs` covers the new lead-time output.
- `.github/workflows/gold-extended-m1-replay-validation.yml` downloads the immutable 360-day artifact, verifies its SHA-256, runs the exact full-history replay and uploads the result. It is read-only and PR-scoped.
- Full-history PR replay completed successfully on code head `f117c363d889e5a67adf0393c2774c56e57bd779`: workflow #51917211731 SUCCESS; output artifact #17899428114 (`gold-family-lead-time-replay`). It verified the immutable source SHA and ran the 487,734-row replay plus synthetic lead-time regression tests.


## Candidate-level forward excursion cross-check
A separate exact-history replay measured the next-five-M1 MFE/MAE for every detector event with a complete forward window (109,690 of 109,751 events). Range breakout had the highest 10bps MFE rate (19.1%) but also the highest 5bps MAE rate (41.8%); failed-breakout reversal had a 17.2% 10bps MFE rate and 40.0% 5bps MAE rate, while retaining the longer three-minute median lead. Impulse expansion reached 10bps MFE in 12.5%; compression in 10.0%. This reinforces that early lead time and subsequent excursion quality are different axes. See `MOVEMENT_FAMILY_EXCURSION_AUDIT_2026-12-26.md` for full metrics and side splits. Neither audit demonstrates executable profit.


## Monthly stability check
The same immutable replay reports exclusive first-family shares by month. Failed-breakout reversal was the largest family in 10 of the 12 full/partial 2026 months shown; range breakout led in September and October. Its share varied materially, from 29.7% in September to 53.7% in June, so it is not a universal regime-independent first family.

| Month | Failed-breakout share of exclusive firsts | FBR median lead LONG | FBR median lead SHORT |
|---|---:|---:|---:|
| 2026-01 | 38.0% | 3 min | 3 min |
| 2026-02 | 43.5% | 3 min | 3 min |
| 2026-03 | 43.5% | 2 min | 3 min |
| 2026-04 | 42.5% | 3 min | 3 min |
| 2026-05 | 41.5% | 3 min | 3 min |
| 2026-06 | 53.7% | 3 min | 3 min |
| 2026-07 | 44.2% | 3 min | 3 min |
| 2026-08 | 37.3% | 3 min | 3 min |
| 2026-09 | 29.7% | 3 min | 3 min |
| 2026-10 | 31.1% | 3 min | 3 min |
| 2026-11 | 37.3% | 3 min | 3 min |
| 2026-12* | 37.7% | 3 min | 3 min |

* December 2026 is partial through December 25. This stability check remains retrospective and shares the same history; it is not out-of-sample validation.
