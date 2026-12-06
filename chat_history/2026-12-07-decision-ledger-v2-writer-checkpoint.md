# 2026-12-07 — Decision Ledger v2 synchronous writer checkpoint

## Implementation

Draft PR #149: https://github.com/danil0555/gold-bot/pull/149

Branch `research/decision-ledger-v2-sqlite-writer`, based on PR #148's branch. Adds `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`; the existing v1 writer is unchanged.

The writer uses a new SQLite sidecar with `user_version=2`, schema/DDL preflight before changing journal mode, append-only triggers, canonical JSON/SHA-256, atomic `BEGIN IMMEDIATE` batches, exact committed replay, hard event-ID conflicts, validation of the complete prospective history for affected scans, and validated JSONL plus a companion provenance manifest published without clobbering existing files.

## Validation

- CI #1220 run 47704391192 passed on previous head `fd5cd4ef17a947f352be0a22dcef125da18813fe`: compile, safe-default import, 181 deterministic strategy/research tests, 5 EVAA helper tests.
- Current head after two additional tests: `e1e4c6c94c4e099d28e1110eb933a866c193133f`.
- CI #1222 run 47704518896 was still in progress when this checkpoint was written. It must complete successfully before claiming exact-head validation.
- Added extra coverage for strict-schema reopen and pre-created empty-file initialization.

## Coverage and limitations

Tests cover incremental accepted-to-persisted lifecycle, writer/export/validator round-trip, v1 refusal without file mutation, unknown schema object refusal, append-only triggers, exact replay/conflict, atomic rollback, independent scan/work-item sequence spaces, cross-scan event ID uniqueness, no-clobber export, aborted incomplete scan export, schema reopen and empty-file initialization.

The embedded manifest is not producer-authenticated. SQLite WAL durability depends on filesystem fsync guarantees. This is ledger infrastructure correctness, not trading edge or profitability.

## Dependency and production boundary

PR #149 is Draft and stacked on PR #148, which depends on PR #144. Required order: #144 -> #148 -> rebase/retest #149. No merge out of order.

No production `main.py`, DB/schema, strategy, risk/leverage/SL/TP, exchange behavior, Telegram/BingX calls or FadeHost deployment changed. Production and FadeHost remain at `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.
