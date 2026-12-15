# WS/REST artifact reconciliation replay — 2026-12-16

## Completed
- PR #193: https://github.com/danil0555/gold-bot/pull/193
- Merge commit: `4468b3605da12e6fe0417bd441bf1ded13eea21c`.
- Exact-head full Python validation: https://github.com/danil0555/gold-bot/actions/runs/49647410262 — success.
- Added `scripts/reconcile_ws_rest_artifact.py`, deterministic tests and manual workflow `.github/workflows/ws-rest-artifact-reconciliation.yml`.
- Uses actual archived provider-WebSocket `@kline_1m` capture in SQLite and public BingX Swap REST V3 1m candles for the same recorded timestamps. First artifact ID `16053276961` (7 symbols, 241 closed candles each); second artifact `15660041942`.
- Bounded sequential REST requests: max 20 symbols, 1,440 candles/symbol, 24h, 1.1s pause. SQLite is read-only. No API keys.

## Operator action
1. Open https://github.com/danil0555/gold-bot/actions/workflows/ws-rest-artifact-reconciliation.yml
2. Select Run workflow, branch `main`, artifact_id `16053276961`.
3. Send the completed run URL. Inspect report artifact `ws-rest-artifact-reconciliation`.
4. If first report is valid, repeat with `15660041942`.

## Safety
No production imports/behavior, strategy parameters, DB/schema, dependencies, secrets, real orders, FadeHost or deployment changes. No restart. Strategy B remains REST-only; no source blending.

## Other scheduled action
2026-12-17 11:00 Moscow: non-overlapping 12-hour matrix replay, branch `main`, `lookback_hours=12`, only if prior run is complete. User has a reminder.
