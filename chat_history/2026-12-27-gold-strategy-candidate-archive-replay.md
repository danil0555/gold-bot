# 2026-12-27 — GOLD candidate strategy archive replay

## Scope and source
A deterministic offline replay was added for the three research-only GOLD strategy candidate families in PR #349.

- PR: https://github.com/danil0555/gold-bot/pull/349
- Branch: `research/gold-profitability-logic-20261227`
- Existing immutable input artifact: `gold-extended-m1-history`, artifact ID `17868128907`, workflow run `51836199617`.
- Archive generated: `2026-12-25T19:38:09.448Z`.
- Input: 487,734 GOLD M1 candles, `LAST_PRICE`, 51 gaps and 30,666 missing minute intervals.
- No new market data was collected.

## First replay result
One-off workflow #52127845382 succeeded and uploaded artifact #17983890123.

- 101,040 five-minute decision boundaries examined.
- 33,039 boundaries had a research-eligible regime.
- 14,376 eligible boundaries were classified HIGH_VOLATILITY and intentionally produced no strategy-family candidates.
- 327 candidate rows at 327 unique decision times:
  - TREND_PULLBACK: LONG 102, SHORT 145.
  - BREAKOUT_RETEST: LONG 21, SHORT 22.
  - RANGE_MEAN_REVERSION: LONG 24, SHORT 13.
- The archive contains 8,128.9 observed hours when calculated from 487,734 M1 rows; the first artifact's frequency denominator used calendar span and is superseded by the coverage-corrected rerun.

## Five-minute LAST_PRICE excursions (descriptive only)
The following rates use the next five closed M1 bars after the candidate decision, not the candle that generated the candidate:

| Family / side | N | MFE >= 10 bps | MAE >= 5 bps |
|---|---:|---:|---:|
| TREND_PULLBACK LONG | 102 | 11.8% | 37.3% |
| TREND_PULLBACK SHORT | 145 | 17.9% | 31.0% |
| BREAKOUT_RETEST LONG | 21 | 23.8% | 61.9% |
| BREAKOUT_RETEST SHORT | 22 | 13.6% | 59.1% |
| RANGE_MEAN_REVERSION LONG | 24 | 20.8% | 50.0% |
| RANGE_MEAN_REVERSION SHORT | 13 | 7.7% | 46.2% |

These are overlapping high/low excursion diagnostics on historical LAST_PRICE bars. They are not chronological first-touch results, executable fills, net returns, win rates, TP/SL outcomes, PnL, drawdown or profit factor. MFE and MAE can both exceed their thresholds within the same five-minute window.

## Important interpretation
- Candidate coverage is very sparse relative to the product's 10–15 minute opportunity-frequency measurement target. This is a measurement finding, not a reason to force signals or loosen thresholds to meet a quota.
- The high-recall M1 opportunity detector remains independent and is not suppressed or replaced by these strategy candidates.
- The 14,376 HIGH_VOLATILITY boundaries are not strategy candidates; the independent opportunity-observation layer remains responsible for surfacing strong movements in those periods.
- The classifier's UNCERTAIN/ineligible states need reason-level breakdown. A follow-up replay adds explicit rejection reasons and calculates frequency per observed hour rather than calendar hour.

## Data and validation limitations
- The archive has no collector receipt timestamps. Candle-close time is used as a historical bar-close proxy; exact as-of availability and latency are not proven.
- No executable Bid/Ask, queue position, depth-at-entry, latency, market impact, historical fee or funding evidence is joined.
- No candidate is eligible for a profitability claim or production promotion.
- Thresholds remain frozen research hypotheses; no parameter tuning was performed.
- The source model is not connected to Worker/D1, Telegram, the Paper Engine or production forecast generation.

## Code and safety
- `research/replay-strategy-candidates-archive.mjs` performs the offline replay using the exact candidate and regime modules.
- Output is explicitly labelled `HISTORICAL_LAST_PRICE_BAR_CLOSE_PROXY_NO_RECEIPT_LINEAGE`.
- PR #349 remains OPEN/DRAFT. No merge, deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main change, exchange account connection or order operation occurred.
