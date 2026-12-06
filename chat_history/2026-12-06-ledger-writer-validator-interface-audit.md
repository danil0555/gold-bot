# Decision Ledger writer/validator interface audit — 2026-12-06

## Exact-head documentation validation
- PR #141 head before this update: `2bd9ec9610c3e9887269e78fb943467716c6bb39`.
- Exact-head pull_request CI #1205 (run `47672791670`) passed. The syntax job completed compilation, dependency installation, safe runtime import/default checks, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/sizing tests, atomic signal/audit persistence tests, Strategy B quality/REST/reversal tests, WebSocket reconnect tests, historicalTrades probe unit tests, BCH replay offline tests and early-reversal diagnostic offline tests. Optional live/research jobs were skipped.
- PR #141 remains Draft/open. It targets production main, currently `3f5c599319b72bfce5c8c758a52d47ccaab59742`; docs branch is one commit behind main and 75 commits ahead of merge base. GitHub reports mergeable, but keep Draft until refreshed/retested against current main and the complete 11-file documentation diff is reviewed.

## Cross-prototype interface finding
The two independently passing research prototypes are not yet interoperable:

- PR #143 writer is schema v1. Its `EVENT_TYPES` includes `scan_finished` but excludes `scan_started`. Its JSONL export invokes the v1 validator `scripts.decision_ledger_validate.validate_file`.
- PR #144 completeness validator is schema v2. It requires `scan_started` carrying an immutable `planned_work_items` manifest, followed by one explicit terminal outcome for every planned work item, plus reconciled counts and accepted-candidate persistence/delivery lifecycle.

As a result, PR #143's current writer cannot create/export the complete v2 scan ledger that PR #144 validates. Passing each PR's CI independently does not prove interoperability.

## Recommended research-only correction
1. Freeze a single versioned event contract shared by writer and validator; use the v2 manifest/completeness semantics for the full scan ledger.
2. Add writer support for `scan_started`, its manifest, and v2 per-work-item terminal events.
3. Route export through the matching v2 validator, not v1.
4. Add cross-module round-trip tests: multi-scan export, exact replay, interrupted and aborted scans, missing work-item reconciliation, accepted persistence lifecycle, and delivery only after persistence.
5. Keep production Strategy B, `main.py`, database, risk/leverage and add-on settings untouched. Production instrumentation requires a separate explicit approval and a DB backup/atomicity/rollback review.

## CI and evidence boundary
PR #143 exact-head CI #1180 (run `47630928770`) passed deterministic tests, EVAA helpers, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest. Optional futures, microstructure and walk-forward stages were skipped. This is code/pipeline validation, not futures Strategy B profitability evidence.

No production code, runtime, database, schema, risk, leverage, strategy, exchange behavior or FadeHost deployment changed during this audit.


## Follow-up verification — 2026-12-06
- PR #141 exact-head CI #1207 (run `47682229238`) completed successfully on `2f689b9cbe71956d774f543f4f4128051b732af6`; all required syntax, dependency, safe-default and deterministic regression steps passed. Optional live/research stages were skipped.
- Current GitHub `main` remains `3f5c599319b72bfce5c8c758a52d47ccaab59742`, also confirmed in the latest FadeHost runtime archive. No new production commit or redeploy is required.
- Deeper interface audit: PR #143 writer v1 not only omits `scan_started`/`scan_aborted`; its envelope validation requires `decision_id` except for `scan_finished`, its append-time structural validation imports the v1 validator, and its export path calls v1 `validate_file`. PR #144 v2 requires schema_version 2, a first `scan_started` with a work manifest, scan-level sequence, explicit per-item terminal outcomes, and v2 accepted/persistence/delivery reconciliation. The async writer is coupled to the same v1 writer. Adding one event type alone would be insufficient.
- Keep PRs #143/#144 Draft. Next implementation should be an explicitly versioned v2 writer/storage/export path and cross-module tests, with v1 compatibility/migration handled deliberately. Do not integrate into `main.py` or the production DB.


## Follow-up — v2 writer/storage contract design
- Opened Draft PR #146: https://github.com/danil0555/gold-bot/pull/146. Design is in `research/decision-ledger/v2-writer-storage-contract.md`, based on PR #144 validator head `ea521043110e160af61033977c11e046569aee11`.
- Decision: preserve v1 writer; implement a separately versioned v2 sidecar/writer/export. Do not silently migrate or reinterpret v1 DBs. Defer async adapter until sync v2 interoperability is proven.
- New critical validator issue: currently an accepted candidate lacking persistence reconciliation is an error even in an open scan. This prevents incremental append (acceptance occurs before actual save result). Required change: treat it as pending in open scans; enforce exactly one reconciliation at finish; preserve incomplete lifecycle on abort. Do not buffer all events until scan end.
- Design includes separate sequence scopes, atomic transactions, exact replay/conflict semantics, append-only DDL verification, WAL/FULL durability, no-clobber fsync export, and comprehensive writer-validator round-trip tests.
- PR #146 exact-head CI #1210 (run #47691737341) started; compile passed, dependencies were installing at last poll. Not yet green.
- No production or deployment changes.


## Clean PR separation and CI checkpoint — 2026-12-06
- Closed initial PR #146 unmerged: its branch inherited PR #144 validator implementation commits, so it was not design-only. No code was merged.
- Recreated the design on a clean branch from research base `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`. Draft PR #147 has exactly one file and one commit `aeb1b16187bd1011fe4773352e34aa3cc0f78ee2`: `research/decision-ledger/v2-writer-storage-contract.md`. PR #147 mergeability resolved true. No CI run was returned for its exact commit at checkpoint, so no CI pass is claimed.
- PR #141 latest docs head `29283c31c0f40d49d88a03b2587c6d8d376bc4a5` passed exact-head CI #1211 (run `47691795781`): all required compile/dependency/safe-default and deterministic/offline tests passed; optional online/research stages skipped.
- PR #141 remains Draft; mergeability is true, but do not merge until branch/base relationship and full docs diff are reviewed. Main and FadeHost remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No production changes or redeploy.


## Incremental lifecycle validator fix — 2026-12-06
- Draft PR #148: https://github.com/danil0555/gold-bot/pull/148. It is a dependent PR targeting PR #144's validator branch; current diff is only 2 commits / 2 files (validator and tests).
- In open/aborted scans, accepted work items without persistence reconciliation remain pending/incomplete instead of invalid; duplicate/multiple reconciliation remains invalid. Finished scans still require exactly one persistence reconciliation. Tests cover open accepted-pending, open missing work item, and finished-scan strictness.
- Exact-head CI #1215 (run #47696063323) in progress; compilation passed, dependency installation was in progress at last poll. No test pass claimed.
- PR #147 remains independent design-only proposal. No writer implementation or production instrumentation. Main/FadeHost unchanged at `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
