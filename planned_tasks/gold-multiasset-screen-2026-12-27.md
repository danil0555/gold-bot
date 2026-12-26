# Multi-asset GOLD SCALPER research screen — 2026-12-27

## Objective
Evaluate whether the existing frozen GOLD opportunity-discovery detector transfers to liquid BingX USDT-M perpetuals before changing the user-facing Mini App. Keep this isolated from the FadeHost bot and production GOLD Worker.

## Fixed universe
- GOLD control: NCCOGOLD2USD-USDT
- BTC-USDT and ETH-USDT as crypto controls
- SOL-USDT, XRP-USDT, DOGE-USDT, SUI-USDT, AVAX-USDT as candidates

The exact public contract list is checked before download. Missing/unlisted symbols are reported, never substituted.

## Phase 1 — implemented on research branch
- 30 days of closed M1 LAST_PRICE candles, sequentially downloaded with 600 ms pacing and explicit 100410 cooldown handling.
- Reuse frozen gold-m1-movement-events-v2 thresholds; no per-symbol tuning.
- Validate OHLCV, deduplicate timestamps, split at every missing minute.
- Measure independent +10 bps / 5m directional episodes; LONG/SHORT separately; classify early / same-minute ambiguous / late / missed.
- Measure event count per observed hour, family mix, candidate MFE10 and MAE5 diagnostics.
- Save summary JSON and compressed candle bundle as a GitHub Actions artifact.
- Synthetic tests are wired into the existing GOLD collector validation workflow.
- Research workflow is manual-only and false-by-default.

## Phase 2 — after exact-head tests
1. Inspect test results and fix any failures.
2. Run the bounded 30-day public-data screen from Actions UI (manual workflow, explicit checkbox).
3. Review data completeness, listed symbols, gaps, candidate burden, LONG/SHORT coverage and excursion distributions.
4. Reject any coin whose data is incomplete or whose opportunity rate is explained by poor liquidity / high costs.
5. For only the best 2–3 candidates, expand to 90–180 days and add cost sensitivity. Do not select by volatility alone.

## Phase 3 — before any Mini App runtime integration
- Keep the discovery feed separate from trade permission.
- Verify point-in-time Bid/Ask, spread, depth, taker fees and funding coverage for shortlisted instruments.
- Use executable-side entry/exit estimates (LONG Ask/Bid; SHORT Bid/Ask), with conservative slippage and stale quote guards.
- Preserve one active virtual trade across the whole virtual deposit; opposite-side and cross-symbol forecasts remain observation-only while occupied.
- Show forecasts and discovery events separately from actionable alerts.
- Keep Telegram alert subscription and Paper Engine state unchanged until the user separately approves any changes.

## Non-goals
No changes to main.py/main, FadeHost, Strategy A/B, production Worker/Cron, D1 schema/data, Pages publication, Telegram delivery settings, secrets, Paper Engine activation, account APIs or real orders. No claim of profit or guaranteed income.
