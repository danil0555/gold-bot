# Decision Ledger v2 validator prototype

**Status:** research-only draft implementation. This is an offline structural validator, not a production collector, writer, or trading system component.

## Scope

`scripts/decision_ledger_validate_v2.py` validates the v2 scan-start manifest and reconciles every planned work item with one explicit terminal outcome. It keeps v1 untouched and rejects v1 events rather than silently reinterpreting them.

The validator checks:

- exactly one `scan_started` per scan and at most one terminal scan event;
- a complete embedded manifest with unique work-item IDs and a matching `planned_count`;
- every work-item event belongs to the immutable manifest;
- one stable `decision_id` per work item, not shared across work items;
- one terminal outcome per planned work item;
- exactly one feature snapshot for accepted/rejected evaluations and no snapshot for pre-evaluation skip/error/cancel;
- explicit error category and skip/cancel/reject reason codes;
- accepted-candidate reconciliation to exactly one `candidate_not_saved` or `signal_persisted`;
- delivery only after persistence;
- recomputed finish counts, missing work items, aborted scans and sequence ordering;
- feature/candle timestamp no-lookahead checks.

## Important boundaries

- A missing work item remains missing; the validator never fabricates a rejection, skip, snapshot or finish event.
- A scan is complete only when it has `scan_finished`, no missing planned work items and no accepted lifecycle gaps. `scan_aborted` is never classified as complete.
- Completeness is not strategy quality, statistical independence, execution evidence or profitability.
- The prototype currently supports the full embedded manifest form. A content-addressed external manifest artifact and cryptographic verification of that artifact are not implemented.
- The validator does not prove that the manifest was honestly captured at scan start or that the event producer is authentic.
- This PR does not connect to `main.py`, the production DB, BingX, Telegram, FadeHost or any order endpoint.

## Test coverage

Fixtures cover complete and incomplete scans, unplanned and duplicate work items, conflicting terminal outcomes, summary count mismatches, missing accepted persistence, delivery without persistence, abort semantics, look-ahead timestamps, v1/v2 separation, event ordering and decision identity conflicts.

## Next review items

Before any use beyond offline fixtures, review manifest canonicalization/hashing, multi-scan exports, correction-event policy, event ordering semantics and integration with the existing v1 snapshot contract. Production instrumentation remains a separate proposal requiring explicit approval.
