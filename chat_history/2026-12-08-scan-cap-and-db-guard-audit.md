# Production scan-cap and database-backup guard audit

**Date:** 2026-12-08  
**Audited production baseline:** `main` SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`  
**Scope:** read-only source review; no runtime changes.

## Finding 1 — fixed-order scan truncation can bias which symbols get considered

In `scan_market()`, production iterates the configured `SYMBOLS` list in a fixed order. With add-ons disabled (the current production default), after the third successfully persisted Strategy B signal, the loop breaks because `MAX_SIGNALS_PER_CYCLE == 3`.

Consequences:
- Later symbols in the 14-symbol universe are not analyzed during that cycle once the first three signals are persisted.
- The system therefore does not compare all qualifying candidates before selecting the cycle's three signals.
- Earlier symbols in the fixed list can receive more opportunities to be considered than later symbols.
- The three accepted signals are not necessarily the three highest-quality candidates across the full universe.

This is a candidate-selection / coverage issue, not proof that existing signals are bad. The early break also limits REST calls, cycle duration and rate-limit pressure; removing it blindly could worsen reliability on the constrained runtime.

**Recommended next step (research-only):**
1. Use timestamped scan logs and historical replay to quantify how often the cap is reached and which symbols are skipped.
2. Build an offline candidate-ranking experiment comparing current first-three behavior with full-universe ranking under identical Strategy B rules.
3. Measure additional API requests, elapsed time, rate-limit errors and memory before considering a runtime change.
4. Only if full-universe analysis is operationally safe, compare selection quality using the frozen B rules; do not alter any signal gate or threshold.

No production code change is authorized or recommended from this source review alone.

## Finding 2 — source DB integrity failure is logged but not fail-closed

In `backup_and_verify_db()`, a non-`ok` source `PRAGMA integrity_check` result is logged as a warning, after which backup creation continues. The source database is not checked with `PRAGMA foreign_key_check` before backup. The backup copy itself is checked with `integrity_check`.

This means the startup migration guard does not currently enforce a clean source database before allowing initialization to proceed. It is not evidence that the deployed database is corrupt.

**Recommended next step:**
1. Add isolated helper tests for source integrity failure, foreign-key violations, SQLite read errors and clean databases.
2. Keep any stricter gate separate until a fresh copy of the actual FadeHost DB has been backed up and checked with both PRAGMAs.
3. Confirm exact deployed schema, restore procedure and behavior on old DB fixtures before any production change.
4. Do not make startup fail-closed without confirming the real DB passes; otherwise a harmless pre-existing FK issue could prevent the bot from starting.

## Already checked — CI coverage

The current production `.github/workflows/python-validation.yml` already runs `tests/test_signal_audit_atomicity.py`, Strategy B quality/REST/reversal tests, WebSocket reconnect tests and Strategy B replay tests. Do not duplicate this coverage claim or add the atomicity test a second time.

## Safety boundary

No change to Strategy B formulas, entry filters, risk, leverage, SL/TP, signal delivery, DB schema/data, exchange calls, real-order settings or FadeHost deployment. Real orders remain disabled and C/D/E remain disabled by default.
