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


## Score-cohort strict-rescue retention — exact full-history replay
- Added `research/analyze-countertrend-ranker-recall.mjs` and its synthetic test. It independently replays the frozen v2 detector and countertrend v1, then measures strict pre-crossing rescues retained by ALL / TOP75 / TOP50 / TOP25 score cohorts, pooled and LONG/SHORT. Episode windows are processed with sorted cursors to avoid an event-by-episode full-array scan.
- Exact immutable-history workflow #51936709228 SUCCESS on head `e0ec259aa9dbb3a8bb925c9fc2372808d3edd4ea`; artifact #17907542043 (`gold-countertrend-ranker-recall`), SHA-256 `b30ee9008bccf5f460620e6d80a26a48cc13479ff6d084fca283fa8a99b611a3`. Synthetic tests and source checksum verification passed.
- Deduped baseline: 38,198 candidates / 4.70 per observed hour; 6,742 strict rescues of 17,485 v2-missed episodes. This is lower than the earlier raw-event v1 result of 7,023 because same-side five-minute deduplication removes some distinct rescue timestamps.
- TOP75: 28,652 candidates / 3.52 per hour; retains 5,451 rescues = 80.85% of deduped baseline (LONG 81.15%, SHORT 80.57%). TOP50: 19,104 / 2.35 per hour; retains 3,921 = 58.16% (LONG 56.95%, SHORT 59.30%). TOP25: 9,555 / 1.18 per hour; retains 2,339 = 34.69% (LONG 34.46%, SHORT 34.91%).
- Combined early coverage falls from 54.40% with all deduped candidates to 49.63% TOP75, 44.06% TOP50 and 38.31% TOP25. The top quartile loses 65.31% of strict rescues. Even TOP75 loses about one in five.
- Decision: do NOT use the score as a suppressing gate. It can rank/order candidates or add a descriptive priority label while retaining the broad candidate stream. This matches the requirement not to solve missed opportunities by filtering away potential reversals. The MFE10 enrichment (23.50% all vs 30.60% top25) is accompanied by higher MAE5 (50.51% vs 55.95%) and substantial rescue loss.
- Exact current-head checks all SUCCESS: full-history replay #51936709228; Mini App prototype #51936709229; read-only API #51936709244; Collector #51936709270; static preview build #51936709218 with publish job SKIPPED. No Worker deployment, D1 mutation/migration, Pages production publication, Telegram, Paper Engine, Strategy A, secrets, FadeHost/main or real-order changes.
- This remains retrospective LAST_PRICE development-set evidence, not blind OOS or executable PnL.


## Non-suppressing opportunity-event aggregation — exact full-history replay
- Added `research/analyze-opportunity-event-clusters.mjs` and `test-analyze-opportunity-event-clusters.mjs`. Aggregates v2 price events and countertrend v1 events into same-side clusters with a maximum five-minute span. Every raw event remains attached to its cluster; no event family or low-score candidate is discarded. Episode coverage is independently counted from the raw baseline/add-on event streams.
- Corrected the analyzer to keep each of the 50 true continuous M1 segments intact across calendar-month boundaries. An earlier interim replay that split at month boundaries was invalidated because it reset detector warm-up and episode windows. Also made baseline episode outcome classes mutually exclusive and explicitly separated strict rescues from late add-on detections.
- Exact immutable-history run #51938345106 SUCCESS on head `19d236247a9aa972c49d339ec29dea8cc70fd191`; artifact #17908278320 (`gold-opportunity-event-clusters`), SHA-256 `adae8c9fd1de526fb0cdf8296284107d8d3514fef77b5d72d4a09196009231c9`. All synthetic tests passed, including mutually exclusive episode accounting and strict rescue math.
- Full history: 487,734 M1 LAST_PRICE candles, 50 continuous segments, 8,128.83 observed hours. Five families produce 152,790 raw events (18.80/hour). Non-suppressing aggregation forms 77,371 same-side clusters (9.52/hour), a 49.36% reduction in displayed event count while preserving every member. LONG: 77,757 raw events -> 39,070 clusters (4.81/hour); SHORT: 75,033 -> 38,301 (4.71/hour). 16,892 LONG and 16,230 SHORT clusters contain multiple families.
- Crucial verification: cluster coverage exactly matches raw-event coverage for both sides (`clusterCoverageMatchesRaw=true`). This is display aggregation only; it does not improve the underlying detector's recall or precision. Combined early coverage remains LONG 55.75% (10,248/18,382) and SHORT 55.00% (10,118/18,398). Baseline v2 early: LONG 5,749, SHORT 5,493. Strict add-on rescues: LONG 3,416, SHORT 3,607. Remaining true misses after strict rescues: LONG 5,081 (27.64%), SHORT 5,381 (29.25%). Same-minute ambiguity and late detections remain separate.
- Decision: event clustering is a viable way to make the opportunity stream less overwhelming without hiding events. It may power a future expandable discovery feed that displays one cluster row with all LONG/SHORT family tags, first/last detection times and member count. Do not treat clusters as trade instructions, merge different sides, suppress families, or connect to entry permission. 9.52 clusters/hour is still a substantial stream; UI should support collapse/expand and filtering by view only, not discard data.
- Exact-head CI all SUCCESS: full-history replay #51938345106; Collector #51938345105; read-only API #51938345209; Mini App browser #51938345178; static preview build #51938345084 (publish job SKIPPED). No Worker deployment, D1 mutation/migration, Pages production publication, Telegram, Paper Engine, Strategy A, secrets, FadeHost/main or real-order changes.
- This remains retrospective LAST_PRICE development-set evidence, not blind OOS or executable PnL. The 360d archive has 51 gaps / 30,666 missing minute intervals; historical Bid/Ask, depth, fees, funding, slippage and fills are unavailable.
