# Strategy B EMA20 extension boundary — 2026-11-30

## PR #85

- PR: https://github.com/danil0555/gold-bot/pull/85
- Branch: `test/strategy-b-extension-boundary`
- Head SHA: `896a08a04f90f2bcbc186dc740030248118e70ce`
- Exact-head CI run: `46480043411` — success.
- Merge SHA / current main at merge: `f1d780d7ca0c05652b4ecb60a68c249f03adc88c`.
- Changed only `tests/test_strategy_b_reversal_gates.py`.

## Test added

- Pins existing strict extension rule: exactly `MAX_EXTENSION_ATR` passes the extension gate.
- A value just above the limit is rejected with the existing extension/exhaustion rejection reason.
- Confirms the equality case proceeds to the subsequent trend-alignment checks rather than being rejected by the extension gate.

## Safety and scope

- No production code, Strategy B formulas/thresholds, risk, leverage, SL/TP, database, credentials, signal generation, order execution or deployment behavior changed.
- No FadeHost deployment/restart, production DB access/migration, or live order placement.
- Latest known FadeHost SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current main is not confirmed deployed.

## Next tasks

- Complete explicit Strategy B regime/ATR/ADX boundary tests.
- Add SL/TP geometry assertions and closed-candle/no-lookahead invariants.
- Continue read-only review of scan lifecycle and the held draft PR #21 only after checking its stale base and duplicate atomicity changes; do not merge its fail-closed DB guard without separate evidence and review.
