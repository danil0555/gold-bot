# Multi-capture microstructure aggregation

## Purpose and safety

This workflow combines independently completed, read-only BingX microstructure capture artifacts for exploratory event-study research. It does not read or modify the production trading database, use credentials, place orders, or deploy the bot.

The merger targets the current legacy capture schema emitted by `scripts/market_data_collector.py`. It is intentionally separate from the capture-v2 merger because the two SQLite schemas are not interchangeable.

## How to run

1. Launch at least four independent capture sessions on separate UTC dates. Each session should use the existing **Read-only BingX microstructure capture** workflow and retain its `bingx-microstructure-capture` artifact.
2. Keep the same symbol universe across sessions where possible. Do not reuse the same artifact or copy one capture under another name.
3. After the sessions complete, launch **Aggregate read-only BingX microstructure captures** from the `research/market-walkforward-regimes` branch.
4. Enter the successful capture workflow run IDs as a comma-separated list. Use the default cluster threshold of four.
5. Inspect the aggregate artifact and JSON coverage report before any model analysis.

The aggregator downloads only the named SQLite capture artifact from each supplied successful run. It does not trust event-study reports supplied by those runs; it recomputes the corrected event study and a chronological, purged holdout report against the merged database.

## Fail-closed validation

- At least two distinct input files are required; identical file contents are rejected.
- Each source must pass SQLite integrity and foreign-key checks and match the exact current legacy schema.
- A non-empty SQLite WAL sidecar is rejected; sources must be cleanly closed/checkpointed before artifact upload.
- Source databases are opened read-only. Source SHA-256, path, byte size and timestamp bounds are recorded in `source_manifest`.
- Natural keys are `(symbol, minute_ts)` for minute tables and `(symbol, ts_ms)` for derivatives snapshots.
- Identical overlapping rows are deduplicated but retain one provenance record per source. Conflicting values for the same natural key fail the entire merge; no output is published.
- Collector events retain source ID and original source event ID.
- Only closed candles with a matching minute-feature row contribute to the coverage gate.
- Every symbol must have at least four UTC dates with at least 60 paired closed minutes per date. This is a minimum independent-day coverage gate, not a claim of full-day coverage or statistical power.
- Missing minutes and the largest gap are reported, never interpolated. Rolling thresholds and returns reset at every missing-minute/capture boundary; windows never bridge gaps.\n- The holdout report reserves the latest common qualifying UTC date, keeps at least three earlier dates for exploratory training summaries, and purges at least 15 minutes of training event timestamps before the holdout boundary. Holdout event thresholds are past-only and may update from earlier observations in the holdout period, as they would in live operation.
- Output is created atomically at a new path; existing files are never overwritten.

## Interpretation

Four qualifying UTC-day clusters are only a minimum gate for proceeding to exploratory inference. A single reserved day is a screening holdout, not robust multi-regime validation. They do not prove an edge, remove regime bias, or establish profitability. Event hypotheses still require realistic fees, spread, slippage, chronological holdouts with purge gaps, cross-symbol and multi-regime validation, and protection against multiple testing. No result from this workflow authorizes production Strategy B changes.

## Current production boundary

Production `main.py`, Strategy B filters, risk, leverage, stop/target logic, production DB, Telegram signal delivery, real-order execution settings, FadeHost and deployment are out of scope.
