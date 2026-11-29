# Strategy B logic and production reliability audit

**Audit date:** 2026-11-30  
**Source baseline:** `main` at `1a7d652d1bd0de30d47998603ce809ebba0e314c`  
**Scope:** read-only code review. No production code or strategy changes were made.

## Findings and proposed work

- [ ] Add deterministic Strategy B unit tests. Current test directory has no dedicated Strategy B test module. Cover multi-timeframe direction, regime/ATR/ADX/extension filters, BOS and sweep, VWAP, volume, raw score, SL/TP, gross/net RR, quality threshold, and live quote revalidation.
- [ ] Resolve the quality-score mismatch: `build_signal_b()` awards +3 points for `vol_ratio >= 1.5`, while Strategy B live enrichment recomputes quality without that bonus. Centralize the calculation and test score stability from candidate creation through quote validation.
- [ ] Verify WebSocket 1m completeness. Current analysis can replace REST 1m candles with trade-built WS candles based on recency and minute continuity. Those checks do not prove no trade messages were missed, especially around reconnects. Test gaps, reconnects, late trades and partial minutes. Keep REST authoritative until the WS path is proven complete.
- [ ] Add cancellation regression coverage for cancellation during the optional C/D/E post-pass; keep add-ons disabled by default.
- [ ] Add `tests/test_signal_audit_atomicity.py` to `.github/workflows/python-validation.yml`; current workflow does not invoke it.
- [ ] Rework stale draft PR #21 into a DB-integrity-only PR. The atomic signal/audit changes already landed in PR #53. PR #21's workflow references nonexistent `tests/test_db_atomicity.py` while the test file is named `tests/test_signal_audit_atomicity.py`. Its source DB guard must be reviewed and tested separately; inspect production DB integrity/FK state before any fail-closed startup change.

## Production verification limitation

The latest FadeHost deployed SHA known from prior verified user evidence is `f07741335840ff4b22499eec4c5201290adf663b`. GitHub `main` and Actions CI do not prove which commit is running on FadeHost. Current live logs and deployed SHA require a fresh non-secret FadeHost Console screenshot/log from the user.

## Safety boundary

Do not change Strategy B filters, thresholds, ranking, risk 10%, leverage 5x, TP1 1.8R, TP2 3R, production DB, credentials, real-order behavior, or FadeHost deployment as part of this audit. Any code proposal must pass exact-head CI and remain separate from deployment approval.
