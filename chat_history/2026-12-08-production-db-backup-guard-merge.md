# 2026-12-08 — production SQLite backup guard merge

The deployed database diagnostic supplied by the user reported integrity=ok, fk_violations=0, active_signals=0; counts: market_candles 106458, signals 539, signal_events 760, subscribers 1, users 1, user_risk_profiles 1, user_settings 1. This is a point-in-time check, not a backup restore drill.

Reviewed scan_market() on production main: B-only scans stop after the first MAX_SIGNALS_PER_CYCLE saved signals in fixed symbol order. Do not remove the cap blindly; research a bounded full-universe ranking experiment while measuring BingX request volume, rate limits, scan latency and memory against FadeHost's 256 MB limit.

PR #153 merged to production main as 3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8: source backup preflight now requires a single integrity_check=ok result and no foreign_key_check rows before creating a migration backup. Failure returns no backup; init_db() then aborts before schema changes. Added three regression tests for FK violation, bad integrity result and clean backup content. Exact-head PR CI #1322/run 48028809072 and push CI #1321/run 48028805510 passed; dedicated tests passed.

Production source updated; FadeHost is NOT yet redeployed. Last verified deployed SHA remains 3f5c599319b72bfce5c8c758a52d47ccaab59742; main.py blob now 29d04d8d04611b1908afee45510ddf15598226a8. User must do controlled Redeploy; preserve existing SQLite DB and do not reset it. Verify startup and /diag_db after deploy. Real orders disabled; add-ons C/D/E disabled. No strategy/risk/SL/TP/exchange changes.


## Deployment hold — verify DB_PATH first
FadeHost App Hosting docs state deploy resets the app checkout under /data/app; only files under /data volume survive. Production source currently defines DB_PATH from env DB_PATH, defaulting to relative trading_bot_v9.db, and BACKUP_DIR defaults beside DB_PATH. The actual FadeHost environment value is not accessible to GitHub/source review. Therefore DO NOT Redeploy until the user checks FadeHost Settings → Environment variables and confirms DB_PATH points to persistent /data storage (not /data/app or a relative checkout path). Also verify BACKUP_DIR is on persistent storage. Do not expose BOT_TOKEN or other secrets in screenshots. Once confirmed, controlled Redeploy can be done; then verify startup and /diag_db. If DB_PATH is relative/blank or points inside /data/app, stop and design a safe backup/migration path first; do not press Redeploy.
