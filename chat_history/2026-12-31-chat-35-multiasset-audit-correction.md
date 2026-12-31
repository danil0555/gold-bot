# 2026-12-31 — чат №35: multi-asset 90d replay and metric correction

## Artifact and integrity
- GitHub Actions run #52932330163 completed SUCCESS on main SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Artifact ID `18318026137`, name `multiasset-90d-public-research`, 28,726,227 bytes, ZIP SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`.
- ZIP contains `candles.json.gz` (192,228,927 bytes expanded) and `summary.json`.
- 15 instruments; 12 have 129,600 M1 rows with one continuous segment. XRP, BNB, LINK each have 128,160 rows, 2 segments and one exact 1,440-minute gap:
  - XRP: 2026-10-07 08:34 UTC to 2026-10-08 08:34 UTC.
  - BNB: 2026-11-20 08:34 UTC to 2026-11-21 08:34 UTC.
  - LINK: 2026-11-29 08:34 UTC to 2026-11-30 08:34 UTC.
- All rows checked: finite positive OHLC, nonnegative volume, valid OHLC bounds, strictly increasing minute-aligned timestamps, no duplicates. Missing windows were not interpolated.
- Archive window: 2026-09-27 23:14 UTC to 2026-12-26 23:14 UTC (90 days; 129,600 expected open times, final open at end-1 minute).
- The collection's 80% coverage gate passes for the three gapped assets, but they must remain segmented; no detector context crosses a gap.

## Frozen detector v2 screen (from artifact summary)
- Source detector `movement-event-detector.mjs` SHA `df72e0a854b636110f5594cce3db8984acb52ae7`; screen producer `multiasset-opportunity-screen.mjs` SHA `e4de3b261884d2f2d09e52833c00e1689ebdafad`.
- Same GOLD detector settings across all symbols; fixed 10 bps / 5m diagnostic movement label; no symbol-specific tuning.
- Early LONG/SHORT recall from summary:
  - GOLD 34.4% / 36.9%; BTC 24.2% / 24.8%; BNB 34.7% / 33.9%; BCH 22.8% / 23.8%; ETH 21.8% / 21.4%; SOL 21.7% / 21.7%.
  - XRP 21.2% / 21.1%; LINK 19.3% / 20.0%; AVAX 18.1% / 18.4%; LTC 17.9% / 17.4%; DOT 17.7% / 17.9%; DOGE 17.0% / 17.5%; SUI 16.1% / 16.5%; ADA 7.8% / 7.6%.
  - TRX 58.6% / 59.6% is misleading in isolation: the fixed 10 bps event label is rarely reached (only ~2.2k episodes per side), and absolute MFE>=10 bps is only ~9.3% of candidates.
- Any-detection rate (early+ambiguous+late) ranges widely: GOLD ~59%, BTC ~52%, BNB ~64%, TRX ~81–83%, ADA ~30%. Do not interpret as trade success.

## Critical source-code bug discovered
- In `candidateExcursions()`, event.detectedAt is the first minute after the event bar and maps to candle index i+1.
- Old code used `candles.slice(index + 1, index + HORIZON + 1)`, thereby skipping the first available post-signal candle and measuring a delayed window. It also excluded the last otherwise-valid full window because of `index + HORIZON >= candles.length`.
- Corrected research-only logic uses `candles.slice(index, index + HORIZON)` and boundary condition `index + HORIZON > candles.length`.
- Episode early/ambiguous/late classification already used its intended i+1..i+5 window. Therefore old artifact MFE/MAE summary metrics are superseded; coverage and early-recall classification are not affected by this specific excursion-window bug.

## Corrected independent replay (deduplicated timestamp+side candidates)
- A local vectorized replay of the frozen v2 rules was run against the raw candle archive. For each event, outcome uses exactly the first five M1 bars available after signal detection. Candidate rows deduplicated by event timestamp+side.
- Directional close after five bars was positive for only ~49% of GOLD LONG and SHORT candidates; 48.3% BTC overall, 47.7% ETH, 48.5% SOL, 46.2% XRP, 45.3% DOGE, 47.1% SUI, 47.0% AVAX, 37.1% ADA, 48.2% BCH, 48.4% BNB, 46.9% DOT, 47.3% LINK, 45.5% LTC, 44.8% TRX.
- Mean signed 5m close return across deduplicated candidates (bps; gross, no costs): GOLD +0.053; BTC -0.094; ETH -0.278; SOL -0.183; XRP -0.257; DOGE -0.311; SUI -0.276; AVAX -0.051; ADA -2.004; BCH -0.072; BNB +0.286; DOT -0.193; LINK -0.020; LTC -0.260; TRX +0.191.
- Corrected MFE>=10 bps / MAE>=5 bps candidate rates: GOLD 13.2% / 31.7%; BTC 32.5% / 54.9%; ETH 39.9% / 64.0%; SOL 45.9% / 67.8%; XRP 43.2% / 67.1%; DOGE 46.2% / 70.2%; SUI 55.2% / 74.9%; AVAX 51.1% / 71.7%; ADA 50.2% / 90.8%; BCH 47.6% / 67.2%; BNB 29.1% / 50.0%; DOT 55.0% / 73.1%; LINK 48.7% / 70.2%; LTC 48.1% / 71.0%; TRX 9.3% / 22.1%.
- These are overlapping research candidates and forward OHLC excursions, not executable fills, win rates or net PnL. Historical bid/ask, spread, depth, fees, funding, slippage and fills are unavailable. A near-zero positive directional return rate/mean is not a trading edge.

## Chronological stability check
- Split was fixed by time: first 60 days vs last 30 days; same frozen detector, no retuning.
- LONG/SHORT directional-positive rates did not establish stable >50% behavior across assets/splits. GOLD first 60d ~49.1% / 50.1%, last 30d ~48.7% / 47.9%. Several crypto symbols weakened or changed sign across the split. ADA remained particularly weak (~39–40% first 60d and ~33–35% last 30d).
- This is a diagnostic split, not a fully specified strategy backtest; no costs or trade lifecycle simulation.

## Corrective PR
- Draft PR #359: https://github.com/danil0555/gold-bot/pull/359
- Branch `research/multiasset-forward-window-fix-20261231`; head `b22b6b8b2e63eabfa08bae361fd009f68623c3a6`; base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Changes only research screen and deterministic regression test; no Worker/runtime/production dependencies.
- Multi-asset deterministic test workflow #52957567888 SUCCESS on exact head; new test asserts first post-signal candle is included and last eligible window is retained.
- First test attempt #52957498209 failed only because strict float equality expected 200 but actual was 200.00000000000017. Test was corrected to use a 1e-9 tolerance. Do not hide first failure; final targeted run passed.
- Python validation #52957567966 completed SUCCESS on exact head; 35 steps succeeded, no failed/cancelled steps.
- PR #359 remains Draft/open/unmerged.

## Decisions / next
1. Treat original artifact MFE/MAE metrics as superseded; rerun the public-data analysis only after the corrected PR is reviewed/merged or run corrected analysis against exact source in a separate research environment.
2. Keep fixed 10 bps only as a historical diagnostic. Next evaluation should use past-only volatility-normalized movement labels, separate LONG/SHORT, and report false positives/hour, lead time, missed events, 5m/10m directional close, MFE/MAE in ATR units, and chronological holdout.
3. No asset is promoted to strategy from this screen. Candidate list for deeper offline study only: GOLD, BTC, BNB, BCH, with no priority decision until volatility-normalized out-of-sample and execution-cost data exist.
4. Historical OHLCV alone cannot support news/order-flow/liquidity causality. Those analyses require timestamped public news/macro calendar and historical trade/book/funding inputs, not fabricated proxies.

## Safety
- No active strategy/signal changes, exchange orders, Cloudflare/D1/Worker/Pages, Telegram, FadeHost or production operations.
- PR #355 and #356 remain separate and unmerged.
