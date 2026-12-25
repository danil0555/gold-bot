# GOLD Telegram alerts vs Mini App forecast history — 2026-12-26

## User report
User reported many overnight Telegram notifications, but only five visible forecasts in Mini App and no right/wrong statistics. Treat as a data-integrity and observability issue, not as strategy validation.

## Read-only remote audit
Workflow: https://github.com/danil0555/gold-bot/actions/runs/51787955936 — SUCCESS.
All remote D1 commands were SELECT-only; every query reported `changed_db=false`, `rows_written=0`. No schema/data writes.

Last 24h snapshot at audit time:
- `gold_forecasts`: 177 rows; 156 `SIGNAL`, 21 `OBSERVATION`.
- `gold_telegram_outbox`: 150 rows, all status `SENT`.
- All 150 outbox rows joined to 150 unique forecast IDs; `missing_forecast_fk=0`.
- Latest 50 outbox/forecast join sample showed the alerts reference persisted forecast rows.
- 34 collection cycles since the latest provenance-deployment audit boundary succeeded, 0 failed.
- Historical earlier deployment-window failures remain 15 BingX 100410 errors; no new post-provenance failures in the latest observed window.

Interpretation:
1. GOLD Worker alerts are enqueued only after the forecast INSERT, and outbox has a FK to `gold_forecasts`; the audit confirms no GOLD Telegram-to-D1 orphan in the 24h sample.
2. The GOLD server-history UI requested only `limit=20`; the server history CSS reused a 230px scroll container, making only a few rows visible without obvious pagination. This is a credible explanation for the user's “five forecasts” observation, but not proof that the currently published Pages build already includes the research-branch UI.
3. Main bot personal signals are a separate system: `miniapp/app.js` loads `/api/v1/me/signals/active|history`; GOLD server forecasts are fetched from the Cloudflare Worker `/api/forecasts`. These datasets are not automatically merged. If the overnight notifications were from the main bot rather than GOLD Collector, they are not represented in GOLD D1.
4. Server forecast UI currently labels only `SIGNAL` or `OBSERVATION`; it does not calculate TP/SL outcomes. User's missing right/wrong statistics are a real feature gap.

## Research-branch UI/API change (not deployed)
- `GET /api/forecasts` now supports `limit` + `offset`, returns `total`, `has_more`, `next_offset`.
- GOLD UI now displays loaded/total counts, has explicit “ЗАГРУЗИТЬ ЕЩЁ” pagination, and server history is no longer hidden inside the 230px local-history scroll region.
- Added Worker route test for pagination.
- This remains research-branch code; no Worker deployment or Pages publication.

## Outcome-statistics design required next
Implement server-side, deterministic evaluation for each persisted forecast, separate from Paper Engine and real orders:
- Evaluate only fully closed M1 LAST_PRICE candles after the forecast slot.
- Track whether entry zone was reached before TP/SL.
- Suggested terminal states: `TP_HIT`, `SL_HIT`, `NOT_TRIGGERED`, `EXPIRED`, `AMBIGUOUS`, `DATA_GAP`.
- If TP and SL (or entry and exit levels) are both touched in one OHLC candle and intrabar order is unknowable, mark `AMBIGUOUS` and exclude from hit-rate denominator; never invent sequence.
- Only resolve after expiry or an observed terminal event; preserve source candle capture provenance where available.
- Show counts for resolved, pending, not triggered, ambiguous/data-gap, TP, SL and net/fee-aware results only where historical contract metadata supports calculation. No false PnL from OHLC or sampled quotes.
- Keep this independent of `GOLD_PAPER_ENGINE_ENABLED`; do not activate virtual ledger.

## Next diagnostic distinction
Need establish whether user's overnight Telegram notifications came from the GOLD Collector messages (text begins “GOLD SCALPER · LONG/SHORT”, contract NCCOGOLD2USD-USDT) or the main bot's multi-symbol signal messages. This distinction determines which backend's history must be reconciled. Ask one short clarifying question only if needed; do not make user repeat project details.

## Safety
No migration 0006/0007 applied; no D1 writes, Worker/Cron deployment, Pages publication, FadeHost/main edits, secrets changes, Paper Engine activation, real orders, or PR merge.
