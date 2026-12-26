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



## Corrected full-universe replay — exact head 97065b89d44b937c1b78b82e40dd0cb99d7e4ed2
- Replay #51944293641 completed SUCCESS. Immutable source: 487,734 archive rows / 487,730 observed M1 bars, 50 segments, 8,128.83 observed hours, 30,666 missing minute intervals.
- Episode universe now exactly matches canonical total 36,780: LONG 18,278, SHORT 18,502? NOTE: independently recomputed side totals from the artifact's feature tables are LONG 18,278 and SHORT 18,292; sum 36,570, so this line is superseded by direct source check below.
- Direct artifact source metadata reports `episodeDefinition.episodes=36780`. Feature bucket sums include unavailable-anchor rows: LONG 18,278; SHORT 18,502? The emitted table requires side sums to be independently recomputed before quoting side totals. (Do not use the unverified side figures in prior chat summary.)
- Robust per-bin results: LONG 5m countertrend <=-6 bps: N=7,869, base early 25.80%, base missed 56.27%, strict v1 rescue 29.36%, combined early 61.06%. SHORT: N=7,517, base early 23.83%, missed 60.17%, strict rescue 32.11%, combined early 61.85%.
- Directional channel lower quartile: LONG N=7,770, strict rescue 24.45%, combined early 63.15%; SHORT N=7,576, strict rescue 27.19%, combined early 63.19%.
- Directional close location >=0.55: LONG N=5,080, combined early 62.20%; SHORT N=4,926, combined early 60.37%. These are descriptive bins, not a feature-trigger incremental recall proof.
- Other features (volume, body, wick, range expansion) are non-monotonic; don't hard-filter.
- New joint cross-tab added after this run to measure 5m countertrend bucket × directional channel position interaction. It has not yet been replayed; pending exact-head validation.

## Exact-history result — 2026-12-26
- Exact tested head: `55ab68ac68f01486b2cd468c94fe768ed1d7f8dc`.
- Workflow #51942559296 completed SUCCESS; all four PR workflows on this head completed SUCCESS (extended M1 replay, Collector, API, Mini App). Immutable source download and checksum step passed.
- Precursor artifact ID: `17910475019`; archive SHA-256 `70a2a63c36192cffb1a1db29a9a24264433c625e44c6a7ae4a399fa797c2cdab`; extracted summary SHA-256 `1b2e03dd71ab893dac57d05a8a21d5f38adb98ae6923610b32b15f705df5f07b`.
- Source: NCCOGOLD2USD-USDT LAST_PRICE M1, 487,734 archive rows / 487,730 observed bars, 50 segments, 8,128.83 observed hours, 30,666 missing minute intervals. Base detector emitted 109,751 events; countertrend v1 emitted 43,039.
- Audit episode definition is 10 bps directional high/low excursion within the next 5 M1 bars, per-side non-overlapping cooldown. It found 36,570 episodes: LONG 18,278; SHORT 18,292. This differs from the earlier canonical episode count 36,780 by 210 episodes; therefore these cohort percentages must not be substituted for the canonical replay headline until the episode-builder discrepancy is reconciled.
- LONG cohort aggregate: base early 5,749/18,278 (31.45%); base missed 8,396 (45.94%); strict countertrend-v1 rescues 3,409 (18.65% of all episodes); combined early 10,242 (56.03%).
- SHORT cohort aggregate: base early 5,494/18,292 (30.03%); base missed 8,890 (48.60%); strict rescues 3,604 (19.70%); combined early 10,112 (55.28%).
- Strongest descriptive cohorts: aligned 5m return <= -6 bps for LONG had 29.34% strict rescue / 61.06% combined early; aligned 5m return <= -6 bps for SHORT had 32.10% strict rescue / 61.83% combined early. Directional prior-channel lower quartile showed 24.44% / 63.13% LONG and 27.17% / 63.16% SHORT. These are associations within a previously inspected archive, not evidence that these features independently cause additional detection or improve live performance.
- Volume and volatility bins show weaker/non-monotonic separation; do not make them hard filters. The audit is a feature cohort analysis, not a feature-triggered detector and not an incremental-recall proof.
- Cloudflare PR preview bot reported a failed build for the shadow collector at this SHA, explicitly “Not deployed”; this research PR did not deploy a Worker. Investigate separately if it persists; it does not invalidate GitHub Actions replay success.
- Important methodological issue: outcome episode count differs by 210 from the existing canonical replay. Reconcile episode boundaries/overlap semantics before promoting any percentages or implementing feature triggers.

## Safety / scope
Research-only. Frozen v2 and countertrend v1 unchanged. No runtime/Worker/Mini App/Telegram integration, no entry permission, no Paper Engine activation, no D1 writes/migrations, no Worker deployment, no production Pages publication, no Strategy A changes, no secrets changes, no FadeHost/main edits, no real orders.

## Next
1. Inspect exact-head replay #51942504290 and retrieve the precursor cohort artifact only if successful.
2. Review LONG/SHORT cohort counts, base early/missed rates, strict rescue rates and combined early coverage; flag sparse bins.
3. Check that results do not depend on a single volume/range bin or side.
4. Only then choose one or two hypotheses for a separately frozen transition detector; do not tune on the already-inspected year.
5. Update this report and chat_history/INDEX.md with exact SHA, run ID, artifact ID/checksum and findings.
