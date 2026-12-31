# 2026-12-31 — чат №37: corrected volatility-normalized multi-asset outcomes

## CI and code corrections
- PR #360: https://github.com/danil0555/gold-bot/pull/360; Draft/open/unmerged.
- Latest head at this checkpoint: `f130a68e29e7ad3f8632f0a94a86e49661f3257f`; base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- PR #360 is stacked on PR #359's forward-window correction branch but targets main; do not merge #360 ahead of #359. Diff against main currently changes only the two research files.
- Initial research workflow #52959569402 failed because the test file contained a literal escaped newline. Python validation #52959569214 passed. Fixed the test and a second literal escaped newline in the research module; deterministic research tests then passed in #52960071049.
- A deeper time-index audit found the previous MFE/MAE correction still mapped `detectedAt` (the trigger candle close) to the trigger candle itself. Corrected both outcome evaluators to map the timestamp to the next candle's `open_time`, so the window is exactly the first five complete M1 candles after signal availability. Tightened the ATR-history guard to require all 20 prior true-range observations. Tests now deliberately put extreme values in the trigger candle and sixth post-signal candle, ensuring both are excluded, while the fifth post-signal candle is included.
- The corrected timestamp fixture was aligned to the trigger candle close. The exact-head multi-asset research test workflow #52960601423 passed on SHA `f130a68e29e7ad3f8632f0a94a86e49661f3257f`. Python validation #52960601417 was still in progress at the last poll; do not call it passed until its exact-head conclusion is SUCCESS.

## 90-day archive and reproducibility
- Downloaded existing artifact #18318026137; ZIP SHA-256 verified as `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`, matching the previously recorded archive hash. No new public market-data download was started.
- Archive metadata: 15 instruments, 90 days, 2026-10-02 08:34 UTC to 2026-12-31 08:34 UTC (end exclusive), Last Price M1 OHLCV.
- Twelve symbols have 129,600 continuous M1 rows. XRP, BNB and LINK each have 128,160 rows and one exact 1,440-minute gap. The evaluator processes continuous segments separately and does not bridge gaps.
- Reimplemented the frozen v2 detector in a local deterministic replay and matched raw event counts and all family totals against the archived summary for all 15/15 instruments. Normalized outcome calculation uses the corrected first-post-signal window, 20-bar past-only median true-range proxy (not Wilder ATR), and 1 ATR thresholds.

## Corrected normalized outcomes
Each side is evaluated independently. MFE is the best favorable excursion during the next five complete M1 bars; MAE is the worst adverse excursion during those same bars. Rates can overlap: a candidate may reach both +1 ATR favorable and -1 ATR adverse during the window. These are candidate markouts, not fills or wins.

| Instrument | LONG n | LONG MFE ≥1 ATR | LONG MAE ≥1 ATR | LONG median signed close (ATR) | SHORT n | SHORT MFE ≥1 ATR | SHORT MAE ≥1 ATR | SHORT median signed close (ATR) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| GOLD | 16,367 | 61.9% | 60.8% | 0.000 | 15,835 | 61.5% | 60.8% | 0.000 |
| BTC | 16,619 | 57.9% | 60.6% | -0.140 | 17,745 | 57.8% | 60.4% | -0.093 |
| ETH | 15,075 | 56.8% | 60.1% | -0.185 | 15,785 | 55.9% | 59.9% | -0.098 |
| SOL | 16,362 | 56.7% | 59.4% | -0.120 | 17,040 | 55.8% | 59.3% | -0.048 |
| XRP | 15,984 | 55.7% | 60.3% | -0.182 | 16,536 | 55.4% | 59.6% | -0.125 |
| DOGE | 14,667 | 55.4% | 60.6% | -0.182 | 14,724 | 55.6% | 60.7% | -0.133 |
| SUI | 15,197 | 56.1% | 59.1% | -0.143 | 15,750 | 55.7% | 58.6% | 0.000 |
| AVAX | 15,544 | 56.6% | 60.0% | -0.143 | 15,997 | 56.4% | 58.5% | 0.000 |
| ADA | 8,760 | 46.6% | 66.2% | -0.182 | 8,840 | 45.8% | 66.4% | -0.222 |
| BCH | 19,408 | 58.0% | 60.7% | -0.138 | 19,563 | 57.5% | 58.6% | -0.045 |
| BNB | 21,768 | 60.0% | 60.9% | -0.083 | 21,932 | 59.6% | 60.7% | -0.039 |
| DOT | 16,945 | 57.4% | 59.7% | -0.167 | 17,445 | 56.1% | 58.8% | 0.000 |
| LINK | 16,525 | 56.5% | 59.5% | -0.143 | 16,775 | 56.4% | 58.6% | 0.000 |
| LTC | 15,230 | 56.1% | 60.1% | 0.000 | 15,352 | 55.5% | 60.1% | 0.000 |
| TRX | 22,419 | 66.5% | 66.0% | 0.000 | 21,850 | 64.3% | 65.9% | 0.000 |

### First 60 days vs last 30 days
- GOLD LONG favorable-at-1-ATR fell 62.9% → 59.9%; adverse-at-1-ATR 61.1% → 60.4%; median signed close remained 0.000 ATR. GOLD SHORT favorable 62.6% → 59.4%; adverse 61.1% → 60.4%; median signed close remained 0.000 ATR.
- BTC LONG favorable 58.7% → 56.0%, adverse stayed 60.6%, median signed close -0.139 → -0.143 ATR. BTC SHORT favorable 58.9% → 54.8%, adverse 60.5% → 60.0%, median signed close -0.053 → -0.166 ATR.
- BNB LONG favorable 60.6% → 58.4%, adverse stayed 60.9%, median signed close -0.058 → -0.133 ATR. BNB SHORT favorable 60.7% → 56.8%, adverse 60.9% → 60.2%, median signed close 0.000 → -0.130 ATR.
- No stable positive directional close result emerged; favorable excursions are frequently accompanied by comparable or higher adverse excursions.

### GOLD event families
- IMPULSE_EXPANSION: 12,276 candidates; 67.3% reached +1 ATR favorable, 63.3% reached 1 ATR adverse; median signed close +0.025 ATR.
- RANGE_BREAKOUT: 11,453; favorable 60.3%, adverse 61.5%; median signed close -0.024 ATR.
- FAILED_BREAKOUT_REVERSAL: 6,595; favorable 56.8%, adverse 58.0%; median signed close -0.024 ATR.
- PRE_BREAKOUT_COMPRESSION: 1,878; favorable 50.7%, adverse 50.9%; median signed close 0.000 ATR.
- Impulse expansion is the strongest descriptive family, but its adverse rate remains high and its median signed close is close to zero. This is not a validated entry edge.

## Interpretation and boundaries
- The detector generates many overlapping candidates (roughly 8–20 raw events/hour depending on instrument); raw candidate frequency is not independent setup frequency.
- No instrument demonstrates a convincing positive directional edge from these five-bar normalized outcomes. GOLD's medians are zero; BTC/BNB and most other assets are negative or zero. ADA is notably weak; TRX's high favorable rate is matched by a similarly high adverse rate.
- No bid/ask, order book, trade-level execution, spread, fees, funding, slippage, latency, market impact or fill reconstruction is present. No win-rate, expectancy, net PnL or profitability claim is justified.
- Keep the volatility-normalized evaluator research-only. Do not change strategy, signal filters, Mini App, Worker, D1, Telegram, Pages, FadeHost or exchange behavior. Do not merge PR #359/#360 without explicit user approval.
- Next: verify Python validation #52960601417 on exact SHA; then review PR stacking/CI and archive the corrected outcome report. No new data collection is needed for this 90-day replay.
