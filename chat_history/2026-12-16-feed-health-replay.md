# Feed-health replay harness — 2026-12-16

## Completed
- PR #192: https://github.com/danil0555/gold-bot/pull/192
- Merge commit: `7baf81b0e83b82da149d2e771962e8c6f068bfb2`.
- Exact-head full Python validation: https://github.com/danil0555/gold-bot/actions/runs/49645553181 — success.
- Added bounded offline JSONL replay of feed-health snapshots, per-symbol status counts/transitions, timestamp-regression rejection and overwrite protection. Input caps: 32 MiB and 100,000 records. Trade authorization is always false.
- A first CI run exposed a bug where replay expected `now_ms` in the classifier result. Corrected to use the original snapshot timestamp; corrected exact-head CI passed.

## Boundaries
No production imports, main.py behavior, Strategy A/B parameters, C/D/E activation, DB/schema, dependencies, secrets, order execution, FadeHost deployment or restart. No live subscriber. Strategy B remains on REST closed candles.

## Evidence gap / next work
No genuine observed WS/REST closed-candle fixtures were found in accessible repository history. Do not fabricate fixtures. Find existing action artifacts or arrange bounded read-only capture with timestamps and provenance. Then validate alignment, 2-second close grace, duplicate and missing minutes, OHLC divergence in bps and volume divergence in percent. Keep source reconciliation read-only; no blending or gap filling.

## User action
2026-12-16 11:00 Moscow: manually dispatch the 12-hour Multi-strategy Matrix Replay on branch `main`, `lookback_hours=12`, only if the previous run is no longer active. Workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml. Send the completed run URL.
