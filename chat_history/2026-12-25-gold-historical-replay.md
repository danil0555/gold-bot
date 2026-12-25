# GOLD SCALPER — historical candle replay checkpoint (2026-12-25)

## Scope and safety
Continued the existing GOLD SCALPER work in `miniapp/gold-collector/` on `research/telegram-mini-app`. Read-only public BingX historical market data and offline research only. No real orders, no Paper Engine activation, no secrets, no Telegram subscription/message changes, no D1 migration, no Worker deployment, no Pages publication, no FadeHost/main changes, and no PR merge.

## Historical data result
Workflow #51826971397 completed SUCCESS on commit `f4c282449f7713f536cb72f382a8c7c0e22cb9ab`. Artifact #17865115939 (`gold-bingx-historical-history`, 664,099-byte ZIP; SHA-256 `64f592cbb288f9e7b59d21ebba35d966c0de9cf416c00db6d083093715ff493f`) contains `history.json`.
- Contract `NCCOGOLD2USD-USDT`, display name `GOLD(XAU)-USDT`, active.
- M1: 10,080 closed candles, 7 days, 0 gaps, 11 pages.
- M5: 8,640 closed candles, 30 days, 0 gaps, 9 pages.
- M15: 8,640 closed candles, 90 days, 0 gaps, 9 pages.
- H1: 4,320 closed candles, 180 days, 0 gaps, 5 pages.
- Total 31,680 candles. Data are historical LAST_PRICE OHLCV, not historical Bid/Ask, depth, fills, or capture provenance.

## Replay implementation
Added `miniapp/gold-collector/research/replay-historical-strategies.mjs` and updated `.github/workflows/gold-historical-api-probe.yml` to run a replay after bounded serial download and upload a separate artifact.
Strategies A-H: A incumbent EMA/ATR score; B M5 trend + M1 relative volume/ATR gate; C compression-expansion; D M15 pullback/rejection; E failed-breakout proxy; F M15+H1 aligned pullback; G RSI mean reversion; H MTF trend alignment.
- Fully closed features at 5-minute decisions.
- Next M1 open is an explicitly non-executable entry proxy.
- TP 1.25 ATR14, SL 0.80 ATR14; 5/7/10/15m horizon from incumbent score.
- Same-candle TP+SL is marked ambiguous and conservatively SL-first.
- Separate overlapping candidate diagnostics and one-position filter.
- Chronological 60/20/20 splits with 15-minute embargo.
- Illustrative 10 bps round-trip fee sensitivity only; no invented slippage, no full net costs.
- Replay report records current `paper-cycle.js` SHA-256; production incumbent file is not changed.

## Preliminary local results (before CI reproduction)
| Strategy | N | Gross mean bps | PF | Mean less illustrative 10 bps |
|---|---:|---:|---:|---:|
| A | 1755 | +0.0385 | 1.031 | -9.9615 |
| B | 797 | +0.1963 | 1.164 | -9.8037 |
| C | 3 | +0.0780 | 1.081 | -9.9220 |
| D | 440 | +0.0887 | 1.067 | -9.9113 |
| E | 62 | -0.1647 | 0.908 | -10.1647 |
| F | 116 | +0.4846 | 1.362 | -9.5154 |
| G | 689 | -0.0319 | 0.969 | -10.0319 |
| H | 586 | +0.0456 | 1.034 | -9.9544 |

F train/validation gross means +0.7767/+0.4079 bps, but untouched test -0.2153 bps (23 candidates); fails robustness. No strategy clears fee sensitivity. These are exploratory OHLCV proxy diagnostics, not realized PnL or evidence of executable edge.

## Commits
- `6b717337934eeac44b3bbe98f9d7e1105009ce84` — replay runner.
- `00f1d664b64c0410d590081cd4a90d8f4e9e46ed` — workflow runs probe + replay.
- `37c992d64903233f049f6754737cec0f58442724` — methodology updated.
- Replay CI run: #51827634789, still running at time of this log.

## Next
1. Verify workflow #51827634789 completes, inspect replay artifact and compare its metrics with local run.
2. Fix any discrepancy before treating runner as reproducible.
3. Extend with explicit session/regime diagnostics and inspect the tiny Strategy C sample; do not tune thresholds against test.
4. Obtain more captured Bid/Ask/depth history and fee/funding coverage before any net-expectancy conclusion.
5. Keep Strategy A unchanged; no production promotion without robust untouched out-of-sample results and explicit user approval.
