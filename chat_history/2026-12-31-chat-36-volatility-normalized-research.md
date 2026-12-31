# 2026-12-31 — чат №36: volatility-normalized event outcomes

## Starting state
- PR #359 remains Draft/open/unmerged, head `b22b6b8b2e63eabfa08bae361fd009f68623c3a6`.
- Exact-head targeted Multi-asset research workflow #52957567888 SUCCESS.
- Exact-head Python validation #52957567966 SUCCESS (35 successful steps; no failed/cancelled steps).
- The corrected forward MFE/MAE window in PR #359 includes the first post-signal M1 bar and uses exactly five bars.

## New research code
- Created branch `research/volatility-normalized-event-labels-20261231`.
- Draft PR #360: https://github.com/danil0555/gold-bot/pull/360
- Head SHA `8a6dd3cc5baa7d4490006c9e028ad11463ecd1a9`; base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Adds `candidateVolatilityNormalizedOutcomes()` in `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs`.
- Outcome window: first five full M1 candles after event detection.
- Volatility normalization: median true range over 20 bars strictly before the trigger candle. Trigger candle excluded to avoid contaminating the scale with the event impulse. Baseline is past-only.
- Outputs separately LONG/SHORT and by family: favorable excursion, adverse excursion, signed close return, all in ATR-proxy units; reports threshold rates at 1 ATR.
- Fixed 10 bps diagnostic screen remains unchanged so old-vs-new research can be compared.
- Deterministic tests added for 2 ATR favorable / 1 ATR adverse outcome, threshold rates and invalid options.
- This is not a strategy, not an entry filter, not integrated into Worker/Mini App/Telegram. No D1, deployment or orders.
- PR #360 was Draft/open and mergeable at last inspection. Its research and Python workflows were queued; no CI result yet. Do not claim tests passed until exact SHA jobs complete.

## Macro / cross-asset research next data requirements
- Reviewed official FRED API docs. FRED supports programmatic retrieval of economic series observations, including DGS10 daily Treasury yields; API key required for series observations. Sources:
  - https://fred.stlouisfed.org/docs/api/fred/
  - https://fred.stlouisfed.org/docs/api/fred/series_observations.html
  - https://www.federalreserve.gov/data/ddp-fred-user-guide.htm
- Daily Treasury yield data is not minute-resolution. Do not interpolate daily DGS10 into intraday features or claim it predicts 5m moves. Use it as daily regime context only unless a legitimate timestamped intraday source is found.
- Next suitable no-secret sources: scheduled official BLS/Fed event timestamps; public exchange market data. For dollar/yield intraday reactions, locate a timestamped public feed with clear coverage/licensing before coding.
- Event study currently shows strong association at scheduled release windows, not a causal or pre-event trading edge. Continue to separate predictors known before the event from explanatory variables observed after the move.

## Current safety boundaries
- PR #359 and #360 not merged.
- PR #355 Mini App and #356 TimesFM remain separate and unmerged.
- No Cloudflare/D1/Worker/Pages, Telegram, FadeHost, active signal/strategy, account, risk or exchange-order changes.
