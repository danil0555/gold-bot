# GOLD SCALPER — non-suppressing opportunity clusters and forward tape check

Date: 2026-12-26
Branch: `research/gold-opportunity-merge-checkpoint-20261226`
PR: #343, Draft/open/unmerged
Validated latest code head: `19d236247a9aa972c49d339ec29dea8cc70fd191`
Documentation-only follow-up commits: `56c9ff52b4d637d7a24e207571aa9072c7761d48`, `e85be8b9e1d012c5cb291633ae3af22afe4bdf99`, `8c0ba9a1638614cd6d9f96cd7401aa379a484c7a`.

## Non-suppressing event aggregation
- Added `miniapp/gold-collector/research/analyze-opportunity-event-clusters.mjs` and `test-analyze-opportunity-event-clusters.mjs`.
- Aggregates same-side v2 price events and countertrend v1 events into clusters with a maximum five-minute span. Every raw event remains attached to a cluster. LONG and SHORT are never combined. No family, score cohort or low-score candidate is suppressed.
- Replay keeps the 50 true continuous M1 segments intact across calendar-month boundaries. An interim month-split replay was invalidated because it reset detector warm-up and episode windows. Baseline v2 episode classes are mutually exclusive; strict add-on rescues are separately distinguished from late detections.
- Exact immutable-history replay #51938345106 SUCCESS on code head `19d236247a9aa972c49d339ec29dea8cc70fd191`; artifact #17908278320 (`gold-opportunity-event-clusters`), SHA-256 `adae8c9fd1de526fb0cdf8296284107d8d3514fef77b5d72d4a09196009231c9`. Follow-up exclusive-category regression test passed on same code head in run #51938345106; docs-head replay #51938627553 also SUCCESS.
- Full history: 487,734 M1 LAST_PRICE candles, 50 continuous segments, 8,128.83 observed hours. Five families produce 152,790 raw events (18.80/hour). Non-suppressing aggregation forms 77,371 clusters (9.52/hour), a 49.36% reduction in displayed rows while retaining every raw member.
- LONG: 77,757 raw events -> 39,070 clusters (4.81/hour), 16,892 multi-family clusters. SHORT: 75,033 -> 38,301 clusters (4.71/hour), 16,230 multi-family clusters.
- Exact raw-vs-cluster episode coverage equality holds on both sides (`clusterCoverageMatchesRaw=true`). This is display aggregation only; it does not improve detector efficacy.
- Combined early discovery coverage remains LONG 55.75% (10,248/18,382) and SHORT 55.00% (10,118/18,398). Baseline v2 early: LONG 5,749, SHORT 5,493. Strict countertrend rescues: LONG 3,416, SHORT 3,607. Remaining true misses after strict rescues: LONG 5,081 (27.64%), SHORT 5,381 (29.25%). Same-minute ambiguity and late detections remain separate.
- Decision: event clustering is a possible expandable discovery-feed presentation, not a detector improvement. It can reduce displayed rows without hiding members. 9.52 clusters/hour is still substantial; future UI needs compact rows, side separation, first/last timestamps, family tags and drill-down. Do not connect this to trade instructions or entry permission.

## Additional 30-minute public GOLD trade-flow tape
- Existing read-only capture job #51846810924, attempt 2, completed SUCCESS after a supported job rerun. Artifact #17906360572 (`gold-gold-websocket-flow-probe`), SHA-256 `b2ce93c847750d035dd6fc8a4001f24ba76b2f48ad6371758fb496064e7fb591`.
- Tape: 9,214 unique trades, 3,403 bookTicker snapshots, 839 sampled depth snapshots, 30 finalized M1 candles, 81 overlapping 15-second anchors. No duplicate trade IDs or out-of-order trade arrivals; zero finalized-kline gaps; 360 Ping/Pong responses; clean close. 22 non-monotonic active-kline updates rejected.
- Trade-price range 3645.51–3646.82 (~3.59 bps). Maximum next-five-minute LAST_PRICE MFE across anchors: 3.566 bps LONG and 0.0549 bps SHORT; no 5 bps episode observed. Trade receive p50/p95/p99 398/561/692ms; bookTicker 486/1019/1392ms; depth20 500/502/509ms; active M1 kline 409/567/678ms. Receive intervals are not source-freshness or execution-latency guarantees.
- This remains a quiet transport/feature sample, not the pre-registered >=10-session / >=5-day forward evaluation. Keep quiet windows; no inference about flow edge and no threshold tuning.

## Exact-head validation and safety
- Latest PR docs head `8c0ba9a1638614cd6d9f96cd7401aa379a484c7a`; PR #343 remains Draft/open/unmerged. Latest docs-head checks: Collector #51938627565 SUCCESS; full-history replay #51938627553 SUCCESS; static preview build #51938627551 SUCCESS with publish skipped; Mini App browser #51938627543 SUCCESS; read-only API #51938627528 SUCCESS.
- No Worker deployment, D1 mutation/migration, Pages production publication, Telegram sends/subscription changes, Paper Engine activation, Strategy A change, secrets changes, FadeHost/main changes or real orders.
- Strategy A frozen; real orders disabled; Paper Engine disabled. All findings are retrospective LAST_PRICE development-set evidence, not blind OOS or executable PnL. Historical Bid/Ask, depth, fees, funding, slippage and fills are unavailable.


## Final documentation-head CI reconciliation
- Latest docs-only PR head: `321752effb7d8bafdd2c756907ff38d71655a9da`. Exact-head replay #51939053202 SUCCESS; Collector #51939053172 SUCCESS; read-only API #51939053196 SUCCESS; Mini App browser #51939053188 SUCCESS; static preview build #51939053183 SUCCESS with publish job SKIPPED. No production Pages publish.
- PR #343 remains OPEN, Draft, unmerged, mergeable. No Worker deployment, D1 mutation/migration, Telegram changes, Paper Engine activation, Strategy A change, secrets changes, FadeHost/main edits or real orders.


## Final post-documentation head
- Latest PR head after the session/plan updates: `c8154fe917f0d5292fe76be190a35be32b6e802b`. Exact-head replay #51939274348 SUCCESS; Collector #51939274331 SUCCESS; read-only API #51939274363 SUCCESS; Mini App browser #51939274292 SUCCESS; static preview build #51939274386 SUCCESS with publish job SKIPPED. These are docs-only changes after the validated code head; no runtime behavior changed.
- PR #343 remains OPEN, Draft, unmerged and mergeable. No production Pages publish, Worker deployment, D1 mutation/migration, Telegram, Paper Engine, Strategy A, secrets, FadeHost/main or real-order changes.
