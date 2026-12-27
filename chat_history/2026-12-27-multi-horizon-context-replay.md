# 2026-12-27 — Multi-horizon point-in-time context replay

## Run provenance
- Workflow: `GOLD cross-asset context archive replay`, run #52120640340 — SUCCESS.
- Code commit: `0020544fbbea49796a475fc3b34800406a2c5451`.
- Inputs: immutable artifacts #17942160057 (multi-asset M1) and #17868128907 (GOLD 360d M1).
- Output artifact #17979694327, 37,133,896 bytes, SHA-256 `346329b40f606c37a7cc01d15e1bfc9a213de0297e309af644939b5026b983e9`.
- GOLD collector validation #52120640387 SUCCESS; Mini App prototype validation #52120640344 SUCCESS. The module remains research-only and is not wired into the live UI.

## What was added
`multi-horizon-context.mjs` builds UTC-aligned M5/M15/H1 candles from already-closed M1 bars. It emits continuous descriptive metrics at four resolutions:
- M1: 60 closed M1 bars (1-hour lookback).
- M5: 24 completed M5 bars (2-hour lookback).
- M15: 16 completed M15 bars (4-hour lookback).
- H1: 12 completed H1 bars (12-hour lookback).

For each horizon it reports net move, net direction, path efficiency, channel position and latest range relative to the median of prior ranges. It does not emit a discrete regime, probability, signal, trade permission, TP/SL or PnL.

Only full UTC-aligned higher-timeframe bars are used. Partial M5/M15/H1 candles are omitted. The source M1 window must be continuous and its last candle must close exactly at decisionAt. The replay caches the context per event timestamp and reports compact aggregate summaries by chronological block, family, side and horizon; raw event output remains compact.

## Event-count and context coverage
Detector totals remain exactly reconciled to the existing archive summaries:

| Asset | M1 bars | Segments | Detector events | First-70 M1 context rows | M5 | M15 | H1 |
|---|---:|---:|---:|---:|---:|---:|---:|
| GOLD | 487,734 | 52 | 109,751 | 70,282 | 69,642 | 68,379 | 63,519 |
| SUI | 129,600 | 1 | 31,093 | 22,263 | 22,244 | 22,223 | 22,085 |
| SOL | 129,600 | 1 | 33,127 | 22,937 | 22,919 | 22,899 | 22,768 |
| ETH | 129,600 | 1 | 31,128 | 22,715 | 22,694 | 22,677 | 22,550 |
| DOGE | 129,600 | 1 | 29,735 | 21,634 | 21,613 | 21,590 | 21,474 |

These are event rows with complete five-minute forward labels in the first chronological 70%, for which the relevant horizon had enough continuous history. Events are not independent; multiple families/sides can share the same timestamp and later five-minute path.

## Descriptive feature distributions
The table below gives the median of the family × direction group medians (up to eight buckets per asset/horizon), not the raw event-level median. It is used only to describe typical buckets, not as a pooled estimate.

| Asset | Horizon | Path efficiency | Channel position | Latest range / prior median range |
|---|---|---:|---:|---:|
| GOLD | M1 / 1h | 0.064 | 0.505 | 1.559 |
| GOLD | M5 / 2h | 0.077 | 0.504 | 0.997 |
| GOLD | M15 / 4h | 0.092 | 0.508 | 0.934 |
| GOLD | H1 / 12h | 0.114 | 0.509 | 0.966 |
| SUI | M1 / 1h | 0.067 | 0.481 | 1.220 |
| SUI | M5 / 2h | 0.087 | 0.481 | 0.992 |
| SUI | M15 / 4h | 0.099 | 0.471 | 0.953 |
| SUI | H1 / 12h | 0.117 | 0.461 | 0.959 |
| SOL | M1 / 1h | 0.066 | 0.507 | 1.253 |
| SOL | M5 / 2h | 0.086 | 0.495 | 0.980 |
| SOL | M15 / 4h | 0.099 | 0.481 | 0.942 |
| SOL | H1 / 12h | 0.114 | 0.461 | 0.935 |
| ETH | M1 / 1h | 0.064 | 0.515 | 1.244 |
| ETH | M5 / 2h | 0.080 | 0.496 | 0.968 |
| ETH | M15 / 4h | 0.095 | 0.510 | 0.931 |
| ETH | H1 / 12h | 0.118 | 0.511 | 0.949 |
| DOGE | M1 / 1h | 0.068 | 0.532 | 1.333 |
| DOGE | M5 / 2h | 0.087 | 0.519 | 1.000 |
| DOGE | M15 / 4h | 0.106 | 0.520 | 0.954 |
| DOGE | H1 / 12h | 0.117 | 0.498 | 0.968 |

### Interpretation
1. **Short-horizon local expansion:** the latest M1 candle range is typically about 1.22–1.56× the median of the preceding 59 M1 ranges. At M5/M15/H1, the latest range is close to its own prior median (about 0.93–1.00×). This suggests the detected events often coincide with local M1 range expansion without a similarly unusual completed higher-timeframe bar. It is a context observation, not proof of a larger breakout.
2. **No strong broad-channel extreme:** typical channel positions cluster near 0.46–0.53 at all horizons. Events are not generally located at the outer edges of the 1h–12h channels. Some SUI/SOL H1 group medians are modestly below the midpoint, but not near a channel extreme.
3. **Low path efficiency:** family/side group medians are roughly 0.06–0.12. Net displacement is small relative to summed true-range travel across the configured lookback. This is a continuous path descriptor, not a conventional RANGE regime label; it does not mean the market stayed inside a fixed horizontal range.
4. **No validated cross-asset state separation:** the distributions are broadly similar across assets. They help describe the backdrop but do not yet distinguish which event will continue, fail or reverse.

## Chronological stability check
Comparing the already-inspected first 70% with the later 30% (not a blind holdout):
- Path-efficiency group medians rise slightly in the later block on all five assets; the general low-efficiency character remains.
- Channel-position medians remain broadly near the middle of the multi-hour channels.
- The latest M1 range ratio remains elevated (about 1.27–1.56 in the later block), while M5/M15/H1 ratios remain around their own baselines.
- Absolute multi-hour net movement changes materially by asset and period, confirming volatility/market-state drift.

No thresholds were calibrated on the later block. It is not a genuine untouched OOS sample.

## Limitations and next work
- This is still OHLC-only. It cannot identify aggressor flow, queue depletion, spread dynamics, liquidity withdrawal or the actual cause of a move.
- The M1 context module's discrete RANGE/TREND heuristic remains too coarse and should not be used. The multi-horizon module deliberately avoids that label.
- M1 OHLC also cannot resolve same-candle first-touch ambiguity; see the symmetric barrier section in the verified cross-asset replay report.
- The existing two-session trade-flow audit is too short and too overlapping to validate order-flow prediction. No new capture is started because multi-asset forward collection remains paused.
- Next: use multi-horizon features only as explanatory annotations and compare them within each event family/side on the same archives. If any candidate pattern is proposed later, it must be evaluated on untouched chronological data and with execution-aware labels before probabilities or trade permissions are considered.

No production publication, Worker/D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main changes, exchange account connection or orders.

## Direction-aware channel location by event family

A further diagnostic transforms channel position into event-direction coordinates: for LONG it is the ordinary channel position; for SHORT it is (1 - 	ext{channelPosition}). A value near 1 means the event is near the channel edge in its own direction; near 0 means near the opposite edge.

The table reports the median of family × side bucket medians, first across each asset and then across the five assets:

| Event family | M1 / 1h | M5 / 2h | M15 / 4h | H1 / 12h |
|---|---:|---:|---:|---:|
| Failed-breakout reversal | 0.205 | 0.331 | 0.458 | 0.495 |
| Impulse expansion | 0.724 | 0.532 | 0.509 | 0.496 |
| Pre-breakout compression | 0.694 | 0.524 | 0.430 | 0.414 |
| Range breakout | 0.912 | 0.626 | 0.508 | 0.480 |

This makes the detector's local price-action semantics visible:
- Range-breakout events occur near the event-direction edge of the recent 1-hour channel, but around the middle of the 4–12 hour channels.
- Failed-breakout reversals sit near the opposite edge of the recent 1-hour channel, consistent with the rejection/reclaim definition, while longer-horizon location is near the middle.
- Impulse and compression events are also directionally displaced on the 1-hour channel, but that displacement largely disappears at 2–12 hours.

This is not independent confirmation that the event will continue. The event family and M1 channel feature are calculated from overlapping recent price history, so part of this relationship is definitional. The safe interpretation is: these event families describe local 1-hour structure; they do not, by themselves, establish a 2–12 hour breakout or trend.
