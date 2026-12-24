# GOLD SCALPER shadow collector

This directory contains an isolated, read-only BingX market-data collector and an **unactivated** server-side paper-ledger implementation. It never submits orders. The collector Worker has not been deployed. The default notification migrations `0003_contract_specs.sql` and `0004_telegram_alerts.sql` are pending remotely; the optional virtual ledger migration `optional-paper-ledger/0001_paper_ledger.sql` is outside Wrangler's default migration directory and has not been applied. The paper-cycle code is research-only until the account-deficit policy is defined and deployment is separately approved.

## Dedicated database

- Database name: `gold-scalper-research`
- D1 binding: `GOLD_RESEARCH_DB`
- Database ID is configured in `wrangler.toml`.
- Migrations applied by the scheduled notification collector: `migrations/0001_init.sql`, `migrations/0002_quotes.sql`, `migrations/0003_contract_specs.sql`, and `migrations/0004_telegram_alerts.sql`. The virtual ledger schema is isolated at `optional-paper-ledger/0001_paper_ledger.sql` and is not part of the default Wrangler migration directory.

## Deploy

The guarded deployment workflow is attached to the isolated `research/telegram-mini-app` branch. It runs only for an explicitly approved dispatch or a commit carrying the `[deploy-approved-gold-collector]` marker. It uses the `miniapp-worker-production` GitHub Environment and the account-scoped Cloudflare credentials.

The workflow validates the collector and local schema tests, applies pending migrations only to the dedicated `gold-scalper-research` D1 database, deploys only `gold-scalper-shadow-collector`, and verifies its `/health` endpoint. The Cron Trigger is configured for once per minute (UTC). This does not deploy or modify the main bot, FadeHost, production DB, Pages, or real trading.

## Read-only history export

The default scheduled-collector migration set creates market contract metadata and opt-in Telegram forecast/outbox tables only. It does not create `paper_accounts`, `paper_forecasts`, `paper_trades`, or `paper_events`, and does not seed a virtual account. The optional paper-ledger migration must be applied through a separate, explicitly approved procedure.

See [READ_ONLY_EXPORT.md](./READ_ONLY_EXPORT.md) for SELECT-only queries to inventory and export the currently applied 0001/0002 research D1 tables. The guide explicitly distinguishes source-code configuration from evidence of a deployed collector and does not assume migration 0003 exists remotely.

## What it records

- Closed BingX 1m and 5m candles for the fixed symbol `NCCOGOLD2USD-USDT`.
- One public top-of-book Bid/Ask price and size snapshot per scheduled minute via `GET /openApi/swap/v2/quote/bookTicker`.
- Collection-run status, candle count, quote count and timestamps.
- Data is collected only after public contract metadata says the contract is active and the trading schedule says the market is open.
- Candle rows are idempotent on (symbol, interval, open_time); quote rows are idempotent on (symbol, observed_at).

The API symbol still must be confirmed against the exact GOLD(XAU)-USDT instrument from a live BingX response. The collector fails closed if metadata/schedule do not match.

## Integrity rules

- Only UTC-aligned candles whose full interval has elapsed are accepted.
- At most the newest still-forming candle may be excluded from a response.
- A gap or additional invalid candle rejects that interval's collection; partial windows are not marked successful.
- Quotes must match the exact contract, have positive sizes, non-crossed Bid/Ask, and an exchange timestamp no older than 15 seconds.

## Deliberate limitations

- No historical backfill; data accumulates only after deployment.
- One quote snapshot per minute is not tick data. It cannot reconstruct intraminute spread changes, queue position, slippage, or actual fills.
- The server-side five-minute shadow cycle is implemented in `src/paper-cycle.js`, but is not active in a deployed Worker. Its intended behavior is to create closed-candle forecasts, reserve at most one virtual trade, attempt fills only on fresh Bid/Ask, and evaluate TP/SL/timeout from closed 1m candles plus a fresh executable quote.
- The read-only paper snapshot route `GET /api/paper/state` exists in source only. It is not a live endpoint until the dedicated collector Worker and D1 schema are deployed.
- The current published GOLD SCALPER preview continues to use its browser-side shadow forecast stream and localStorage history. Persistent server forecasts/trades are not yet the live source of truth. The proposed server ledger targets a maximum 10 USDT notional without leverage; actual quantity is rounded down to BingX contract precision and the resulting notional is stored.
- Paper execution blocks spreads wider than five contract price ticks and blocks quotes older than 90 seconds by Worker receipt time.
- Virtual exits use LONG Bid / SHORT Ask, BingX taker fee metadata, contract size, and a provisional one-tick-per-side slippage assumption. Same-candle TP/SL ambiguity is SL-first. M1 candle alignment uses the exchange quote timestamp captured at entry; a missing M1 candle after entry causes a conservative DATA_GAP exit at the next fresh executable quote.
- These are simulated research outcomes, not exchange fills. One quote snapshot per minute cannot reconstruct intraminute queue position or true execution.
- No credentials, account endpoints, trading endpoints or order permissions.
- No fallback to XAUT or arbitrary symbols.
- A successful collection is not evidence of a profitable strategy.

## Persistent virtual ledger (optional migration)

The isolated research D1 migration file `optional-paper-ledger/0001_paper_ledger.sql` is prepared but **not applied remotely** and is deliberately outside the default Wrangler migration directory. If separately approved and applied later, it will add:
- One seeded paper account: 100 USDT starting balance and 10 USDT fixed position notional.
- Forecast, virtual-trade and append-only event tables.
- A database-level unique partial index that permits at most one PENDING_ENTRY or OPEN virtual trade.
- Unique event keys for idempotent event writes.

The D1 repository is in `src/paper-store.js`. It uses D1 batch transactions for state changes and never calls BingX account or order endpoints. LONG entry/exit sides are Ask/Bid; SHORT entry/exit sides are Bid/Ask. Quantity is derived from the fixed notional and fill price. A close updates the account balance once and releases the active-trade pointer in the same transaction.

Schema and repository integration tests are part of the guarded deployment validation:
- `python3 test-paper-schema.py`
- `node --experimental-sqlite test-paper-store.mjs`

## Contract execution specifications

The collector reads and persists the public BingX contract metadata required for safe paper sizing:
- contract size;
- quantity and price precision;
- minimum quantity and minimum USDT notional;
- maker and taker fee rates.

If required sizing or fee metadata is missing, market-data collection may continue, but the virtual execution engine fails closed rather than inventing contract units or fee assumptions.

## Activation blockers (must be resolved before deployment)

- Define how the virtual account handles losses that exceed remaining equity: permitted negative balance/deficit, collateral or margin model, liquidation behavior, and maximum-loss policy. Current schema enforces a non-negative balance, so an over-equity close rolls back atomically; this is a safety property, not a complete account model.
- Verify the exact BingX GOLD contract symbol and public contract specifications against a live response.
- Diagnose the Cloudflare Git integration preview build failure recorded for PR #312 before deciding on collector deployment.
- Obtain explicit deployment approval before applying the default collector migrations or deploying the collector Worker. The optional paper-ledger migration requires a separate approval and is excluded from the collector's default migration command.


## Notification activation checkpoint — 2026-12-24

The read-only D1 audit job passed and reports only `0003_contract_specs.sql` and `0004_telegram_alerts.sql` pending; the SELECT audit made no changes. The separate Telegram token preflight failed because GitHub Environment `miniapp-worker-production` does not yet contain `GOLD_TELEGRAM_BOT_TOKEN`. Add the existing token for `@ZolotoAnalitiiikBot` directly in GitHub; never put it in source, a commit, or chat. Verify it with the read-only `getMe` preflight before requesting separately approved D1 migration and Worker/Cron activation. Static preview build success does not mean Pages were published or the Worker is deployed.
