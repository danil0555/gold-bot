# 2026-12-27 — Historical archive recovery and point-in-time context replay gate

## Scope and safety
This is an offline research continuation using already-created GitHub Actions artifacts. No new market collection was started. No exchange account/API, order, Worker, D1, Telegram, Paper Engine, FadeHost, Strategy A/B, or production Pages operation was performed. Multi-asset forward capture remains stopped.

## Recovered immutable source artifacts
- Multi-asset 90-day M1 archive: GitHub Actions artifact #17942160057, workflow run #52022756293, branch `research/gold-multiasset-opportunity-screen-clean-20261227`, created 2026-12-26 23:21 UTC. ZIP contains `candles.json.gz` (8,364,736 bytes) and `summary.json` (13,161 bytes). The candle payload is keyed by symbol and contains 129,600 closed M1 rows for each of SUI-USDT, DOGE-USDT, SOL-USDT and ETH-USDT; the archive summary reports 89 complete UTC days and no gaps in each series.
- GOLD 360-day M1 LAST_PRICE archive: artifact #17868128907, run #51836199617, branch `research/gold-opportunity-discovery-20261225`, created 2026-12-25 19:38 UTC. ZIP contains `history.json` (58,676,590 bytes) and `summary.json`. It contains 487,734 valid closed candles, 51 gaps / 30,666 missing minute intervals, 50 continuous segments, and LAST_PRICE OHLCV only.
- Forward capture session-01 artifact #17941899542, run #52023269484, created 2026-12-26 23:44 UTC. Contains a 30-minute trade/book/depth tape and summary for SOL, SUI and ETH. This is a small microstructure smoke sample, not a long-horizon or strong-move sample; it is not used as a substitute for missing historical order-book data.

Artifacts were downloaded and their ZIP contents and JSON schemas inspected in the analysis container. These source artifacts are immutable; no changes were made to them.

## Event/context timestamp contract
- Shared detector v2 emits each event with `barOpenTime` equal to the event candle's open and `detectedAt = barOpenTime + 60,000`, i.e. at the close of that M1 candle.
- `interpretM1PriceAction` accepts the same timestamp when `decisionAt >= latestCandle.open_time + 60,000`. Therefore the event candle can be included as the latest fully closed candle; no subsequent candle is required for the point-in-time context.
- Detector v2 uses only bars strictly before the event bar for its baselines. Context uses the event bar plus prior history for current pressure/structure and past-only ranges/volume baselines. The minimum context history is 32 bars versus the detector's 21-bar minimum, so the first 11 bars of each continuous segment are ineligible for context; segments must not be joined across gaps.
- Forward five-candle MFE/MAE may be attached only as an outcome diagnostic after the context snapshot has been frozen. It must never enter context features, event detection, or any decision-time calculation.

## Implementation review findings
- The recovered archive formats differ: multi-asset candles use `open_time`; the GOLD archive uses `openTime`. Any replay loader must normalize both explicitly and validate strict one-minute continuity within each segment.
- GOLD's 51 gaps must be split into separate segments; no feature window or forward label may bridge them.
- The current context model is a descriptive heuristic (efficiency-ratio regime, channel location, swing hints, range expansion/compression, short momentum, candle shape and relative-volume availability). It does not establish causation, participant intent, or predictive edge.
- Existing historical excursion labels are overlapping LAST_PRICE MFE/MAE diagnostics. Intrabar order is unknown; they are not executable fills, net returns, win rates, or portfolio PnL.

## Replay execution status
- Archive recovery and schema inspection succeeded.
- A first straightforward Python implementation of the complete event/context replay exceeded the available analysis execution window. This is a compute/runtime limitation, not a missing-data result. No partial numerical replay output is being reported as a valid result.
- The next implementation should be an optimized Node.js replay using the exact shared `detectMovementCandidates` and `interpretM1PriceAction` modules, with per-segment sliding windows and deterministic output. It should emit counts and feature distributions by asset/family/side/regime, event-time context coverage, forward MFE/MAE only as separate labels, and chronological first-70% / last-30% stability summaries without threshold tuning.
- The four-asset 90-day archive is a useful cross-asset descriptive sample, but the last-30% is not an untouched holdout because these histories have already been inspected in prior research. GOLD's full 360-day archive is likewise retrospective. Do not describe either as prospective validation.

## Current code / PR state
- PR #349 remains OPEN and DRAFT, base `research/telegram-mini-app`; latest verified head at this checkpoint: `d59e8954ddb0eef5122b37174ab860d369635e70`.
- `movement-context.mjs` and `test-movement-context.mjs` are present at that head. Prior exact-head collector, API and browser validation was successful; this archive-recovery note does not claim a new code validation run.
- No merge, production publication, Worker deployment, D1 migration/write, Telegram activation, Paper Engine activation, exchange connection or order operation.

