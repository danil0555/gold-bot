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
