# GOLD SCALPER — 90d uncertainty audit + session-01 artifact verification

Date: 2026-12-27 09:47 Europe/Moscow
Repository: danil0555/gold-bot
Branch: research/gold-multiasset-opportunity-screen-clean-20261227
PR #346: OPEN / DRAFT / unmerged
Current PR head at start of session: 117c66304474aa28d5f4fed74f051aa8c7986289
Research report commit: 94aa5261ede9f09ca39ec658b6f463668f7b02da
Planned-task update commit: cb898dc5055040f504c085a36a04205bce200dad

## 1. Stale capture reconciliation

Run #52023269484 is COMPLETED / SUCCESS, not stuck. Job #160852502951 completed 2026-12-26 23:44:42 UTC. Its artifact is #17941899542, `gold-multiasset-forward-capture-session-01`.

- ZIP SHA-256: `737747e034830cad4002021ec12a778ffc9dce4a5954ad7690aca9d9dcfa1b13`
- Manifest SHA-256: `90dd2016a96ee6ac52257ca33fd8e36c11f09f25c2dca94ecd63c024a8499cc0`
- summary.json SHA-256: `7719394c6ff6c84201592b6e54da7dd931ee517b51d23a2d729e4c28dd229a9c`
- market-tape.json.gz SHA-256: `ce0338dcb78ea908e83ccf86b0e11464fc0fdc07b9e3dc0038d43891bd9ed3a5`
- Both manifest entries match exact file hashes; gzip decompression succeeded; raw tape JSON parsed successfully.
- Capture interval 2026-12-26 23:14:04.157–23:44:07.341 UTC; 30m03.012s; DURATION_REACHED; socket error null; close code 1000; 360 ping/pong pairs.

Per symbol: all four channels (trade, kline_1m, bookTicker, depth20@500ms) present. Aggregate 12,089 unique trades, 7,884 bookTicker, 2,584 sampled depth snapshots, 90 finalized M1 candles. Trade duplicates 0, out-of-order 0. No invalid trade/book/depth frames. Eleven non-monotonic active-kline updates rejected; finalized M1 gap intervals 0.

Quote diagnostics from raw records:
- SOL: 1,431 book snapshots; median/p95 spread 0.167/0.500 bps; book receive gap p95/max 3.282/5.131s; 862 depth samples.
- SUI: 1,664 book snapshots; median/p95 spread 1.753/1.755 bps; book receive gap p95/max 2.691/5.121s; 842 depth samples.
- ETH: 4,789 book snapshots; median/p95 spread 0.063/0.064 bps; book receive gap p95/max 0.605/0.740s; 880 depth samples.
All 2,584 depth samples have 20 bids and 20 asks, but sourceBookTime is null; source-book age is unknown. Quotes are observations, not fills. Session-01 passes technical gate and counts 1/10; 10 raw non-overlapping 10bps/5m excursions (7 LONG, 3 SHORT) do not satisfy minimum evidence. Quiet window retained.

## 2. New price-only uncertainty analysis

Reused existing 90d artifact #17940553812; no BingX historical candle download. ZIP SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`; candles payload SHA-256 `d61e5696ae74d46e2baa2a7952927f1986d46f8c06ea2f8c17644e2d8b51a89a`. Frozen detector source blob `df72e0a854b636110f5594cce3db8984acb52ae7`.

Paired 3-consecutive-day circular block bootstrap, 3,000 replicates, seed 34620261227, of v2 minus de-overlapped 1m impulse early recall:
- SUI LONG -5.86 pp, CI [-7.15,-4.40]; SHORT -5.30 pp, CI [-6.56,-3.93].
- DOGE LONG -1.74 pp, CI [-4.01,+0.72]; SHORT -1.85 pp, CI [-3.98,+0.44].
- SOL LONG +1.26 pp, CI [-0.87,+3.71]; SHORT +1.13 pp, CI [-1.57,+4.19].
- ETH LONG +4.30 pp, CI [+1.48,+7.54]; SHORT +2.91 pp, CI [+0.26,+6.03].

Episode counts exactly match the existing replay report. Interpretation: impulse beats v2 on SUI; DOGE inconclusive; SOL v2 numerical edge is not clearly distinguishable from zero; ETH v2 has a retrospective within-archive advantage but ETH remains a control. v2 candidate burden is materially higher (~12.3–13.1/hour vs impulse ~3.8–6.1/hour). These intervals are within-archive temporal uncertainty, not a future holdout or cross-symbol cluster CI. No tuning or promotion.

Full report: `miniapp/gold-collector/MULTIASSET_90D_PAIRED_BLOCK_UNCERTAINTY_2026-12-27.md`.

## 3. Session-02 status

Trigger commit `117c66304474aa28d5f4fed74f051aa8c7986289`, message `ci(research): start forward capture session-02`.
Run #52069081924:
- validation job #160999512649 SUCCESS;
- capture job #160999692400 IN_PROGRESS at 2026-12-27 09:47 Europe/Moscow / 06:47 UTC.
No duplicate launched. Wait for terminal result and fully verify artifact before session-03.

## 4. Public docs checked

Current BingX API docs expose USD-M Futures market endpoints and WebSocket market channels; official BingX support page dated 2026-12-02 says some public market-data endpoints require no API key. Research remains on the public unauthenticated WebSocket only. Sources: https://developers.bingx.com/ and https://bingx.com/en/support/articles/18616918524175

## 5. Safety and next step

No merge, deploy, Worker, D1, Pages, Telegram, Paper Engine, production runtime/DB, Strategy A/B, FadeHost, secrets, private API, risk or real orders touched. REAL_TRADING_ENABLED remains false.

Next: wait for session-02, verify summary/manifest/hash/gzip/duration/symbols/channels/close/invalid frames/gaps/duplicates/out-of-order/quote and depth coverage; count only if every technical criterion passes. Do not start session-03 before that verification. Keep sessions 08–10 as chronological holdout and do not weaken the >=30 overall / >=10 per-direction episode gate.


## 6. Session-01 causal quote-side markout diagnostic

Using the finalized M1 candle's actual `finalizedAt`, the first bookTicker received at or after decision time was selected for hypothetical entry. LONG uses Ask entry and Bid exit. Only two frozen-v2 candidates existed in the 30 finalized M1 bars: SOL LONG x1 and SUI LONG x1; no ETH or SHORT candidate.

- SOL: entry quote delay 47ms; Ask 60.016 / Bid 60.015; quote markout -0.167 bps at requested 1/3/5s. Actual observed exit elapsed 1.498s / 6.596s / 6.596s.
- SUI: entry quote delay 743ms; Ask 0.5711 / Bid 0.5710; quote markout -1.751 bps at requested 1/3/5s. Actual observed exit elapsed 2.489s / 3.489s / 5.089s.
- Best prices did not change over these intervals; both markouts equal the crossed spread. Sparse updates caused requested horizons to overshoot. n=2 is diagnostic only and cannot estimate an edge, adverse selection or fills.
- Full addendum in `miniapp/gold-collector/MULTIASSET_90D_PAIRED_BLOCK_UNCERTAINTY_2026-12-27.md`.
