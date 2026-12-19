# Always-on research, storage and Telegram Mini App architecture
Date: 2026-12-20
Status: architecture proposal; research branch only; not deployed.

## Goals
- Keep the Telegram signal bot available 24/7 without depending on the user's laptop being powered on.
- Preserve market data and research results across process restarts and deployments.
- Move heavy collection/replay/ML/news work away from the low-resource production bot.
- Expose charts, signal history, performance and user settings in a Telegram Mini App.
- Keep all trading read-only / signal-only. REAL_TRADING_ENABLED must remain False.

## Verified current constraints
- Current FadeHost free app: 256 MB RAM, 0.25 vCPU, 3 GB under /data, 1 GB/day traffic. FadeHost documentation says polling bots remain running; web-address apps may sleep. Data under /data survives deploys; code-directory data does not. Free tier has no built-in backups.
- Existing production remains on FadeHost. No deployment, database migration, plan purchase or strategy change is authorized by this document.
- GitHub Actions currently runs finite research jobs and stores artifacts; it is not the always-on market collector.
- Current 14-symbol, 7-day public BingX execution-data collection is run #50540520436 and was still in progress at document creation. Do not treat it as complete until artifact is validated.
- Laptop can be a supplementary compute node only while powered, awake, connected and running its worker. It must not be a single point of failure for signal delivery.

## Proposed logical architecture
1. Production bot (FadeHost): Telegram polling, user commands, concise signal delivery, health/status checks. Keep dependencies and memory footprint small. It consumes validated signal events from the backend/API or a durable queue; it does not run heavy model training.
2. Market data collector (separate always-on worker): public BingX WebSocket streams and REST reconciliation; shared rate limiter; reconnect/backfill; closed-candle validation; deduplication; gap detection; clock synchronization. No API credentials required for public market data.
3. Durable data store: PostgreSQL for normalized candles/features/signals/events/settings and job state; object storage or compressed partitioned files for raw historical data and large research artifacts. Keep SQLite only for local/test or small isolated components, not as a shared multi-process datastore without a carefully designed writer/backup strategy.
4. Analysis pipeline: deterministic indicator/strategy calculations first; independent risk/cost/news filters; optional AI summarization/classification as an advisory component. Every decision stores inputs, timestamp, model/version, reason codes, and outcome. Agents cannot mutate live strategy parameters or send signals directly.
5. API + Telegram Mini App: authenticated API; validate Telegram initData server-side; read-only charts/history/performance first; settings writes only after authorization and validation. Frontend is mobile-first and follows Telegram theme/viewport.
6. Research compute: GitHub Actions for finite scheduled/backtest jobs; optional laptop worker for additional experiments when available; optional cloud worker for always-on workloads. Store results in the same durable data layer with dataset/version provenance.

## Hosting options to evaluate
- Keep FadeHost free for the existing polling bot, but its 256 MB / 0.25 vCPU limits make it unsuitable for full-time multi-symbol data processing, database + API + agents.
- FadeHost paid tiers are an economical same-provider option: Starter currently lists 1 GB / 1 vCPU / 5 GB; Standard 2 apps at 1.5 GB each; Pro 4 apps at 2 GB each. Verify exact account pricing, app slots, backups and egress before purchase. Prefer isolating bot from collector/API.
- A separate cloud VM is another option. Compare total monthly cost, RAM/CPU, persistent disk, backups, region, bandwidth, and operational burden before choosing.
- Render free web services sleep and free Postgres expires; Render background workers are paid. Do not choose a free Render web service as the always-on collector/database. Paid services can be considered only after cost approval.
- Laptop is optional, not the primary always-on host. If asleep/offline, its worker stops; queued work must resume safely when it reconnects.

## Mini App phased scope
Phase 1: dashboard with market status, latest signals, signal detail/chart (entry/SL/TP overlays), history, strategy labels, uptime/data freshness.
Phase 2: performance by strategy/symbol/regime, fees/slippage assumptions, drawdown and risk statistics, rejected-signal reasons.
Phase 3: safe settings UI for watchlist, notification preferences, timeframe display and risk limits. Strategy enable/disable remains protected and requires explicit approval.
Do not imitate paid-bot claims or display unverified profitability. Clearly label paper/research statistics vs live signals.

## Reliability and data integrity requirements
- Store all timestamps UTC; define candle open/close semantics explicitly; only use fully closed candles for historical signals.
- Idempotent writes keyed by venue, market, symbol, timeframe and candle timestamp.
- Reconnect + REST backfill; alert on missing bars, stale feeds, clock drift, API rate-limit errors and storage failures.
- Durable queue/outbox for signal delivery so a bot restart does not lose an approved signal.
- Daily backups, restore test, schema migrations with backup and rollback plan.
- Health endpoint/heartbeat, structured logs, resource metrics, restart policy and alerting.
- Never store exchange secrets in source code or ask user to paste them into chat. Public data collection remains credential-free.
- No live order placement. REAL_TRADING_ENABLED=False remains invariant.

## Next engineering sequence
1. Finish and validate run #50540520436 artifact: all 14 symbols, exactly 10,080 one-minute rows per symbol per price stream for a full 7-day window, no duplicates/gaps, finite OHLCV, funding rows and manifest consistency. Fail closed if incomplete.
2. Audit production storage path and current DB access/backup behavior before changing any persistence.
3. Implement a small durable event/data contract and health/heartbeat prototype on a research branch.
4. Compare FadeHost Standard vs Pro vs a small cloud VM using actual resource measurements; do not purchase/deploy until user approval.
5. Build Mini App frontend/API prototype against synthetic/read-only research data first; no production DB migration.
6. Only after reliability tests and user approval connect the Mini App to production read-only endpoints.

## Non-goals / guardrails
- No production edits or deploys from this plan.
- No real orders, no enabling Strategy C/D/E, no automatic strategy tuning.
- No replacement or migration of the production SQLite database without a verified backup and explicit approval.
- No assumption that adding an LLM improves expectancy; measure latency, cost, and out-of-sample benefit.


## Production database path audit (2026-12-20)
- Inspected `main.py` on production branch `main`.
- Code defines `DB_PATH = Path(os.getenv("DB_PATH", "trading_bot_v9.db")).expanduser()`. Therefore, absent a runtime `DB_PATH` environment variable, the database path is relative to the process working directory, not guaranteed to be under FadeHost's persistent `/data` mount.
- `BACKUP_DIR` defaults to a `backups` directory next to DB_PATH, so it has the same persistence uncertainty if DB_PATH is relative.
- Startup calls `init_db()`; if the DB exists, the code performs backup and integrity verification before continuing. This is useful protection, but does not prove that the path is persistent or that a backup survives redeploy.
- Runtime FadeHost environment variables and actual resolved path are not visible through repository source. Do not infer the deployed DB path from code alone.
- Required next check: inspect FadeHost environment settings for DB_PATH and BACKUP_DIR, then confirm the resolved paths using logs or a safe read-only diagnostic. Do not change values yet. If unset, plan a controlled move to `/data/trading_bot_v9.db` and `/data/backups` only after a verified backup and explicit approval; stop app before any file replacement and never overwrite the existing DB blindly.
- Run #50540520436 remains marked in_progress at last check; collection step had not completed and no artifact was available. Its collector step exceeded the workflow's configured 15-minute step timeout / 20-minute job timeout in observed status, so treat this as a possible hung or stale run, not successful data collection. Recheck job status/logs before rerunning; do not start overlapping collectors.
