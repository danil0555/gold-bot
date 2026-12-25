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
