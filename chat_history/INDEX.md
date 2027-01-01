- `chat_history/2026-12-29-gold-scalper-autonomous-checkpoint.md` — fresh BingX 100410 documentation/code review, D1 read-only audit implementation review, rechecked Actions evidence and the remaining dedicated D1 Read-token blocker.
- `chat_history/2026-12-28-gold-scalper-automation-checkpoint.md` — exact current branch-head preview artifact, Collector/Mini App CI results, fresh BingX 100410 documentation re-audit, and the remaining dedicated D1 Read-token blocker.
- `chat_history/2026-12-28-gold-scalper-d1-schema-audit-hardening.md` — report now labels all SQLite schema objects explicitly; preview succeeded on prior code head, but Collector exact-head CI remains unverified.
- `chat_history/2026-12-28-gold-scalper-d1-structural-audit.md` — extends read-only D1 comparison to schema objects and DDL, with tests for column-definition/index drift; exact-head CI not yet verified.
# GOLD SCALPER project history

- `chat_history/2026-12-25-gold-scalper-bingx-100410-classification.md` — distinguishes instant 100410 throttling from timed endpoint blocks, exact Retry-After persistence, bounded jittered retries, regression tests and pending exact-head CI.
- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — live D1 error breakdown, backward-compatible collector writes, exact-head Collector CI and BingX rate-limit follow-up.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — follow-up mocked scheduled-handler test against legacy 0001+0002 D1 schema; exact-head Actions still required for this latest test commit.

## Active implementation plan
- `planned_tasks/gold-scalper-autonomous-plan.md` — product invariants, server engine rules, historical replay backlog, CI state and deployment gates.

## Session history
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 migration preflight, durable BingX rate-limit guard, immutable holdout reports and full 22-bar M1/M5 warm-up export correction.
- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — collector data integrity, D1 paper ledger, shadow engine, read-only API, Mini App panel, timestamped contract metadata, conservative SL-first replay, stale-data execution guards, CI evidence and deployment guardrails.
- `chat_history/2026-12-23-gold-scalper-bingx-backoff.md` — official BingX 100410 cooldown research, bounded retry implementation, regression coverage and exact-head CI checkpoint.
- `chat_history/2026-12-23-gold-scalper-replay-quote-guards.md` — replay quote-integrity finding, invalid snapshot rejection, chronological development/holdout runner, CLI JSON export tests and exact-head collector CI evidence.
- `chat_history/2026-12-23-gold-scalper-holdout-warmup.md` — continuous/fresh candle warm-up, contract-metadata and OHLC/timeframe shape validation for chronological holdout reports, with regression tests and CI checkpoints.
- `chat_history/2026-12-23-gold-scalper-replay-boundary.md` — strict epoch-millisecond holdout split validation, regression tests and exact-head CI checkpoint.
- `chat_history/2026-12-23-gold-scalper-candle-availability.md` — prevents late-persisted candles, future quote observations and future contract metadata from leaking into replay/live decisions; also enforces persistence-time availability in holdout warm-up; includes regression coverage and CI checkpoints; the holdout CLI now hashes the input dataset and exact runner/report-builder/replay implementation files.
- `chat_history/2026-12-23-gold-scalper-holdout-accounting.md` — documents independent development/holdout replay balance resets, adds explicit report accounting metadata and regression coverage.
- `chat_history/2026-12-23-gold-scalper-replay-censoring.md` — also records duplicate normalized input-key rejection, replay report invariance under reversed input row ordering, and the exact-head CI correction.
- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — rejects malformed or symbol-less normalized export rows, preserves valid non-target symbols, and records exact-head CI evidence.
- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records the parallel implementation/API mismatch, read-only preview integration, bidirectional M1/M5 coverage, and persistence-time-aware candle availability.

## Latest checkpoint
- chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md — D1 schema mismatch, migration scope 0003–0005, default-off engine gate, Actions evidence and safe rollout blockers.
- planned_tasks/gold-scalper-d1-rollout-safety.md — verified remote schema state, migration scope, deployment gates and next safe validation task.

## Latest checkpoint
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 schema mismatch, migration preflight, durable BingX 100410 cooldown and deployment gates.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — D1 migration preflight and persistent rate-limit handling task.

## Latest checkpoint
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 migration preflight, durable BingX rate-limit guard and immutable historical holdout artifacts.

## Scope
All GOLD SCALPER work stays isolated on `feature/gold-scalper-module`, dedicated Worker/D1 and `miniapp/gold/**`. Do not modify the production bot, `main.py`, FadeHost runtime, production DB, Strategy A/B, live risk, private BingX account APIs or real trading.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records the read-only GOLD SCALPER Pages deployment, exact build/CI evidence, and remaining D1/ledger limitations.
- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — also records strict JSON numeric-type validation for normalized candle/quote/contract fields, optional maker-fee checks, regression tests and exact-head Collector CI.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records successful static-only Pages publication (Actions run 51428776735), exact URLs/artifact/commit, no Worker/D1 deployment, and observation-only UI limitations.

- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — follow-up: per-run reconciliation of collection_runs to quote and contract-history rows, stale/missing metadata fixtures, run interval/gap validation, and exact-head CI pending status.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — includes holdout v3 source-run/metadata reconciliation, 90-second quote continuity, persistence-time coverage, and exact Collector CI evidence.
- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — adds the protected, paginated, read-only D1 history export endpoint, local migration 0004/index checks, exact-head CI status, and the remaining CLI/D1 approval gates.

- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — extended with same-snapshot D1 source counts, collection-run/quote/contract metadata reconciliation, 50-second non-overlap guard, 90-second quote-gap gate, and token-gated paginated history export; exact-head CI still running at the recorded point.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 continuation: decision-time export/replay, exact D1 schema mismatch, migration 0003/0005 coupling, CI assertion correction, exact-head Actions and next steps.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 follow-up: paginated history export downloader, cursor/source-count reconciliation, SQL/replay fixture corrections, exact-head Collector and preview CI evidence, remaining D1/Worker gates.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 safety hardening: confirmed scheduled engine activation coupling and added exact-string opt-in gate, tests, CI checks and docs.


- GOLD SCALPER 2026-12-24: Worker paper engine now has an exact-string opt-in and a checked-in Wrangler default of `false`; see the 2026-12-24 safety-hardening section in `chat_history/2026-12-23-gold-scalper-autonomous-development.md`.


- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — final exact-head confirmation: Collector Validation, Mini App Validation and read-only Preview artifact all SUCCESS; Worker Deployment SKIPPED; full 22-bar M1/M5 warm-up export validated; actual D1 export/replay still blocked by old remote schema and unconfigured export token.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — current verified Actions, remaining data-evidence task and strict remote migration/deployment gates.

- `miniapp/gold-collector/READ_ONLY_EXPORT.md` — SELECT-only SQL procedure for exporting the currently approved remote D1 schema; now included on the feature branch for the next real-data diagnostics step.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — backward-compatible collector writes for remote D1 0001+0002 schema, user-observed error classification and Collector Validation SUCCESS.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — added mocked scheduled collection integration test against the old D1 schema; awaiting exact-head Collector Actions.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — final exact-head Collector Validation SUCCESS for legacy D1 scheduled collection test; BingX 100410 docs clarified; Mini App Validation still running at last checkpoint.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — final exact-head Collector and Mini App Validation SUCCESS; legacy D1 scheduled integration test passes; real D1 export/replay and rollout remain outstanding.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — 2026-12-24 BingX request-path inspection: five sequential public requests per scheduled collection; two klines calls share endpoint path; source has in-isolate and persisted five-minute 100410 cooldowns. No deployment/Cron changes. Actual D1 export remains the next evidence blocker.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — added verified request-path findings and the no-speculative-Cron-change gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — locked Bid/Ask snapshots are now rejected (`ask <= bid`), with regression coverage and Collector Validation SUCCESS on exact branch HEAD `4fa8b6f`; manual validation trigger added; D1/export/deployment remain gated.

- `chat_history/2026-12-25-gold-scalper-bingx-100410-classification.md` — exact-head Collector Validation SUCCESS on code/test SHA `e360c582...` (run 51828408905); distinguishes instant throttles, timed blocks and legacy timestamp handling.
- `chat_history/2026-12-25-gold-scalper-bingx-100410-classification.md` — follow-up scheduled-handler regression: instant 100410 records an error run with zero candles/quotes and does not request/persist a false quote; exact-head Collector Validation SUCCESS on `b7c91b4...` (run 51828601958).

- `chat_history/2026-12-26-gold-scalper-read-only-d1-schema-audit.md` — adds a manual-only, fixed-SELECT D1 schema inventory, zero-write verification, offline regression tests and least-privilege secret instructions; Collector Validation on exact source/test SHA `e5ba2fc...` passed (run 51989671613), preview artifact passed (51989671590), Mini App Validation remained in progress at checkpoint.
- `miniapp/gold-collector/D1_READ_ONLY_SCHEMA_AUDIT.md` — exact Cloudflare D1 Read-only token setup and manual workflow run instructions; no remote query is made until the dedicated secret is supplied.

- `chat_history/2026-12-26-gold-scalper-read-only-d1-schema-audit.md` — follow-up: Mini App live smoke had a false failure when GOLD M1 returned BingX 100410; corrected the GOLD-specific degraded-upstream handling in CI at `6616de5...`; run 51989892744 pending at checkpoint.

- `chat_history/2026-12-27-gold-scalper-d1-inventory-comparison.md` — read-only D1 schema audit now compares table inventory with local migrations 0001–0005 using offline SQLite, fingerprints migration files, reports missing/extra tables and clearly disclaims column/constraint equivalence; exact-head CI pending.


- `chat_history/2026-12-28-gold-scalper-d1-schema-audit-followup.md` — corrected stale D1 audit interpretation text; exact-commit Collector Validation run `52183565563` SUCCESS on `588a603c...`, preview artifact `52183565551` SUCCESS, guarded Worker deployment `52183565616` SKIPPED; Mini App prototype validation `52183565567` was still in progress at last check.

- `chat_history/2026-12-30-gold-scalper-autonomous-checkpoint.md` — fresh BingX 100410 semantics review, exact workflow evidence, and D1 Read-only audit blocker.

- `chat_history/2026-12-31-gold-scalper-export-hardening.md` — authenticated history export redirect hardening, max-page bound validation, regression tests and exact-head CI status.

- `chat_history/2027-01-01-gold-scalper-autonomous-checkpoint.md` — fresh BingX 100410 review, exact-head Collector/Mini App CI success, guarded deployment skipped, and D1 Read-only export blocker.
