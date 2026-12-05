# Decision Ledger writer and storage design — research-only proposal

**Status:** proposal only; no runtime writer, production instrumentation, schema migration or deployment is implemented by this document.  
**Baseline:** research branch `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`.  
**Related contract:** `research/decision-ledger/README.md`.  
**Purpose:** specify a minimal, testable storage component and the exact boundary between a future shadow writer and production Strategy B.

## 1. Decision: prototype a sidecar SQLite journal, not JSONL append

For a research-only writer prototype, use a separate SQLite sidecar database. Do not connect it to the production bot database and do not add production tables.

Reasons:
- SQLite provides transactional batches, unique constraints, serialized writers and crash recovery without inventing line-level append locking.
- Append-only behavior can be enforced with `BEFORE UPDATE` and `BEFORE DELETE` triggers on the event table.
- A JSONL export can be generated from committed rows and passed to the existing `decision_ledger_validate.py` validator.
- The sidecar makes the absence of cross-database atomicity explicit. It does **not** solve atomicity between a production signal commit and a sidecar journal commit.

Prototype durability settings should be `journal_mode=WAL`, `synchronous=FULL`, a bounded busy timeout and explicit transaction boundaries. The prototype must refuse an unknown schema version and must never silently recreate an existing database.

## 2. Minimal storage model

### `ledger_meta`
- `key TEXT PRIMARY KEY`
- `value TEXT NOT NULL`

Store schema version, producer identity and creation metadata. Schema version changes require an explicit migration function and fixture tests; no implicit upgrade at open.

### `ledger_events`
- `event_id TEXT PRIMARY KEY`
- `scan_id TEXT NOT NULL`
- `decision_id TEXT NULL` (null only for scan-level events)
- `sequence INTEGER NOT NULL CHECK(sequence >= 0)`
- `event_type TEXT NOT NULL`
- `event_time_utc TEXT NOT NULL`
- `producer_version TEXT NOT NULL`
- `producer_code_sha TEXT NOT NULL`
- `payload_json TEXT NOT NULL`
- `payload_sha256 TEXT NOT NULL`
- `inserted_at_utc TEXT NOT NULL`

Indexes:
- `(scan_id, event_time_utc)`
- `(decision_id, sequence)`
- `(event_type, event_time_utc)`

Use a partial unique index on `(decision_id, sequence)` where `decision_id IS NOT NULL`. For scan-level events (`decision_id IS NULL`), use a separate partial unique index on `(scan_id, event_type, sequence)`; this prevents duplicate scan lifecycle events at the same sequence while allowing distinct scan-level event types. Event timestamps are audit metadata; explicit sequence numbers define lifecycle order. The writer validates that each decision's sequence starts at zero or the contract-defined first value and strictly increases without reuse; it also validates scan-level sequence uniqueness before insert.

### Append-only enforcement
Create triggers that abort every `UPDATE` or `DELETE` on `ledger_events`. Set `PRAGMA recursive_triggers=ON` on every connection before any write, and verify the setting at connection initialization. This matters because SQLite's delete triggers for rows removed by `INSERT OR REPLACE` fire only when recursive triggers are enabled. The writer must use plain `INSERT` (never `REPLACE`, `INSERT OR REPLACE`, or conflict-update clauses) and treat every uniqueness conflict as a typed append failure. Corrections are new events linked to the original `event_id`, with a correction reason and source provenance. The writer must not expose update/delete APIs.

A database administrator can still drop triggers or replace the file; therefore this is application-level immutability, not cryptographic proof against a privileged operator. Preserve periodic file hashes and immutable exported artifacts for external audit.

## 3. Writer API and transaction semantics

The writer accepts already-computed event envelopes. It does not call BingX, calculate indicators, choose sides, set thresholds or infer missing values.

Proposed interface:
- `open_ledger(path, expected_schema_version=1)`
- `append_events(events)` — validate the whole batch, then insert it in one `BEGIN IMMEDIATE` transaction.
- `export_jsonl(output_path)` — create a new file atomically without overwriting an existing path.
- `verify_integrity()` — run SQLite integrity/FK checks and verify stored payload hashes.
- `close()` — close cleanly; caller records flush/close failures.

Batch behavior:
1. Validate required envelope fields, event type, timezone-aware UTC timestamps, finite JSON values, identity and sequence constraints before opening the write transaction.
2. Canonically serialize payloads with sorted keys, compact separators and `allow_nan=False`; compute SHA-256 over the exact stored UTF-8 bytes.
3. Insert all records in one transaction. If any record fails, roll back the entire batch.
4. Reject duplicate `event_id` values, even if payloads appear identical. Do not silently turn a repeated event into an update or a no-op.
5. Commit before acknowledging success to the caller.
6. On disk-full, I/O, lock-timeout or integrity failure, return a typed failure and preserve the original error. Never report the scan as ledger-complete.

### Atomic export protocol
1. Resolve the destination and create a uniquely named temporary file in the same directory using exclusive creation.
2. Stream canonical JSONL records, flush and `fsync` the temporary file, then run the existing structural validator against that completed temporary artifact.
3. Publish without clobbering: use an atomic same-filesystem no-overwrite operation (for example, hard-link temp to destination and fail if destination exists), then remove the temporary name.
4. `fsync` the containing directory where supported; record a typed durability warning if the platform cannot provide it.
5. On any failure before publication, remove only the temporary file created by this invocation. Never truncate, replace or delete a pre-existing destination.
6. Reject output paths that alias the ledger database, its WAL/SHM files, or any source artifact.

The writer does not promise exactly-once capture across process crashes. A process can crash after a production decision but before the sidecar event is committed. That gap must be reported as incomplete and reconciled; it must not be reconstructed from later candles or logs.

## 4. Snapshot contract and producer boundary

The `candidate_evaluated` payload must be captured at the decision point, not rebuilt later:
- exact symbol, market, side if known, strategy ID/version, parameter hash and code SHA;
- scan/decision IDs, attempt, UTC decision time and monotonic sequence;
- exact closed candle identities/timestamps used across 1m/5m/15m/1h/4h;
- raw and transformed features, units, calculation versions and source timestamps;
- explicit null values with stable missing-reason codes;
- all thresholds/config values actually applied;
- bid/ask/mid/spread and their source timestamps if fetched;
- candidate entry/stop/target/RR and fee/slippage/funding assumptions, each tagged as observed, configured or unavailable;
- stable machine-readable outcome/rejection reason codes plus original human-readable reason.

The current production path exposes a narrow wrapper boundary:
- `scan_market()` loops over symbols, calls `analyze_market_symbol()`, then persists accepted signals through `save_signal()`.
- `analyze_market_symbol()` sets only a small `diagnostics` map (stage/reason) and returns either a final signal or `None`.
- `build_signal_b()` is where indicator/structure calculations and most rejection gates occur. A wrapper around `scan_market()` cannot recover exact decision-time feature values for rejected candidates because the builder currently returns only a signal or `None`.
- `B_ACCEPT` is logged only after `save_signal()` returns a signal ID; `B_NOT_SAVED` is logged when the candidate passed analysis but duplicate/cooldown persistence guards return no ID. These are lifecycle outcomes, not a complete decision snapshot.

Therefore a future complete writer needs a narrowly scoped capture object/callback at the builder decision boundary, plus explicit stable reason codes. It must not recompute the features after `build_signal_b()` returns. This requires a separate production instrumentation proposal and approval.

## 5. Shadow-mode failure policy

Any future shadow integration must be behaviorally inert:
- no extra exchange requests, order endpoints, Telegram sends or changes to signal eligibility;
- no mutation of Strategy B features, thresholds, score, RR, entry, stop, target, risk or leverage;
- writer failure must not change whether a signal is accepted, persisted or delivered;
- incomplete/failed writes increment explicit counters and make the relevant scan incomplete;
- bounded buffering must expose queue depth, oldest-event age, write latency, dropped-event count and shutdown-drain status;
- scan latency impact must be measured against the frozen baseline before promotion.

A sidecar commit and production signal commit cannot be atomic. Reconciliation must use exact persisted `signal_id` and explicit `decision_id` mapping. Never join on symbol/time/side alone. Report orphaned sidecar events and persisted signals without ledger links.

## 6. Outcome labels remain separate

Do not update decision-time rows with future outcomes. Store labels as separate append-only records with:
- source event/decision ID;
- label schema and horizon version;
- source candle/capture fingerprint and exact candle IDs;
- computed timestamp, actual elapsed seconds and validity reason;
- LONG/SHORT directional return, MAE/MFE and same-candle TP/SL ambiguity;
- explicit invalidation on gaps or incomplete future windows.

Hypothetical markouts must remain separate from verified fills, fees, funding cashflows and realized PnL.

## 7. Required test plan before any production integration

### Writer unit tests
- fresh database creation; refuse unknown schema and malformed existing files;
- append one event and an ordered multi-event batch;
- transaction rollback when the final record in a batch is invalid;
- duplicate event ID and duplicate decision sequence rejection;
- append-only UPDATE/DELETE trigger enforcement;
- `INSERT OR REPLACE` cannot replace an existing event when recursive triggers are enabled; the plain writer API rejects all conflict/replace modes;
- connection initialization verifies `PRAGMA recursive_triggers=ON`;
- scan-level partial unique index rejects duplicate lifecycle event type/sequence within a scan;
- export uses a same-directory temporary file, fsync and atomic no-overwrite publication;
- export failure cleans only its own temporary file and never changes an existing destination;
- export rejects aliases to DB/WAL/SHM/source paths;
- canonical payload hashing and tamper detection;
- invalid timezone, NaN/Infinity, bool-as-integer and null-without-reason rejection;
- export to JSONL and successful round-trip through the existing validator;
- refuse output overwrite and input/output path aliasing.

### Reliability tests
- concurrent writers and bounded lock timeout;
- simulated disk-full/I/O failure;
- process interruption before commit and after commit;
- WAL recovery and integrity check after restart;
- partial export failure must not replace an existing artifact;
- schema-version mismatch must fail closed.

### Shadow non-interference tests (only after approval)
- same candidate decisions and reason codes with writer enabled/disabled;
- identical persisted signal IDs and Telegram delivery intents;
- no additional exchange calls;
- bounded p50/p95/p99 scan-latency impact;
- writer failure does not alter Strategy B decisions;
- reconciliation catches deliberately dropped or duplicated sidecar events.

## 8. Explicit gates and non-goals

This proposal does not authorize or implement:
- any edit to production `main.py` or production database;
- sidecar deployment to FadeHost;
- a production schema migration;
- automatic strategy learning, threshold/weight changes or model promotion;
- C/D/E activation, private exchange endpoints or order execution;
- changes to risk, leverage, entry, SL/TP or signal delivery.

Before production instrumentation: obtain explicit approval for the specific hook points and failure policy; verify a fresh production DB backup with `integrity_check` and `foreign_key_check`; review storage growth, retention, privacy, rollback and restart behavior; then deploy only after exact-head CI and shadow non-interference evidence.


## 9. Bounded async writer queue — proposed v2 contract

The first writer prototype is intentionally synchronous. Do not wrap its current SQLite connection in arbitrary `asyncio.to_thread` calls: SQLite connections are thread-affine by default, and a generic executor may run successive calls on different threads. If a non-blocking producer interface is later required, use one queue consumer and one dedicated single-thread executor. Open, append, integrity-check and close the SQLite connection only on that executor thread.

### 9.1 Queue and acknowledgment semantics

- The current standalone prototype chooses `queue.Queue(maxsize=N)` plus one dedicated worker thread. This is simpler than an asyncio consumer plus executor and makes SQLite thread affinity explicit: the worker opens, uses and closes the connection on that same thread. Async callers await the returned concurrent-future ticket through `asyncio.wrap_future` under `asyncio.shield`. An `asyncio.Queue` plus a dedicated single-thread executor is also valid, but do not pass one SQLite connection through arbitrary `asyncio.to_thread` workers.
- The queue is in-memory and is **not** a durable buffer. Bound both request count and payload bytes: max waiting queue items, max events per batch, max serialized bytes per batch and max total outstanding bytes (including the in-flight request). Queue capacity alone does not bound memory if a batch can be arbitrarily large.
- Each queued item is an immutable snapshot of the event batch plus a request/ticket ID and an acknowledgment future. Deep-copy and canonicalize at enqueue time so caller mutation cannot change queued evidence.
- One consumer processes items FIFO and calls `append_events(batch)` on its owning worker thread. Acknowledgment is resolved only after SQLite `COMMIT` succeeds; enqueue success is not a durability acknowledgment.
- Do not use a blocking `put()` in the strategy scan path. The observer uses `put_nowait()`; a full queue or outstanding-byte budget returns a typed `LedgerQueueFull` result. Never silently discard, overwrite, coalesce, or reorder a batch.
- The producer records the failure in per-scan instrumentation state and increments attempted-but-not-enqueued counters. A queue-full event must never be treated as a strategy rejection or change the candidate's trading outcome.
- A submitted batch that has not received a durable acknowledgment has an unknown outcome after cancellation/process loss. Retain its ticket while the process is alive so the caller can await/reconcile it. Do not blindly retry with new event IDs. A restart reconciliation must distinguish committed IDs from unacknowledged IDs using the immutable event IDs and an export/integrity check.
- Worker exceptions are delivered to the corresponding ticket and surfaced in health counters. A failed worker is not silently restarted while pending items are lost; the writer transitions to failed/closed and rejects new submissions until an explicit restart/reopen procedure completes.

### 9.2 Scan completeness: explicit loss accounting

A bounded in-memory queue cannot guarantee complete capture under overload or process crash. The event contract therefore needs a versioned scan lifecycle extension before this queue can be used:

1. Add a durable `scan_started` scan-level event before any candidate is evaluated. If this initial commit fails, mark the scan as uninstrumented; do not claim a complete ledger for it.
2. Record expected/planned symbols and the producer build/config fingerprint in that start event.
3. Keep counters in memory for attempted, enqueued, committed, queue-full, append-failed, cancelled, API-error, internal-error, early-cap-not-scanned and completed candidate events. Counters are telemetry, not inferred candidate outcomes.
4. At scan end, stop accepting candidate events, drain all accepted queue items and await their durable acknowledgments. Then append exactly one `scan_finished` event with the full counters, a completeness flag and explicit reason codes.
5. If any candidate event was not enqueued or any append failed, `scan_finished` must say `ledger_complete=false`; it must not be labelled complete just because the queue drained.
6. If the process crashes before `scan_finished`, the durable `scan_started` remains without a finish event and the validator classifies the scan as incomplete. If the start event was never committed, external scan logs are needed to identify the missing scan; no internal queue can solve a crash before its first durable write.

Add `scan_started` and a typed gap/overload event (or an equivalent structured loss summary in `scan_finished`) through an explicit schema/contract version change. Update the validator to verify: one start and at most one finish per scan; finish counters reconcile with durable candidate-event counts; no candidate event follows finish; and `ledger_complete=true` is rejected if any drop, append failure, cancellation, unscanned symbol or unresolved ticket exists. A structurally valid but incomplete scan remains exportable for diagnosis, but is never eligible for strategy training or performance metrics.

### 9.3 Shutdown, cancellation and restart

- Graceful shutdown: stop accepting submissions; drain the queue; wait for all durable acknowledgments; write/acknowledge final scan events; run integrity check; close SQLite on the executor thread; then shut down the executor. A shutdown timeout is an explicit incomplete/failed status, not a successful flush.
- Cancellation of a producer coroutine must not cancel an already-enqueued database write. The ticket remains queryable until resolved. If the caller cannot await the ticket, the scan is marked incomplete.
- Worker crash or SQLite error: fail outstanding tickets, stop accepting new events, preserve the original exception, and expose queue depth/oldest age/pending count. Reopen only through an explicit recovery path that runs quick/integrity checks and reconciles event IDs.
- Process kill: queued in-memory items may be lost. Durable committed rows survive according to SQLite WAL/FULL guarantees; unacknowledged queued items do not. On restart, every durable `scan_started` without `scan_finished` is incomplete. Never synthesize missing candidate snapshots from logs or later market data.
- Do not claim exactly-once capture. The realistic contract is durable acknowledgment for committed batches, explicit incomplete scans for all known loss, and reconciliation of unknown outcomes by immutable event IDs.

### 9.4 Backpressure and non-interference decision

There is an unavoidable trade-off between lossless capture and zero impact on strategy timing. Blocking the market scan until the writer catches up can delay later symbols, alter scan completion order, or cause stale-signal/TTL effects. Silently dropping events preserves latency but destroys completeness. Therefore the first shadow prototype must prefer **non-blocking fail-open for trading plus explicit ledger incompleteness**:

- Queue-full and writer failures never block or alter Strategy B decisions, signal persistence or delivery.
- No dropped event is represented as a rejected candidate.
- The scan is marked incomplete, excluded from all training/evaluation datasets, and accompanied by counters when finalization remains possible.
- Measure queue depth, oldest queued age, enqueue-to-commit latency, append batch size, queue-full rate, append failures, shutdown drain time and scan latency delta (p50/p95/p99).
- If overload is frequent, increase capacity or reduce event volume only after evidence; do not switch to blocking backpressure without a new non-interference review.

This is a research-only design. It does not authorize a queue implementation, production hook, production database write, deployment or any change to Strategy B.
