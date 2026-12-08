# 2026-12-09 — production DB guard deployment and Strategy B replay checkpoint

## Production deployment verification
- User manually redeployed FadeHost after PR #153.
- FadeHost log confirms exact runtime commit: `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8` (`fix(db): fail closed on invalid source before backup`).
- Startup log confirms:
  - DB backup: `backups/trading_bot_v9_pre_migration_20261208_223034.db` (timestamp is UTC; this is 2026-12-09 01:30 Moscow).
  - Database ready: `trading_bot_v9.db`.
  - BingX contract rules refreshed: 1357 symbols.
  - Telegram polling started; bot @ZolotoAnalitiiikBot polling.
  - BingX WebSocket subscriptions acknowledged: 14/14.
  - Futures scan interval: 60 seconds; real orders disabled.
- User cannot upload screenshots/files or copy directory contents. Do not ask for those again. Use GitHub and text logs; ask for only a workflow run URL when possible.
- Root `/data/backups` and app-relative `/data/app/backups` are distinct paths. Default code path is relative `backups` under `/data/app`. The user reported root-level `/backups` empty. The latest startup log proves a backup was created at relative path `backups/...`; do not infer root-level directory contents from that line alone.
- No further FadeHost redeploy is needed for research-only work.

## Strategy B live scan observations
- First supplied post-deploy scan showed normal scan start and per-symbol analysis.
- BTC, BNB and DOGE rejected for lack of full multi-timeframe trend/impulse agreement; ETH, SOL, XRP and AVAX rejected for ADX below threshold.
- This is not a scanner crash. Do not lower ADX or weaken trend gates merely to force signals.
- Production Strategy B requires strict 1H direction, 4H non-opposition, 15m trend, 5m EMA/MACD/RSI impulse, 1m confirmation, ADX/ATR/extension/regime checks, BOS/sweep structure, VWAP side, volume, raw score, preliminary cost-aware Net RR and quality score; live quote validation occurs after candidate builder.
- Production scan calls `build_signal_b(..., quote=None, diagnostics=...)` before fetching the live market snapshot. The replay mirrors this candidate-builder boundary, not the subsequent live quote validation.

## PR #154 — read-only Strategy B 14-symbol replay
- URL: https://github.com/danil0555/gold-bot/pull/154
- Branch: `research/strategy-b-universe-replay`.
- Exact head `465da69dc0c1b3a4300a5ef63b47b23a1eeb92d3`.
- Exact-head Python validation run #1327 / `48178628247` completed successfully.
- Squash-merged to production `main` as `6c779746d124468d1ce47b137e90ce16a135c3ea`.
- Adds only `.github/workflows/strategy-b-current-universe-replay.yml`; no `main.py`, runtime, database, risk, leverage, SL/TP, add-on or order-execution changes.
- Workflow replays the exact production Strategy B builder from `main.py` over all 14 production USDT-M symbols during the latest fully closed 4-hour UTC interval, one evaluation per closed 1m candle. It fetches public BingX candles only and uploads per-symbol JSON plus summary artifact (7-day retention).
- It is gate-level diagnostics only: excludes live quote validation, actual fills, funding and realized PnL. It is not profitability evidence and must not be used to automatically change thresholds.
- Workflow must exist on default branch for manual `workflow_dispatch`; now merged and verified present on `main`.
- Direct dispatch page: https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml
- User action: select branch `main`, click `Run workflow`, then send only the resulting run URL. No artifact download, screenshots, copied logs or terminal commands needed. The assistant should retrieve the artifact through GitHub connector if available.
- FadeHost still runs `3ce5c59...`; this docs/research workflow merge does not require redeploy.

## Strategy B research guardrails
- The 14-symbol replay measures candidate-builder rejection reasons and per-symbol acceptance counts, not fills or realized trading performance.
- It uses 300 contiguous closed candles per timeframe and aborts on gaps/insufficient history; report incomplete symbols rather than silently filling gaps.
- The latest 4h window is a narrow snapshot. A single window cannot validate an edge or justify changing filters. Repeat across independent dates/regimes and then run chronological, cost-aware walk-forward/holdout before proposing a rule change.
- Preserve Strategy A baseline and frozen Strategy B. Keep C/D/E add-ons disabled pending separate validation.
- Never alter risk (10%), leverage (5x), one-TP user-facing preference, real-order disabled setting, or production filters based on this replay alone.
