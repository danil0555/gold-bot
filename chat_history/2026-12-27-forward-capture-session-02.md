# GOLD SCALPER — forward capture session-02 verified

Date: 2026-12-27 10:44 Europe/Moscow
Repository: danil0555/gold-bot
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
PR #346: OPEN / DRAFT / unmerged
Workflow run: https://github.com/danil0555/gold-bot/actions/runs/52069081924
Validation job: 160999512649 — SUCCESS
Capture job: 160999692400 — SUCCESS
Artifact: 17959874627 — `gold-multiasset-forward-capture-session-02`

## Integrity

- ZIP SHA-256: `9946d2d2b9ad15b6fbfb441d84de3700f8e7ef40a857a381dfda39936c78072f` (matches GitHub artifact digest).
- Manifest SHA-256: `a5703684355e22244c7f0ebe5196e17e726220f04eb475e083d44e71b96f3ec3`.
- `summary.json` SHA-256: `2c4bd7f555c4dc19a028688ef272e6f8ac287f1bd3a90b2beeba8ce700e9156f`.
- `market-tape.json.gz` SHA-256: `8e20c3cde1e912aa78c603d11aed742bef53fb5d5860248b66478e1229c15674`.
- Manifest entries match both internal file hashes; gzip decompression and JSON parsing succeeded.
- Capture interval: 2026-12-27 06:30:37.681–07:00:40.656 UTC; duration 30m03.151s; stop reason DURATION_REACHED; no socket error; normal close code 1000; 360 Ping/Pong pairs.

## Collection coverage

| Market | Unique trades | bookTicker | Depth samples | Finalized M1 | Flow anchors | Kline gaps |
|---|---:|---:|---:|---:|---:|---:|
| SOL-USDT | 2,083 | 1,542 | 842 | 30 | 81 | 0 |
| SUI-USDT | 982 | 1,464 | 837 | 30 | 80 | 0 |
| ETH-USDT | 9,350 | 4,796 | 876 | 30 | 81 | 0 |
| **Total** | **12,415** | **7,802** | **2,555** | **90** | **242** | **0** |

All three symbols delivered all four requested channels. No duplicate or out-of-order trade IDs, no invalid trade/book/depth frames. Four non-monotonic active-kline updates were rejected (SOL 0, SUI 1, ETH 3); finalized M1 streams remain gap-free. All sampled depth records contained 20 bid and 20 ask levels. BingX depth source-book timestamp is absent, so source-book age cannot be measured.

## Quote diagnostics

Spread is calculated as (Ask-Bid)/midpoint in basis points from recorded bookTicker snapshots.

| Market | Median spread | p95 spread | Max observed spread |
|---|---:|---:|---:|
| SOL | 0.167 bps | 0.666 bps | 1.497 bps |
| SUI | 1.756 bps | 1.759 bps | 3.514 bps |
| ETH | 0.063 bps | 0.063 bps | 0.126 bps |

SUI's observed spread is materially wider than SOL and ETH in this window. SOL's p95/max widen substantially versus its median, so median alone hides episodic spread expansion.

## Exploratory quote-side markouts from flow anchors

For each flow anchor, the first quote at/after the anchor and first quote at/after anchor + horizon were joined, allowing up to 2 seconds of quote delay. LONG uses Ask entry/Bid exit; SHORT uses Bid entry/Ask exit. These are quote observations, not fills. Anchors overlap and are not independent; horizons are not exactly synchronized where updates are sparse.

| Market | Horizon | N | LONG median / mean | SHORT median / mean |
|---|---:|---:|---:|---:|
| SOL | 1m | 59 | -0.666 / -0.894 bps | 0.000 / +0.454 bps |
| SOL | 3m | 59 | -1.999 / -2.411 bps | +1.665 / +1.988 bps |
| SOL | 5m | 59 | -3.993 / -3.240 bps | +3.660 / +2.825 bps |
| SUI | 1m | 59 | -1.755 / -1.695 bps | -1.756 / -1.905 bps |
| SUI | 3m | 58 | -1.755 / -1.723 bps | -1.756 / -1.878 bps |
| SUI | 5m | 59 | -1.756 / -1.486 bps | -1.756 / -2.144 bps |
| ETH | 1m | 81 | 0.000 / -0.183 bps | -0.126 / +0.057 bps |
| ETH | 3m | 81 | -0.316 / -0.295 bps | +0.190 / +0.168 bps |
| ETH | 5m | 81 | +0.190 / +0.065 bps | -0.316 / -0.192 bps |

These exploratory averages are not strategy returns: no detector-triggered entry rule was tested here, anchors overlap, quote delays vary, and fees/funding/market impact are not deducted. In this short window, SOL's sampled 5m markouts were directionally asymmetric (SHORT positive, LONG negative); SUI remained around its crossed spread; ETH was close to flat. This is descriptive only and must not drive asset selection or signal UI.

## Price activity

Median/p95 finalized M1 high-low range:
- SOL: 3.248 / 8.155 bps.
- SUI: 5.268 / 10.552 bps.
- ETH: 3.637 / 7.461 bps.

Net first-open to final-close move over the observed 30 finalized minutes:
- SOL: +34.42 bps.
- SUI: +28.15 bps.
- ETH: +28.47 bps.

One 30-minute path is not a volatility estimate or a forecast.

## Session decision

Session-02 passes the technical artifact gate and counts as 2/10. It does not satisfy the pre-registered event-count gate by itself. Keep this window even if its direction or activity is inconvenient. Do not select or reject any asset from this session.

Next: inspect current branch/automation state and only then start session-03 in a genuinely different UTC time band, sequentially. Do not launch parallel duplicate windows. Sessions 08–10 remain the chronological holdout; minimum 30 independent 10 bps/5m episodes overall and at least 10 per direction remains unchanged.

## Safety

Research-only. No production Pages publish, Worker deployment, D1 access/write/migration, Telegram changes, FadeHost/main.py/main runtime changes, Strategy A/B changes, Paper Engine activation, secrets, private/account endpoints, or real orders. `REAL_TRADING_ENABLED=False`.
