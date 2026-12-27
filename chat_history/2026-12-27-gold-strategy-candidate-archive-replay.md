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
One-off workflow #52127845382 succeeded and uploaded artifact #17983890123. A coverage-corrected rerun #52128023392 succeeded and uploaded artifact #17983321753; the rerun preserved the same candidate counts and added explicit exclusion reasons and observed-hour frequency.

- 101,040 five-minute decision boundaries examined.
- 33,039 boundaries had a research-eligible regime.
- 14,376 eligible boundaries were classified HIGH_VOLATILITY and intentionally produced no strategy-family candidates.
- 327 candidate rows at 327 unique decision times:
  - TREND_PULLBACK: LONG 102, SHORT 145.
  - BREAKOUT_RETEST: LONG 21, SHORT 22.
  - RANGE_MEAN_REVERSION: LONG 24, SHORT 13.
- The archive contains 8,128.9 observed hours from 487,734 M1 rows, versus a 8,640-hour calendar span.
- Candidate frequency: 0.0402 candidate decision times per observed hour, approximately one every 24.9 observed hours. Among the 33,039 eligible-regime boundaries, 327 were candidate boundaries (0.99%). This is far below the product's 10–15 minute opportunity-frequency measurement target; it is not a reason to force alerts or loosen thresholds without evidence.
- The 68,001 non-eligible/invalid boundaries break down into: 49,227 `TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME`; 9,072 M15 history incomplete/stale; 2,289 H1 history incomplete/stale; 5,603 M1 history incomplete/gapped; and 1,810 M5 history incomplete/gapped.
- Regime distribution among eligible boundaries: TREND_DOWN 9,567; TREND_UP 7,026; RANGE 2,070; HIGH_VOLATILITY 14,376.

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
- The coverage-corrected rerun now records exact rejection reasons and uses observed M1 hours rather than calendar span for candidate frequency. It confirms that most exclusions are caused by timeframe conflict/no clear regime (49,227 boundaries), not solely data gaps.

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


## Final validation on PR #349 HEAD

- Final documentation/spec HEAD: `8557f8de65756e30dfaaefbd0eadc9b13696c049`.
- GOLD shadow collector validation #52128549943 — SUCCESS (includes market-regime classifier unit tests, candidate geometry tests, strategy replay tests and archive-replay syntax check).
- Mini App read-only API validation #52128549949 — SUCCESS.
- Mini App prototype browser validation #52128549895 — SUCCESS (Chromium + mobile WebKit).
- Static preview build #52128549911 — SUCCESS; `publish` job SKIPPED.
- Offline candidate archive replay #52128023392 — SUCCESS; result artifact #17983321753.
- PR #349 remains OPEN / DRAFT and unmerged.


## Follow-up overlap audit preparation

- The replay output now retains the 327 individual candidate timestamps, family, side, regime and five-minute LAST_PRICE MFE/MAE labels.
- This supports a descriptive comparison with the already-existing high-recall M1 event archive and helps verify that the opportunity and candidate layers remain independent.
- No new market data is collected. The next one-off run reuses the same immutable 360-day M1 archive; the comparison will not tune thresholds.


## Candidate / high-recall opportunity overlap audit

- A deterministic comparison script now joins the 327 candidate timestamps with the already-existing GOLD high-recall M1 event archive (workflow run 52118615001, artifact 17979114350).
- It reports exact same-side co-occurrence and same/opposite-side events in the next five minutes, by candidate family.
- This is raw observation co-occurrence only; the M1 event archive contains overlapping observations, and a window can contain both directions. It is not precision, recall, hit rate or predictive accuracy.
- The comparison reuses the same immutable historical archives. No new market data is collected.


## Overlap audit result — 2026-12-27

One-off workflow #52129456197 succeeded and uploaded artifact #17983174472. It joined 327 candidate timestamps with 109,669 stored GOLD high-recall M1 event rows (the event artifact reports 109,751 detector events, with 82 missing context rows).

- Exact same-side M1 event at the candidate decision timestamp: 138/327 (42.2%).
- Same-side raw M1 event within the next five minutes: 198/327 (60.6%).
- Opposite-side raw M1 event within the next five minutes: 126/327 (38.5%).
- Both same-side and opposite-side raw events appeared in the same next-five-minute window for 78/327 (23.9%).
- No raw M1 event of either side appeared in the next five minutes for 81/327 (24.8%).
- At least one event of either side appeared in the next five minutes for 246/327 (75.2%).

By family (counts; same-side and opposite-side categories can overlap):
- TREND_PULLBACK: N=247; same-side 153; opposite-side 92; both sides 57; neither 59.
- BREAKOUT_RETEST: N=43; same-side 29; opposite-side 17; both sides 14; neither 11.
- RANGE_MEAN_REVERSION: N=37; same-side 16; opposite-side 17; both sides 7; neither 11.

Interpretation:
- This is raw observation co-occurrence, not precision, recall, hit rate or predictive accuracy. The high-recall stream contains overlapping M1 events, not independent episodes.
- Same-side and opposite-side events can both occur in one five-minute window. The overlap therefore does not validate candidate direction.
- The opportunity detector remains independent. These strategy candidates must not filter, suppress or replace raw movement observations.
- No threshold tuning or production promotion follows from this audit.


## Regime-conflict diagnostics follow-up

- The regime classifier now exposes H1/M15 state labels and diagnostic ADX/EMA-spread/slope values for `TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME` cases.
- Eligibility rules are unchanged. This adds explanation only; it does not turn uncertain states into trade candidates or suppress the independent M1 opportunity stream.
- Regression test covers an H1-UP / M15-DOWN disagreement.
- The next offline rerun adds a H1-state × M15-state matrix and EARLY/MIDDLE/LATE chronological counts for the existing 360-day archive. No new data collection.


## H1 × M15 conflict matrix — 2026-12-27

One-off offline replay #52129856499 succeeded and uploaded artifact #17984123144. Across the 49,227 `TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME` boundaries:

| H1 state | M15 state | Count | Share of conflict rows |
|---|---|---:|---:|
| DOWN | NEUTRAL | 20,137 | 40.9% |
| UP | NEUTRAL | 18,733 | 38.1% |
| NEUTRAL | DOWN | 5,435 | 11.0% |
| NEUTRAL | UP | 4,922 | 10.0% |
| UP | DOWN | 0 | 0% |
| DOWN | UP | 0 | 0% |

- In 38,870/49,227 cases (79.0%), H1 had a directional state while M15 was NEUTRAL.
- In the remaining 10,357/49,227 cases (21.0%), M15 had a directional state while H1 was NEUTRAL.
- There were no direct UP-vs-DOWN H1/M15 oppositions in this conflict population. The dominant reason is lack of a directional confirmation on the other timeframe, not opposite directions.
- The composition was broadly stable across chronological thirds: EARLY_33 21,719; MIDDLE_33 13,974; LATE_33 13,534. Counts reflect available bars and gaps, not equal calendar durations.

Interpretation:
- The classifier is conservative because it requires aligned directional evidence from both timeframes; a neutral state on either timeframe is not promoted to a trend candidate.
- This breakdown does not prove that the neutral timeframe should be ignored. It is not a basis to relax eligibility or to tune thresholds.
- A separate descriptive TRANSITION/MIXED market-context label may be useful in the Mini App, but it must not suppress the high-recall opportunity feed or automatically become a trade candidate.


## Final diagnostic-code validation

- Validated research code HEAD: `90b5d7be` (H1/M15 state diagnostics, stale-tail rejection, candidate geometry bounds and offline replay).
- GOLD shadow collector validation #52129905559 — SUCCESS.
- Mini App prototype browser validation #52129905544 — SUCCESS (Chromium + mobile WebKit).
- Read-only API validation #52129905900 — SUCCESS.
- Static preview #52129862240 — SUCCESS; production Pages publish SKIPPED.
- H1 × M15 conflict replay #52129856499 — SUCCESS; artifact #17984123144.
- Candidate/high-recall overlap audit #52129456197 — SUCCESS; artifact #17983174472.
- PR #349 remains OPEN / DRAFT; subsequent PR commits are documentation-only. No merge or production wiring.


## Current PR checkpoint — 2026-12-27

- Current PR #349 HEAD: `aff3c5d5ba5fb2efc2a22a3bbf431b85d5f3f4bd` (documentation-only correction after validated research code HEAD `90b5d7be`).
- GOLD shadow collector validation #52130547499 — SUCCESS.
- Mini App prototype browser validation #52130547454 — SUCCESS (Chromium + mobile WebKit).
- Read-only API validation #52130547496 — SUCCESS.
- Static preview build #52130547483 — SUCCESS; production Pages publish SKIPPED.
- PR #349 remains OPEN / DRAFT and unmerged.
