# 2026-12-27 — Mini App chart closed-candle structure hardening

## Scope
Continued the chart review in draft PR #348:
https://github.com/danil0555/gold-bot/pull/348

Branch: `feature/unified-miniapp-shell-20261227`  
Validated PR HEAD: `e5f84548bc1f2f58cf6c24b728c807f3060146f8`

## Finding
The shared chart displayed the latest forming candle and also used the entire displayed candle array to confirm local swing pivots. A still-forming candle could therefore act as the third right-side confirmation candle for a pivot, making support/resistance and structure appear confirmed before the candle had closed.

## Changes
- Kept the latest forming candle visible in the chart and volume display.
- Added a separate closed-candle series for structure analysis.
- Support/resistance pivots, swing labels and descriptive structure now use only candles whose `open_time + intervalMs <= observed_at`.
- The chart fails closed if fewer than 50 closed candles remain.
- The currently forming candle is not removed from the visual price history; it simply cannot confirm a pivot or structure label.
- Updated the static security/contract assertion to require the closed-candle series.

## Regression test
The browser fixture inserts an artificial high spike in the forming candle. Without the fix, that candle could have supplied the third right-side confirmation for a local high; with the fix, the chart must report that no level is confirmed.

Exact-head validation:
- Mini App prototype validation #52127152227 — SUCCESS (Chromium + mobile WebKit, including the forming-candle pivot regression).
- Read-only API validation #52127152209 — SUCCESS.
- Static preview build #52127152225 — SUCCESS; Pages `publish` job was SKIPPED.
- No production Pages publication.

## Safety and release state
- PR #348 remains OPEN / DRAFT and unmerged.
- No Worker deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change, exchange account connection or order operation.
- No production publication. Continue the remaining screen review and then the separate GOLD trading-logic review.
