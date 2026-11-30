# 2026-12-01 — Strategy B boundary matrix completed (PR #87)

## Verified GitHub state
- PR #87: https://github.com/danil0555/gold-bot/pull/87
- Title: Add Strategy B regime, risk geometry and no-lookahead tests.
- PR head: `49a4c3e9f511b7152b19d00c0252926345d28ca7`; exact-head Python validation run `46509486505` completed with conclusion `success`.
- All configured deterministic steps passed: Python compile, runtime safe-default import, add-on/reliability/API/scan diagnostics, signal/balance/position sizing, atomic signal/audit persistence, Strategy B quality, REST candle source, Strategy B reversal gates, WebSocket reconnect lifecycle, BCH replay offline tests and early-reversal diagnostic offline tests.
- Optional network research, external replay and 7-day backtest steps were skipped by workflow branch conditions; they are not failures and no new external research results are claimed.
- PR #87 merged by squash with exact expected head SHA; merge commit and current `main`: `fe61b2b237f2ef78cc5f92670c77bba0b1db141f`.

## Test coverage added
Only `tests/test_strategy_b_reversal_gates.py` changed (+163 lines; no deletions):
- ATR% inclusive lower/upper boundaries and just-outside rejection. The accepted-boundary fixtures isolate the ATR predicate by setting synthetic spread, taker fee and slippage assumptions to zero only within the test; production execution-cost defaults are unchanged.
- ADX minimum inclusive boundary and below-threshold rejection.
- Regime classification boundaries and precedence: impulse, exhaustion, trend and range.
- BUY/SELL stop-loss direction, TP1/TP2 ordering, stop distance and configured R multiples.
- Prefix-causality checks for EMA/RSI/ATR/ADX/MACD/volume/VWAP and prior swing/range features; mutating the current candle's high/low must not change its own prior-structure references.
- Existing Strategy B gates and formulas were tested, not modified. No production `main.py`, thresholds, risk, leverage, TP/SL policy, DB, credentials, signal generation, order execution or deployment behavior changed.

## Deployment and safety
- FadeHost was not accessed, redeployed or restarted. Last known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current `main` deployment is unverified.
- No production DB migration/recreation, secret changes or real exchange orders.
- Strategy B remains selective; no filters were loosened. Research-only early reversal diagnostic remains disconnected from Telegram/production signals.
- PR #21 remains draft/held pending separate review of DB-integrity guard and actual production DB integrity/FK evidence.

## Next tasks
1. Continue read-only audit of `scan_market()` / `background_scan()` for unfinalized active status, cancellation/error masking and stale diagnostic state; add deterministic tests before any runtime fix.
2. Continue WebSocket completeness review. Subscription acknowledgements/stream epoch prove handshake only, not complete feed delivery; REST remains authoritative for Strategy B.
3. Keep the early-reversal diagnostic research-only; only extend with longer out-of-sample windows, independent holdout, more symbols/regimes and measured costs.
4. Keep PR #21 held; do not add a fail-closed startup/DB guard until the actual FadeHost DB is inspected.
5. FadeHost redeploy remains a manual user action and requires a fresh decision; preserve env vars and persistent DB/disk configuration.
