# GOLD SCALPER — forward market-data capture protocol

Updated: 2026-12-26  
Branch: `research/gold-opportunity-discovery-20261225`  
Status: research protocol only; no runtime or deployment changes.

## Why another short capture is not useful yet

Three immutable 30-minute GOLD public WebSocket tapes contain 27,555 unique trades, 9,900 bookTicker snapshots, 2,503 sampled depth snapshots and 90 finalized M1 candles. The observed full price ranges were only about 0.99 bps, 3.59 bps and 0.0274 bps. No forward 1m/5m MFE reached 5 bps. These windows are useful to validate transport and parsers, but they do not test detection of large moves or a 10 bps/5m opportunity. Flow/return relationships also changed sign between captures.

**Decision:** do not run more arbitrary 30-minute samples and do not infer anything about major-move recall from quiet tapes. Wait for the next eligible market sessions and collect a precommitted, multi-session sample.

## Capture design

Use the existing exact-symbol, public, read-only WebSocket channels for `NCCOGOLD2USD-USDT`:

- `@trade` — individual trade event time, price, quantity, buyer-is-maker and client receipt time.
- `@kline_1m` — active updates plus finalized M1 bars; only finalized bars enter the price-only detector.
- `@bookTicker` — best Bid/Ask, quantities, exchange update fields and local receipt time.
- `@depth20@500ms` — bounded depth snapshots; preserve raw exchange timestamps and local receipt times, but do not assume either is matching-engine source time.

Capture must remain read-only, bounded and artifact-only. No D1 writes, Worker deployment, Pages publication, Telegram, account API, private endpoints or orders.

## Sampling protocol (freeze before looking at outcomes)

1. Collect 30-minute windows across at least 10 distinct open-market sessions and at least 5 calendar days. Do not select windows because a large move is already visible.
2. Pre-register UTC start times before each session; distribute windows across the exchange's published open hours rather than repeatedly sampling the same time of day.
3. Record the preceding 60-minute realized range/ATR and relative volume at capture start using only data already closed before the window. Label the window LOW / MID / HIGH activity by rolling historical percentile computed from prior observations only. Do not use future-window volatility to choose a sample or tune detector thresholds.
4. Keep every eligible capture, including quiet windows. A quiet window is valid evidence about candidate burden and false alarms; it is not evidence that the detector can catch a large move.
5. Keep the existing detector v2 thresholds frozen throughout the forward sample. Keep the four families visible and independent. No relative-volume hard gate and no feature-based suppression.
6. Retain the raw tape, per-channel receive intervals, duplicates, out-of-order arrivals, kline gaps, reconnects, ping/pong, stop reason, first/last timestamps, and a SHA-256 manifest. A disconnected or incomplete capture is labelled incomplete, never silently concatenated as continuous data.

## Analysis protocol

### A. Opportunity discovery

- Run the unchanged price-only detector on finalized M1 candles as the baseline.
- Evaluate trade-flow features only as an additive challenger; they may annotate or rank candidates but may not suppress price-only candidates.
- Define a major-move episode independently of candidate generation: a same-direction 10 bps excursion within five minutes, merged into one episode until five full minutes without a new same-direction crossing. Report LONG and SHORT separately.
- Classify each episode as detected strictly before crossing, same-minute ambiguous, detected after crossing, or missed. Detection time must precede crossing time to count as early.
- Report candidate events/hour, episodes, early recall, missed recall, lead time, duplicate/overlap burden and family-first attribution.
- Use non-overlapping five-minute evaluation anchors for forward outcome statistics. Do not treat 15-second overlapping anchors as independent samples. For any inferential statistic, use session/day blocks, not naive per-anchor p-values.

### B. Data/execution observability

For each candidate, align trades, bookTicker and depth by client receipt time and exchange event time separately. Report quote/depth coverage, age distributions, gaps, spread, top-of-book changes, depth changes and event-to-receipt latency. Do not claim exact source freshness where the exchange timestamp semantics do not establish it.

LAST_PRICE MFE/MAE remains a discovery diagnostic only. It is not an executable fill. A separate downstream evaluation must use LONG Ask entry / Bid exit and SHORT Bid entry / Ask exit, with verified fees, observed spread, conservative slippage and funding. If those point-in-time fields are unavailable, label executable edge **NOT MEASURABLE**.

## Minimum evidence gate

Do not claim incremental trade-flow value, detector readiness or stable recall unless all conditions are met:

- At least 10 distinct open-market sessions across at least 5 calendar days.
- At least 30 non-overlapping 10 bps / 5 minute episodes overall and at least 10 episodes per direction. If not reached, continue capture; report the actual sample and state that recall precision is insufficient.
- At least 90% valid timestamped coverage for trade and bookTicker channels during each included window; depth coverage reported separately.
- At least 3 sessions in the final chronological holdout, never used to change thresholds or features.
- The frozen trade-flow challenger must improve early episode recall or lead time without materially increasing candidate burden and without hiding price-only detections. If evidence is mixed, retain it as research metadata only.
- Any profitability statement requires executable-side quote/fill reconstruction and full costs. Candidate MFE alone never passes this gate.

These minimums are screening gates, not guarantees of statistical power. If event counts are clustered or highly regime-dependent, continue collection and report uncertainty rather than relaxing the criteria.

## Operational note

The existing 30-minute workflow is push-triggered on the isolated research branch and has a 40-minute job timeout. It is not a continuous collector or a scheduled multi-day recorder. GitHub Actions scheduled workflows on a non-default branch are not a reliable substitute for a deliberately controlled capture plan. Do not add a schedule to production/default branch or keep a socket running continuously just to fill the dataset.

The current local time on this checkpoint is Saturday 2026-12-26; an arbitrary immediate capture is not a substitute for an open, representative GOLD trading session. Confirm the exchange's current trading schedule before the next capture.

## Safety boundary

Research only. No detector thresholds changed, no entry gate loosened, no Strategy A change, no Paper Engine activation, no Telegram message/subscription change, no D1 migration/write, no Worker deployment, no Pages publication, no secrets change, no real orders, and no PR merge.


## Additional 30-minute capture — run #51846810924, attempt 2
- Reused the existing read-only 30-minute capture job through the supported GitHub job-rerun mechanism; this is artifact-only and did not deploy or write to D1.
- Attempt 2 completed SUCCESS and uploaded artifact #17906360572 (`gold-gold-websocket-flow-probe`), SHA-256 `b2ce93c847750d035dd6fc8a4001f24ba76b2f48ad6371758fb496064e7fb591`.
- Actual tape: 9,214 unique trades, 3,403 bookTicker snapshots, 839 sampled depth snapshots, 30 finalized M1 candles, 81 overlapping 15-second flow anchors. No duplicate trade IDs, no out-of-order trade arrivals, zero finalized-kline gaps, 360 Ping/Pong responses, clean WebSocket close. 22 non-monotonic active-kline updates were rejected; do not silently repair them.
- Trade-price range was 3645.51–3646.82, about 3.59 bps. Maximum next-five-minute LAST_PRICE MFE across anchors was 3.566 bps LONG and 0.0549 bps SHORT; no 5 bps episode was observed. This tape still does not test the pre-registered 10 bps / 5 minute discovery gate.
- Receive intervals: trade p50/p95/p99 398/561/692ms; bookTicker 486/1019/1392ms; depth20 500/502/509ms; active M1 kline 409/567/678ms. These are client receive intervals, not exchange source-freshness or execution-latency guarantees.
- This is another quiet 30-minute transport/feature sample, not the required >=10-session / >=5-day forward evaluation. Keep it in the quiet-window dataset; do not infer incremental trade-flow value or tune features from it.
