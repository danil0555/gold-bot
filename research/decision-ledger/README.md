# Decision Ledger — research-only contract

Status: design specification; not implemented in the production bot.
Updated: 2026-12-03.
Scope: BingX USDT-M Futures research. This document defines the minimum trustworthy record needed to evaluate accepted and rejected candidates without hindsight. It does not authorize production instrumentation, schema migration, deployment, or live trading changes.

## 1. Why this is needed

The current production source is pinned for this audit at `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3`.

Observed behavior in that source:

- `scan_market()` writes per-symbol `B_REJECT`, `B_ACCEPT`, `B_NOT_SAVED`, skip, API-error, and internal-error messages to runtime logs.
- The rejection log contains only scan number, symbol, stage, and a human-readable reason. The accepted log contains side, quality score, and net RR.
- `save_signal()` persists accepted, non-cancelled signals; duplicate `setup_key` and cooldown checks can return without a saved signal.
- The existing `trader_skills_scan_log_ledger.py` is a useful read-only journal adapter, but explicitly cannot recover full feature vectors, complete candidate coverage, or fills from these logs.
- The existing signal markout adapter covers persisted signals only. It is not a labeler for all rejected candidates and its reference entry is hypothetical.
- The production `market_candles` table is pruned and is not a durable point-in-time feature archive.

Therefore, the current bot does **not** have a complete immutable decision ledger and cannot reliably learn from every accepted/rejected decision. Do not infer missing feature values or reconstruct them from later candles.

## 2. Non-negotiable invariants

1. **Append-only source records.** Never update or delete a decision-time record. Corrections are new, linked events with explicit reason and provenance.
2. **Point-in-time only.** Persist the exact input candle IDs/open times and feature values available at decision time. Never recompute historical features from a later, revised or gap-filled dataset and call them decision-time features.
3. **Accepted and rejected coverage.** Record every candidate evaluation, including rejection, duplicate/cooldown suppression, unavailable data, API/internal errors and cancellation. Distinguish “not evaluated” from “evaluated and rejected.”
4. **No fabricated completeness.** If the process crashes, logs are truncated, or an evaluation event is missing, mark the scan/candidate as incomplete. Do not synthesize a rejection or an accepted decision.
5. **Strategy isolation.** Record strategy ID/version and code SHA for each evaluation. Strategy B is the frozen production control; C/D/E and experimental candidates remain research-only unless separately approved.
6. **Research does not execute.** Ledger writers and outcome labelers are read-only with respect to exchange order endpoints. No order placement or modification.
7. **Separate decision quality from execution quality.** A signal/candidate markout is hypothetical unless a verified exchange fill record exists. Keep fees, spread, slippage, funding, latency and fill evidence separately sourced.
8. **Version every schema and transformation.** Each event, feature dictionary, label definition, and experiment must carry a version.
9. **Fail closed.** Invalid timestamps, non-finite features, missing input candles, ambiguous timezone, corrupt records or provenance mismatch invalidate the affected record/label; never silently coerce them into plausible values.

## 3. Identity and event model

Use two stable identifiers:

- `scan_id`: UUID created once at scan start. A human-visible scan counter is not unique across process restarts.
- `decision_id`: UUID for one evaluation attempt of one symbol under one strategy within a scan. If the code can retry the same candidate, include an explicit attempt number.

Recommended append-only event types:

| Event | Meaning |
|---|---|
| `candidate_evaluated` | Evaluation began with a complete point-in-time input snapshot. |
| `candidate_accepted` | Strategy rules accepted the candidate; not yet proof that a signal was persisted or delivered. |
| `candidate_rejected` | Strategy rules rejected it with one or more stable reason codes. |
| `candidate_not_saved` | Accepted by strategy but suppressed by duplicate/cooldown/persistence guard. |
| `signal_persisted` | Existing signal row committed; includes the durable signal ID. |
| `signal_delivery_result` | Telegram delivery attempt outcome, separate from strategy acceptance. |
| `candidate_skipped` | Candidate was deliberately not evaluated, with a reason (for example unsupported contract). |
| `candidate_error` | API/data/internal error prevented a valid decision. |
| `candidate_cancelled` | Evaluation was interrupted; preserve the last completed stage. |
| `scan_finished` | Scan terminal state, counts and completeness summary. |

Each event has a unique `event_id`, `schema_version`, `scan_id`, `decision_id` where applicable, `event_type`, `event_time_utc`, `producer_version`, `producer_code_sha`, and source/provenance metadata. Events are ordered by an explicit per-decision sequence number; wall-clock timestamp alone is not a reliable ordering key.

Exactly one terminal evaluation outcome is expected for a completed attempt. A later persistence or delivery result is a separate lifecycle event, not a second strategy decision. Missing terminal events remain incomplete.

## 4. Decision snapshot payload

A `candidate_evaluated` event must preserve, at minimum:

### Identity and scope
- market/product type, symbol, direction if known;
- strategy ID, strategy version, parameter/config hash, source code SHA;
- scan ID, decision ID, attempt number, process/session ID;
- decision timestamp in UTC with explicit offset and monotonic ordering sequence.

### Data provenance
- data provider and endpoint/feed name;
- source capture/session ID or immutable dataset ID;
- source event time, receive time and feature-computation time where available;
- candle interval, exact candle open timestamp, close timestamp and closed/final status;
- IDs/hashes for every candle or source row used;
- quote/depth snapshot timestamp and sequence/version when available;
- explicit missingness, staleness, gap, late-event and feed-quality flags.

### Features and decision logic
- named feature vector with value, unit, source window, calculation version and null/missing reason;
- raw indicator values and normalized/transformed values kept distinct;
- component scores, aggregate score, quality score and net-RR assumptions;
- all thresholds/config values actually applied, not just current defaults;
- stable machine-readable rejection reason codes plus original human-readable text;
- feature-set schema/version and deterministic serialization hash.

### Candidate geometry and cost assumptions
- side, reference entry, entry zone, stop, target(s), RR and holding horizon if defined;
- bid, ask, mid, observed spread and their timestamps;
- fee schedule source/version, fee side, maker/taker assumption;
- slippage/impact model version and assumptions; funding rate/time if relevant;
- distinguish observed values, configured assumptions and unavailable fields.

A field that was not available at decision time must be explicitly null with a missingness code. Do not fill it from a later snapshot.

## 5. Storage and atomicity

Preferred target after a separately approved implementation review:

- An append-only candidate/event journal with immutable raw event payloads and a queryable projection.
- A transaction boundary that links `candidate_accepted`, the existing signal row, and `signal_persisted` so an accepted signal cannot silently exist without its ledger link.
- Rejected and skipped candidates must be recorded even when no signal row exists.
- Stable foreign-key/reference mapping to existing signal IDs; never infer a link solely from symbol/time/side if multiple candidates could match.
- Durable write acknowledgement before a scan is reported complete. Any buffered/asynchronous writer must expose queue depth, flush failures and shutdown-drain status.

A same-SQLite transaction is the cleanest way to atomically link accepted signals and their journal event, but it requires a reviewed schema migration and verified production backup/integrity/FK state. A separate sidecar file/database avoids an immediate production schema migration but cannot provide cross-database atomicity; it must include reconciliation states and explicitly report orphaned/unlinked records. This design document does not select or implement either production storage path.

**Current session boundary:** only read-only audits and research-branch design work are authorized here. Do not add tables to the production DB, change `main.py`, or write into FadeHost.

## 6. Outcome labels and error attribution

Outcome labels are derived records, never edits to decision-time source events.

- Start labels only after the next complete 1m candle boundary following the decision timestamp; exclude the decision-time candle.
- Preserve the existing adapter's explicit full-bar horizons (1, 5, 15, 60, 240 complete future bars) and record actual elapsed seconds. Do not claim exact N-minute elapsed time when the decision occurs mid-minute.
- Require complete OHLC ranges and contiguous bars for a label. Gaps invalidate the affected horizon; no interpolation or forward fill.
- Keep LONG and SHORT directional returns symmetric and preserve same-candle stop/target ambiguity rather than selecting the favorable path.
- Store label definition/version, source DB/capture fingerprints, input candle IDs, computed timestamp, actual elapsed time and validity/rejection reason.
- A markout from a hypothetical reference price is not realized PnL. Realized execution outcomes require verified order/fill/fee/funding records, which this bot currently does not collect through private order endpoints.
- Attribute separately: prediction/setup false positive, missed move, early/late timing, regime mismatch, data-quality failure, cost-model error, delivery failure and execution/fill failure. Do not collapse these into one “strategy loss” label.

For rejected candidates with no entry geometry, use separately named directional opportunity labels from a declared reference price/time. Never mix them with signal-entry markouts.

## 7. Integrity, audit and quality gates

Before an exported ledger is used in research:

- verify source hashes and immutable artifact identity;
- validate schema versions, event IDs, sequence monotonicity and duplicate IDs;
- reconcile scan start/finish counts against candidate terminal events;
- report missing, truncated, cancelled, skipped and error records separately;
- ensure every feature timestamp is no later than its decision timestamp;
- ensure every referenced candle is closed and its open/close times are valid;
- validate finite numeric values, OHLC ranges, units and feature versions;
- reconcile accepted candidates to persisted signals and report unmatched/orphaned links;
- report coverage by symbol, strategy, direction, UTC date and market regime;
- retain raw source events alongside normalized projections.

A coverage percentage is not statistical independence or adequate sample size. Strategy comparisons still require identical point-in-time samples, frozen baselines, realistic costs, purged chronological walk-forward splits and an untouched holdout.

## 8. Implementation sequence

1. **Research contract and fixture tests:** contract v1 and an offline structural validator are now implemented on a research-only branch. The validator checks envelope/schema, unique IDs, per-decision event order, exactly one terminal decision outcome, accepted-to-persisted/not-saved reconciliation, explicit null reasons, timezone-aware feature/candle provenance and no-lookahead timestamps. Deterministic fixtures cover valid/rejected/incomplete decisions, duplicates, malformed JSON and future data. It is not a production event collector and does not verify source authenticity or strategy edge.
2. **Offline importer:** combine existing read-only scan-log ledger and signal markout adapters as partial sources. Preserve their limitations; do not promote them to a complete ledger.
3. **Instrumentation proposal:** only after explicit user approval, implement candidate snapshots in an isolated branch; review payload size, data retention, latency, disk growth, rollback and failure behavior.
4. **Storage/atomicity review:** choose same-DB transactional journaling versus sidecar/reconciliation only after production DB backup, integrity and foreign-key evidence.
5. **Shadow validation:** compare scan counts, accepted signal IDs and logs; prove no effect on Strategy B decisions, signal delivery, scan latency or exchange calls.
6. **Outcome and attribution pipeline:** generate versioned no-lookahead labels, error categories and experiment reports.
7. **Promotion gate:** human review, adequate independent samples, realistic costs, regime robustness, reproducible tests and explicit approval. No automated production self-modification.

## 9. Current source adapters and limitations

- `scripts/trader_skills_scan_log_ledger.py`: read-only parser for scan logs. It can parse known event strings and timezone metadata but does not contain decision-time feature vectors and can be incomplete when logs are truncated.
- `scripts/trader_skills_signal_audit.py`: read-only markouts for persisted accepted signals using future complete 1m bars. It does not label every rejected candidate and does not prove actual fills.
- `signals` / `signal_events`: existing production tables are not a complete candidate/outcome journal. The `result` field is not verified as populated by a writer.
- No complete ledger, durable rejection store, verified outcome writer or automated learning loop is currently implemented.

## 10. Explicit non-goals

This contract does not authorize or implement: Strategy B changes; C/D/E activation; threshold/weight tuning; risk/leverage/SL/TP changes; production DB migration; private API or order execution; FadeHost deployment/restart; scheduled capture expansion; or autonomous production model promotion.


## Offline validator prototype (research-only)

- Script: `python -m scripts.decision_ledger_validate --input path/to/events.jsonl`.
- Input is newline-delimited v1 event JSON. The script opens the source read-only and writes only its JSON report to stdout; exit code 2 means structural errors, 3 means structurally valid but incomplete, and 0 means structurally valid and lifecycle-complete.
- The prototype is a contract/fixture validator, not a producer, immutable storage layer, production importer or proof that source events are authentic. It deliberately refuses to infer missing events or feature values.
- Tests: `tests/test_decision_ledger_validate.py`; included in the deterministic research CI test command.
