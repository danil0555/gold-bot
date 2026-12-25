# GOLD D1 export analysis — 2026-12-25

## Source and reproducibility
- Workflow: GOLD D1 read-only research export, run #51822232465 — SUCCESS.
- Artifact: `gold-d1-readonly-export`, ID `17862857836`, SHA-256 `c71712484e7cae4021467678ca14971ef8f497151d982eec06c2f566681998b9`.
- Export timestamp: `2026-12-25T17:31:05.479Z`.
- Branch: `research/telegram-mini-app`; export only, no application deployment or D1 mutation.
- Files: `gold-d1-readonly-export.json` (3,743,648 bytes) and `gold-market-regime-readiness.json` (3,743 bytes).

## Inventory
- M1 candles: 2,412, time span 2026-12-23 13:29Z — 2026-12-25 17:29Z.
- M5 candles: 513, time span 2026-12-23 12:30Z — 2026-12-25 17:25Z.
- Quotes: 1,995, time span 2026-12-23 13:38:47Z — 2026-12-25 17:30:47Z.
- Collection runs: 3,124 (1,995 success; 1,129 error).
- Capture lineage: 1,252 provenance rows; 626 M1 capture mappings; 313 quote mappings; 313 contract-spec history rows.
- Forecasts: 233 (203 SIGNAL, 30 OBSERVATION); outcomes: 71 SL_HIT, 57 TP_HIT, 77 AMBIGUOUS, 27 EXPIRED, 1 PENDING. These are candle-barrier outcomes, not executable fills or PnL.

## Depth history
- 10 valid snapshots, each with 20 bid and 20 ask levels.
- Snapshot window: 2026-12-25 17:21:47.895Z — 17:30:47.922Z; intervals approximately 60 seconds, with no missing minute in this 10-point segment.
- Request-to-response latency: 59–236 ms; capture-minus-exchange timestamp: 18–111 ms.
- First-snapshot top spread: approximately 0.0274 basis points.
- Depth arrays show ample displayed quantity for tested notional sizes in these particular snapshots. A preliminary static-book calculation for 100–100,000 USDT stayed at best price in all 10 samples; 500,000 USDT began to consume deeper asks in some samples. This is only a mechanical calculation on 10 snapshots, not a slippage estimate or a forecast of future fills. It must not be used to approve entries or set a slippage multiplier.
- Depth sample is too small and too short for calibration, quantiles, volatility/spread segmentation or walk-forward performance claims.

## Provenance and regime readiness
- Of 2,412 M1 rows, only 313 had verified post-close capture provenance; 2,099 were excluded from strict resampling.
- Strict resampler produced 4 H1 bars (required contiguous tail 220) and 20 M15 bars (required 120).
- Regime: `UNCERTAIN`; reason `H1_HISTORY_INCOMPLETE_OR_GAPPED`; `eligibleForResearch=false`; `tradingEligible=false`.
- No interpolation or gap filling was used.

## Collector error audit
- 1,129 error runs overall. 670 D1 schema errors occurred from 2026-12-23 14:21:46Z through 2026-12-24 08:29:46Z; dominant message was missing `collection_runs.contract_specs_seen` (665 rows), with 5 missing-table errors. These are historical errors, not present in the latest 20 runs, which all completed successfully.
- Other historical errors include BingX 100410 rate limiting/cooldown and invalid/stale bookTicker. Preserve endpoint cooldown; do not increase polling frequency to chase samples.

## Decision and next steps
1. Keep all manual entry decisions at `НЕ ВХОДИТЬ` until the full round-trip cost model and live entry revalidation are integrated and validated.
2. Continue the existing one-depth-snapshot-per-successful-cycle collection. Do not add aggressive polling.
3. Accumulate a materially larger, time-diverse depth sample; then build strict chronological point-in-time exit-side VWAP/slippage distributions by notional, spread and volatility, with TP/SL exit side correctly modeled (LONG exits consume bids; SHORT exits consume asks).
4. Continue strict provenance mapping and uninterrupted M1 coverage before regime/ML eligibility.
5. No production Mini App publication, Paper Engine activation, real exchange orders, FadeHost/main edits, secrets changes or PR merge.

## Safety
This work was a read-only D1 export and offline analysis. No D1 writes, Telegram sends/subscription changes, Worker deployment, Pages publication, Paper Engine activation or exchange orders were performed in this analysis step.
