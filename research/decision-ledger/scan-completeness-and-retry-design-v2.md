# Decision Ledger v2 — scan completeness and retry semantics

**Status:** research-only design note. This document does not implement a v2 schema, production instrumentation, database migration, or deployment.  
**Related work:** PR #142 storage design; PR #143 isolated SQLite writer prototype; `research/decision-ledger/README.md` v1 contract.  
**Scope:** define how a future ledger can prove whether a market scan evaluated every item it planned, and how a caller can resolve an uncertain async-writer acknowledgement without duplicating or losing events.

## 1. Problems v1 does not solve

The v1 validator can identify a decision without a terminal outcome and a scan without `scan_finished`. It cannot prove that the set of decisions equals the work the scanner intended to perform: v1 has no immutable scan-start manifest or explicit planned-work count. A scan can therefore contain internally valid decisions and a finish event while silently omitting a symbol/strategy work item.

The async writer acknowledges a ticket only after `append_events()` returns from its SQLite commit. There is nevertheless an unavoidable acknowledgement ambiguity if the process or worker fails after COMMIT but before the ticket result reaches the caller. A retry using the same event IDs currently collides with the append-only uniqueness constraint, even if the existing payloads are byte-for-byte identical. Blindly generating new IDs instead would risk duplicate logical events.

Neither gap should be papered over by guessing missing decisions or treating every uniqueness conflict as success.

## 2. Scan manifest and work-item identity

A v2 scan begins with exactly one `scan_started` event. It contains:

- stable `scan_id`, UTC start time, producer version and code SHA;
- immutable `planned_work_items` manifest, or a content-addressed immutable manifest artifact plus its SHA-256;
- `planned_count`, which must equal the manifest length;
- the market, ordered symbol universe, strategy IDs/versions, attempt policy and relevant configuration/version hashes;
- an explicit manifest format/version.

Each work item is one planned evaluation attempt, identified by a stable `work_item_id` and containing at least market, symbol, strategy ID/version and attempt number. The same symbol evaluated by two strategies is two work items. A retry of the same logical attempt retains its work-item identity; an intentional new attempt gets a new identity and attempt number.

Do not derive the manifest later from the current exchange symbol list: the exact universe at scan start is part of the evidence. Store the complete manifest or a durable content-addressed artifact; a count or hash alone cannot tell an auditor which item is missing.

## 3. Candidate lifecycle and terminal accounting

For each manifest work item, emit one stable decision/work-item identity and exactly one terminal evaluation outcome:

- `candidate_skipped`: intentionally not evaluated, with a stable skip reason;
- `candidate_error`: API/data error or internal error, with a typed error category;
- `candidate_cancelled`: explicitly cancelled before a terminal result;
- `candidate_rejected`: evaluated by the strategy and rejected;
- `candidate_accepted`: evaluated and accepted.

A work item that reaches strategy evaluation also has exactly one `candidate_evaluated` snapshot event before its terminal outcome. A pre-evaluation skip/error/cancellation may have no feature snapshot; it must still identify the work item and carry a reason. Do not invent feature values or a fake evaluation event to satisfy a schema rule.

Accepted work items then follow the existing lifecycle reconciliation: exactly one of `candidate_not_saved` or `signal_persisted`; delivery results are allowed only after persistence. An accepted item without either persistence outcome remains lifecycle-incomplete even if the scan itself has a terminal outcome.

A scan may also record an explicit `scan_aborted` event with a reason when the process deliberately stops. A process crash normally produces no terminal scan event; the validator must report it as incomplete. Never synthesize `scan_finished` after restart.

## 4. Completeness reconciliation

The validator must recompute counts from immutable events and compare them with the start manifest and finish summary. The finish summary is a consistency assertion, not the source of truth.

Required checks:

1. Exactly one `scan_started` and at most one terminal scan event (`scan_finished` or `scan_aborted`).
2. The manifest has unique work-item IDs and its declared count matches its actual contents.
3. Every terminal work item belongs to the manifest; no unplanned symbol/strategy/attempt can be silently counted.
4. Every planned work item has exactly one terminal outcome. Missing outcomes remain `missing`, not rejected or skipped.
5. Every evaluated work item has exactly one `candidate_evaluated` snapshot; pre-evaluation terminal outcomes have none.
6. No work item has multiple terminal outcomes, conflicting identities, or events after the scan terminal event.
7. For normal completion, `planned_count = evaluated_terminal_count + skipped_count + API_error_count + internal_error_count + cancelled_count`, with accepted and rejected included in evaluated terminal outcomes. Counts must be mutually exclusive and derived from terminal work-item identities.
8. The counts in `scan_finished` match the validator's recomputed counts. A mismatch invalidates completeness.
9. An aborted scan remains aborted/incomplete for full-plan coverage, even if every work item that was started has a terminal outcome.
10. Report completeness separately from strategy quality: a complete scan can contain zero accepted signals; an incomplete scan cannot support a full-universe rejection-rate claim.

Suggested report fields: planned, evaluated, accepted, rejected, skipped, API errors, internal errors, cancelled, missing, duplicate terminal outcomes, unplanned work items, lifecycle-incomplete accepted items, scan terminal status and completeness verdict. Also report per-symbol and per-strategy coverage.

## 5. Idempotent retry and uncertain acknowledgements

Keep the ledger append-only, but make replay of an already committed event batch idempotent by identity and content:

1. Event IDs are created deterministically or durably retained by the producer before submission. A retry must reuse the exact same event IDs and payloads.
2. Within one SQLite transaction, for each event ID already present, compare the stored canonical payload hash and the indexed envelope columns with the incoming event.
3. If the event ID exists and the complete canonical payload is identical, classify it as `already_committed`; do not update or reinsert it.
4. If the event ID exists with any different payload or indexed identity, raise a typed immutable-identity conflict and roll back the entire batch.
5. Insert only genuinely absent events using plain `INSERT`; retain atomic all-or-nothing semantics for the new portion of the batch.
6. Return an explicit per-batch result: newly committed IDs, already-committed IDs and the final durable status. Do not label an uncertain ticket as failed-before-commit unless that is known.
7. On restart, the producer may replay the same immutable batch or query by its stable event IDs. Exact matches resolve the ambiguity as committed; absent IDs can be retried; mismatched IDs require operator investigation.

This is idempotent replay, not magical exactly-once delivery. If the producer loses both the event payload and its stable IDs before they are durably retained, the ledger cannot reconstruct them. The design must state that limitation.

Deterministic IDs should derive from a stable namespace and logical identity (for example scan ID + work-item ID + event type + sequence), not wall-clock retry time. If UUIDv5 or another derivation is selected, version the namespace/algorithm and test collision boundaries. Never reuse an ID for a semantically different event.

## 6. Schema and migration discipline

Do not silently extend the v1 validator or SQLite schema in place. Introduce an explicit v2 contract and validator path, with fixtures for v1 compatibility and v2 behavior. A v1 database remains v1 and is not upgraded on open. Any future migration must be a separate explicit command, operate on a verified backup/copy, preserve source hashes, and have rollback/recovery tests.

The v2 event model must specify scan-level sequence rules separately from per-work-item sequence rules. It must define event ordering, retry semantics, correction events, manifest encoding, count reconciliation, and how pre-evaluation errors differ from evaluated rejections before implementation begins.

## 7. Required deterministic failure fixtures

At minimum, test:

- a complete scan with accepted, rejected, skipped and error work items;
- a manifest item with no terminal event (incomplete, never auto-filled);
- an unplanned work item and duplicate work-item ID;
- duplicate or conflicting terminal outcomes;
- missing/duplicate `scan_started`, `scan_finished` and `scan_aborted`;
- summary counts that disagree with recomputed event counts;
- an accepted decision missing persistence/not-saved reconciliation;
- exact replay after a simulated lost acknowledgement (same IDs and payloads; no duplicate rows);
- same event ID with altered payload (hard conflict and full rollback);
- mixed batch of already-committed and new events;
- crash before COMMIT versus crash after COMMIT but before ticket acknowledgement;
- v1 fixtures remaining valid under the v1 validator and never silently reinterpreted as v2.

## 8. Safety boundary and next implementation order

This is a research-only design. It does not authorize production instrumentation, changes to `main.py`, production DB access, exchange calls, Telegram delivery, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, deployment or automated promotion.

Recommended sequence:

1. Review and approve this v2 contract as a design.
2. Implement a standalone v2 validator and fixtures; keep v1 unchanged.
3. Add idempotent replay to the isolated research writer, with transaction-level crash/acknowledgement tests.
4. Verify exact-head CI and inspect failure logs.
5. Only then prepare a separate production instrumentation proposal with explicit scan manifest capture, shadow non-interference, payload/latency/disk budgets and rollback.
6. Do not connect the writer to the bot until the user explicitly approves production instrumentation and the production DB backup/integrity prerequisites are independently verified.
