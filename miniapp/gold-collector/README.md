# GOLD SCALPER — isolated market collector and paper engine

This Worker is an isolated research service. It reads public BingX market data and writes only to the dedicated `gold-scalper-research` D1 database. It never uses private account APIs and never submits, modifies or cancels exchange orders.

## Infrastructure

- Worker: `gold-scalper-shadow-collector`
- D1: `gold-scalper-research`
- Binding: `GOLD_RESEARCH_DB`
- Contract candidate: `NCCOGOLD2USD-USDT`
- Cron: once per minute
- Wrangler root: `miniapp/gold-collector`

## Collection

A BingX `100410` response is recorded in `collection_runs`. Subsequent Cron runs query the latest persisted rate-limit error and pause all collection for five minutes from the failed run's completion time. This survives Worker isolate restarts and requires no additional D1 migration. The in-memory endpoint cooldown remains an additional same-isolate guard. BingX's current API docs specify a fixed 300-second block on the affected endpoint after its rate limit is exceeded (UID 1-second window / IP 10-second window; one endpoint is isolated from others; retries during the cooldown do not extend it). BingX's support FAQ additionally describes `100410` as too many invalid requests in a short time and advises correcting invalid requests before resuming, checking endpoint/UID/IP quota dimensions, and using request queues, caching and applicable WebSocket subscriptions. The collector currently stores the endpoint and response message, but the historical D1 rows do not establish which quota dimension or invalid-request condition triggered the klines block. Do not assume the one-minute Cron interval alone is the root cause.


Each successful scheduled collection records:
- closed 1m and 5m candles (30 M1 and 26 M5 bars requested);
- one public best Bid/Ask and size snapshot;
- public contract size, quantity/price precision, minimum quantity/notional and maker/taker fee metadata;
- collection-run status.

The collector rejects forming, invalid, stale or gapped candles. It requires a matching active contract and an open BingX trading schedule. Quote timestamps must be no older than 15 seconds. Contract metadata is refreshed on each successful collection. Optional contract-spec writes are guarded so market-data collection can continue before migration 0003. The collector also inspects `PRAGMA table_info(collection_runs)` and writes only columns present in the remote schema: the required base columns are enforced, while `contract_specs_seen`, `contract_specs_history_seen`, and `decision_at` are optional. This preserves collection compatibility with the observed remote 0001+0002 schema without applying migrations or enabling the paper engine.

## Server-side virtual engine

`src/shadow-engine.js` is called after each collection attempt only when `GOLD_PAPER_ENGINE_ENABLED` is explicitly set to the exact string `true`. It can expire pending entries even when collection fails; fills and closes require fresh quote and contract data and fail closed otherwise. The checked-in default remains `false`.

- Existing pending/open virtual trades are managed every minute.
- New candidate forecasts are evaluated only at five-minute boundaries, using at least 22 continuous closed M1 and 22 continuous closed M5 candles.
- Experimental model v1: M5 EMA 8/21 trend alignment + M1 EMA 5/13 momentum + bullish/bearish candle and volume confirmation; M1 ATR sets levels.
- Entry zone: ±0.10 ATR around the executable entry quote; pending window: 90 seconds.
- TP distance: 1.25 ATR; SL distance: 0.90 ATR.
- Maximum virtual holding time: 10 minutes.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Quantity is derived from the fixed 10 USDT notional, contract size and quantity precision; missing/stale sizing or taker-fee metadata blocks execution.
- Fees use the trade's immutable taker-fee snapshot. Slippage is charged conservatively at one contract price tick per side. Spread is naturally included by the Ask/Bid execution sides.
- Only one virtual trade can be active globally. Other forecasts remain observation-only.
- NO_TRADE and NOT_FILLED do not change the virtual balance.
- The historical replay applies SL-first if both TP and SL are touched in one M1 bar, then uses the worse of the stop level and the first stored executable Bid/Ask after that bar. This is a conservative quote-bound estimate, not a tick-verified intrabar fill.

This is an experimental candidate model, not a validated trading strategy. It has not been independently replayed or shown to have positive expectancy. A single quote snapshot per minute cannot reconstruct tick-level execution, spread evolution, queue position or intraminute stop/target ordering. Live shadow results must be treated as approximate paper observations, not proof of fill quality or profitability.

## Read-only Mini App API

- `GET /health`: service status.
- `GET /api/v1/paper/snapshot?limit=30`: virtual account, active trade, recent forecasts/trades and aggregate statistics.
- CORS is allowed only for `https://danil0555.github.io`. Local browser smoke tests deliberately skip the remote paper API rather than weakening the production CORS allowlist.
- Public API exposes GET/OPTIONS only. No public forecast/trade mutation endpoint exists.

The Mini App reads this server snapshot from the dedicated Worker. Browser-local forecast previews remain separately labelled and are not the source of truth for virtual balance or execution.

## D1 schema and deployment gates

- `0001_init.sql`: market candles and collection runs.
- `0002_quotes.sql`: quote snapshots.
- `0003_paper_ledger.sql`: seeded 100 USDT paper account, 10 USDT fixed position notional, forecasts, trades, event journal, current and timestamped contract metadata, and engine-run journal.
- `0004_history_export_indexes.sql`: read-only history-export indexes.
- `0005_collection_decision_time.sql`: `collection_runs.decision_at` and its export index.

The current remote D1 database was last inspected by the user and had only migrations 0001 and 0002 applied. Migration 0003 also adds `contract_specs_seen` and `contract_specs_history_seen`, the two columns missing from the observed remote schema. Applying migrations 0003–0005 is a remote schema change and remains blocked on separate explicit approval. The manual deployment workflow applies all pending migrations before deploying the Worker; do not trigger it as a casual CI rerun.

Migration 0003 is present in the repository but has NOT been applied to remote D1. The Worker code has NOT been deliberately deployed with the new paper engine. The approval-gated deployment workflow must remain unused until the code, tests, token permissions and migration plan are reviewed and the user explicitly approves the remote change. Automatic branch builds, if enabled in Cloudflare, do not imply that remote migration 0003 was applied.

## Validation

- `node miniapp/gold-collector/test.mjs`
- `node --experimental-sqlite miniapp/gold-collector/test-paper-store.mjs`
- `node --experimental-sqlite miniapp/gold-collector/test-shadow-engine.mjs`
- `python3 miniapp/gold-collector/test-paper-schema.py`
- `python3 miniapp/gold-collector/test-d1-upgrade-preflight.py` — reproduces the observed remote 0001+0002 schema, then locally applies 0003–0005 and checks collector success/error inserts.

These tests use local in-memory SQLite to verify schema constraints, atomic ledger transitions, concurrency, stale-data guards, entry/exit sides, timeout, fees, slippage, SL-first ambiguity handling and the read-only API. They do not prove live deployment or strategy profitability.


## Historical quote-snapshot replay

`src/historical-replay.js` replays the same v1 forecast and virtual execution rules against exported D1 candle, quote and `contract_specs_history` rows. It reports forecast/observation counts, fills, NOT_FILLED, closed trades, fees, one-tick-per-side slippage, net P&L, drawdown and quote gaps. It uses only the configured GOLD symbol and timestamp-valid contract metadata.

The replay is deterministic and offline. It is not yet a result from the live D1 dataset: remote migration 0003 is still unapplied, and no live historical performance claim exists. The replay intentionally uses stored one-minute Bid/Ask snapshots; it cannot infer tick-level execution or intraminute order of TP/SL events. When both levels are crossed in one M1 bar, it resolves SL-first and bounds the exit using the worse of the stop and the first executable quote after the bar.


## Normalized historical export contract

The offline chronological holdout runner accepts one UTF-8 JSON object with these top-level fields:

- `m1Candles`: rows with `symbol`, `interval: "1m"`, `open_time`, `open`, `high`, `low`, `close`, `volume`, `collected_at`.
- `m5Candles`: same candle fields with `interval: "5m"`.
- `quotes`: rows with `symbol`, `observed_at`, `bid`, `ask`, `bid_qty`, `ask_qty`, `collected_at`.
- `contractSpecsHistory`: rows with `symbol`, `collected_at`, `contract_size`, `quantity_precision`, `price_precision`, `taker_fee_rate`, `min_quantity`, `min_notional_usdt` (maker fee may also be included).
- `collectionRuns`: every corresponding `collection_runs` table row with `run_id`, `started_at`, `completed_at`, `status`, `candles_seen`, `quotes_seen`, `contract_specs_seen`, `contract_specs_history_seen`, and `error`. Include both successful and failed collection attempts for the complete development/holdout period.
- `sourceCounts`: same-snapshot D1 table counts with `gold_candles`, `gold_quotes`, `contract_specs_history`, and `collection_runs`. `gold_candles` is the combined M1+M5 row count. Every count must exactly match the number of exported rows.
- Optional `initialBalanceUsdt` and `positionNotionalUsdt`; defaults are 100 and 10 USDT.

All timestamps are Unix epoch milliseconds (integer numbers), not seconds or ISO strings. Candle `open_time` is the candle start; `collected_at` must be at or after its close. Quote `observed_at` is the exchange snapshot time and `collected_at` is local collection time. Contract metadata is timestamped by `collected_at`. Numeric values must be JSON numbers, not formatted strings.

The runner validates every row for the configured GOLD symbol before replay. It rejects malformed OHLC envelopes, wrong/misaligned candle intervals, negative volume, duplicate candle/quote/spec timestamps, locked/crossed or zero Bid/Ask, invalid quote sizes or excessive observation delay, numeric strings instead of JSON numbers, and invalid contract sizing/precision/fee metadata. It fails the whole export closed rather than silently dropping malformed rows. Rows for other symbols are ignored.

The runner first reconciles the exported array lengths to the same-snapshot D1 `sourceCounts` manifest, rejecting any source-table count mismatch. The read-only Worker export endpoint is `GET /api/v1/history/export`; it is disabled unless the separate `GOLD_HISTORY_EXPORT_TOKEN` secret is configured (minimum 24 characters) and the caller supplies the matching Bearer token. CORS is restricted to the Telegram Mini App Pages origin. Export `to` must be at least five minutes in the past, and candle rows persisted after that frozen end plus unfinished collection runs are excluded. The token is not configured in this repository and no Worker deployment or secret change is part of this task. It then reconciles every stored quote snapshot to exactly one successful `collection_runs` row, checks the recorded success/error counters, rejects overlapping run intervals and collection-run start gaps over 120 seconds, and reports successful/failed source-run counts separately for development and holdout. This makes the exported source table part of the holdout integrity contract; exporting only the four market-data arrays is insufficient. It also requires each successful run's `contract_specs_seen` and `contract_specs_history_seen` flags to agree with one another and reconciles every timestamped contract metadata history row to exactly one successful run. Missing or orphaned metadata rows, or metadata recorded in a run that says it was not persisted, invalidate the export.

Example:

```sh
node miniapp/gold-collector/run-historical-holdout.mjs writes reports exclusively and refuses to overwrite an existing output file, preserving reviewed report artifacts. \
  --input gold-scalper-export.json \
  --holdout-start 2026-12-01T00:00:00Z \
  --output gold-scalper-holdout-report.json
```

This runner does not fetch or export remote D1 data. Obtain a consistent, read-only export of candles, quotes and timestamped contract metadata only after the required D1 schema exists and the user has authorized the export. Keep the original export immutable and record its checksum alongside any report. Never tune the model on the holdout window.

The CLI embeds a `provenance` object in each report with the exact input file's `inputSha256` (SHA-256 hex digest) and `inputBytes`. This binds the report to the original immutable export without adding nondeterministic wall-clock fields. Keep the original file; the checksum is not a substitute for retaining it.


## Read-only preview publication

- `.github/workflows/gold-scalper-preview-pages.yml` can publish the static root Mini App plus this branch's GOLD SCALPER UI to the existing GitHub Pages site.
- Publication is explicitly gated: workflow dispatch requires `confirm_gold_scalper_preview=true` (default false), or a commit message must contain `[publish-approved-gold-preview]`.
- This static-only workflow does not deploy a Worker, apply D1 migrations, or include collector source in the public artifact. The read-only market proxy is already validated separately; the server paper-ledger panel remains unavailable until the dedicated collector/D1 deployment is separately approved.
- No real orders, private account API, leverage or exchange position access is involved.


## Holdout v4 coverage and source reconciliation gates

The chronological holdout report now refuses to calculate replay metrics unless **each** development and holdout window contains at least 60 quote snapshots, at least 60 closed M1 intervals and 12 closed M5 intervals, at least 90% bidirectional M1 quote/candle coverage, at least 90% M5 close/quote coverage, no quote-snapshot gap over 90 seconds, and 90% or better coverage by fresh contract metadata (maximum metadata age: five minutes). Each quote is attributed to one UTC M1 close minute only; a snapshot cannot be reused to claim coverage for two candles. The report also exposes source row counts, quote gaps, maximum quote gap, M1/M5 candle gaps, bidirectional candle/quote coverage and contract-spec coverage.

These are minimum data-integrity gates, not statistical-power thresholds. Passing them does not make a short holdout statistically meaningful and does not establish positive expectancy. Longer independent development and holdout windows are still required.


### Persistence-time-aware candle coverage
Coverage now also requires each matched M1/M5 candle to have been persisted no later than its matching quote snapshot (`candle.collected_at <= quote.collected_at`). A candle whose close time aligns with a quote minute but which arrived after that quote can no longer inflate coverage. Regression tests independently delay holdout M1 and M5 persistence timestamps and require the respective coverage gates to fail.


## Preview composition and limits

The read-only static preview combines the current Telegram Mini App shell pinned to research revision `5703835b507b440f43127fca8e764a3822b4779d` with the isolated GOLD SCALPER UI from the feature branch. The preview build verifies the active `NCCOGOLD2USD-USDT` contract and fresh M1 candles through the existing read-only market proxy. It packages no Worker or collector source, applies no D1 migration, and does not start scheduled collection. The server paper-ledger API is deliberately disabled in this preview; the 100 USDT value is a planned deposit, not an active balance. Local forecasts are observations, not trades or exchange orders.


## Read-only historical export API (not deployed)

The Worker code now includes `GET /api/v1/history/export?from=<epoch-ms>&to=<epoch-ms>&limit=500`. It returns paginated M1/M5 candles, Bid/Ask quote snapshots, contract-spec history, and per-run collection ledger rows. The response includes total source counts, returned counts, per-table continuation cursors, and `hasMore` flags. Each request is limited to a 90-day range and at most 1,000 rows per table. Cursor pagination uses stable composite keys for quote snapshots and collection runs. The `from`/`to` range is based on the recorded engine decision timestamp (`collection_runs.decision_at`), not merely quote-fetch time. The API includes a 120-second source lookback before `from` (`range.sourceLookbackFrom`) for quotes, contract metadata, and M1/M5 candles; the candle queries also include the M1/M5 warm-up bar that closes exactly at the source boundary. Quotes and contract metadata are included only when they reconcile to a collection run whose decision timestamp is inside the requested range. `range.sourceRunLookbackFrom` extends the run-start query by the 50-second maximum collection duration so a run that began just before the lookback can still be reconciled. Collection attempts are capped at 50 seconds so the one-minute cron does not intentionally create overlapping run records. The holdout report splits development and holdout by `decision_at`, and replay consumes the recorded decision events—including failed collection runs—rather than treating quote-fetch time as the decision time. `to` is exclusive, at least five minutes old, and counts plus page rows are read in one D1 batch snapshot.

The endpoint is read-only and deliberately excludes all `paper_*` tables. It fails closed if D1 is missing or returns malformed result shapes. Regression tests use a fake D1 binding and assert that every SQL statement is SELECT-only. The endpoint is code-only until the separately approved Worker deployment and D1 migration; no remote migration or deployment has been run.

Migration `0004_history_export_indexes.sql` adds indexes for the export's persistence-time quote scan and collection-run keyset pagination. It is included in local schema tests but has not been applied to remote D1.


## Paginated local D1 export downloader

`download-history-export.mjs` downloads all pages from the protected read-only history endpoint and assembles the normalized JSON input expected by `run-historical-holdout.mjs`. It validates the decision-time basis, stable source counts and range manifest on every page, checks per-table cursors, rejects duplicate rows, and requires final downloaded row counts to match the D1 source manifest. The output is created with exclusive file creation (`wx`) so an existing export is never overwritten.

Example (run only after the history endpoint is deployed and its dedicated token is configured):

```sh
GOLD_HISTORY_EXPORT_TOKEN="$GOLD_HISTORY_EXPORT_TOKEN" \
  node miniapp/gold-collector/download-history-export.mjs \
  --base-url "https://<collector-worker>.workers.dev" \
  --from <START_EPOCH_MS> \
  --to <END_EPOCH_MS> \
  --limit 500 \
  --output gold-scalper-export.json
```

The token must be supplied through the environment; never put it in source control, command history, a URL, or the exported JSON. Use a fixed end timestamp at least five minutes old and no wider than 90 days. Keep the original JSON export immutable; the holdout runner records its SHA-256 and byte length in the report provenance. This downloader does not deploy the Worker, create the token, apply D1 migrations or activate the paper engine.


## Paper engine activation boundary

Applying the D1 schema does **not** authorize or enable the virtual trading cycle. The scheduled Worker invokes `runShadowEngine` only when the Worker environment contains the exact string `GOLD_PAPER_ENGINE_ENABLED=true`. If the variable is absent, false, differently cased, or supplied as a Boolean rather than the string, the engine stays disabled; collection and decision-time audit continue independently. Do not configure this variable during collector/data-quality rollout. Enabling it is a separate explicit activation decision after margin, execution, replay and settlement gates have been reviewed.

The checked-in `wrangler.toml` pins `GOLD_PAPER_ENGINE_ENABLED = "false"` as the deployment default, and Collector CI asserts both this config value and the exact-string runtime guard. Do not change the default as part of data collection deployment.


## Isolated M1 historical backfill candidate (not connected to D1)

`backfill-m1.mjs` is a separate, bounded public-market-data utility for investigating missing M1 candles. It is not imported by the Worker, scheduled handler, paper engine, or D1 repository.

- Default invocation is plan-only: it performs no network request and writes no file.
- Network access requires an explicit `--fetch` flag.
- Range is limited to seven days; requests are paginated in chunks of at most 300 bars, one at a time, with at least 1.5 seconds between request starts.
- Any HTTP/API error (including BingX 100410), malformed payload, invalid OHLCV row, or duplicate timestamp stops the run. There is no automatic retry.
- Output is a normalized candidate JSON file created with exclusive `wx`; existing files are never overwritten.
- Missing minutes are listed explicitly. No interpolation, synthetic bars, D1 insert, quote reconstruction, mark-price reconstruction, or collection-run attribution is performed.

Example plan-only command:

```sh
node miniapp/gold-collector/backfill-m1.mjs --from <START_EPOCH_MS> --to <END_EPOCH_MS> --output gold-m1-candidate.json
```

Only after reviewing the printed plan, add `--fetch` to make the bounded public GET requests. The output is a research candidate, not an approved import file and not a substitute for the original D1 export. The downloader has not been run against BingX in this task.


## Offline Last Price vs Mark Price diagnostics

`diagnose-last-mark-m1.mjs` compares the two normalized candidate JSON files already produced by the isolated backfill utilities. It is offline: no network requests, D1 access or database writes. It requires identical symbol and UTC range, preserves source metadata and reports coverage, missing timestamps, flat bodies, zero-range Mark bars, repeated unchanged Mark closes and absolute close divergence. It never repairs or filters input rows. The default repeated-close run threshold is five minutes.

```sh
node miniapp/gold-collector/diagnose-last-mark-m1.mjs \
  --last gold-m1-7d-20261224.json \
  --mark gold-mark-m1-7d-20261224.json \
  --output gold-last-mark-diagnostics.json
```

The Mark endpoint's observed all-zero volume is explicitly treated as unavailable, not liquidity. LAST_PRICE candles are research inputs, MARK_PRICE is a separate reference/liquidation-price series, and neither is an executable fill. Historical bid/ask or trades, decision-time provenance, fees, funding, contract specifications, maintenance-margin tiers and liquidation/closing-fee rules remain prerequisites for financially meaningful execution replay. Collector Validation runs the offline unit tests; this command does not download the historical artifacts itself.


## Historical funding and trading-schedule evidence (manual, research-only)

`capture-funding-schedule.mjs` captures settled historical funding records for a bounded UTC range (maximum seven days) and the contract's current public trading-schedule response. It is not connected to the replay engine or D1.

- Default mode is plan-only; `--fetch` is required for exactly two public GETs.
- Funding uses BingX `GET /openApi/swap/v2/quote/fundingRate`, with a half-open `[from,to)` range and at most 1,000 returned records. Duplicate timestamps, wrong symbols, out-of-range events, missing/non-finite rates or invalid mark prices fail closed. There are no retries.
- Trading schedule uses `GET /openApi/swap/v1/quote/tradingSchedule`. This endpoint returns a rolling seven-calendar-day schedule starting at 00:00 UTC+08:00, not the requested historical window. Its `marketStatus` is current status, not a historical suspension timeline. A missing contract is reported as unresolved eligibility/mapping, never as proof that no trading sessions existed.
- The output is exclusively created (`wx`), preserves funding records and schedule sessions separately, and records the capture timestamp. No D1/database writes, import, normalization into candles or paper-engine integration occurs.
- The manual GitHub Actions workflow `GOLD SCALPER bounded funding and schedule evidence` is the only live acquisition entry point. It requires explicit UTC epoch-ms `from` and exclusive `to` inputs. Collector Validation runs offline unit tests for both endpoints' payload validation and fail-stop behavior.

Example plan-only:

```sh
node miniapp/gold-collector/capture-funding-schedule.mjs \
  --from <START_EPOCH_MS> --to <END_EPOCH_MS> \
  --output gold-funding-schedule-evidence.json
```

Append `--fetch` only after reviewing the range. Funding events may be sparse or absent; do not treat an empty result as zero funding without confirming contract support and API semantics. The schedule endpoint's seven-day rolling UTC+08:00 window must be interpreted using its returned timestamps, not the funding query range. No live funding/schedule fetch has been run as part of implementation.

### Funding and contract evidence capture

`capture-funding-schedule.mjs` is a bounded, manual research collector. It fetches four public endpoints sequentially with at least one second between request starts: historical settled funding events, the current seven-calendar-day trading schedule, current contract metadata, and the current premiumIndex funding snapshot. Default mode is plan-only; `--fetch` is required for public requests. It has no database writer/import path and fails closed without automatic retries.

The historical funding endpoint returns one `fundingRate` and associated `markPrice` per settled event. It does not expose separate historical LONG and SHORT rates or account-level realized cashflows. The current premiumIndex endpoint additionally exposes current `fundingIntervalHours`, `minFundingRate`, `maxFundingRate`, `lastFundingRate` and `nextFundingTime`; these are current snapshots, not historical parameter series. The contract metadata endpoint captures current status, sizing, precision, fee and API open/close fields. Do not backfill today's contract metadata into past replay intervals.

BingX's Fee Schedule explicitly states that Global Indices, Forex, Commodities and other non-Crypto markets can have different funding values for long and short orders. Since GOLD is identified as `nonCryptoCommodity`, do not apply the generic crypto perpetual sign convention to this contract's single historical `fundingRate` value. Direction-specific historical cashflows remain blocked until contract-specific payer/payee semantics or authoritative realized settlement records are available.

The tradingSchedule endpoint returns a rolling seven-calendar-day forward schedule in UTC+08:00 and current market status, not historical session/suspension history. For future evidence, contract status and schedule must be timestamped repeatedly; an isolated current snapshot cannot reconstruct past pauses. Public contract metadata distinguishes active/offline and API open/close flags; error 109415 can indicate a non-crypto contract is currently paused, but only a contemporaneously timestamped observation can evidence that state.

Official references:
- https://bingx.com/en/support/articles/360027240173
- https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md


### Funding evidence freshness and execution constraints

The v2 evidence artifact keeps raw endpoint values and adds a separate `dataQuality` block. The premiumIndex `updateTime` is compared with the response capture time using a 60-second research freshness threshold; `STALE`, `UNKNOWN` or `CLOCK_SKEW` means its mark/index/funding snapshot must not be consumed as a current live value. This does not invalidate the historical settled funding records.

The schedule response capture time is recorded separately from its `updateTime`. That schedule timestamp is treated as a configuration-update timestamp, not a query heartbeat; its age alone is not proof that the returned schedule is stale. The active session at response capture is reported only when exactly one returned interval covers that instant; otherwise it is `UNKNOWN`. Contract metadata records retrieval time but the endpoint does not expose a source update timestamp.

Contract size, quantity precision, minimum quantity/notional and maker/taker fees are evidence fields only at this stage. Do not interpret `size` as quantity step, derive margin/max loss from notional, or use current fee/spec snapshots for historical periods. Historical funding cashflows remain blocked until GOLD-specific LONG/SHORT settlement semantics are confirmed.


 
### Funding evidence in chronological holdout reports (v7)

The normalized holdout dataset may optionally include the complete `fundingEvidence` object from `capture-funding-schedule.mjs` (schema `gold-scalper-funding-schedule-evidence-v2`). When present, the holdout builder:
- validates the bundle schema, exact GOLD symbol, capture timestamp, half-open requested range, returned count, every event, and duplicate timestamps;
- requires a non-empty event bundle's requested range to cover the entire replay decision-time window;
- partitions events at the chronological holdout boundary using the same split convention as quote decisions (before boundary = development; at/after = holdout);
- passes the matching event observations into each independent replay and emits the evidence manifest in the report, while the CLI's input SHA-256 binds the report to the exact supplied bundle.

The replay annotates events inside an open virtual-position interval and marks entry/exit boundary matches ambiguous. No funding amount is calculated or applied to PnL, equity or balance. The evidence manifest explicitly records that direction-specific GOLD settlement semantics remain unconfirmed. Omit `fundingEvidence` when no verified v2 artifact is available; older normalized datasets remain valid without it.

Example normalized dataset shape (include the complete captured evidence object, not hand-copied selected fields):

```json
{
  "m1Candles": [],
  "m5Candles": [],
  "quotes": [],
  "contractSpecsHistory": [],
  "collectionRuns": [],
  "sourceCounts": {},
  "fundingEvidence": {
    "schema": "gold-scalper-funding-schedule-evidence-v2",
    "symbol": "NCCOGOLD2USD-USDT",
    "capturedAt": 0,
    "requestedRange": { "from": 0, "to": 1, "toExclusive": true },
    "funding": { "returned": 0, "records": [] }
  }
}
```

The example is structural only; epoch values and funding rows must come from the original verified evidence artifact.


 
### Historical Mark Price in holdout replay (v8)

The normalized dataset may optionally include the complete `markPriceEvidence` object emitted by `backfill-mark-m1.mjs` (`gold-scalper-mark-m1-backfill-candidate-v1`). The holdout builder verifies the exact GOLD symbol, 1m interval, `MARK_PRICE` designation, generated timestamp, half-open range, declared counts, zero missing timestamps, every OHLC envelope, unique timestamps, and a complete consecutive minute grid covering the full replay decision window.

Mark candles are partitioned at the holdout boundary and passed to each independent replay. Each open trade receives separate `markPriceObservations` with OHLC, full-minute vs partial-boundary classification, and whether Mark OHLC touched the trade's TP/SL reference levels. These flags are diagnostic only: a Mark Price touch never creates an executable fill, closes a position, changes PnL/balance, or asserts liquidation. The report's `markPriceResearch` section explicitly leaves liquidation unmodeled until historical margin tiers/maintenance amounts, fees and dual-price Mark/Last trigger rules are available.

Mark Price volume is retained as source data only. The known BingX Mark Price endpoint returned zero volume throughout the sampled archive; it must not be used as trade volume or liquidity. Last Price candles and Bid/Ask quote snapshots remain separate and continue to determine replay execution. The evidence manifest binds the report to the exact candidate range and source endpoint; the CLI's input SHA-256 covers the complete embedded archive.


 
### GOLD maintenance-margin evidence requirements

BingX published GOLD(XAU) maintenance-margin changes effective 2026-01-18 and 2026-05-19 (UTC+1). The May notice explicitly states that positions already open retain their previous maintenance-margin rate; the latest schedule applies to newly opened positions. Therefore the replay must bind each position to an effective-dated tier version at entry. A current tier table cannot be applied retroactively.

BingX's `GET /openApi/swap/v1/maintMarginRatio` endpoint is documented in the HMAC-authenticated Swap Trade API. It requires a timestamp, API key and signature. The public reference documents only a `tiers` array, without its inner field schema or a historical-version query. This project has not accessed account credentials or called the private endpoint. The linked old-tier web page did not expose numerical GOLD rows in the fetched content.

Required evidence before liquidation accounting:
- exact GOLD contract identifier and tier table version;
- lower/upper notional bounds, maintenance-margin rate and maintenance amount for every tier;
- effective-from/effective-to timestamps and the source publication;
- initial-margin/leverage limits and fee/closing-fee rules for the same version;
- position-entry binding to the applicable rule version.

Until verified tables are available, liquidation remains `NOT_SIMULATED`. Do not hardcode illustrative values, infer missing tiers, or apply a later schedule to grandfathered positions.


Additional scope guard: BingX's 2026-09-30 general TradFi risk-control notice describes temporary session restrictions and leverage limits; it is not a historical GOLD maintenance-margin tier table. Funding-frequency notices for PAXG(GOLD) and XAUT(GOLD), and margin notices for other XAU currency pairs, belong to separate instruments. Do not apply those values or schedules to `NCCOGOLD2USD-USDT`. A bounded search found no later public maintenance-margin notice explicitly naming this exact contract after 2026-05-19; this does not prove that no platform-side changes occurred. Keep liquidation `NOT_SIMULATED` until exact contract mapping and effective-dated numerical tier tables are evidenced.



### Commodity Perpetual session-close risk adjustment

BingX's official Commodity Perpetual Futures article states that five minutes before market close the maintenance margin rate increases by 2.5% on top of its current value; its example is 1.000% → 1.025%, so the documented interpretation is a relative multiplier of 1.025 (not +2.5 percentage points). The uplift affects existing positions. During non-trading sessions, opening/closing positions and new/modified orders are unavailable, but funding deductions may continue. The article also says the first-five-minutes 20x Take-Profit cap was removed for GOLD/SILVER effective 2026-01-16. Source: https://bingx.com/support/articles/14044674770447

Do not apply this rule to the API symbol `NCCOGOLD2USD-USDT` until the product page GOLD(XAU)USDT is authoritatively mapped to contract_id `101773` / that API symbol. If confirmed, replay needs historical session-close boundaries and a temporary ×1.025 MMR uplift during the five-minute pre-close window, including for already-open positions, layered on top of each position's grandfathered base tier version. This is separate from the May 19 base-tier grandfathering rule. Funding may accrue during closure, so session closure does not imply a risk-free pause. Liquidation remains `NOT_SIMULATED` until base tier rows, effective dates, session history, fee inputs and dual-price triggers are verified.


### GOLD(XAU) product identity and Commodity Perpetual rule reconciliation — 2026-12-24

Official-source cross-check strengthened the identity chain for the research contract:
- BingX's 2026-01-13 maintenance-margin notice explicitly names `NCCOGOLD2USDUSDT` (without the API separator hyphen) and states that an adjustment applies to newly opened positions while existing positions retain their prior rate.
- BingX's 2026-02-09 TradFi rename notice says the displayed underlying name `GOLD` becomes `GOLD(XAU)` effective 2026-02-10 and explicitly says this is a display-name change only, not a trading change.
- The current official trading page is `/en/tradfi/perpetual/GOLD(XAU)-USDT`; the independently captured public contracts endpoint reports API symbol `NCCOGOLD2USD-USDT`, asset `NCCOGOLD2USD`, contract_id `101773`.

Assessment: the alias chain from the exact maintenance-notice symbol to the renamed GOLD(XAU) display name and the API symbol is HIGH-CONFIDENCE. However, the public trading page does not expose contract_id 101773 in its fetched content, and the rename notice does not print the API symbol. Keep the final page-to-contract_id join labelled NOT_DIRECTLY_CROSS_LINKED until a public response or official source contains both identifiers together. Do not describe the mapping as fully proven at the contract-ID level.

The official Commodity Perpetual article applies to the commodity product family and states: no opening/closing or new/modified orders during non-trading sessions (cancellations allowed); funding may continue during closure; the MMR increases by 2.5% relative (example 1.000% to 1.025%) in the five minutes before close and affects existing positions; dynamic maximum leverage for new positions may also change before close. It says the GOLD/SILVER first-five-minute 20x TP cap was removed effective 2026-01-16. Apply these as required product-family replay rules only after the remaining historical session/effective-parameter evidence is obtained. The ×1.025 uplift is multiplicative, not +2.5 percentage points.

Funding documentation conflict: the Commodity Perpetual FAQ describes the generic positive/negative payer convention, while BingX's Fee Schedule section 1.3.4 states that long/short funding values may differ for non-Crypto markets including commodities. Since this contract is identified as nonCryptoCommodity, retain BLOCKED_DIRECTION_SPECIFIC_GOLD_SETTLEMENT_SEMANTICS until a contract-specific GOLD settlement rule or authoritative realized settlement records resolve the conflict. Do not infer cashflows from the generic sign statement alone.

No numerical GOLD maintenance-margin tier table or maintenance-amount schedule was recovered. The authenticated `maintMarginRatio` endpoint remains uncalled; no credentials were used. Current/forward tradingSchedule is not a historical session archive. Liquidation remains NOT_SIMULATED.

Sources:
- https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingx.com/ru/support/articles/15132815911951
- https://bingx.com/en/tradfi/perpetual/GOLD(XAU)-USDT
- https://bingx.com/en/support/articles/14044674770447
- https://bingx.com/en/support/articles/360027240173


### GOLD(XAU) 24/7 schedule qualification — 2026-12-24 follow-up

The updated BingX TradFi FAQ (displayed as updated 2026-08-03; article note says updated 2026-04-01) explicitly lists GOLD (XAU) among instruments enabled for 24/7 trading, while warning that temporary suspensions can still occur due to unstable market data sources or holidays. It directs users to Info → Trading hours for the latest schedule. This is stronger and more product-specific than generic commodity-futures descriptions of weekly market hours. Do not assign a routine weekly closure to GOLD(XAU) by analogy with other commodities; model it as 24/7 with possible exceptional, time-bounded suspensions unless a historical schedule proves otherwise.

The same FAQ describes TradFi funding as settled every 4–8 hours and gives the usual positive-long-pays / negative-short-pays convention. However, the separate Fee Schedule non-crypto section says long/short funding values may differ for commodities. Preserve this source conflict: the generic FAQ does not by itself establish the actual historical LONG/SHORT cashflow for this exact contract. Use observed settled event timestamps; do not hardcode a cadence or infer amounts/direction until GOLD-specific terms or realized settlement records resolve the discrepancy.

The FAQ also describes time-dependent restrictions near weekly market boundaries and event-driven leverage reductions for new positions. Because GOLD(XAU) is listed as 24/7, do not assume those weekly close windows occur for this product. They may matter only during an actual exceptional suspension/market-close event if BingX applies the commodity rule there; historical trigger timestamps and contract-specific applicability are not yet available. The five-minute pre-close ×1.025 MMR rule remains a conditional rule, not a continuously active uplift.

Source: https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs


### Maintenance-margin archive endpoint follow-up — 2026-12-24

Rechecked both official maintenance-margin announcements and followed their “previous values” links. The Jan 13 announcement explicitly names `NCCOGOLD2USDUSDT`; the May 19 announcement names `GOLD(XAU)`. Both state that existing positions retain their prior MMR schedule and only new positions in a symbol with no current open position take the updated schedule. Both describe the USDⓢ-M formula `notional × MMR − maintenance amount` and say the numeric maintenance amount is published on the maintenance-margin rules page.

The “previous values” links on both announcements currently resolve/redirect to the generic old-maintenance-margin page for `BTC-USDT`, not a GOLD-specific page. The fetched page text contains no GOLD tier table. This is now a reproducible official-link failure, not merely a failed search. Do not copy BTC tier values or use the generic CFD XAUUSD margin example as a substitute: that is a different product (CFD, not NCCOGOLD2USD-USDT Perpetual).

The 2026-08-03 updated TradFi FAQ explicitly lists GOLD(XAU) as 24/7, while warning that temporary suspensions may still occur. It says TradFi funding is settled every 4–8 hours and gives the generic positive-long-pays/negative-short-pays convention. Preserve the previously documented conflict with the separate Fee Schedule non-crypto clause that long/short funding values may differ for commodities. Therefore: use observed event timestamps; do not hardcode a 4h schedule or calculate directional funding cashflows from a single scalar rate until the exact contract settlement semantics are resolved.

The FAQ also describes generic pre-close restrictions for instruments with weekly sessions, but GOLD(XAU) is explicitly 24/7. Do not schedule routine weekly close windows for GOLD. Exceptional suspension/closure periods may still occur; only apply close-window MMR uplift or trading restrictions when an actual timestamped GOLD suspension/session boundary is evidenced. The separate 2026-09-30 TradFi risk-control notice gives temporary leverage limits for new positions (including GOLD XAU) in affected periods, but it does not provide historical event timestamps or the MMR tier table. It must not be used as a permanent leverage setting.

Additional negative finding: official generic CFD XAUUSD margin examples/tier values are explicitly CFD product data, denominated in USDx and with a different execution/margin model. They are not applicable to this USDⓢ-M Perpetual contract and must not enter replay.

Remaining hard blockers: (1) numeric GOLD effective-dated MMR tiers and maintenance amounts; (2) direct contract/page identity evidence for contract_id 101773; (3) timestamped exceptional suspension history and dynamic leverage events; (4) contract-specific long/short funding settlement semantics. Authenticated `maintMarginRatio` remains intentionally uncalled and no API credentials were accessed. Liquidation remains NOT_SIMULATED.

Official sources checked:
- https://bingxservice.zendesk.com/hc/nl/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/nl/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
- https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingxservice.zendesk.com/hc/en-001/articles/17088838065807-CFD-Margin-Calculation


### 2026-12-24: temporary TradFi risk controls and dual-price liquidation evidence

BingX's 2026-09-30 TradFi risk-control notice documents time-dependent restrictions near session boundaries and dynamic maximum-leverage reductions for new positions. The notice says existing positions are unaffected, but its two GOLD(XAU) temporary-leverage tables conflict (200x in one table, 50x in another). This is unresolved publication inconsistency, not a usable numeric parameter. Do not hardcode either value or infer historical activation times.

The current GOLD(XAU)-USDT trading page states that liquidation is triggered only when both Last Price and Mark Price reach the liquidation line. Existing Mark Price touch annotations in the replay are not a liquidation engine: they do not evaluate the combined trigger, tiered maintenance margin, remaining margin, or closing fees. A single-series touch must never be labelled liquidation.

The public API reference lists `GET /openApi/swap/v1/maintMarginRatio`, but only documents a `tiers` array without a usable inner schema. No public numerical GOLD tier/maintenance-amount table was recovered. Do not call authenticated account endpoints or use credentials. Liquidation stays `NOT_SIMULATED` until effective-dated tier values, maintenance amounts, initial margin, close fees, position grandfathering, and the dual-price trigger are represented and tested.

Sources: https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX ; https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT ; https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-trade/api-reference.md


### Risk-control notice interpretation correction — 2026-12-24

Correction: BingX's 2026-09-30 notice lists 200x and 50x for two distinct temporary scenarios, not as conflicting values for one scenario. The 200x figure is in the pre-close restriction section; 50x is in the macroeconomic data/event section. Both apply only to new positions during affected periods; existing positions are unaffected. No historical activation timestamps are published. Model them as separate conditional event types and never as permanent leverage defaults.

The 2026-03-02 notice names `XAUT(GOLD)USDT`, not `GOLD(XAU)`. Without a direct symbol/contract mapping, do not apply that 200x adjustment to `NCCOGOLD2USD-USDT` or contract_id 101773.

The 2026-03-26/27 official notice specifically includes `GOLD(XAU)` in 24/7 trading support, subject to temporary closures/delays when external price feeds are unstable or during holidays.

Sources: https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX ; https://bingxservice.zendesk.com/hc/en-001/articles/15334157632655-BingX-Will-Update-the-Tiered-Leverage-Limit-for-Some-Perpetual-Futures-Trading-Pairs ; https://bingxservice.zendesk.com/hc/en-001/articles/15593776879887-BingX-Supports-24-7-Trading-of-TradFi-Instruments-Including-Gold-and-Crude-Oil


### 2026-12-24 — public MMR table search result

Multilingual public BingX help-center searches and the generic leverage/margin page yielded no numeric GOLD MMR tiers, notional breakpoints or maintenance amounts. The 2026 Jan/May notices publish formulas and grandfathering rules but no numeric table; previous-value links still fail to expose GOLD values. Generic “up to 500x” TradFi FAQ language is tier/position-size dependent and must not be used as a GOLD-wide setting. Third-party DeFiLlama snapshot has no max-leverage or MMR tier values and is not authoritative risk evidence. No parameter was imported into the model. Liquidation remains `NOT_SIMULATED`.

Sources: https://bingx.com/support/articles/22260528334617 ; https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs ; https://defillama.com/rwa/perps/contract/bingx%3Anccogold2usd-usdt


### Public trading-page visibility check — 2026-12-24

The unauthenticated/indexed GOLD(XAU)-USDT page confirms the dual Last+Mark liquidation trigger but does not publish usable live contract parameters in its public page content: price/funding fields appear as placeholders and the leverage field may appear as 0X. Treat these as unavailable rendering/session values, never as numeric settings. No GOLD MMR tier thresholds, rates or maintenance amounts were recovered. Liquidation remains NOT_SIMULATED; do not use placeholder values or substitute generic CFD/crypto tiers.

Source: https://bingx.com/en/tradfi/perpetual/GOLD%28XAU%29-USDT


### Official MMR table access boundary — 2026-12-24

BingX's official Perpetual Futures Margin Trading Terms article states that detailed leverage/margin and funding-history tables are available after logging in. The public `swap-trade-info?type=swap-maintenance-margin` page returns no static tier rows in its public response, and the May 19 GOLD(XAU) MMR notice's “previous values” link resolves to the BTC-USDT old-maintenance-margin route. Therefore no unauthenticated GOLD MMR archive was recovered. Do not scrape or call authenticated account endpoints and do not infer GOLD tiers from BTC. A user-visible current UI export could support a current snapshot only; historical tier versions remain separately required. Liquidation remains NOT_SIMULATED.

Sources: https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms ; https://bingx.com/en/tradeInfo/swap-trade-info?type=swap-maintenance-margin ; https://bingx.com/en/tradeInfo/perpetual/old-maintenance-margin-ratio/BTC-USDT


## Historical trade evidence (research only)

BingX documents a public USDⓢ-M Historical Trades endpoint (`GET /openApi/swap/v1/market/historicalTrades`) with `symbol` and current millisecond `timestamp` required, optional `fromId`/`limit` (max 1000), and a 1 request/second rate limit. Retention, cursor direction, and complete pagination guarantees are not documented. A plan-only probe script and manual-only one-request workflow are implemented; no live GOLD probe has run yet. See `planned_tasks/gold-scalper-historical-trades-research.md`; do not infer replay fills from trade prints alone.


### 28-day LAST/MARK M1 research backfill

`backfill-m1-pair-28d.mjs` composes the existing validated Last Price and Mark Price fetchers for a bounded maximum 28-day UTC minute range. It preserves the existing 300-bar pages, no-retry behavior, closed-minute checks, 1.5-second request spacing, immutable output, exact timestamp reconciliation and Last/Mark diagnostics. It performs public GET requests only and never writes to D1 or a database. The dedicated workflow is separately bounded to the 2026-11-26 09:16Z–2026-12-24 09:16Z sample, validates 40,320 exact rows per series, and stores an immutable Actions artifact. Mark candles remain reference prices, not executable fills or liquidity.


### Public trade WebSocket probe

`probe-trade-websocket.mjs` makes a short unauthenticated subscription to the public `NCCOGOLD2USD-USDT@trade` channel (5–30 seconds, default 15 seconds). It validates the trade ID, timestamp, price, quantity and buyer-maker flag, records a small immutable sample and summary, and never writes to D1 or places orders. A successful short subscription proves only that the public channel is reachable and emits the observed schema; it does not prove continuous capture or historical completeness.


### GOLD contract quantity units (critical accounting invariant)

For `NCCOGOLD2USD-USDT`, BingX's public `size` field is retained as `exchange_size` (current snapshot: `0.0001`). The order/trade/depth quantities are already expressed in the underlying contract coin units: the public `tradeMinQuantity` is `0.0006` coin, and live REST `price × qty` agrees with `quoteQty` to cent rounding. Therefore notional, fees and PnL use `price × quantity` with a quantity multiplier of `1.0`; do **not** multiply by `exchange_size` a second time. The migration `0006_normalize_coin_quantity_contract_size.sql` preserves the old raw value in `exchange_size` and normalizes `contract_size` to `1.0`. No real orders are placed by this Worker.
