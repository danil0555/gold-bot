# GOLD SCALPER — early precursor cohort audit implementation

Date: 2026-12-26
Repository: danil0555/gold-bot
Research PR: #344 (Draft, open)
Parent research PR: #343 (Draft, open; do not merge without explicit user approval)
Branch: research/gold-early-precursor-audit-20261226

## Objective
Turn the earlier descriptive missed-move precursor inspection into a reproducible cohort audit. The question is whether information available at a closed M1 anchor candle differs between directional +10 bps / next-five-minute episodes that frozen v2 detects early, detects ambiguously/late, or misses.

## Implementation
- Added `miniapp/gold-collector/research/analyze-gold-early-precursors.mjs`.
- Added `miniapp/gold-collector/test-analyze-gold-early-precursors.mjs`.
- Extended `.github/workflows/gold-extended-m1-replay-validation.yml` to run the test and immutable 360d audit and upload `gold-early-precursor-cohorts`.
- Features are computed from closed candles at the episode anchor only: direction-aligned 5m/15m returns, candle body fraction, directional close location and wick fraction, current true-range ratio, recent-vs-prior range ratio, prior-channel position, and relative volume.
- Outcomes are labelled only after feature calculation: frozen v2 EARLY / AMBIGUOUS / LATE / MISSED, strict countertrend-v1 rescue, and combined early coverage. LONG and SHORT are separate.
- Added a no-lookahead regression: mutating every candle after the anchor must not change its feature vector.
- Added gap segmentation regression; no missing minute is bridged.
- No thresholds are optimized and no feature is used to suppress discovery candidates.

## Validation history
- Initial exact replay run #51942401589 failed in the new synthetic test because the no-episode fixture produced no cohort rows; it was a test-fixture expectation error, not a production or detector failure.
- Corrected the synthetic fixture to contain a directional +10 bps episode and added checks for cohort creation.
- Earlier malformed workflow newline formatting was corrected before the replay attempt. The immutable source artifact downloaded and checksum verification passed on run #51942401589.
- Latest head at this record: a107d1fbc40f1a30e2509f12688e4f8517a5eeaa. Exact replay run #51942504290 was queued at the time of writing; do not claim the audit passed or report metrics until its final status is SUCCESS and the artifact is inspected.
- Parent PR #343 remains unchanged and Draft. PR #344 remains Draft. No merge performed.

## Safety / scope
Research-only. Frozen v2 and countertrend v1 unchanged. No runtime/Worker/Mini App/Telegram integration, no entry permission, no Paper Engine activation, no D1 writes/migrations, no Worker deployment, no production Pages publication, no Strategy A changes, no secrets changes, no FadeHost/main edits, no real orders.

## Next
1. Inspect exact-head replay #51942504290 and retrieve the precursor cohort artifact only if successful.
2. Review LONG/SHORT cohort counts, base early/missed rates, strict rescue rates and combined early coverage; flag sparse bins.
3. Check that results do not depend on a single volume/range bin or side.
4. Only then choose one or two hypotheses for a separately frozen transition detector; do not tune on the already-inspected year.
5. Update this report and chat_history/INDEX.md with exact SHA, run ID, artifact ID/checksum and findings.
