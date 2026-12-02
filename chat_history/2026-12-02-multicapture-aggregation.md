# 2026-12-02 — provenance-safe microstructure multi-capture aggregation

## Work completed

- PR #123: https://github.com/danil0555/gold-bot/pull/123
- Research-only merge into `research/market-walkforward-regimes`: `1afec1539267147bfb11c156f9ff225460e3cb33`.
- Exact-head validation run #46889841218 passed on `2392342f3a99cf75379f7a983af66387e7e1124b`: compile/import passed; 92 deterministic strategy/research tests and 5 EVAA audit tests passed.
- The first expanded run #46889508224 found one test-fixture defect (91 passed, 1 failed): the holdout fixture omitted `derivatives_snapshots`, which the existing panel loader expects. The fixture was corrected to match the real capture schema and the exact-head rerun passed.
- Post-merge research workflow #46890032085 on merge SHA `1afec153...` is running; inspect its final conclusion before calling the research branch fully green.

## Implemented

- `scripts/merge_microstructure_captures.py`: read-only input access; exact schema/PK checks; SQLite integrity/FK validation; rejects non-empty WAL sidecars; records SHA-256, source path, byte size and source time bounds; stores per-row provenance and collector-event source IDs.
- Identical overlapping natural-key rows are deduplicated but retain provenance from every source. Conflicting rows fail closed. Duplicate file content, duplicate input paths and existing output paths are rejected. The output is atomically published only after validation; source files are never modified.
- Coverage gate: each symbol needs at least four qualifying UTC dates, each with at least 60 paired closed candle/feature minutes. Missing minutes and largest gaps are reported, not interpolated. This is not 4 full days of continuous data and is only a minimum screening gate.
- `scripts/microstructure_event_study.py`: past-only rolling thresholds and returns now reset at missing-minute/capture boundaries, so windows cannot bridge unobserved gaps.
- `scripts/microstructure_holdout.py`: reserves the latest common qualifying UTC date; keeps at least three earlier dates for training summaries; purges at least 15 minutes before the holdout boundary; clips forward labels to the holdout window.
- Manual workflow `.github/workflows/microstructure-multicapture-aggregate.yml`: accepts successful capture run IDs, downloads the named SQLite artifacts, merges them, reruns the corrected event study and produces a chronological holdout report.
- Offline tests cover disjoint captures, identical overlaps, conflict rejection, provenance retention, no-overwrite/input immutability, four-day coverage, gap resets and holdout split/purge behavior.
- User-facing instructions: `docs/microstructure-multicapture-aggregation.md`.

## Next steps

1. Verify post-merge run #46890032085.
2. If green, launch the first read-only 4-hour BTC/ETH/SOL capture; do not request repeated sessions before confirming the artifact schema and workflow.
3. Collect separate UTC-day captures until every symbol meets the four-date/60-paired-minute minimum. Prefer substantially more data and longer daily coverage; four dates are not enough to prove a robust edge.
4. Run aggregation with the capture workflow run IDs, inspect source provenance, conflicts, gaps and holdout report.
5. Continue multi-regime, cross-symbol and realistic execution-cost validation. No model is approved for production.

## Production boundary

No production main.py, Strategy B filters, risk/leverage/SL/TP, production DB, credentials, Telegram signal delivery, order execution, FadeHost or deployment changes. Real orders remain disabled. Research branch only.
