# Three-capture GOLD trade-flow endpoint re-analysis — 2026-12-26

## Source artifacts

Three immutable 30-minute public read-only captures of exact BingX USDT-M symbol `NCCOGOLD2USD-USDT`:

| Run | Artifact | SHA-256 | Unique trades | BookTicker | Sampled depth | Closed M1 | Flow anchors |
|---|---:|---|---:|---:|---:|---:|---:|
| #51839405454 | #17869419852 | `cb5a64b9336a4312c21c5b81517cf323e387c61bbf695f3e065498f82eb6b1b0` | 9,236 | 3,400 | 818 | 30 | 81 |
| #51839628054 | #17872416934 | `5028f4f1834db3c59f6cfd4e00e30a59c6e5587aeac93dfeb5a24d4ade8a3a2b` | 9,196 | 3,301 | 836 | 30 | 81 |
| #51846810924 | #17874080210 | `dd7b803e20443b108e682e0354fc55b83b3aed8c0b927ce37c7bae378b55dbf4` | 9,123 | 3,199 | 849 | 30 | 81 |

Aggregate: 27,555 unique trades, 9,900 bookTicker snapshots, 2,503 sampled depth snapshots, 90 finalized M1 candles, 243 flow anchors. No duplicate trade IDs or out-of-order trade arrivals were observed within any capture. Each capture had 30 finalized M1 bars and zero observed M1 gaps. The three windows are separate captures, not a continuous tape or independent market regimes.

## Re-analysis method

For each 15-second anchor, use only the preceding 1m/3m/5m aggressor imbalance and compare it with the signed LAST_PRICE endpoint return over the next 1m/3m/5m:
`(last trade price in forward window / anchor LAST_PRICE - 1) * 10,000` bps.

This is distinct from the earlier directional MFE-minus-MAE diagnostic. The endpoint calculation was reconstructed directly from each immutable trade tape sorted by exchange event time. No anchor's feature window uses future trades. Forward windows overlap heavily: at 15-second anchor spacing, adjacent 5-minute outcomes share most of their observations. Standard correlation p-values are therefore not valid independent-sample inference.

## Per-capture Pearson correlations: imbalance vs forward endpoint return

| Capture | 1m | 3m | 5m |
|---|---:|---:|---:|
| #51839405454 | -0.006 | +0.215 | +0.341 |
| #51839628054 | -0.199 | -0.087 | +0.376 |
| #51846810924 | +0.079 | -0.050 | -0.140 |
| All 243 anchors pooled | -0.077 | +0.057 | +0.226 |

The 5m Pearson correlation changes sign in the third capture. On the pooled 243 anchors, 5m Spearman rank correlation is only +0.091. The 5m imbalance and endpoint-return signs agree in 79/243 anchors (32.5%); 93/243 endpoint returns are exactly zero at the exchange's quoted tick precision. Among the 150 anchors where both imbalance and endpoint return are nonzero, sign agreement is 79/150 (52.7%), with strong capture-to-capture variation: 34/65 (52.3%), 29/46 (63.0%), and 16/39 (41.0%).

For pooled anchors, Pearson/Spearman correlations are:
- 1m: -0.077 / -0.088
- 3m: +0.057 / +0.010
- 5m: +0.226 / +0.091

A mechanical every-20th-anchor sample yields only 15 five-minute-spaced observations across the three captures, many with zero endpoint return. This is too small to estimate a stable relationship. It illustrates why 243 overlapping anchors must not be presented as 243 independent observations.

## Movement scale and costs

Observed trade-price ranges within the captures:
- Capture 1: 3646.77–3647.13, approximately 0.99 bps.
- Capture 2: 3646.03–3647.34, approximately 3.59 bps.
- Capture 3: 3646.96–3646.97, approximately 0.0274 bps.

Across all 243 anchors, median absolute forward endpoint return was approximately 0.0274 bps for each horizon; 5m p95 was approximately 0.247 bps and p99 approximately 0.329 bps. No forward 1m/5m LONG or SHORT MFE reached 5 bps in these captures. These movements are far below the illustrative 10 bps round-trip taker-fee assumption before spread, slippage and funding. This sample cannot test recall of major GOLD moves.

## Relation to the earlier MFE-minus-MAE result

The earlier aggregate result (Pearson r = -0.195 for LONG net MFE-minus-MAE and +0.195 for SHORT, using symmetric forward excursion fields) measures a different target from endpoint return. It is not contradictory to the endpoint-return Pearson r = +0.226. Both are exploratory and distorted by overlapping windows, tiny price variation and only three short capture periods.

## Decision

1. Keep trade-flow features research-only. No signal threshold, model, entry gate, Telegram, Paper Engine or production integration.
2. Do not infer a predictive edge from the positive 5m Pearson values in the first two captures; the third capture reverses sign, pooled rank correlation is weak and the sample has almost no economically meaningful movement.
3. Next data collection should target a genuinely active GOLD session with measurable range expansion and retain continuous, time-aligned trades, klines, bookTicker and depth. Evaluate incremental early recall against the price-only detector on missed 10bps/5m episodes.
4. Use non-overlapping outcome windows or block-aware inference, capture/session-level separation and a chronological untouched holdout. Compare against price-only and simple momentum baselines.
5. Keep quote freshness, spread, depth, fees, slippage and funding validation as a separate downstream entry gate.

No code behavior, thresholds, production Worker, D1, Pages, Telegram, Paper Engine, Strategy A, secrets or real orders were changed by this audit.


## Reproducible endpoint audit implementation
- Added `research/analyze-trade-flow-endpoints.mjs`: dependency-free Node CLI that rebuilds 1m/3m/5m forward LAST_PRICE endpoint returns from past-only flow samples and the event-time-sorted trade tape; reports per-capture/pooled Pearson and Spearman, nonzero sign agreement, zero-return counts, return quantiles, and a per-capture 5m non-overlapping subsample. It does not interpret p-values or promote a feature.
- Added `test-analyze-trade-flow-endpoints.mjs` and wired both syntax/test checks into `gold-collector-validation.yml`. Local Node 22 syntax check and fixture tests pass; the exact-head PR CI is pending/has not yet been returned by the API at this checkpoint.
- Replayed the CLI against the three downloaded immutable tapes. Output agrees with the audit: pooled 5m Pearson +0.226, Spearman +0.091, 79/150 nonzero sign matches, only 15 five-minute-spaced samples. The capture-specific 5m Pearson sequence is +0.341, +0.376, -0.140.
