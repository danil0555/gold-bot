# GOLD SCALPER — implementation plan

Updated: 2026-12-23
Repository: danil0555/gold-bot
Working branch: feature/gold-scalper-integrated (PR #291 to research/telegram-mini-app)
Scope: isolated public-data collector, dedicated Cloudflare Worker/D1 and Mini App shadow product only.

## Hard boundaries
- Do not modify main.py, main, FadeHost runtime, production DB/schema, Strategy A/B, live risk or live-trading settings.
- No private BingX account API, real orders, leverage, Pages publication or secret changes.
- Remote D1 migrations and Worker deployment require a separate explicit user approval.
- REAL_TRADING_ENABLED remains False.

## Product invariants
- Instrument: NCCOGOLD2USD-USDT (public market-data endpoint only).
- Forecast cadence: 5 minutes, based only on closed candles.
- Virtual starting balance: 100 USDT; fixed position notional: 10 USDT.
- At most one active virtual trade globally.
- Opposite forecasts while a trade is active are retained as observation-only forecasts.
- LONG entry uses Ask and exit uses Bid; SHORT entry uses Bid and exit uses Ask.
- Apply fees, slippage and stale-quote guards; TP/SL/timeout; SL-first when both stop and target are crossed.
- NO_TRADE and NOT_FILLED do not change balance.

## Ordered implementation backlog
1. [done] Persistent D1 paper-ledger schema with DB-enforced one-active-trade constraint and idempotent event journal.
2. [implemented; hardening remains] D1 repository layer with batch-atomic transitions, event idempotency, DB-enforced one-active-trade limit and replay-safe forecast/trade inserts. state_version is incremented; explicit compare-and-swap version checks remain a hardening item.
3. [implemented in code; not deployed] Server-side five-minute shadow cycle using closed M1 candles and a continuous M5 check.
4. [implemented in code; not deployed] Bid/Ask entry and exit, contract-size-aware quantity/PnL, BingX taker fee metadata, one-tick-per-side provisional slippage, TP/SL/timeout, and SL-first same-candle ambiguity, exchange-clock-aligned M1 barrier checks and DATA_GAP exits at the next fresh quote. Stale quotes and missing contract specs fail closed.
5. [implemented in code; not deployed] Read-only Worker API: GET /api/paper/state.
6. [implemented in code; not deployed] Mini App reads server balance, active trade, closed history and aggregate stats from /api/paper/state. Server-generated forecasts and virtual trades are displayed from D1; the browser-local forecast stream and leverage/margin calculator are no longer used as the GOLD SCALPER source of truth.
7. [in progress] Deterministic schema/repository/paper-cycle tests and browser smoke coverage. Concurrent forecast creation, fill and close replay tests have been added to the SQLite repository suite; failure-injection tests for D1 batch failures and Worker-cycle overlap remain before enabling the live Cron cycle.
8. [pending] Independent historical replay and out-of-sample validation; report limitations and do not claim profitability without evidence.

## 2026-12-23 implementation checkpoint
- Collector operates in a dedicated D1 and has recorded market candles and quote snapshots.
- User-confirmed checks on the current sample: no M1 gaps, no M5 gaps, no duplicate candle keys, and 7 complete M5 windows matched their five M1 constituents (0 mismatches).
- Quote diagnostics showed three approximately 120-second quote gaps; all three intervals had two Worker runs and a bingx_code_100410 error in the run log. Do not treat minute snapshots as tick-level execution history.
- Existing browser-local forecast previews remain separate; the GOLD Mini App now reads the persistent server-side paper account as its source of truth.
- Added migration 0003_paper_ledger.sql for 100/10 USDT account seed, forecasts, virtual trades, idempotent events and a partial unique index allowing only one PENDING_ENTRY/OPEN trade.
- Added contract_specs to migration 0003 and extended the collector to persist public BingX contract size, quantity/price precision, minimum quantity/notional and maker/taker fee rates whenever the metadata is complete. Missing specs do not stop market-data collection, but must block virtual fills.
- Added parser and schema regression coverage for the contract metadata.
- Added src/paper-store.js with D1 batch-based forecast creation, fill, NOT_FILLED, close and read-snapshot operations. Quantity and Bid/Ask execution sides are derived server-side; insufficient paper balance is rejected; P&L is applied only once because the active account pointer is cleared in the same D1 batch.
- Added test-paper-store.mjs using Node 22 node:sqlite to exercise repository operations against real SQLite semantics: one active trade, opposite observation, NO_TRADE, LONG Ask/Bid, net P&L, duplicate close, NOT_FILLED, insufficient balance and event uniqueness.
- Updated validation and guarded deploy workflows to syntax-check the repository and run both schema and repository tests.
- Exact-head CI passed: run #80 (SHA eaec8912cf43e0f7ae48d643b1202c947342676b), run #79 (SHA 502c11ef01e90cb45df8867722f3b0407d00bbbf), run #82 (SHA 1f9bfedb6ae60413c0d8db1156bed84ae2ccb06a), and run #86 (SHA 79d7c7599eeee39553e788e3362cd2dd45432ece). Run #82 includes LONG Ask/Bid and SHORT Bid/Ask integration cases; run #86 adds contract metadata parsing and schema coverage. The deploy workflow was skipped by its safety gate, as intended.
- No remote migration was applied. No deliberate manual Worker deployment was triggered.

## Next action
1. Finish exact-head CI for PR #291 and correct any failures before merging to `research/telegram-mini-app`.
2. Add adversarial concurrent invocation and failure-injection tests for D1 forecast/fill/close transitions.
3. After merge, obtain separate explicit approval for remote D1 migration 0003 and Worker deployment. Do not publish Pages or merge to `main` under the current scope.
4. After the Worker is deployed, verify `/health`, `/api/paper/state`, Cron collection and server-ledger UI; then start a sustained shadow observation window.
5. Run independent historical replay and out-of-sample validation before making any profitability claim.


## Integration checkpoint — PR #291
- Rebased the integration snapshot onto the current `research/telegram-mini-app` head without overwriting its newer chart, performance and position-monitor modules.
- PR #290 was closed as a divergent duplicate; PR #291 is the clean integration PR.
- Added `src/paper-cycle.js`: five-minute closed-candle forecast generation, quote freshness checks, one-active-trade lifecycle, pending-entry expiry, closed-M1 TP/SL detection with SL-first ambiguity, and timeout close.
- Added contract-size-aware PnL and fee accounting. Provisional slippage is one contract price tick per side; this is a disclosed research assumption, not calibrated execution evidence.
- Added `GET /api/paper/state` and wired the scheduled Worker cycle after a successful collection run.
- Added paper-cycle tests and idempotent forecast/trade insert protection.
- Migration 0003 is still NOT applied remotely. New Worker paths are not active until separately approved migration and deployment.
- The Cloudflare Workers Builds configuration still points to the original `feature/gold-scalper-module` branch; this integration branch is not configured for automatic production deployment.
- Exact-head PR checks are running; do not merge or deploy until all relevant checks pass.


## Mini App server-ledger checkpoint
- Added `gold-paper-api` endpoint configuration in `miniapp/gold/index.html`.
- Replaced the local leverage/margin PnL panel with a server-backed virtual account panel (100 USDT initial balance, 10 USDT maximum notional, rounded down to contract precision, no leverage).
- `miniapp/gold/gold.js` now polls `GET /api/paper/state` every 30 seconds and renders the latest server forecast, forecast history, balance, net PnL, win rate, active trade and closed-trade history.
- Removed the browser-local forecast stream from the primary GOLD SCALPER UI so forecasts remain available when the page is closed and are sourced from the server journal.
- Updated `miniapp/browser-smoke.mjs` to fixture the paper API and verify the server-backed panel without contacting the live collector.
- The API and Cron integration are code-complete in the integration branch, but not active until the manual deployment workflow applies migration 0003 and deploys the isolated Worker.
- Added a five-tick maximum spread guard, contract-minimum preflight for the 10 USDT notional cap; actual size rounds down to BingX quantity precision, and contract-precision rounding for Entry/TP/SL. TP/SL exits are capped conservatively at the barrier or worse, with same-candle ambiguity resolved SL-first.


## Execution safety hardening
- Added `entry_observed_at` to migration 0003 and persist the BingX exchange timestamp alongside Worker `filled_at`; M1 post-entry candle alignment now uses the exchange clock, avoiding boundary errors from Worker/BingX clock skew.
- Active trades now close with `DATA_GAP` at the next fresh executable quote if closed M1 history after entry has a missing interval or disappears for more than one minute. No TP/SL path is inferred across missing candles.
- Scheduled paper transitions tolerate concurrent Worker invocations: duplicate fill/NOT_FILLED/close attempts are treated as already transitioned; D1 uniqueness and atomic status guards remain the final enforcement.
- Repository tests now exercise concurrent forecast reservation, concurrent fill and concurrent close, and verify actual position notional after quantity rounding never exceeds the 10 USDT cap.


## 2026-12-23 post-merge checkpoint
- PR #291 merged by squash into `research/telegram-mini-app`; merge SHA `b0753574410019756300d67dad4b54c47a12fe92`. It did NOT target `main`.
- Exact PR-head SHA `67bedb022443c71d2fc0369d01e68c0fd6050497`: collector validation #51361348272 SUCCESS; read-only API validation #51361348483 SUCCESS; Mini App browser validation #51361348315 SUCCESS. Browser run passed Chromium and mobile WebKit; live proxy smoke was skipped by design.
- Older collector run #51360156072 FAILED on historical-replay assertion: net profit factor returned 0 while test expected null when there were no net winning trades. This failure belongs to the superseded `feature/gold-scalper-module` line; PR #291's integrated exact-head collector tests pass. Older Mini App run #51360156137 passed.
- Cloudflare Workers Builds bot reported preview build FAILED / Not deployed for SHA `67bedb0`; inspect its build logs before any attempt to change the Workers Builds branch. This is not a production deploy.
- Deployment workflow is still protected by explicit approval; no remote D1 migration 0003, Worker deployment, Pages publication or `main` change was performed. Workers Builds configuration still points to `feature/gold-scalper-module`; do not change it without a deliberate deployment plan.
- Next: diagnose the Cloudflare preview failure and reconcile the configured branch with the integrated research branch; independently verify remote D1 migration status. Only after code/config review request explicit user approval for migration 0003 + Worker deployment. Then verify `/health`, `/api/paper/state`, Cron D1 writes and Mini App. Continue OOS validation; no profitability claim.



## Follow-up hardening — 2026-12-23
- PR #293 adds the required empty `[previews]` table to `miniapp/gold-collector/wrangler.toml`, matching the exact Wrangler error from the first Cloudflare Preview Build. GitHub Actions on PR head `c7330ed5ff1c54ceae1fb9d79fbb030d7f2b3d34` passed all three validations: collector #51369914697, read-only API #51369915217, Mini App #51369914727.
- Cloudflare then created a second Preview Build `a9cb5b1c-78d2-46a6-a662-13f7f20545e6`; it also reported Failed / Not deployed. The second failure log has not yet been retrieved, so do not assume the `[previews]` change solved the build. PR #293 remains draft/open; no deployment occurred.
- Code review found that the Worker returned immediately after a collection failure, skipping `runPaperCycle`. This delayed local pending-entry expiry and all state reconciliation until a successful market poll. A separate follow-up branch `fix/gold-scalper-cycle-on-collection-error` now records the collection error and then invokes the paper cycle anyway when the research D1 binding exists. Existing freshness guards still block fill/close operations on stale quotes; the cycle can expire a pending entry without market data. A regression test is added to the already CI-executed `test-paper-cycle.mjs`.
- This follow-up is code-only and isolated. It does not change the live Worker, remote D1, main bot, FadeHost, Pages, real trading or secrets. Await exact-head CI before merging into `research/telegram-mini-app`.


## PR #294 validation status — 2026-12-23
- Follow-up PR: https://github.com/danil0555/gold-bot/pull/294, head `9daf610097a5719aef5fcff3599e5dc177df41c6`, base `research/telegram-mini-app`. Draft/open; not merged.
- Exact-head collector validation #51371009318 SUCCESS; read-only API validation #51371009373 SUCCESS. Mini App prototype validation #51371009316 is still in progress at the last check (browser dependencies installation); do not mark the PR fully green until it completes.
- No production or remote changes.
