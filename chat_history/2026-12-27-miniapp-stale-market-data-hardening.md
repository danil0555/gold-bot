# 2026-12-27 — Mini App stale market-data handling

## Scope
Continued the shared Mini App review in draft PR #348:
https://github.com/danil0555/gold-bot/pull/348

Branch: `feature/unified-miniapp-shell-20261227`  
Validated HEAD: `d36ffbad8ebdcbf4715e90a09907df76b4bd03a5`

## Findings and fixes

### Order book
- Public depth snapshots now require a valid `observed_at` timestamp, no more than 10 seconds old and no more than 5 seconds in the future.
- A stale/invalid snapshot is rejected before rendering.
- On failure, bids/asks, best prices, spread, midpoint, totals, imbalance percentages/meters, history and timestamp labels are cleared. The panel explicitly reports that the snapshot is unavailable/stale.
- On market switch, the previous market's depth history and all derived values are cleared before requesting the new market. Old-market rows cannot be displayed as the new market's order book.
- A browser fixture delays the next depth response during a market switch and verifies the previous market's history/timestamp are cleared. Another fixture injects a 20-second-old snapshot and verifies all stale depth values are removed.

### Overview ticker
- Ticker responses now require a valid `observed_at` no more than 30 seconds old and no more than 5 seconds in the future.
- A stale/invalid ticker response immediately marks the quote stale, clears the live price display and updates the quality indicator without waiting for the periodic timer.
- Browser fixture injects a 60-second-old ticker and verifies the overview does not show the old price as current, then verifies recovery on the next fresh response.

### Other regression coverage retained
- Forming chart candle remains visible but cannot confirm swing pivots/support/resistance.
- Active/history signal feed ignores stale responses and handles delayed requests.
- GOLD and crypto semantics remain separate; no trading endpoints are called.

## Exact-head validation
- Mini App prototype validation #52129536617 — SUCCESS (Chromium + mobile WebKit; multi-market, chart, stale depth/ticker, market-switch, signals and safety checks).
- Read-only API validation #52129536722 — SUCCESS.
- Static preview build #52129536619 — SUCCESS; production Pages publish was SKIPPED.
- The prototype workflow's live-proxy smoke step is skipped on pull_request events; do not treat it as a live proxy check.

## Release and safety state
- PR #348 remains OPEN / DRAFT and unmerged.
- No production Pages publication, Worker deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change, exchange account connection or order operation.
