# GOLD trade-flow three-capture aggregate audit — 2026-12-26

## Scope and reproducibility

Read-only independent re-analysis of three immutable 30-minute public WebSocket capture artifacts for `NCCOGOLD2USD-USDT`, downloaded from GitHub Actions and parsed from the raw `market-tape.json` files.

| Run | Artifact | Trades | BookTicker | Depth | Closed M1 |
|---|---:|---:|---:|---:|---:|
| #51839405454 | [17869419852](https://github.com/danil0555/gold-bot/actions/runs/51839405454/artifacts/17869419852) | 9,236 | 3,400 | 818 | 30 |
| #51839628054 | [17872416934](https://github.com/danil0555/gold-bot/actions/runs/51839628054/artifacts/17872416934) | 9,196 | 3,301 | 836 | 30 |
| #51846810924 | [17874080210](https://github.com/danil0555/gold-bot/actions/runs/51846810924/artifacts/17874080210) | 9,123 | 3,199 | 849 | 30 |
| **Total** | | **27,555** | **9,900** | **2,503** | **90** |

The captures are consecutive in the same broad UTC session with short gaps, not three independent market regimes and not a continuous 90-minute tape. Each run individually completed its ~30-minute duration, had no socket error and closed normally. Trade IDs were unique within each capture; no duplicate IDs or out-of-order trade arrivals were observed. M1 timestamps had no gaps within each individual 30-candle capture. Do not treat the combined 90 bars as one uninterrupted series.

## Combined flow/markout re-analysis

There are 243 flow anchors (81 per capture) at 15-second spacing. Each feature uses only trades at or before its anchor. Forward MFE/MAE uses subsequent LAST_PRICE trades. The 1m and 5m forward windows overlap heavily; N=243 is not 243 independent observations.

| Flow window / side | Pearson r vs forward MFE−MAE | Spearman rho | Median forward MFE | Median forward MAE | MFE >=5 bps | MFE >=10 bps |
|---|---:|---:|---:|---:|---:|---:|
| 1m / LONG | -0.114 | -0.137 | 0.0274 bps | 0.0274 bps | 0/243 | 0/243 |
| 1m / SHORT | +0.114 | +0.137 | 0.0274 bps | 0.0274 bps | 0/243 | 0/243 |
| 5m / LONG | -0.195 | -0.163 | 0.0548 bps | 0.0274 bps | 0/243 | 0/243 |
| 5m / SHORT | +0.195 | +0.163 | 0.0274 bps | 0.0548 bps | 0/243 | 0/243 |

No anchor in these captures reached even 5 bps forward MFE in either direction. The third session's range was only about 0.0274 bps; the first two had ranges about 0.99 and 3.59 bps. This sample contains no meaningful large-move episodes with which to test incremental opportunity recall. The combined correlations are descriptive and must not be used to set a signal threshold or claim predictive value.

## Quote and depth observations

- 9,900 bookTicker snapshots: no invalid positive-price rows and no crossed quotes.
- Quoted spread: median, p90, p95 and maximum all approximately 0.02742 bps (one observed price tick at the sampled price level). This is only the spread at the sampled top of book; it is not a fill-cost estimate.
- For the exchange `eventTime` field, receive-minus-event timestamp difference had p50 119 ms, p95 144 ms, p99 162 ms and maximum 233 ms. This is a timestamp-difference diagnostic, not matching-engine-to-client latency or a freshness SLA.
- All 2,503 sampled depth records had `sourceBookTime=null`. Their local construction/receive times therefore cannot establish source-book age. Depth quantities are snapshots, not queue position or guaranteed executable size.
- Rejected active-kline updates summed to 152 across the three runs (144, 7, 1). Only the third run retained bounded rejection details. The first two runs cannot be retrospectively diagnosed from summary counters alone.

## Decision

1. **Do not promote trade-flow imbalance** into opportunity discovery, alerts or entry validation. This tape is too quiet and too short to test the user's primary requirement: early recall of large moves.
2. Keep the four price-event families separate from the last-mile execution gate. Do not loosen execution checks to compensate for missed discovery events.
3. Next useful dataset must contain materially moving sessions and longer aligned continuous trade + bookTicker + depth + finalized-M1 history. Preserve source timestamps and bounded rejected-kline diagnostics.
4. Evaluate incremental early recall against the price-only detector on non-overlapping forward horizons, block-aware uncertainty and chronological untouched holdout. Require meaningful move episodes before drawing a directional conclusion.
5. For execution research, retain bid/ask sides and quote-age provenance. Depth snapshots with null sourceBookTime must not be represented as fresh source-book depth.

No strategy thresholds, Worker/D1/Pages deployment, Telegram, Paper Engine, production runtime, Strategy A/B, FadeHost, secrets or exchange orders were changed.
