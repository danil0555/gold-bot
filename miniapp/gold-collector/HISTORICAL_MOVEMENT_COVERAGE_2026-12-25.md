# GOLD M1 movement coverage — first historical diagnostic

Generated: 2026-12-25
Symbol: `NCCOGOLD2USD-USDT` (GOLD(XAU)-USDT)
Source artifact: GitHub Actions run `51829413201`, artifact `gold-bingx-historical-history`, artifact ID `17866185054`
Artifact SHA-256: `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`

## Data actually available
- M1: 10,080 closed LAST_PRICE OHLCV candles, exactly 7 days, 0 gaps, 0 invalid rows.
- Period: 2026-12-18 18:29 UTC through 2026-12-25 18:29 UTC.
- Endpoint: BingX `/openApi/swap/v3/quote/klines`.
- This artifact has no historical Bid/Ask, depth, fills, or point-in-time execution costs. It is not a tick tape. It cannot prove a trade was enterable or profitable.

## Detector output (default frozen thresholds)
The pure M1 detector was reproduced against all 10,080 candles using the branch's default thresholds. It emitted 2,403 raw candidate events across 168 hours (14.3 events/hour), of which 1,993 unique timestamp+side combinations remained after collapsing multiple event families on the same candle and side (11.9/hour). These are research candidates, not Telegram alerts or trades.

| Event family | LONG | SHORT | Total |
|---|---:|---:|---:|
| Impulse expansion | 553 | 472 | 1,025 |
| Range breakout | 418 | 376 | 794 |
| Failed-breakout reversal | 319 | 265 | 584 |
| **Total** | **1,290** | **1,113** | **2,403** |

## Large-move coverage
Definition: from each eligible M1 close, inspect the next 5 closed M1 candles. A large-move episode is recorded when the future LAST_PRICE high (LONG) or low (SHORT) first moves at least the threshold from the anchor close. Same-direction overlapping episodes are merged with a 5-minute cooldown. A detector event counts as early only when its detection timestamp is strictly before the first crossing timestamp. Same-minute timestamps are **ambiguous**, because OHLC cannot reveal whether the move happened before the candle close or after it.

### 10 bps within 5 minutes — diagnostic default

| Direction | Episodes | Detected before crossing | Same-minute ambiguous | Detected late | Missed |
|---|---:|---:|---:|---:|---:|
| LONG | 191 | 89 (46.6%) | 53 (27.7%) | 4 (2.1%) | 45 (23.6%) |
| SHORT | 196 | 84 (42.9%) | 45 (23.0%) | 2 (1.0%) | 65 (33.2%) |
| **Total** | **387** | **173 (44.7%)** | **98 (25.3%)** | **6 (1.6%)** | **110 (28.4%)** |

Interpretation: this first detector notices some moves before the candle-resolution threshold crossing, but it does not yet anticipate most of them with certainty. Nearly one quarter of episodes are time-ambiguous and roughly 28% are missed. SHORT coverage is weaker than LONG in this sample. This is a useful diagnostic, not proof of edge.

### Threshold sensitivity (5-minute horizon)

| Threshold | LONG episodes: early / ambiguous / missed | SHORT episodes: early / ambiguous / missed |
|---|---|---|
| 5 bps | 28.5% / 23.4% / 40.9% | 22.5% / 20.8% / 50.1% |
| 10 bps | 46.6% / 27.7% / 23.6% | 42.9% / 23.0% / 33.2% |
| 20 bps | 54.5% / 31.8% / 13.6% | 66.7% / 18.5% / 14.8% |

The 20 bps sample contains only 22 LONG and 27 SHORT episodes, so percentages are unstable. Threshold sensitivity is descriptive; no threshold was selected or optimized on a holdout.

## What this tells us
1. The concern about missing opportunities is real: the current five-minute forecast path is not a broad event scanner. The M1 candidate detector produces many candidate events, but it still misses a material share of subsequent moves.
2. The detector is reactive to a just-closed M1 candle. It does not yet predict an impulse before the first expansion candle. A separate pre-breakout compression/acceleration family is needed and must be measured against the same frozen audit.
3. The 14.3 raw candidates/hour are not 14.3 trade alerts/hour. They overlap, sometimes represent multiple labels for one candle, and have not passed execution-cost checks.
4. A 10/20 bps LAST_PRICE excursion is not net profit. We have no point-in-time quote/fill proof in this artifact.
5. Do not tighten discovery based on these results. Keep discovery high-recall; independently evaluate how many candidates can still be entered at fresh Ask (LONG) / Bid (SHORT) after fees, spread and slippage.

## Method caveat
This first aggregate was calculated from the immutable artifact with a local implementation mirroring the research detector and coverage-audit rules. Exact-head GitHub Actions validation on commit `be35dc20dbcdb1ab5f34d0fe706477d9976c39cf` passed: Collector Validation #51832549916, Mini App API #51832549912, Mini App prototype #51832550156, and static preview build #51832549920. The static preview publish step was skipped. This validates syntax and deterministic fixture tests, not the historical aggregate calculation: the reported 10,080-candle aggregate and sensitivity figures were computed with a local implementation mirroring the JavaScript rules. The same-candle classification is ambiguous because OHLC cannot order an intrabar threshold crossing relative to the candle close.

## Next
- Confirm exact-head Collector Validation on the corrected same-candle ambiguity rule.
- Add a pre-breakout compression/acceleration candidate family without altering existing families.
- Re-run the exact same fixed coverage protocol on the same seven-day artifact, then on a separate untouched period when available.
- Obtain genuine point-in-time GOLD Bid/Ask/depth capture before making executable-entry or net-profit claims.

No production deployment, D1 mutation, Telegram message/subscription change, Paper Engine activation, Strategy A change, FadeHost/main change or real exchange order occurred.


## Exact-head validation update
The corrected JavaScript coverage audit and its synthetic tests are now included in the exact-head Collector Validation run #51832549916 (SUCCESS). Mini App API #51832549912 and Mini App prototype #51832550156 also passed; static preview #51832549920 succeeded with publication skipped. The historical aggregates above remain independently mirrored calculations, not a result emitted by the CI fixture test.


## Detector v2 follow-up
The historical aggregates in this report apply only to the original three event families. A separate v2 PRE_BREAKOUT_COMPRESSION family was added afterward and has not been run against this archive yet. It looks for five-bar true-range compression relative to the past-only baseline, price within 20% of a prior 15-bar channel edge, and drift toward that edge. This is a closed-M1 WATCH candidate, not an asserted prediction. Do not combine v2 event counts or claim improved recall until the historical replay and false-positive analysis are run.


## Detector v2 follow-up: pre-breakout compression

This section is a separate follow-up using the same immutable seven-day M1 artifact and the exact committed detector v2 JavaScript modules. The original three-family results above remain unchanged for comparison.

- Detector version: gold-m1-movement-events-v2.
- PRE_BREAKOUT_COMPRESSION candidates: 139 total (71 LONG, 68 SHORT), or 0.83 candidates/hour.
- Rule: five-bar median true range <=65% of the past-only baseline, close within 20% of the prior 15-bar channel edge, and directional drift toward that edge. Events are recorded only after the current M1 candle closes.
- Full v2 event count: 2,542, including the original 2,403 events plus 139 compression candidates.
- On the same 10 bps / 5m episode audit, v2 yielded LONG 91 early / 51 ambiguous / 4 late / 45 missed; SHORT 87 / 44 / 2 / 63. Combined: 178 early, 95 ambiguous, 6 late, 108 missed across 387 episodes. Relative to the v1 audit, this is +5 early episodes (173 to 178) and 2 fewer missed (110 to 108). This is a modest coverage gain, not a proven material improvement.
- Forward candidate check from each compression event's close, looking only at the next five complete M1 candles:
  - 5 bps excursion: 25/139 candidates (18.0%) reached the threshold in the indicated direction.
  - 10 bps excursion: 8/139 (5.8%): LONG 3/71; SHORT 5/68.
  - 20 bps excursion: 3/139 (2.2%): LONG 1/71; SHORT 2/68.
- These are LAST_PRICE high/low excursions, not executable Bid/Ask returns. The non-hit share means the threshold was not reached within five minutes; it does not prove that the candidate never worked later. This same seven-day period is exploratory, not an untouched holdout. Do not tune the thresholds on it or claim profitable alerts.
- Interpretation: this prototype adds a small amount of earlier coverage but creates many watch candidates that do not produce even a 10 bps same-direction excursion in five minutes. It must remain a research-only watch family, not a Telegram signal. Next work should investigate whether adding robust acceleration/volume or market-structure context improves precision on a separate untouched period without suppressing broad discovery.


### Exact JavaScript replay and reproducibility
The v2 aggregate was recalculated with the committed JavaScript detector and audit modules, not a Python mirror. The reusable CLI is `research/replay-movement-coverage.mjs`; it validates continuous M1 data through the imported detector/audit modules and emits event counts, LONG/SHORT episode coverage and five-minute compression-candidate excursions. Run it after extracting `history.json` from the immutable artifact:

```bash
node miniapp/gold-collector/research/replay-movement-coverage.mjs /path/to/history.json
```

Exact JavaScript output: 2,542 events; 139 compression candidates; LONG 91 early / 51 ambiguous / 4 late / 45 missed; SHORT 87 / 44 / 2 / 63. Candidate forward MFE: LONG median 1.2079 bps, p75 2.8943; SHORT median 2.0255 bps, p75 5.1356. The v1 original-three-family figures above remain from the earlier local mirror and are explicitly not retroactively described as exact JavaScript replay.

### Additional excursion and volume diagnostics for compression candidates
- Five-minute maximum favorable excursion (LAST_PRICE): LONG median 1.21 bps / 75th percentile 2.89 bps; SHORT median 2.03 bps / 75th percentile 5.14 bps. Median adverse excursion was 0.85 bps LONG and 0.57 bps SHORT. These are candle extremes, not achievable fills.
- Volume-ratio medians for the few candidates reaching 10 bps were 1.21 LONG (n=3) and 0.71 SHORT (n=5), versus 0.90 LONG and 1.10 SHORT among non-hits. The samples are tiny and do not support a reliable volume filter; do not infer that higher volume improves this setup.
- The current compression rule is not ready to be promoted. Its modest recall improvement comes with weak five-minute excursion rates. Keep it as a research diagnostic and investigate better leading context on a separate period.


## Reproducible replay tool update (2026-12-25)
- Added `research/replay-movement-coverage.mjs`, a Node CLI that reads the immutable historical probe `history.json` and runs the committed detector and coverage-audit modules directly.
- Executed against artifact `17866185054` (SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`). Exact JS output: 10,080 candles; 2,542 events; 139 compression candidates; 387 10-bps/5m episodes; 178 early, 95 same-close ambiguous, 6 late, 108 missed. Compression MFE 5/10/20 bps: LONG 7/3/1 of 71, SHORT 18/5/2 of 68. Median MFE LONG 1.2079 bps, SHORT 2.0255 bps.
- Corrected a stale comment in the audit source that still described `<=` timing; implementation and documentation use strict `<` for early, `===` ambiguous, `>` late.
- Collector CI now syntax-checks the replay CLI. This does not execute the full historical artifact in CI; the local exact-JS replay was run separately.


### Five-minute deduplication diagnostic
A simple descriptive grouping was added to the replay CLI: consecutive same-side compression candidates separated by no more than five minutes are grouped; only the first candidate in each group is used for the cluster-first forward excursion. This is not a proposed live alert cooldown and was not optimized.

| Direction | Raw candidates | 5m-separated clusters | First-candidate 10 bps hits | Median first-candidate MFE |
|---|---:|---:|---:|---:|
| LONG | 71 | 50 | 2/50 (4.0%) | 0.89 bps |
| SHORT | 68 | 45 | 4/45 (8.9%) | 2.59 bps |

This confirms that raw candidate counts overstate independent opportunities. Even after grouping, most clusters do not reach 10 bps in the indicated direction within five minutes. Treat the grouping as a reporting aid only; no alert or entry logic is connected.
