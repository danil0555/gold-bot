# GOLD BOT — project map

**Map scope:** source layout and system boundaries as reviewed on 2026-12-30. Confirm paths against the current tree before editing.

## Main bot and production runtime

- `main.py` — Telegram bot/runtime, strategy execution and orchestration. High-risk production surface; do not alter during Mini App integration without explicit scope.
- `requirements.txt` — Python runtime/test dependencies.
- `trading_bot_v9.db` — production SQLite database may exist on FadeHost; do not read, replace or mutate during ordinary repository work.
- `scripts/signal_api.py` — optional recipient-scoped, read-only API for delivered personal signals. Listener is controlled by `ENABLE_SIGNAL_API` and defaults off.
- `scripts/telegram_outbox.py` — delivery outbox helpers. Delivery confirmation is not equivalent to signal creation or trade execution.
- `tests/test_signal_api.py`, `tests/test_telegram_outbox.py`, `tests/test_signal_audit_atomicity.py` — security and persistence regression coverage for the signal path.

## Research and diagnostics

- `scripts/` — isolated research, replay, feed health, capture, microstructure and diagnostics tools.
- `tests/` — deterministic tests for strategy, data quality, API, collector and research modules.
- `research/` — research artifacts and methodologies; inspect provenance and scope before interpreting results.
- `planned_tasks/` — active plans and unresolved work. Plans are not proof that a task is complete.
- `chat_history/` — dated structured session summaries; not a full transcript.

## Mini App family (research branch tree reviewed 2026-12-30)

- `miniapp/index.html` — top-level dashboard shell; links to `gold/`.
- `miniapp/styles.css` — dashboard layout and mobile styling.
- `miniapp/app.js` — public market UI, REST API calls, selected-symbol Flow lifecycle and optional Personal Signals UI.
- `miniapp/trade-ws.js` — public BingX trade WebSocket with gzip decoding, subscription acknowledgement, bounded deduplication and reconnect handling.
- `miniapp/gold/` — distinct GOLD SCALPER analytical module; contains engine, forecast stream, movement detection, chart, paper-ledger-related components and tests. Do not conflate experimental paper functionality with real trading.
- `miniapp/worker/src/index.js` — Cloudflare Worker. Public market routes use a fixed upstream and allowlists; protected personal-signal routes forward only to a fixed HTTPS origin and do not authenticate the user themselves.
- `miniapp/worker/wrangler.toml` — Worker deployment configuration. Inspect exact bindings/environment before any deployment.
- `miniapp/gold-collector/src/` — isolated GOLD collector Worker runtime, forecast-only cycle, optional paper-cycle (default off), D1 paper store, Telegram signed-initData subscription/outbox and freshness checks. Runtime/migrations were selectively imported from `research/telegram-mini-app` checkpoint `7d4c1215...` during clean integration. The previous main-branch research/audit files and non-overlapping tests remain preserved; two orphaned tests for an older absent collector were archived under `miniapp/gold-collector/archive/`.
- `miniapp/gold-collector/migrations/0001..0007` — D1 schema for candles, quotes, contract specs, forecast/Telegram delivery, capture provenance, forecast lineage and depth history. Source files are present; remote D1 migration state and live Worker deployment are not verified by this branch.
- `miniapp/gold-collector/wrangler.toml` — scheduled Worker configuration; `GOLD_PAPER_ENGINE_ENABLED=false` by default. Telegram token is a Worker secret, not a checked-in variable.
- The historical collector deployment workflow in main still checks out `feature/gold-scalper-module`, not this clean integration branch. Do not trigger it or claim deployment until that workflow is reviewed and separately approved.
- `miniapp/browser-smoke.mjs` — browser-level tests for the shell, market UI and protected-signal client.
- `miniapp/gold/multi-market-browser-smoke.mjs` and module test files — GOLD module tests.
- `miniapp/worker/test.mjs` — Worker route/security tests.

## Important main-vs-research distinction

At the reviewed main SHA `2016119cde006a1c92afed1d93270e7edcd1cc63`, `miniapp/` exists but contains the older isolated `gold/` and `gold-collector/` components only. It does **not** contain the top-level shell files `miniapp/index.html`, `miniapp/styles.css`, `miniapp/app.js`, `miniapp/trade-ws.js`, or `miniapp/worker/` found in `research/telegram-mini-app`.

Therefore:
- Never describe main as having no Mini App-related code at all.
- Never assume the research branch can be merged wholesale.
- Check every target path for collision and check dependencies from HTML/script references and workflow copy commands.
- Preserve the existing main `miniapp/gold/` and `miniapp/gold-collector/` trees when importing the top-level shell.
- Import the Worker and its tests separately from Pages assets; Worker source is not part of the static artifact.

## External system boundaries

| System | Responsibility | Must not be confused with |
|---|---|---|
| GitHub Pages | Static client artifact | Worker runtime or personal API |
| Cloudflare market Worker | Public market data proxy | Telegram authentication |
| Cloudflare GOLD Collector Worker + D1 | Isolated public GOLD data capture / forecasts | Main bot SQLite or real account |
| FadeHost main bot | Telegram bot runtime and optional private signal API | Static site or public market proxy |
| BingX public endpoints | Public market data | Private account fills / PnL |
| Telegram WebApp | Client container and signed initData source | Server-side identity validation |

## GOLD SCALPER external API dependencies

- `miniapp/gold/index.html` configures `gold-api` to the market Worker and `gold-paper-api` to `https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev`.
- The GOLD client uses the market Worker for `/api/v1/gold/*` and uses the separate paper/collector Worker for `/api/forecasts`, `/api/entry-check` and POST alert operations.
- The market Worker source and matching paper/collector Worker source are included in this branch. The collector runtime implements the GOLD client's `/api/forecasts`, `/api/entry-check`, and Telegram subscribe/unsubscribe routes; `test-miniapp-api-contract.mjs` verifies path/method agreement and signed-initData validation. GET-only smoke #52648351112 passed on 2026-12-30: `/health` and `/api/forecasts` responded, 311 forecasts were reported, and Paper Engine was disabled. The health endpoint reported `telegram_delivery_configured=true`; this proves configuration presence only, not a user subscription or message delivery. The smoke did not test POST routes, active Worker version, Cron continuity or full D1 integrity. Source reproducibility is now improved, but deployment and remote schema provenance remain separate checks.
- GOLD UI must degrade honestly when either API is unavailable. Do not show demo forecasts, simulated PnL or successful collection without evidence.

## Data semantics

- Candle OHLCV describes aggregated trades over an interval.
- Order-book snapshots describe visible bid/ask liquidity at a point in time.
- Trade prints describe public executed market trades, not the user's account fills.
- Mark price and funding are separate exchange data series.
- Forecasts and candidate events are not accepted trades.
- Paper simulations are not actual fills.
- Telegram message delivery is not proof of execution or profitability.
