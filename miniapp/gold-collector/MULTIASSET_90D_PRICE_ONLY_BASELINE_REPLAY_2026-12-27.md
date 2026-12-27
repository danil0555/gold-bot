# GOLD SCALPER — 90d price-only detector/control replay and forward session-01 audit

Date: 2026-12-27 09:20 Europe/Moscow
Repository: `danil0555/gold-bot`
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
PR: [#346](https://github.com/danil0555/gold-bot/pull/346), OPEN / DRAFT / unmerged
Parent head before this report commit: `398b50d9b7555b6d8732695045d3b79ffbe9cee0`

## Source archive and exact hashes

- Source run: [#52020451844](https://github.com/danil0555/gold-bot/actions/runs/52020451844)
- 90d artifact: [#17940553812](https://github.com/danil0555/gold-bot/actions/runs/52020451844/artifacts/17940553812)
- ZIP SHA-256: `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`
- `candles.json.gz` SHA-256: `d61e5696ae74d46e2baa2a7952927f1986d46f8c06ea2f8c17644e2d8b51a89a`
- `summary.json` SHA-256: `c80c341074634af4116a5e66efb28e66612548e16385fdff37797804d51d0004`
- Window: 2026-09-27 22:53 UTC through 2026-12-26 22:53 UTC.
- Four symbols (SUI, DOGE, SOL, ETH), each 129,600 closed M1 bars / 2,160 hours, one continuous segment, zero missing M1 bars.
- Frozen detector source: `miniapp/gold-collector/research/movement-event-detector.mjs`, Git blob SHA `df72e0a854b636110f5594cce3db8984acb52ae7`.
- Screen source: `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs`, Git blob SHA `0335bb2f1445b1fc7f8730fbff40172e38e0c05b`.

No historical market-data download was repeated. All calculations below use the already-existing immutable archive.

## Replay definitions

- Frozen `gold-m1-movement-events-v2` thresholds and all four event families; no per-symbol tuning.
- Independent directional episodes: a 10 bps excursion from a closed-M1 close within the next five closed M1 candles. Same-direction episodes are de-overlapped using the frozen rule (next eligible anchor after the first crossing plus five bars). LONG and SHORT are counted separately.
- Candidate outcome: next five complete closed M1 candles after event close; MFE and MAE are measured from event close using LAST_PRICE high/low. These extrema may occur in either order.
- Controls, fixed across all symbols and chronological blocks:
  1. Previous-20-bar channel breakout/breakdown.
  2. 1m close-to-close impulse >= +8 bps / <= -8 bps.
  3. 3m close-to-close momentum >= +10 bps / <= -10 bps.
- For control candidate-burden and candidate excursion summaries, same-side triggers less than five minutes apart retain the first. Episode recall is evaluated against the same independently generated episode set.
- Three chronological 30-day blocks are descriptive stability checks. The final block is NOT an untouched holdout: the archive and these results have already been inspected.

## Frozen v2 episode recall vs fixed controls

Early recall is the share of independently defined episodes with at least one candidate before the 10 bps crossing. The same-minute ambiguous, late and missed categories are not early detections.

| Market | Detector LONG | Detector SHORT | 1m impulse LONG | 1m impulse SHORT | 3m momentum LONG | 3m momentum SHORT | 20-bar breakout LONG | 20-bar breakdown SHORT |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| SUI | 16.1% | 16.6% | 21.9% | 21.9% | 15.4% | 16.0% | 3.8% | 4.5% |
| DOGE | 17.1% | 17.7% | 18.9% | 19.5% | 13.0% | 14.2% | 4.3% | 5.0% |
| SOL | 21.5% | 21.4% | 20.2% | 20.3% | 13.7% | 14.3% | 5.5% | 5.8% |
| ETH | 22.0% | 21.8% | 17.7% | 18.9% | 12.8% | 13.6% | 5.8% | 6.4% |

The detector does not dominate the controls uniformly. The simple 1m impulse is stronger on SUI and DOGE, while v2 is stronger on SOL and ETH. The 20-bar breakout control has much lower early recall; 3m momentum is generally lower than v2. These are discovery comparisons, not trading-rule rankings.

## Episode counts and classification for frozen v2

| Market | Side | Episodes | Early | Ambiguous | Late | Missed |
|---|---|---:|---:|---:|---:|---:|
| SUI | LONG | 14,177 | 2,278 | 2,579 | 1,846 | 7,474 |
| SUI | SHORT | 14,426 | 2,395 | 2,681 | 1,849 | 7,501 |
| DOGE | LONG | 12,333 | 2,115 | 2,465 | 1,385 | 6,368 |
| DOGE | SHORT | 12,485 | 2,205 | 2,532 | 1,203 | 6,545 |
| SOL | LONG | 12,285 | 2,636 | 2,369 | 1,277 | 6,003 |
| SOL | SHORT | 12,437 | 2,663 | 2,490 | 1,301 | 5,983 |
| ETH | LONG | 11,128 | 2,449 | 1,975 | 1,063 | 5,641 |
| ETH | SHORT | 11,132 | 2,427 | 2,062 | 1,014 | 5,629 |

## Candidate burden and MFE/MAE

Unique detector candidates per observed hour (same timestamp + side, collapsing multi-family duplicates): SUI 12.31; DOGE 11.59; SOL 13.06; ETH 12.28. Raw family events per hour are 13.77–15.34. Control event burdens after same-side five-minute suppression: 20-bar breakout 3.83–4.15/hour; 1m impulse 7.73–12.09/hour; 3m momentum 8.33–11.79/hour.

| Market | Side | v2 candidates | MFE >=10 bps | MAE >=5 bps | Median MFE |
|---|---|---:|---:|---:|---:|
| SUI | LONG | 15,295 | 56.6% | 76.1% | 12.26 bps |
| SUI | SHORT | 15,798 | 55.7% | 75.6% | 11.94 bps |
| DOGE | LONG | 14,855 | 46.6% | 71.6% | 8.78 bps |
| DOGE | SHORT | 14,880 | 46.6% | 70.7% | 8.75 bps |
| SOL | LONG | 16,265 | 47.1% | 69.1% | 9.05 bps |
| SOL | SHORT | 16,860 | 46.2% | 69.1% | 8.89 bps |
| ETH | LONG | 15,269 | 40.7% | 65.4% | 7.36 bps |
| ETH | SHORT | 15,860 | 39.6% | 64.3% | 7.16 bps |

The fixed 1m impulse control's candidate MFE10 / MAE5 rates are in the linked archive-reuse report: SUI ~60% / 76–77%, SOL ~53% / 73–74%, DOGE ~53% / 74–76%, ETH ~52–53% / 74–76%. Its candidate burden is also substantial. Favorable and adverse excursions commonly coexist; OHLC does not reveal which barrier was reached first.

## Chronological 30-day stability

Frozen v2 early episode recall, LONG / SHORT:

| Market | Block 1 | Block 2 | Block 3 |
|---|---:|---:|---:|
| SUI | 16.4% / 17.0% | 16.4% / 17.5% | 15.4% / 15.2% |
| DOGE | 20.4% / 20.3% | 17.1% / 18.8% | 14.4% / 14.4% |
| SOL | 23.4% / 23.6% | 21.2% / 21.1% | 20.0% / 19.8% |
| ETH | 28.8% / 28.5% | 20.6% / 21.3% | 18.5% / 17.7% |

For comparison, 1m impulse early recall in the same blocks was:
- SUI LONG 23.2 / 21.7 / 20.9%; SHORT 22.0 / 22.8 / 20.8%.
- DOGE LONG 17.5 / 17.9 / 21.0%; SHORT 18.1 / 19.5 / 20.7%.
- SOL LONG 17.8 / 21.3 / 21.1%; SHORT 17.0 / 21.8 / 21.5%.
- ETH LONG 15.3 / 17.8 / 19.3%; SHORT 17.0 / 19.8 / 19.3%.

The v2 recall declines in the later blocks for DOGE, SOL and ETH, while the simple impulse improves or remains stable in several cases. The result is regime-sensitive, not a robust cross-market advantage.

v2 candidate MFE10 / MAE5 also shifts across blocks:
- SUI LONG MFE10 59.0 / 55.1 / 55.7%, MAE5 77.1 / 74.5 / 76.8%; SHORT MFE10 58.5 / 53.8 / 54.8%, MAE5 77.0 / 74.8 / 75.1%.
- DOGE LONG MFE10 42.2 / 45.8 / 52.5%, MAE5 68.7 / 70.5 / 76.3%; SHORT 42.1 / 46.0 / 52.4%, MAE5 67.6 / 70.5 / 74.4%.
- SOL LONG MFE10 43.2 / 47.9 / 50.0%, MAE5 66.6 / 68.6 / 71.8%; SHORT 41.4 / 46.9 / 50.2%, MAE5 66.1 / 69.6 / 71.4%.
- ETH LONG MFE10 30.0 / 42.2 / 52.4%, MAE5 56.4 / 67.0 / 74.7%; SHORT 29.9 / 41.1 / 49.8%, MAE5 55.4 / 65.3 / 74.2%.

Later-block favorable excursions often rise together with adverse excursions. This is a volatility/regime shift, not evidence of improved executable quality. No threshold was selected or adjusted from these blocks.

## Forward session-01 — now verified and valid as a technical capture

The earlier stale status has resolved. Run [#52023269484](https://github.com/danil0555/gold-bot/actions/runs/52023269484) is now COMPLETED / SUCCESS; capture job `160852502951` completed and uploaded artifact [#17941899542](https://github.com/danil0555/gold-bot/actions/runs/52023269484/artifacts/17941899542), `gold-multiasset-forward-capture-session-01`.

- Capture commit: `1d45dfceefd69acde9919c353a1365b6139df816`, message `ci(research): add bounded multiasset forward capture`.
- ZIP SHA-256: `737747e034830cad4002021ec12a778ffc9dce4a5954ad7690aca9d9dcfa1b13`.
- `manifest.sha256.json` SHA-256: `90dd2016a96ee6ac52257ca33fd8e36c11f09f25c2dca94ecd63c024a8499cc0`.
- `summary.json` SHA-256: `7719394c6ff6c84201592b6e54da7dd931ee517b51d23a2d729e4c28dd229a9c`.
- `market-tape.json.gz` SHA-256: `ce0338dcb78ea908e83ccf86b0e11464fc0fdc07b9e3dc0038d43891bd9ed3a5`; gzip decompression succeeded (6,301,496 decoded bytes).
- Session: 2026-12-26 23:14:04.157–23:44:07.341 UTC; 1,803,012 ms (30m03.012s), exceeding the 29m58s minimum. Stop reason `DURATION_REACHED`, normal WebSocket close code 1000, no socket error, 360 Ping / 360 Pong.
- All three symbols and all four channels (trade, kline_1m, bookTicker, depth20@500ms) are present. 12,089 unique trades, 7,884 bookTicker snapshots, 2,584 depth snapshots, 90 finalized M1 candles.
- Trade IDs: zero duplicates and zero out-of-order arrivals. M1: 30 candles per symbol, zero gaps. Eleven kline updates were rejected as `NON_MONOTONIC_ACTIVE_CANDLE` (SOL 1, SUI 1, ETH 9); finalized series remain gap-free. No invalid trade/book/depth frames.
- Per symbol:
  - SOL: 1,928 trades; 1,431 book quotes; 862 depth samples; median spread 0.167 bps; quote event-to-receive p50/p95 116/140 ms; book receive-gap p95/max 3.29/5.13 s.
  - SUI: 937 trades; 1,664 book quotes; 842 depth samples; median spread 1.753 bps; quote p50/p95 117/143 ms; book gap p95/max 2.69/5.12 s.
  - ETH: 9,224 trades; 4,789 book quotes; 880 depth samples; median spread 0.063 bps; quote p50/p95 116/144 ms; book gap p95/max 0.605/0.740 s.
- All 2,584 depth snapshots have 20 bid and 20 ask levels, but `sourceBookTime` is null for all of them. Depth source-book age is therefore UNKNOWN; the message construction timestamp cannot prove freshness.
- This is one valid technical window, not a valid 10-session study. From its 30 M1 candles, only 10 raw non-overlapping 10 bps / 5m directional excursions were observed across the three symbols (7 LONG, 3 SHORT); cross-symbol co-movement means the effective independent count is lower. The >=30 overall / >=10 per direction gate is not met.

## Decision and next step

- Do not tune v2, promote a baseline, add markets to alerts, or claim executable edge.
- Keep SOL/SUI as candidate markets and ETH as control for the already-frozen capture protocol; no evidence here justifies narrowing it further.
- Session-01 counts as 1/10 technically valid windows on one UTC day. Preserve it even though the window's directional episode count is low.
- The next eligible window is session-02 in a different UTC time band, only after this artifact was fully checked. Do not start session-03 until session-02 has completed and its artifact has passed the same checks.
- Continue to retain quiet windows. Reserve sessions 08–10 (the final three chronological sessions) as holdout; do not inspect/tune on them until the detector/analysis is frozen.
- Public WebSocket data are observed quotes, not fills. Historical M1 and LAST_PRICE excursions are opportunity diagnostics only. Executable-side markouts require synchronized trade/bookTicker alignment and quote freshness; depth freshness remains unknown. No PnL claim.

## Safety

Research-only. No Worker, Pages, D1, Telegram, Paper Engine, FadeHost, production DB/runtime, Strategy A/B, secrets, account/private endpoints, trading parameters, risk settings or real orders changed. the real-order switch remains disabled.
