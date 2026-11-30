# Scan cancellation and preparation-failure fixes — 2026-11-30

## Scope

This session completed two narrowly scoped scan-reliability fixes. Both were merged to GitHub `main` only after exact-head GitHub Actions validation.

## PR #82 — per-symbol cancellation progress accounting

- PR: https://github.com/danil0555/gold-bot/pull/82
- Head: `395b271ba11f71bacdd80533860e812463e466c7`
- Exact-head CI run: `46454269212` — success.
- Merge SHA: `60087e2aafcdd3860722b363e472114308539acd`.
- Bug: when cancellation occurred inside one symbol's analysis, the finally block incremented completed even though analysis did not finish.
- Fix: attempted symbols remain counted in checked, but cancelled/incomplete symbols do not increment completed. The cancellation reason is retained in per-symbol diagnostics.
- Regression test verifies checked=1, completed=0, cleared active state and preserved cancellation reason.

## PR #83 — stale-signal expiry failure finalization

- PR: https://github.com/danil0555/gold-bot/pull/83
- Head: `c086df911d8014254ad9783adfe56c2aa3db26cf`
- Exact-head workflow run: `46463595993` — success.
- Job: `syntax` — success. Compile/import/safe-default and all configured deterministic test groups passed. Optional network research/replay/backtest steps were skipped by workflow conditions.
- Merge SHA: `11cc463af0c1d82049c907227611bb7399db68e1`.
- Bug: `expire_stale_signals()` ran after scan-active state was set but before the protected scan loop; a database exception could leave status appearing active.
- Fix: record finished timestamp/duration, clear current symbol and active monotonic state, clear live partial results and set a preparation-failed summary. Preserve previous completed scan duration, per-symbol results, rejection counts and stage diagnostics. Re-raise the original exception.
- Regression test injects `sqlite3.OperationalError("database is locked")` and verifies cleanup, preserved previous results and exception propagation.

## Safety and deployment

- No Strategy B formulas, gates, thresholds, signal generation, risk, leverage, TP/SL, SQLite schema/data, credentials, or order execution changed.
- No production DB migration/recreation and no live orders.
- No FadeHost deployment/restart was performed.
- Latest known deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; user has not supplied fresh evidence of deployment.
- PRs #82 and #83 are merged to GitHub main but not confirmed running in production.
- When the user is ready, manually use FadeHost **Redeploy (pull latest)** from branch `main`, not Restart. Preserve existing environment variables, secrets, DB path and persistent disk settings. Verify API/WS, subscription acknowledgements, active scan and SQLite health afterward.

## Next engineering task

Continue a read-only audit of `scan_market()` and `background_scan()` for other exceptions/cancellation paths that may leave active status stale or mask the underlying exception. Add deterministic regression coverage before modifying runtime behavior.

## Operational note

The GitHub repository and these summaries are the continuity source. This archive is not a literal transcript of every previous chat. No background work continues between user messages.
