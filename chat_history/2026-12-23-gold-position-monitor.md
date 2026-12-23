# GOLD SCALPER — live position monitoring design and implementation checkpoint

Date: 2026-12-23

## User clarification
The user wants more than a stream of entry signals. While manually trading a signal, the app should continuously show market changes, whether the original setup remains valid, whether risk is increasing, and whether an early exit should be reviewed. It should also keep looking for future opportunities without opening a second active position or silently reversing the current one. The UI should remain simple and usable on a phone.

## Decisions
- Add a dedicated advisory-only position monitor.
- Monitor states: POSITION_OK, CAUTION, EXIT_REVIEW, DATA_STALE, NEAR_STOP, EXECUTION_RISK, STOP_LEVEL_TOUCHED, TARGET_LEVEL_TOUCHED and OPPOSITE_SETUP_WATCH.
- Long exit valuation uses bid; short exit valuation uses ask.
- A stop/target level touch is not reported as a confirmed fill.
- Stale quote blocks directional monitoring.
- Structural invalidation requires two distinct closed 1m candles; repeated polling of the same candle cannot increase the confirmation count.
- An opposite setup is a separate watch item and cannot close/replace the current position.
- No automatic close, reversal, stop movement, leverage increase, averaging down, private account API or order placement.
- Risk-at-stop includes an estimated round-trip taker fee but explicitly excludes slippage, funding, gaps, liquidation, latency and actual fills.
- Existing one-active-position rule remains authoritative.

## Implementation
- New branch feature/gold-position-monitor from merge SHA b3dd2f8d499ef3b2d4d3bd41398a7d91c973f53c (PR #285 merged).
- Added miniapp/gold/position-monitor.js and miniapp/gold/position-monitor.test.mjs.
- Pure advisory engine is merged in `research/telegram-mini-app` at `7335141e81ea07219661cbac620e05ba1c4268ce`.
- PR #287 merged into `research/telegram-mini-app` at `e5ff3ffea65de9eaa83e59b19ff7a40adf0338a8`. It adds a local-only manual position form, one-position persistence, live Bid/Ask valuation, estimated PnL/risk, explicit user-confirmed close and local closure journal. UI branch: `feature/gold-position-monitor-ui`.
- The monitor now fetches its own 1m candles independently of the chart timeframe, evaluates only the penultimate (closed) candle, rejects candles older than 2 minutes after their expected close, and enters DATA_STALE if closed-candle data is missing/stale. Quote freshness remains independently enforced.
- Exact-head PR head `79e4c0a6cfad514d2eb9c616b523f7db7798d522`: Mini App prototype validation run #51323534929 passed (Chromium, mobile WebKit, syntax, static asset/API contract/security checks); read-only API validation #51323534951 passed. A second prototype run #51323527743 also passed including live read-only proxy smoke. `getPositionSnapshot()` supplies the configured paper deposit to the monitor risk calculation; the UI's optional `getDeposit` fallback is unused but harmless.
- Monitor UI remains foreground-only and does not connect to a BingX account or submit orders.
- Default spread/ATR/cooldown parameters are provisional and must be calibrated against observed GOLD quote data before production use.

## Current work
- PR #285 merged at `b3dd2f8d499ef3b2d4d3bd41398a7d91c973f53c` after exact-head Mini App validation #51317481144 and read-only API validation #51317481177 passed.
- PR #286 advisory monitor engine merged at `7335141e81ea07219661cbac620e05ba1c4268ce`.
- PR #287 UI merged at `e5ff3ffea65de9eaa83e59b19ff7a40adf0338a8` after exact-head validation #51323534929 and #51323534951 passed. Second prototype run #51323527743 also passed with live proxy smoke.
- Full PR diff reviewed: 11 files, 187 additions, 13 deletions. The monitor receives the current virtual deposit through `getPositionSnapshot()`; no deposit-default bug found.
- No Pages publish or production trading changes.

## Next
1. Perform a separate review of the merged mobile UI and test manual LONG/SHORT flows on the actual iPhone after a separately approved Pages publication.
2. Build validated independent 1m/5m/10m candidate evaluators using historical GOLD bid/ask data, realistic fees/spread/slippage, walk-forward and untouched holdout; do not promote the existing heuristic to an actionable signal.
3. Resolve durable server-side scanning/persistence without requiring the user to revisit Cloudflare dashboard; current monitor/forecasting remains foreground-only and localStorage-based.
4. Calibrate provisional spread/ATR/cooldown and fee assumptions against captured GOLD data before any production integration.