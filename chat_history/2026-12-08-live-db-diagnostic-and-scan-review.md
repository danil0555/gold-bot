# 2026-12-08 — live database diagnostic and scan/backup review

## User-provided deployed bot diagnostic
The user ran the existing read-only Telegram command `/diag_db` on the deployed bot and supplied:

- `integrity: ok`
- `fk_violations: 0`
- `active_signals: 0`
- Counts: `market_candles=106458`, `market_health=0`, `personal_trades=0`, `settings=0`, `signal_events=760`, `signals=539`, `sqlite_sequence=2`, `subscribers=1`, `trade_events=0`, `trade_executions=0`, `trade_history=0`, `trades=0`, `user_balances=1`, `user_dialogs=0`, `user_risk_profiles=1`, `user_settings=1`, `users=1`.
- Interpretation: the deployed SQLite database passed its integrity check and reported no foreign-key violations at the diagnostic time. This is a useful baseline, not a backup-restore test, migration test, or guarantee of future integrity.
- `active_signals=0` means no active signal rows at that moment; it does not by itself indicate that the bot is stopped.
- 106,458 market candles and 539 signal rows are counts, not database file size or proof of trading performance.

## Production source review (main SHA 3f5c599319b72bfce5c8c758a52d47ccaab59742)
- `backup_and_verify_db()` checks source `PRAGMA integrity_check` but only logs a warning if it is not `ok`; it then proceeds to backup. It does not check source `PRAGMA foreign_key_check`. The user’s actual DB currently reports clean checks, so this is a defensive code weakness, not evidence of present DB corruption.
- `scan_market()` iterates the fixed `SYMBOLS` order and, when add-ons are disabled, stops B-only scanning after `MAX_SIGNALS_PER_CYCLE` persisted signals. This means the first three saved signals may be returned without comparing every symbol in the universe. This also reduces REST calls and scan duration; do not remove the cap blindly. Next step is a bounded offline/controlled comparison of scan completeness, ranking, REST request count, rate limits, duration and memory before any runtime change.
- Strategy B quality scoring is already centralized in `_strategy_b_quality_score()`; `vol_ratio` is part of the helper signature. Existing `tests/test_strategy_b_quality.py` covers live validation behavior when the volume bonus is absent. Do not repeat stale claims that the quality formula is duplicated without rechecking the current source.
- Production CI already includes Strategy B quality/REST/reversal and signal-audit atomicity regression tests. Avoid duplicate tests without a specific uncovered behavior.
- No production code, DB/schema, Strategy B thresholds, risk/leverage/SL/TP, add-ons, exchange behavior or FadeHost deployment was changed as part of this diagnostic review. Last verified deployed SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742. Real orders remain disabled; C/D/E remain disabled.

## Next safe work
1. Add isolated tests around source DB preflight behavior (integrity and FK checks) before proposing a narrowly scoped startup backup-guard change.
2. Keep any DB guard change in a separate PR, run exact-head CI and review failure behavior before deployment.
3. Study the scan cap without changing production: quantify how often early three-signal termination occurs and its cost/benefit; preserve API rate limits and the 256 MB FadeHost memory ceiling.
4. Do not ask the user to run more diagnostic commands unless a specific new read-only check is needed. User is non-technical and requires direct links and step-by-step instructions for any manual action.

