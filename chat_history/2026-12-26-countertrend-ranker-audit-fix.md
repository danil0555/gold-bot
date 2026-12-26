# GOLD SCALPER — countertrend ranker audit correction

Date: 2026-12-26
PR: #343 (Draft, open; do not merge without explicit user approval)
Branch: `research/gold-opportunity-merge-checkpoint-20261226`
Validated code head: `37e1cbe2f02a5cc1ef727d6dfe044a205377106e`

## Finding and correction
- Downloaded and inspected ranker audit artifact #17904249417 from run #51929741661. All four policy cohorts incorrectly reported zero MFE/MAE observations even though candidate counts were nonzero.
- Root cause: the timestamp index stores `{candles,index}`, but the analyzer destructured `{candles,i}`; `i` was undefined, so the five-forward-candle window was empty and the resulting excursion fields were invalid.
- Fixed destructuring to `{candles,index:i}`. Added fail-closed checks for non-finite excursion results / selected cohorts with no complete paths, and synthetic regression assertions requiring non-empty forward paths and finite MFE/MAE medians.
- This was a research diagnostic bug, not a production/runtime issue. The earlier zero-valued artifact must not be used.

## Corrected full-history ranker audit
- Exact immutable-history workflow #51936129372 SUCCESS; artifact #17907456607 (`gold-countertrend-ranker-audit`), SHA-256 `3d879e89012e5b6db5c1b47554be4c07b2a4d0cd8ac82a0d433a4d3bee3c287a`.
- Source: 487,734 M1 LAST_PRICE candles, 50 usable segments, 8,128.83 observed hours; 51 historical gaps / 30,666 missing minute intervals remain.
- 43,039 raw add-on events (5.29/hour), 38,198 same-side five-minute deduplicated candidates (4.70/hour). Of those, 38,174 had a complete five-M1 forward window; 24 tail candidates were excluded from excursion metrics.
- `ALL_DEDUPED`: MFE>=10bps 8,971/38,174 = 23.50%; MAE>=5bps 19,283/38,174 = 50.51%; median MFE 5.05bps, median MAE 5.06bps.
- `TOP_75_PERCENT`: 3.52 candidates/hour; MFE10 24.78%; MAE5 51.37%.
- `TOP_50_PERCENT`: 2.35 candidates/hour; MFE10 26.03%; MAE5 51.72%.
- `TOP_25_PERCENT`: 1.17 candidates/hour; MFE10 30.60%; MAE5 55.95%; median MFE 6.11bps, median MAE 5.87bps.
- Thus top quartile reduces the candidate burden by about 75% and raises the retrospective MFE10 rate by 7.10 percentage points, but it also raises MAE5 incidence by 5.44 points. This is a trade-off, not an unambiguous quality improvement.

## Decision / next work
1. Keep the ranker research-only. Do not route it to Telegram, Mini App trade alerts or entry permission.
2. Current audit measures forward excursion quality only; it does NOT measure what fraction of the 7,023 strict v1 rescue episodes would survive each score cohort. That rescue-retention metric is required before claiming that ranking reduces noise while preserving missed-move recall.
3. Next implement a score-cohort replay that reports, for ALL / TOP75 / TOP50 / TOP25, strict rescued episodes retained, incremental recall retained, LONG/SHORT separately, candidates/hour and forward MFE/MAE. Keep episode definition and detector thresholds frozen; use the existing immutable 360d history only as development evidence, not blind OOS.
4. If top-score cohorts materially lose strict rescue coverage, do not use them as a suppressing filter. Consider ranking for ordering/annotation while preserving all candidates.
5. Forward multi-session quote/trade/depth capture remains necessary for live-data realism and a genuinely unseen evaluation period.

## Exact-head checks
- #51936129372 immutable 360d replay + ranker audit: SUCCESS.
- #51936129414 Mini App prototype/browser validation (Chromium + mobile WebKit): SUCCESS.
- #51936129311 read-only API validation: SUCCESS.
- #51936129296 GOLD shadow Collector validation: SUCCESS.
- #51936129322 static read-only preview build: SUCCESS; verify publish job remains skipped (no production publication).
- No Worker deployment, D1 mutation/migration, Pages production publication, Telegram changes, Paper Engine activation, Strategy A change, secrets change, FadeHost/main edits or real orders.

## Safety
Strategy A remains frozen. Real orders disabled. Paper Engine disabled. No trading behavior or live deployment changed.
