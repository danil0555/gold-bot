## 2026-11-30 — Strategy B gate-boundary tests

### Completed
- PR #76 merged: https://github.com/danil0555/gold-bot/pull/76
- Merge SHA: `5403a29202a8592a906ecc6b0ec9d7f65a701760`.
- Added deterministic tests for 5m RSI 50/72 inclusive boundaries, out-of-range RSI rejection, strict MACD, BUY-side BOS and downside sweep, missing structure, VWAP, volume floor, net-RR rejection and raw-score rejection branch.
- First CI attempt caught an incorrect fixture: an upside sweep was used for BUY. The fixture was corrected to model a downside sweep (low below range_low, close back above); the next exact-head run passed.

### Validation
- Exact-head GitHub Actions run #46411526644 passed on `1281e8ea2b4f963137afb293a938cfbc1c4c068f`.
- Compile, runtime safe-default import and all deterministic test groups passed.

### Audit finding
- The minimum score after current required direction, structure and VWAP checks is 9.5; the production raw-score threshold is 7.0. Therefore the raw-score threshold is non-binding in the current flow. A test-only threshold of 10.1 exercised the rejection branch; production behavior was not changed.

### Safety and deployment
- Tests only; no Strategy B production logic, thresholds, risk, leverage, TP/SL, DB, credentials, order execution or deployment changed.
- No FadeHost deployment/restart and no live orders. Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`.

### Next
- Add corresponding SHORT-side boundary tests and live quote revalidation coverage, then address the optional C/D/E post-pass cancellation regression. Preserve existing production behavior.
