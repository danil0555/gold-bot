# Decision Ledger v2 writer and storage contract

**Status:** research-only design proposal. No writer implementation, production instrumentation, production database access, strategy changes, or deployment is included.

## 1. Decision

Implement a separately versioned v2 writer and SQLite sidecar. Do not extend the v1 writer in place and do not silently migrate or reinterpret v1 databases.

- Keep `scripts/decision_ledger_writer.py` and its v1 schema/validator/export behavior unchanged.
- Add a dedicated v2 writer module that imports `validate_events_v2` from `scripts/decision_ledger_validate_v2.py`.
- Use a new sidecar file and `PRAGMA user_version=2`; reject an existing v1 database before changing its journal mode or writing anything.
- Make JSONL export explicitly v2 and validate the complete exported event stream with the v2 validator.
- Keep the async adapter out of scope until the synchronous v2 writer is interoperable and tested. A future async adapter must wrap the v2 writer, not the v1 writer.

This avoids accidental v1/v2 mixing and keeps the existing research writer usable for its original contract.

## 2. v2 event contract and identity

The validator's current envelope fields remain mandatory:

`event_id`, `schema_version=2`, `scan_id`, `event_type`, `event_time_utc`, `producer_version`, `producer_code_sha`, `sequence`.

- `event_id` is globally unique within one ledger export/database.
- `scan_id` identifies one scanner cycle.
- `scan_started` is the first event for its scan and contains `manifest_version`, `planned_count`, and the complete `planned_work_items` array.
- Each manifest item has `work_item_id`, `market`, `symbol`, `strategy_id`, `strategy_version`, and positive `attempt`.
- Work-item events carry `work_item_id` and one stable `decision_id`. Scan lifecycle events do not carry `decision_id`.
- Scan-level `sequence` and per-work-item `sequence` are separate ordered namespaces. They must each increase strictly in file order. Do not impose one global monotonic sequence across all events.
- Candidate snapshots preserve decision-time feature values, units, calculation versions, source timestamps, closed input-candle timestamps and source IDs/hashes. Null features require explicit missing reasons. No look-ahead is permitted.

The current v2 validator's embedded manifest is the only supported form. External/content-addressed manifests are deferred; producer authenticity and honest capture are not proven by a manifest hash alone.

## 3. Critical validator change required before writer implementation

The current v2 validator rejects an accepted work item that has not yet emitted `candidate_not_saved` or `signal_persisted`, even when the scan is still open. That is incompatible with incremental event capture: acceptance is known before the production persistence result is known.

Required semantics:

1. **Open scan:** missing work-item terminal outcomes and accepted persistence reconciliation are reported as pending/incomplete, not hard validation errors. The validator must still reject malformed events, duplicate IDs, unplanned work items, conflicting decisions, invalid sequence order, invalid snapshots and impossible lifecycle order.
2. **Finished scan:** every manifest item must have exactly one terminal outcome; all accepted work items must have exactly one persistence reconciliation; `signal_delivery_result` is allowed only after `signal_persisted`; recomputed counts must match `scan_finished`; no missing work item is allowed.
3. **Aborted scan:** preserve observed outcomes, allow unobserved work items and unfinished accepted lifecycle to remain explicitly incomplete, require a non-empty abort reason, and never label the scan complete.
4. **No repair:** the validator never fabricates missing outcomes, lifecycle events, counts or timestamps.

Without this distinction, a writer cannot safely append a valid accepted event and later append its persistence result in a separate transaction. Do not work around this by buffering all decisions in memory until scan completion: process termination would erase the exact failure evidence the ledger is meant to preserve.

## 4. SQLite v2 storage requirements

Use a fresh v2 schema with explicit columns for the fields needed to enforce constraints, plus canonical payload JSON and SHA-256:

- immutable metadata row with schema version, creation time, writer version and contract identifier;
- event table with global primary-key `event_id`, `scan_id`, nullable `work_item_id`, nullable `decision_id`, event type, sequence, UTC event time, producer metadata, canonical JSON, payload hash and insertion time;
- unique work-item sequence constraint on `(scan_id, work_item_id, sequence)` for work-item events;
- unique scan sequence constraint on `(scan_id, sequence)` for scan lifecycle events;
- append-only UPDATE/DELETE triggers and strict verification of the full schema object set and normalized DDL on open.

SQLite `user_version` must be 2. Existing non-empty files with another version, unknown objects, malformed schema or failed `quick_check` must be rejected without schema mutation. Enable foreign keys and recursive triggers, WAL and FULL synchronous durability only after read-only preflight of an existing file.

## 5. Append algorithm and recovery

For each append request:

1. Deep-copy caller input and reject non-JSON values, NaN/Infinity, malformed envelopes and invalid UTC timestamps.
2. Begin `IMMEDIATE` transaction.
3. Load committed events for affected scan IDs and construct the prospective event stream.
4. Validate the prospective stream with the v2 validator using the open/finished/aborted semantics above.
5. For each event ID already present, allow exact canonical-payload replay as a no-op; reject same ID with different canonical payload as a hard conflict.
6. Insert only new events, verify stored hashes and sequence constraints, then commit atomically.
7. Return durable acknowledgment only after commit. On any failure, rollback the entire batch.

Do not trust caller-supplied counts; the finish summary must be recomputed from event history and checked by the validator. A crash before commit leaves no partial batch. A crash after commit but before acknowledgment is recovered by exact replay of the same event IDs and payloads.

## 6. Export contract

- Export all events in deterministic insertion order (or a documented stable ordering that preserves per-scan/per-work-item file order).
- Validate the entire prospective export with v2 before publication.
- Write to a temporary file in the destination directory, flush and fsync it, publish with no-clobber semantics, then fsync the directory where supported.
- Never replace an existing artifact. A failed export must clean up its temporary file and leave any existing destination byte-for-byte unchanged.
- Include a manifest/report with schema version, row count, file SHA-256, source database identity and export timestamp. The report is provenance metadata, not proof of producer authenticity.

## 7. Required test matrix

### Contract and incremental lifecycle
- valid open scan with partial manifest outcomes;
- accepted event committed in one transaction, followed by persistence reconciliation in a later transaction;
- accepted + persisted + delivery ordering;
- accepted + not-saved with no delivery;
- finish rejected while any planned item or accepted lifecycle remains pending;
- abort retains pending/missing items but is never complete;
- no event may follow finish/abort;
- scan-level and per-work-item sequence spaces remain independent and strictly ordered.

### Storage, replay and corruption
- fresh v2 initialization and exact DDL verification;
- v1 database refused without mutation; unknown schema objects refused;
- quick_check failure, wrong user_version and altered/missing/extra trigger/index/table tests;
- concurrent connections racing the same event ID and same sequence;
- exact replay idempotency; event-ID payload conflict rejection;
- atomic multi-event rollback on validation/SQL failure;
- WAL/FULL settings, busy/locked handling and worker shutdown behavior.

### Export and cross-module interoperability
- writer -> JSONL export -> `validate_events_v2` round trip;
- multiple scans in one export and globally duplicate event ID rejection;
- interrupted/open and aborted scan exports remain valid but incomplete;
- complete scan export passes and count reconciliation is exact;
- no-clobber, fsync, partial-write and cleanup failure tests;
- v1 export remains readable only by v1 validator; v2 export is accepted only by v2 validator.

## 8. Promotion gates

This is research-only until all of the following pass:

- exact-head CI for validator and writer together;
- independent code review of schema, transaction boundaries, replay, concurrency and export publication;
- deterministic proof that incomplete scans remain incomplete rather than being silently completed;
- round-trip interoperability tests across all lifecycle categories;
- offline shadow adapter proves no effect on Strategy B candidate selection, persistence, delivery, latency or exchange calls;
- explicit user approval before any production instrumentation proposal.

No strategy edge, profitability, fill quality or live trading safety is implied by ledger correctness.
