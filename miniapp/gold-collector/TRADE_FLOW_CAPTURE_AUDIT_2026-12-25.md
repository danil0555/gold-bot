# GOLD trade-flow WebSocket capture audit — 2026-12-25

## Scope

Two independent 30-minute public, read-only captures of `NCCOGOLD2USD-USDT` on `wss://open-api-swap.bingx.com/swap-market`. No credentials, account access, orders, D1 writes, Telegram sends, deployment or Paper Engine activation.

## Capture integrity

| Metric | Capture 1 | Capture 2 |
|---|---:|---:|
| GitHub Actions run | #51839405454 | #51839628054 |
| Artifact | #17869419852 | #17872416934 |
| Artifact SHA-256 | `cb5a64b9336a4312c21c5b81517cf323e387c61bbf695f3e065498f82eb6b1b0` | `5028f4f1834db3c59f6cfd4e00e30a59c6e5587aeac93dfeb5a24d4ade8a3a2b` |
| Duration | 30.02 min | 30.04 min |
| Trade messages / unique trades | 4,700 / 9,236 | 4,650 / 9,196 |
| Duplicate trade IDs | 0 | 0 |
| Out-of-order trade arrivals | 0 | 0 |
| bookTicker messages | 3,400 | 3,301 |
| Depth messages / sampled snapshots | 3,601 / 818 | 3,601 / 836 |
| Finalized M1 candles | 30 | 30 |
| Flow anchors | 81 | 81 |
| Ping / Pong | 360 / 360 | 360 / 360 |
| Socket errors | 0 | 0 |
| Kline rejected updates | 144 (old counter) | 7 |
| Kline gaps | not counted in first version | 0 |

All four channels delivered data in both sessions. Trade receive-interval p50/p95/p99 was 398/561/702ms and 399/566/696ms. bookTicker p50/p95/p99 was 487/1026/1309ms and 497/1105/1512ms. Depth channel intervals were about 500ms. These are client receive intervals, not proof of matching-engine freshness. Depth snapshots were sampled locally; `constructedAt` is not source-book age.

## Exploratory flow/markout check

For each of 81 anchors per capture, compare past-only aggressor imbalance over 1m/3m/5m with the subsequent 5-minute LAST_PRICE endpoint return (last trade in the forward window versus anchor price). The 15-second anchors make the forward windows heavily overlapping and statistically dependent.

| Feature window | Capture 1 correlation | Capture 2 correlation |
|---|---:|---:|
| 1m imbalance | -0.009 | -0.155 |
| 3m imbalance | +0.212 | -0.095 |
| 5m imbalance | +0.341 | +0.376 |

The 5m correlation has the same positive sign in both small samples, but this is not a validated predictive edge: only two short sessions, 81 highly overlapping anchors each, no independent holdout, no confidence intervals, no controls for regime/volatility, and no executable Bid/Ask/fill/cost data. Directional sign agreement between 5m imbalance and endpoint return was only 34/81 and 29/81. Do not convert this exploratory correlation into a signal or threshold.

Observed trade-price range was only about 0.99bps in capture 1 and 3.59bps in capture 2. Median absolute 5m endpoint return was about 0.082bps and 0.027bps respectively—far below the illustrative 10bps round-trip taker-fee hurdle, before spread/slippage/funding. This is a quiet, low-movement sample, not a useful test of large-move recall.

## Data-quality issue and interpretation

The first capture counted 144 non-monotonic active-candle updates as rejected. The revised capture explicitly counted kline gaps and rejected updates: zero gaps, seven rejected updates. This is a large reduction, but the root cause of those seven rejections is not proven because rejected payloads were not retained for replay. Do not silently discard them in production; next instrumentation should retain a bounded sample of rejected kline update metadata and verify whether the exchange legitimately revises an active candle's high/low/close/volume fields.

No duplicate or out-of-order trades were observed in either capture. That validates basic trade-tape ordering for these two short sessions only, not a continuous availability SLA.

## Decision / next work

1. Keep trade-flow features research-only. No strategy, entry gate, Telegram, Paper Engine or production changes.
2. Add bounded diagnostics for rejected kline updates (previous/current openTime, event time, received time, OHLCV deltas, final flag), without storing credentials or unbounded raw frames.
3. Collect more sessions across active and quiet periods; seek a substantially larger, time-diverse sample.
4. Evaluate with non-overlapping forward windows or block bootstrap, chronological train/validation/test, and a genuinely untouched final holdout. Compare against price-only baselines and measure incremental early recall for the missed GOLD episodes.
5. Only then consider whether flow acceleration improves opportunity discovery. Entry validation and realistic execution-cost checks remain a separate downstream layer.

The captures are pipeline/quality checks, not proof of forecasting ability or profitability.


## Third exact-GOLD WebSocket flow capture — run #51846810924
- Completed successfully at 2026-12-25T21:26:26Z; artifact #17874080210, ZIP 293,585 bytes, SHA-256 `dd7b803e20443b108e682e0354fc55b83b3aed8c0b927ce37c7bae378b55dbf4`. Artifact retained through 2027-01-01 per GitHub metadata.
- Actual capture duration 1,802,161 ms (~30m); normal WebSocket close 1000, no socket error, 360 Ping/Pong pairs.
- 9,123 unique trades; zero duplicate trade IDs and zero out-of-order trade arrivals. 3,199 bookTicker frames; 849 sampled depth snapshots; 30 finalized M1 candles; zero kline gaps.
- Channels: trade 4,602 frames (receive interval p50/p95/p99 399/575/719ms); kline_1m 4,322 (406/546/630ms); bookTicker 3,199 (501/1,174/1,494ms); depth20@500ms 3,601 (500/501/504ms). These are client receive intervals, not matching-engine freshness.
- Exactly one kline rejection, `NON_MONOTONIC_ACTIVE_CANDLE`: same openTime 1798233600000, same OHLC except close moved 3646.96 -> 3646.97, while cumulative volume decreased 375.6796 -> 375.678. The bounded diagnostic preserved both snapshots. This is consistent with a corrected/revised cumulative volume or stale/inconsistent update; the evidence does not establish which. No proof of a price/OHLC corruption. The tracker correctly failed closed under its monotonic-volume invariant.
- This is fewer rejected updates than the previous capture's seven, but captures occurred at different times and market conditions; do not infer a code fix or stable rejection rate.
- Flow analysis: 81 overlapping anchors at 15s spacing, only 30m duration. This capture's trade-price range was only ~0.0274 bps; median absolute forward 5m endpoint move was ~0.0274 bps. Correlations of 1m/3m/5m aggressor imbalance with signed forward MFE-minus-MAE were approximately -0.077/-0.203/-0.143 (81 overlapping samples). The market barely moved, so this is not a meaningful opportunity-recall or predictive-edge test and cannot be compared directly to earlier sessions' correlation values.
- No thresholds changed, no feature promoted, no production/Telegram/D1/Pages deployment. LAST_PRICE only; no executable Bid/Ask/fill/cost evidence.


## 2026-12-26 — Three-capture endpoint-return re-analysis
- Independently downloaded and re-analysed the three immutable 30-minute tapes #17869419852, #17872416934, #17874080210. Combined 27,555 unique trades and 243 anchors (81/capture). All three captures had zero duplicate/out-of-order trade IDs and zero M1 gaps; these are separate short sessions, not a continuous tape.
- Recomputed endpoint return directly from exchange-event-time-sorted trade tapes. Per-capture 5m imbalance-vs-forward-endpoint Pearson r: +0.341, +0.376, then -0.140 in capture 3. Pooled 243 anchors: 1m r=-0.077, 3m r=+0.057, 5m r=+0.226; pooled 5m Spearman only +0.091. 5m sign agreement 79/243 (32.5%); 93 endpoint returns were zero at tick precision. Among 150 nonzero pairs, sign agreement 79/150 (52.7%), with capture-specific results 52.3%, 63.0%, 41.0%.
- 15s-spaced 5m windows overlap heavily; 243 anchors are not independent. Every-20th anchor leaves only 15 five-minute-spaced samples across captures. Observed price ranges only 0.99bps, 3.59bps, and 0.0274bps. Across anchors median absolute endpoint return was ~0.0274bps; 5m p95 ~0.247bps, p99 ~0.329bps. No forward 1m/5m MFE reached 5bps.
- This endpoint-return result is a different target from the earlier MFE-minus-MAE audit (LONG r=-0.195, SHORT r=+0.195); they are not contradictory. Neither establishes predictive edge. Keep flow research-only; do not promote thresholds or connect to signals/entries/Telegram.
- Detailed report: `miniapp/gold-collector/TRADE_FLOW_THREE_CAPTURE_ENDPOINT_AUDIT_2026-12-26.md`. The previous capture report remains valid for its per-capture 5m endpoint correlations; this addendum provides the pooled analysis and clarifies the third capture reversal.
