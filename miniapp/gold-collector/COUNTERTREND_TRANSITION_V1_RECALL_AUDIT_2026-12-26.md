# GOLD SCALPER — countertrend transition v1 incremental recall audit

Date: 2026-12-26
Workflow: exact immutable 360-day replay #51928013150 — SUCCESS.
Artifact: #17904366310 (`gold-countertrend-transition-replay`).
Commit tested: `4dc6753a4eca8a5563edcf369cc6b925bb6642e0`.
Source: BingX `NCCOGOLD2USD-USDT`, 487,734 M1 LAST_PRICE candles, 487,730 observed bars, 8,128.83 observed hours, 50 usable segments, 51 gaps / 30,666 missing minute intervals across the archive.

## Experiment
Frozen v2 remains unchanged. A separate research-only `gold-countertrend-transition-v1` prototype emits a candidate after a modest directional reclaim/rejection candle, conditional on a preceding five-bar countertrend drift. It uses only bars available at the candidate candle close. No future bars are used by the detector. It is not imported by the Worker, Mini App runtime or Telegram path.

The replay defines a large-move episode as a directional +10 bps excursion from an M1 close within the next five candles, merging same-side overlapping episodes using the existing five-minute cooldown. A strict add-on rescue requires:
1. no v2 candidate anywhere in the episode's five-minute window (v2 classification MISSED); and
2. at least one countertrend candidate strictly before the first threshold-crossing close.

A separate metric `addonEarlierWhenBaseNotEarly` also includes episodes where v2 was ambiguous or late. It must not be described as a strict rescue.

## Full-year results

| Metric | LONG | SHORT | Total |
|---|---:|---:|---:|
| Episodes | 18,382 | 18,398 | 36,780 |
| v2 early | 31.28% | 29.86% | 30.57% |
| v2 true misses | 8,497 | 8,988 | 17,485 (47.54%) |
| Strict add-on rescues | 3,416 | 3,607 | 7,023 (19.10% of all episodes) |
| Add-on earlier when v2 was not early (includes ambiguous/late) | 4,499 | 4,625 | 9,124 (24.81%) |
| Combined early coverage | 55.75% | 55.00% | 20,366 / 36,780 = 55.37% |
| Remaining true misses (v2 misses minus strict rescues) | 5,081 | 5,381 | 10,462 (28.44%) |

Combined early coverage rises by 24.80 percentage points versus v2. Strictly rescued episodes account for 19.10 percentage points; the additional 5.70 points are cases where v2 was ambiguous/late but the add-on fired early. Do not confuse combined non-early (44.63%, includes ambiguous/late) with remaining true misses (28.44%).

## Chronological stability check
The source was divided 60% / 20% / final 20% in timestamp order. No thresholds were changed during this replay. **This is not a blind holdout**: the full year had already been inspected in descriptive precursor analysis before the v1 prototype was specified. These figures are a chronological stability check only, not untouched out-of-sample proof.

| Block | Add-on raw events/hour | LONG combined early | SHORT combined early | LONG remaining true misses | SHORT remaining true misses |
|---|---:|---:|---:|---:|---:|
| First 60% development | 5.54 | 53.42% | 51.29% | 29.95% | 32.78% |
| Middle 20% validation | 4.33 | 62.90% | 63.15% | 21.91% | 23.00% |
| Final 20% post-freeze check | 5.52 | 58.37% | 61.55% | 24.03% | 21.89% |

On the final 20% (7,080 episodes), combined early coverage is 4,246 / 7,080 = 59.97%. Strictly rescued episodes are 1,354 (19.12% of episodes). Remaining true misses are 1,625 (22.95%). Add-on burden in this block is 5.52 raw events per observed hour.

## Candidate quality / alert burden
- 43,039 raw add-on events across 8,128.83 observed hours = 5.29 events/hour.
- First event per same-side five-minute cluster: 16,541 LONG + 16,294 SHORT = 32,835 clusters.
- Cluster-first forward five-minute MFE >=10 bps: 7,574 / 32,835 = 23.07%.
- Cluster-first forward five-minute MAE >=5 bps: 16,207 / 32,835 = 49.38%.
- Median MFE: LONG 4.99 bps, SHORT 5.04 bps. Median MAE: LONG 5.01 bps, SHORT 4.81 bps.

This is not good enough to be a trade-entry signal: adverse excursions are common and the 10 bps favorable excursion occurs in less than one quarter of cluster-first candidates. It may still be useful as an additional discovery marker, but candidate burden and price-path noise need more work.

## Decision
1. Keep v2 frozen and keep v1 separate. Do not merge either into the trade-alert or entry-permission path.
2. The v1 prototype is a promising discovery research candidate: it increases early coverage on this retrospective year and shows similar directional behavior on the final chronological block. However, the final block is not blind, so this is not proof of generalization.
3. Do not promote to user-facing signals yet. 5.29 raw candidates/hour and the MFE/MAE profile require deduplication, event ranking and further precision work.
4. Next: develop a candidate ranking/dedup layer and test whether a smaller high-information subset preserves strict rescue recall while lowering candidates/hour. Use only a future genuinely unseen data period for final confirmation; do not retune thresholds against the final 20% after inspecting these results.
5. Keep discovery independent of entry permission. No loosening of Ask/Bid freshness, spread, depth, fees, slippage or funding checks.

## Limitations
- M1 LAST_PRICE OHLCV only; not historical Bid/Ask, spread, depth, trades, point-in-time quotes or fills.
- Same-minute intrabar ordering is unresolved; strict early requires detectedAt < crossingAt.
- Candidate MFE/MAE uses future high/low extremes; it is not an achievable fill or a win/loss rate.
- Events/clusters overlap with broader market context; episode counts are diagnostic, not trades.
- The full-year history was inspected before the add-on was specified. The final chronological 20% is not an untouched holdout.
- Historical gaps remain; no segments are bridged.

## Safety
Research-only. Strategy A frozen. Real orders disabled. Paper Engine disabled. No production Pages publish, Worker deployment, D1 mutation/migration, Telegram changes, secrets changes, FadeHost/main edits or real trade execution.
