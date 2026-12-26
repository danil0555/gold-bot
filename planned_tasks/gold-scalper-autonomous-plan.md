# GOLD SCALPER — implementation plan

Updated: 2026-12-25
Repository: danil0555/gold-bot
Current research base: research/telegram-mini-app
Current isolated opportunity-discovery branch: research/gold-opportunity-discovery-20261225 (not merged/deployed)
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

## 2026-12-24 margin / liquidation risk gate
- Added `miniapp/gold-collector/PAPER_MARGIN_POLICY.md` as a research decision record.
- Current `balance_usdt >= 0` constraint causes an adverse close that would cross zero to roll back the entire D1 batch, leaving the trade OPEN and active. This is safe from partial writes but incomplete as a trading lifecycle.
- Do not interpret the 10 USDT position notional cap as margin or maximum loss. Current code does not define leverage, reserve margin, maintenance margin, mark-price liquidation, bankruptcy price or liquidation fee.
- Research direction: isolated-margin ledger with explicit leverage, reserved initial margin, contract-specific maintenance tier/amount, closing/liquidation fees, timestamped mark-price evidence and an idempotent LIQUIDATED event. Missing contract-specific inputs or mark-price evidence must fail closed.
- BingX generic docs describe margin and liquidation mechanics, but do not establish the exact current tier for `NCCOGOLD2USD-USDT`; obtain exact contract rules before coding a migration.
- No migration 0004, remote D1 changes, Worker deployment, Cron activation or real orders are authorized by this research record.
- Next: verify current public contract/trade-info metadata for this exact symbol, determine whether mark-price history can be collected at adequate cadence, and continue offline replay data-quality/sensitivity tests.

## 2026-12-24 verified mark-price data path
- BingX public Swap Market API reference documents current mark price at `/openApi/swap/v2/quote/premiumIndex` and historical mark-price OHLC candles at `/openApi/swap/v1/market/markPriceKlines`, including 1m data.
- Contract metadata lists maxLongLeverage/maxShortLeverage, but the documented contract-info and trading-rules fields do not include maintenance-margin tier/rate and maintenance amount.
- Current collector persists last-price M1/M5 OHLCV and sampled Bid/Ask only; it does not collect mark-price data. Candle-level mark data would improve liquidation research but does not reconstruct exact intraminute mark/last sequence.
- Evidence and limits added to `miniapp/gold-collector/PAPER_MARGIN_POLICY.md`. This is documentation only; no collector/schema change.
- Next: independently verify the exact symbol's current margin tier through BingX trade-info sources and design mark-price candle collection as an unactivated migration proposal.

## 2026-12-24 mark-price parser groundwork
- PR #323 adds a pure parser for the documented BingX 1m markPriceKlines response and deterministic collector tests. It does not collect or persist mark data.
- Exact-head collector validation #51465346872 and read-only API validation #51465346876 passed. Browser validation #51465346978 was still installing Chromium/WebKit at checkpoint; do not merge until final-head required checks pass.
- After merge, next safe implementation step is a design-only proposal for mark-price persistence and replay evidence. No D1 migration 0004 or deployment until explicit approval.

## 2026-12-24 parser merged; MMR data access boundary
- PR #323 merged at `4f20c9675403a1c66ca462cc900f88fe9b8e1b15`; final-head collector, API, Chromium and mobile WebKit checks passed. Static preview build passed; publish skipped.
- PR #324 merged at `701ff029b06745a53edb9fb1706236ada0052a84`.
- BingX endpoint catalogue identifies `/openApi/swap/v1/maintMarginRatio` as private, not a public market-data endpoint. Do not put private endpoints/secrets into the read-only collector or infer maintenance margin from max leverage.
- Next: search for authoritative public GOLD-specific maintenance tiers / public liquidation level semantics. If unavailable, keep exact-equivalence model blocked and prepare clearly labelled approximation decision; no code or migration until the model is chosen.

## 2026-12-24 liquidation analytics API limitation
- BingX recently announced liquidationMap/Heatmap/Stats and market statistics APIs; these require signature verification and return latest snapshots only. Map/heatmap values are estimates, not deterministic individual liquidation prices or MMR tiers.
- They cannot replace private maintMarginRatio or historical mark-price trigger evidence. Do not integrate into the public collector or treat them as exact paper-liquidation inputs.
- Exact exchange-equivalent liquidation remains blocked absent authoritative public contract-specific maintenance schedule; otherwise a labelled approximation requires explicit product decision.

## 2026-12-24 GOLD-specific MMR notice
- BingX notice explicitly names NCCOGOLD2USDUSDT and states its MMR rules were updated 2026-01-13. Formula and liquidation threshold are described, but no numeric current tier table or maintenance amounts are provided.
- Current exact GOLD tier still unverified; do not hardcode. Need current authoritative timestamped numeric schedule.
- PR #326 adds offline replay fee/slippage sensitivity scenarios; await exact-head checks.

## 2026-12-24 replay and margin checkpoint
- PR #326 merged: offline replay cost sensitivity (fee ×1.5/×2, slippage 2/3 ticks per side, combined stress). Exact-head collector/API/browser/static checks passed.
- PR #327 merged: official BingX notice confirms GOLD-specific MMR update/formula/threshold, but no current numeric tier schedule. Exact-head collector/API/browser/static checks passed.
- Post-merge prototype browser validation #51466248332 was still running at checkpoint; collector #51466248337 and static #51466248318 passed; publish/deploy skipped.
- Next: audit real replay provenance, missing intervals, quote coverage/latency, mark vs last-price evidence; add deterministic tests. Do not enable paper cycle or deploy collector until margin and loss-settlement policy are resolved.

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


## 2026-12-23 autonomous continuation — PR #293 and #295
- PR #293 merged into `research/telegram-mini-app`; merge SHA `f1f461bd99537c3dddcc870e101aa84044758fa8`. It adds the Wrangler `[previews]` config block only. Cloudflare Preview build `a9cb5b1c-78d2-46a6-a662-13f7f20545e6` still failed / Not deployed; its second failure cause is not yet known.
- PR #294 was closed as an obsolete duplicate after the base branch advanced.
- PR #295 merged into `research/telegram-mini-app` by squash; exact PR head `17b5a11b3f93d631e6ee2f753d3f1f3d8cf05610`, merge SHA `96b9ec8de14dd1ef7565a5b2f957ce9e07771a20`.
- Exact-head CI: Collector #51371675460 SUCCESS; read-only API #51371675197 SUCCESS; Mini App #51371675384 SUCCESS including Chromium and mobile WebKit. Live proxy smoke was skipped by design.
- Cloudflare Preview for PR #295 failed / Not deployed (build `fa1ab20c-f0df-4587-b04a-21059a903062`). This is separate from GitHub CI; root cause remains unknown pending build log inspection.
- PR #295 changes scheduled Worker orchestration so paper-state transitions are attempted after collection errors; collection-error logging is isolated; paper-cycle freshness guards remain authoritative. Tests assert execution ordering and no D1-less paper cycle.
- PR #291, #293 and #295 are research-branch changes only. No remote D1 migration 0003, Worker deployment, Pages publication or `main` change has occurred. The currently deployed Worker must still be treated as the older version.

## Next ordered work
1. Inspect the research branch for the historical replay harness and identify exact data/validation gaps.
2. Continue adversarial D1 concurrency/failure-injection and paper-cycle tests without touching production resources.
3. Obtain the latest Cloudflare Preview build log (PR #295 build above) before proposing a configuration/code correction; do not guess the failure cause.
4. Keep remote migration 0003 and Worker deployment blocked until a separate explicit user approval and reviewed deployment plan.
5. Accumulate sufficiently dense execution data before any meaningful fill/slippage or profitability conclusion; minute quote snapshots alone are insufficient.


## 2026-12-23 autonomous continuation — PR #296 merged
- PR #296 merged by squash into `research/telegram-mini-app`; exact head `7a3694c3dada1b180beaf9d088d3eb62977dc7b2`, merge SHA `6d400147fc5b6d737f17bbf780d2ea6db70b4920`.
- Fix: TP/SL barrier scan now begins at the first M1 candle whose open timestamp is at or after the exchange entry timestamp (`ceil(entry_observed_at / 60s) * 60s`). The candle containing an intra-minute entry is excluded because its OHLC may include pre-entry movement.
- Regression tests cover an intra-minute entry whose containing candle crosses both barriers (must be ignored), then a following complete M1 candle that validly triggers TP. Exchange timestamp, not Worker clock, remains authoritative.
- Exact-head CI all passed: Collector #51373872849 SUCCESS; read-only API #51373872944 SUCCESS; Mini App prototype #51373873047 SUCCESS. Chromium and mobile WebKit passed. Live deployed-proxy smoke step was skipped; this is not evidence of live Worker health.
- Research branch only. No main, FadeHost, production DB, remote D1 migration 0003, Worker deploy, Pages publish, secrets, private API or real orders changed.

## Next ordered work
1. Inspect the research tree and build a deterministic historical replay harness with explicit data provenance, candle/quote limitations, and reproducible fixtures; do not treat one-minute quote snapshots as tick-level fills.
2. Add adversarial failure-injection tests around D1 batch failures, overlapping scheduled invocations, and idempotent fill/close behavior.
3. Diagnose the latest Cloudflare Preview failure only from its actual build log; do not infer a cause from GitHub CI.
4. Keep remote migration 0003 and Worker deployment blocked pending a separate explicit approval and reviewed plan.
5. Keep OOS/walk-forward validation separate from implementation tests; make no profitability claim without independent holdout evidence.


## 2026-12-23 autonomous continuation — PR #297 merged
- PR #297: https://github.com/danil0555/gold-bot/pull/297; exact head 77deed5093017a094014d70e3da89e7e7dd2cff7; squash merge SHA 95e1d5ea53a269413b65001a23964408ef1f7d05 into research/telegram-mini-app.
- Exact-head CI all passed: Collector #51378512027 SUCCESS (source, D1 migration/paper ledger, manual deployment workflow safety gates); read-only API #51378511832 SUCCESS; Mini App prototype #51378511706 SUCCESS (Chromium + mobile WebKit, static/API/security checks; live proxy smoke skipped by design).
- Added miniapp/gold-collector/replay-paper-history.mjs: deterministic offline replay using timestamped closed M1/M5 candles, as-of public contract metadata and recorded Bid/Ask snapshots. It reuses production forecast, freshness, post-entry barrier and net-accounting helpers. It preserves unresolved pending entries/exits rather than inventing fills, blocks overlapping positions until exit snapshot receipt, rejects future data/null metadata/gaps/invalid OHLC and bounds input size.
- Added test-paper-replay.mjs regression fixtures and REPLAY_FORMAT.md documenting schema and limitations.
- Important evidence limit: one-minute quote snapshots are execution proxies, not ticks or exchange-confirmed fills. They cannot establish intraminute spread/depth, queue position, latency or market impact. No performance/profitability claim is made; real historical data provenance and independent OOS/walk-forward evaluation remain outstanding.
- Research branch only. No main, FadeHost, production DB, remote D1 migration 0003, Worker deployment, Pages publication, secrets, private API or real orders changed.

## Next ordered work
1. Add replay accounting tests for all sides/exit reasons, fees/slippage sensitivity and no-loss/no-trade profit-factor semantics; review production helper contracts against the replay adapter.
2. Add adversarial D1 failure-injection and concurrency tests (atomic batch rollback, duplicate scheduled invocations, collection-error logging failure, stale quotes, timeout and DATA_GAP).
3. Inspect and document real-data export path/provenance; do not generate performance statistics from synthetic fixtures or sparse snapshots as if tick fills.
4. Obtain actual Cloudflare Preview build logs (latest known PR #295 build fa1ab20c-f0df-4587-b04a-21059a903062, FAILED / Not deployed) before any config changes. The Wrangler previews fix did not establish a successful Preview build.
5. Keep remote migration 0003, Worker deployment, Pages publication and production/main changes blocked pending separate explicit approval and a reviewed deployment plan.


## 2026-12-23 PR #298 checkpoint
- PR #298 merged by squash into `research/telegram-mini-app`; exact PR head `5ee1e4ef0ae3ae8e7afcfdc1b038c865044bcdd1`, merge commit `d925521438dfe871881599ca9480c9cda5222740`.
- Exact-head CI all passed: Collector #51379514621 SUCCESS; read-only API #51379514677 SUCCESS; Mini App #51379514678 SUCCESS. Chromium and mobile WebKit passed; live proxy smoke was skipped by design.
- Added strict monotonic exchange quote timestamp validation in replay fixtures; close accounting now rejects invalid trade sides and includes SHORT-side regression coverage.
- Cloudflare Preview build `84263740-14da-4141-b83b-7ee6f31cabc2` FAILED / Not deployed. Root cause remains unknown; do not infer it or alter Workers Builds settings without actual logs.
- PR #298 is merged research-only. No remote D1 migration 0003, Worker deployment, Pages publication, main/FadeHost/production DB change, private API or real orders.

## Next ordered work
1. Add comprehensive close-accounting tests for LONG/SHORT across TP, SL, TIME_EXIT and DATA_GAP; validate fees/slippage sensitivity and profit-factor semantics for no trades, no wins and no losses without inventing infinity/zero conventions.
2. Build adversarial D1 failure-injection tests for batch rollback, duplicate scheduled invocations, partial logging failure and stale quote/data-gap transitions.
3. Document a provenance-preserving export from actual D1 rows and run replay only when sufficient real data exists; synthetic fixtures are not performance evidence.
4. Obtain actual Cloudflare Preview logs for build `84263740-14da-4141-b83b-7ee6f31cabc2` before proposing a configuration or code fix.
5. Keep remote migration 0003, Worker deployment, Pages publication and production/main changes blocked pending separate explicit approval and a reviewed plan.


## 2026-12-23 continuation update
- PR #300 is merged; scheduler failure tests cover D1 error-log failure and paper-cycle batch failure containment.
- PR #302 is open and adds a LONG/SHORT × TP/SL/TIME_EXIT/DATA_GAP accounting matrix. It also repairs two stale CI assertions discovered by exact job logs: README mention of FadeHost was incorrectly treated as a forbidden integration, and the deployment branch assertion still expected the obsolete feature branch. Current head: ed5782016c0388652a048803ffb28da9941824ad; two validation checks passed and Mini App browser validation was still running at last poll.
- Cloudflare Workers Builds diagnosis: repository Wrangler config does not store Git/CI build settings. Existing connections may use legacy Preview behavior with production settings. Official Builds API rejects account-owned API tokens; log API access requires a user-owned token with Workers Builds Configuration Edit and Workers Scripts Read. This is distinct from D1 deployment credentials.
- Keep remote D1 migration 0003 and Worker deployment unapproved; do not change Cloudflare branch/Preview settings or expose credentials. Next: finish PR #302 checks, then continue research-only replay/data-integrity work and obtain Cloudflare build logs before any config proposal.


## 2026-12-23 MVP scope reduction and PR #302 merge
- PR #302 merged by squash into `research/telegram-mini-app`; merge SHA `5141cbbc1e0ca5ef511273b0fc022787e2aa9aac`; exact head `ed5782016c0388652a048803ffb28da9941824ad`.
- All three GitHub validation jobs passed on the exact PR head: read-only API, GOLD shadow collector, and Mini App browser (including Chromium/mobile WebKit). Cloudflare Workers Builds preview failed / Not deployed for build `b360a89c-3217-4bdb-8f47-e468ff2b1d99`; this remains a separate infrastructure blocker, not a failing code test.
- PR #302 adds LONG/SHORT × TP/SL/TIME_EXIT/DATA_GAP accounting coverage and fixes two stale CI guards. Merge is research-branch-only; no deployment or production change occurred.
- SUPERSEDED proposal (do not follow): the earlier MVP scope recommendation to defer analytics, historical/OOS replay, advanced reporting, chart/UI polish or observation window was explicitly rejected by the user on 2026-12-23. The full original GOLD SCALPER scope remains required; no feature is to be removed or deferred on the basis of that MVP proposal.
- Critical launch gates remain: resolve Cloudflare Preview/deployment path; resolve GitHub Environment D1 authorization error 7403; apply migration 0003 only to dedicated research D1 after explicit user approval; deploy only isolated Worker after explicit user approval; verify /health, /api/paper/state, Cron D1 writes and Mini App server-ledger display.
- No remote D1 migration 0003, Worker deployment, Pages publication, secrets changes, main/FadeHost/production DB changes, private BingX API or real orders.
- Historical replay/OOS profitability validation remains part of the full scope and is not complete. Minute-sampled Bid/Ask data cannot prove tick-level fills or profitability.


## User decision — retain full original scope; accelerate execution only
- User explicitly rejected feature/scope reduction. Keep every planned GOLD SCALPER function, validation, replay, analytics and UI work in the original plan; do not remove, disable, or defer features on the assumption of an MVP cut.
- Acceleration is process-only: reuse already-passing exact-head CI evidence; avoid rerunning unchanged suites; work on independent research/code tasks in parallel where safe; make Cloudflare diagnosis the critical path; prepare deployment and smoke-test steps in advance; batch final verification once a blocking fix lands.
- No code scope reduction is authorized. No deployment, remote D1 migration 0003, Pages publication, secrets modification or production/main/FadeHost change is authorized by this decision.


## 2026-12-23 CI and execution-integrity checkpoint
- PR #303 merged research-only at `e465a7b93a66bc2abe6914a8410d605902fa17bf`. It corrects the GOLD collector validation workflow push trigger from the retired `feature/gold-scalper-integrated` branch to `research/telegram-mini-app`. Exact-head GOLD collector validation run #51398460222 passed all steps.
- PR #304 is open for a separate execution-integrity correction. A delayed Worker cycle could accept a quote within the 90-second receipt-age window while the M1 candle had already started before the simulated fill was recorded. The TP/SL resolver now uses the later of exchange quote time and recorded fill time when selecting the first eligible complete candle.
- PR #304's first CI run exposed a replay fixture that assumed a candle could trigger after a quote timestamp even though the recorded fill was later. The fixture was corrected to require the next full candle after fill and a subsequent exit quote. Do not treat the first failed run as a production-code regression; rerun validation on the corrected PR head and review all exact-head checks before merge.
- Runtime collector independently rejects exchange quotes older than 15 seconds at collection. The 90-second value is the stored-quote receipt-age guard in the paper-cycle; these are distinct freshness checks.
- No Worker deployment, remote D1 migration 0003, Pages publication, secrets changes, main/FadeHost/production DB changes, private BingX API or real orders.


## 2026-12-23 PR #304 merged — fill-time candle integrity
- PR #304 merged by squash into `research/telegram-mini-app`; merge SHA `2b16c3856e9eb4b95720084e5bcda227117c55dd`; exact PR head `2159d4bc78b4569f0c1749cad27a147293f44afd`.
- Exact-head CI: GOLD shadow collector validation #51399262350 SUCCESS; Mini App read-only API #51399262060 SUCCESS; Mini App prototype #51399261898 SUCCESS (Chromium, mobile WebKit, JS syntax, static/API/security checks). The live smoke test of the deployed read-only proxy was SKIPPED by workflow configuration; do not describe it as passed.
- Fix: barrier candle eligibility now starts no earlier than the later of exchange quote timestamp and recorded simulated fill time. Regression tests cover delayed Worker execution and ensure a pre-fill candle cannot trigger TP/SL. Replay fixture was aligned to include the next complete post-fill candle and the required exit/forecast snapshots.
- The previous MVP scope reduction text is explicitly marked superseded; full original scope remains in force.
- No remote D1 migration 0003, Worker deployment, Pages publication, secrets changes, main/FadeHost/production DB changes, private API or real orders.


## 2026-12-23 PR #305 merged — D1 batch rollback injection
- PR #305 merged by squash into research branch at `8e515e97f02c0a1571cf7fe8667b17dd9ffde894`; exact PR head `492476a5f3aeb44c954c71fc458ff7a7b0980557`.
- Exact-head CI all passed: GOLD shadow collector #51399775047 SUCCESS, read-only API #51399774992 SUCCESS, Mini App prototype #51399774995 SUCCESS (Chromium + mobile WebKit).
- Added failure injection after the first statement of a paper-ledger batch and assertions that forecast, trade, account active-trade reservation and event journal all roll back. Existing concurrency/idempotency tests remain in the same suite.
- PR #306 is now in validation for paper statistics: classify break-even separately from losses and calculate win rate over decisive closes only. Do not merge until exact-head CI passes and the changed API statistic semantics are reviewed.


## GOLD SCALPER read-only static preview integration — 2026-12-23
- User requested a working observation-only demonstration of the currently completed GOLD SCALPER features. PR #310 was merged into `research/telegram-mini-app` as `1c66c86e4b527109740d042e6e6b4c98b7de5be0`; no changes were made to `main` or the production bot.
- The PR updated only the GOLD static UI and its tests/workflow: `miniapp/gold/index.html`, `gold.css`, `gold.js`, `miniapp/browser-smoke.mjs`, `miniapp-validation.yml`, and a dedicated `gold-scalper-static-pages.yml`. The existing root Mini App shell is unchanged and already links to `/gold/`.
- The static module uses the tested local analysis/forecast stream; the server paper-ledger API is intentionally not configured. The page labels itself `ТОЛЬКО НАБЛЮДЕНИЕ`, labels 100 USDT as a planned deposit, and explicitly shows the server ledger as not deployed.
- PR-head checks on `bc79d6f8c61d93ce8afa026e416962c0883eafc8`: Mini App browser validation [51427405610](https://github.com/danil0555/gold-bot/actions/runs/51427405610) SUCCESS (Chromium + mobile WebKit); read-only API/engine validation [51427405549](https://github.com/danil0555/gold-bot/actions/runs/51427405549) SUCCESS; static artifact build [51427406000](https://github.com/danil0555/gold-bot/actions/runs/51427406000) SUCCESS.
- Post-merge static build [51427801331](https://github.com/danil0555/gold-bot/actions/runs/51427801331) SUCCESS on merge commit. The pre-existing combined publication workflow [51427801359](https://github.com/danil0555/gold-bot/actions/runs/51427801359) also completed SUCCESS, but its `publish` and `deploy_worker` jobs were skipped because the commit did not carry `[publish-approved-miniapp]`; no Worker was deployed. The separate Mini App validation [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) was still running at journal time.
- The new static-only workflow publishes from `research/telegram-mini-app` (the established Pages deployment branch) and only on `[publish-approved-gold-preview]`. It uploads root Mini App + GOLD UI only, excludes Worker/collector/D1, and verifies live contract metadata and fresh M1 candles first.
- Next: after exact post-merge Mini App CI is green, push a dedicated approval-marker documentation commit to trigger only the static Pages publish job; then verify the public `/gold/` URL. Do not deploy the Worker or apply D1 migration 0003.


## Static preview deployment verified — 2026-12-23
- Dedicated static-only Pages workflow completed successfully: [run 51427962646](https://github.com/danil0555/gold-bot/actions/runs/51427962646), commit `85d84b34bb7d14fe8d261c0545f0980ca47b7639`.
- Build verified the exact live GOLD contract (`NCCOGOLD2USD-USDT`), `execution_metadata_ready`, and fresh M1 candle history; the artifact contains the existing Mini App shell and `/gold/index.html` module only.
- `actions/deploy-pages` reported `Reported success!`; evaluated Pages base URL: `https://danil0555.github.io/gold-bot/`. GOLD module path in the uploaded artifact: `https://danil0555.github.io/gold-bot/gold/`.
- Post-merge Mini App CI [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) SUCCESS on merge commit `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- The existing combined publication workflow's `publish` and `deploy_worker` jobs were skipped. Dedicated collector deployment remains skipped. No Worker deployment, D1 migration, secrets, private account API, or real trading was performed.
- Current demo is observation-only: public market data, local analysis and browser-local shadow forecasts. Persistent server ledger/virtual trade history is not yet available; planned balance is not an active balance.
- Next work: continue normalized dataset/source-count and candle/quote/contract coverage audit; real-data holdout remains gated on a separately approved D1 export/migration.


## Static preview deployment verified — 2026-12-23
- Dedicated static-only Pages workflow completed successfully: [run 51427962646](https://github.com/danil0555/gold-bot/actions/runs/51427962646), commit `85d84b34bb7d14fe8d261c0545f0980ca47b7639`.
- Build verified the exact live GOLD contract (`NCCOGOLD2USD-USDT`), `execution_metadata_ready`, and fresh M1 candle history; the artifact contains the existing Mini App shell and `/gold/index.html` module only.
- `actions/deploy-pages` reported `Reported success!`; evaluated Pages base URL: `https://danil0555.github.io/gold-bot/`. GOLD module path in the uploaded artifact: `https://danil0555.github.io/gold-bot/gold/`.
- Post-merge Mini App CI [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) SUCCESS on merge commit `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- The existing combined publication workflow's `publish` and `deploy_worker` jobs were skipped. Dedicated collector deployment remains skipped. No Worker deployment, D1 migration, secrets, private account API, or real trading was performed.
- Current demo is observation-only: public market data, local analysis and browser-local shadow forecasts. Persistent server ledger/virtual trade history is not yet available; planned balance is not an active balance.
- Next work: continue normalized dataset/source-count and candle/quote/contract coverage audit; real-data holdout remains gated on a separately approved D1 export/migration.


## Replay data-quality diagnostics — 2026-12-24
- Merged PR #329 adds offline M1/M5 gap, quote lag/receipt spacing, spread and provenance diagnostics. Collector CI #51467028526 and read-only API validation #51467028569 passed.
- Next priority is not more synthetic fixtures: locate/inspect an actual immutable collector export and map each field to source endpoint, symbol, price basis, capture ID, collector version and timestamp.
- Run the new diagnostics on real data only after provenance is traceable. Keep LAST_PRICE candles separate from MARK_PRICE liquidation evidence.
- No D1 migration 0004, remote DB changes, collector Worker/Cron deployment, paper-cycle activation or real trading authorized.


## D1 history export and evidence checkpoint — 2026-12-24
- PR #331 merged at `0630a7e91e1970dd051051f806c8a14d0893c10d`; read-only export guide is `miniapp/gold-collector/READ_ONLY_EXPORT.md`.
- Remote schema evidence: migrations 0001/0002 only. Do not assume 0003 paper ledger or `contract_specs` exists remotely.
- Collector deployment remains unconfirmed, so actual history availability is unknown. Use only the SELECT queries to inventory/export. No D1 writes or deployment from this task.
- Next gating item: inspect actual row counts and export immutable M1/M5/quote CSVs. If empty, historical replay is blocked until deployment is separately approved. If nonempty, preserve provenance gaps explicitly.
- No migration 0004, Worker/Cron deployment, paper-cycle activation, production DB changes or real orders authorized.


## Evidence correction — existing historical rows were previously observed
- Earlier user-run D1 SQL had already found M1/M5 rows, no continuity gaps or duplicate candle keys, and seven complete M5 windows with no M1 aggregation mismatches.
- Quote analysis found three approximately 120-second gaps, each containing two collection runs and one `bingx_code_100410` error.
- Do not assume the D1 is empty. Refresh current counts and export immutable raw CSVs; current availability and replay fixture readiness are not reverified in this session. Row-to-run attribution is still unavailable.


## Settled funding identity hardening — 2026-12-24
- PR #337 now requires every historical settled funding row to carry the exact GOLD symbol; missing or mismatched symbols fail closed. Regression tests cover both cases.
- Source/test commits: `12e3575ab4cdef0dec8a4366e3f4fb991d839788`, `3a1ce9c0aca51b1f64c62352d9418bf54650c796`, final fixture correction `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`.
- Exact-head collector and read-only API checks passed; Mini App browser validation was still running at last check. PR #337 remains Draft/open/unmerged.
- Next: verify exact-head Chromium/mobile WebKit CI; then manually capture bounded funding/schedule evidence only through an authorized workflow dispatch. Do not infer LONG/SHORT cashflows from a single fundingRate or historical sessions from the current rolling schedule.
- No D1 writes/migrations, Worker/Cron/Pages deployment, paper engine, production changes or real orders.


## Latest checkpoint — 2026-12-24
PR #337 exact head `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`: all six checks green, including Chromium/mobile WebKit and Cloudflare preview build. PR remains Draft/open/unmerged. Continue with bounded manual funding/schedule capture (plan-only; no D1 import), then refresh read-only D1 inventory and immutable exports. Do not treat preview build as production deployment. Funding payer direction, historical trading-session status and effective-dated GOLD MMR tiers remain unresolved. No D1 writes/migrations, Worker/Cron/paper activation, production changes or real orders.


## 2026-12-24 — funding capture and Mini App release checkpoint
- Manual funding/schedule workflow completed successfully on isolated branch `feature/gold-scalper-m1-backfill`: run [51642343419](https://github.com/danil0555/gold-bot/actions/runs/51642343419), exact head `0332aec0b7f2135a1e8fa300406b2ef1d9d3c194`. Artifact `gold-funding-schedule-evidence-51642343419`, artifact ID `17791601400`, SHA-256 `e16ebf8b4af888569a6f4e7f81031b6f9ffb29dadd0826158fe829102d27e93f`. It contains 42 settled funding rows for exact symbol `NCCOGOLD2USD-USDT` over the requested seven-day range.
- Funding rates include positive and negative values. Do not infer LONG/SHORT payer direction from the sign alone; BingX commodity settlement semantics remain unresolved. `premiumIndex` snapshot is STALE: source update age 8,311,225 ms (~2h18m31s) against 60,000 ms threshold; do not use as live metadata. Trading schedule returned `market_status=open` at capture, but its configuration update timestamp is ~6,012,173,225 ms old and the schedule is a rolling UTC+08:00 seven-day window, not historical session evidence. Contract metadata snapshot includes size 0.0001, quantity precision 4, price precision 2, maker fee 0.0002, taker fee 0.0005, minimum quantity 0.0006 and minimum notional 2 USDT. No D1 import or writes.
- Inspected microstructure SQLite artifact `17785709988`: 5 collector events, 2 derivatives snapshots, 5 minute_features rows, 0 minute_candles rows. First M1 kline WS update was accepted but contained keys T,c,h,l,o,v and no open timestamp (`has_open_ts=false`); this explains why no minute_candles were persisted in this five-minute probe. Treat as a parser/provenance gap, not evidence that no market data existed. Trade/depth feature rows are not a substitute for complete OHLC candle history.
- Mini App audit: research branch Worker exposes fixed read-only GOLD contract, klines, schedule, quote and depth routes; GOLD page consumes those endpoints for market display and browser-local analysis. The server paper ledger is deliberately unavailable because `gold-paper-api` is not configured and remote D1 migration 0003 is not applied. Main-bot personal signals are not yet connected; the API contract remains design-only. Do not describe the current UI as a fully integrated bot.
- Dedicated static-only Pages build [51640791188](https://github.com/danil0555/gold-bot/actions/runs/51640791188) passed on research SHA `d48d8f01c267609c47af116ce5d73776098beeb8`: live contract verification, fresh M1 data, static assembly and artifact upload all succeeded. Its publish job was skipped because the commit lacked the explicit `[publish-approved-gold-preview]` marker. The combined Worker+Pages workflow was also skipped; do not use it for this static-only release.
- Next: trigger only the dedicated static-only publication workflow using the existing approval marker, then verify the public `/gold/` URL. This release must not deploy the Worker/collector, apply D1 migrations, activate the paper engine, modify main/FadeHost, or enable real orders. After static publication, prioritize a bounded M1 WS parser fix/test and separately design authenticated read-only personal signal relay; remote D1/paper activation remains gated.


## Static-only GOLD preview published — 2026-12-24
- Approval-marker commit `1fd2fbceee71e73cabaca323180a1a4d493465be` triggered dedicated static-only workflow [51642799807](https://github.com/danil0555/gold-bot/actions/runs/51642799807), which completed SUCCESS. Build verified the active exact GOLD contract and fresh M1 data; Pages artifact upload and `actions/deploy-pages` both succeeded.
- Published static Mini App/GOLD preview: https://danil0555.github.io/gold-bot/gold/ . This updates the public observation-only frontend; it does not connect personal bot signals or activate the server paper ledger.
- Worker/collector deployment workflow #51642799941 was SKIPPED; combined Worker+Pages workflow #51642799791 was SKIPPED. No D1 migrations/writes, paper-engine/Cron activation, main/FadeHost changes, secrets changes or real orders.
- Next release blocker for full bot integration: authenticated read-only signal/health relay from the existing bot to the Worker. Separate M1 WS parser issue remains: probe accepted kline updates without `open_ts`, so minute_candles stayed empty. Fix and test on isolated branch; do not activate collector/paper cycle or remote migration as part of this static release.


## Correction — M1 T-only WebSocket handling (2026-12-24)
- The microstructure probe's first kline frame lacked `t/openTime` and had minute-aligned `T`. This alone does NOT prove a parser bug. `scripts/market_data_collector.py::save_candle` intentionally buffers this provider variant as the active minute and persists the previous minute only after a later minute timestamp arrives; `flush_all()` discards a still-active T-only bar as incomplete.
- Existing tests already cover repeated updates, next-minute transition persistence, and discarding an active unclosed T-only bar: `test_live_swap_kline_without_t_buffers_aligned_T_as_current_minute_until_next_minute` and `test_flush_all_discards_active_t_only_kline_without_persisting_it` in `tests/test_market_data_collector.py`.
- The probe had 0 minute_candles after its short capture, but its SQLite summary/event data does not establish whether subsequent minute transitions were delivered. Correct interpretation: unresolved short-capture observation / kline channel delivery or capture-duration question; not a confirmed parser defect. Next diagnostic should count all kline frames and distinct aligned T values over a longer bounded capture, without weakening the closed-candle rule.

## 2026-12-24 — Autonomous GOLD forecast + Telegram alert implementation (Draft PR #339)

- New isolated branch: `feature/gold-telegram-alerts`, based on `research/telegram-mini-app`. Draft PR #339: https://github.com/danil0555/gold-bot/pull/339. No merge or deployment.
- Added a separate `gold_forecasts` server history table and opt-in Telegram subscription/outbox schema in migration `0004_telegram_alerts.sql`. Outbox is unique by (forecast_id, Telegram user), so scheduled retries do not create duplicate queue records.
- Added Telegram WebApp initData verification using the bot-token HMAC derivation, strict 10-minute freshness window, duplicate-key rejection and server-derived Telegram user ID. Browser-supplied recipient IDs are not trusted.
- Added subscribe/unsubscribe endpoints, Telegram Bot API sender, bounded retry/backoff, permanent-failure deactivation, and Mini App opt-in controls. Telegram delivery requires the user to have started the bot in a private chat.
- Split scheduled forecast generation from the virtual paper engine. New forecast-only cycle writes to `gold_forecasts`; it does not create virtual trades. `GOLD_PAPER_ENGINE_ENABLED` is explicitly `false` in Wrangler config and the paper engine only runs if deliberately changed to `true`.
- Mini App now has a separate server forecast history panel polling `/api/forecasts`; the older local forecast panel remains labelled as browser-local and stops when the page closes. Telegram notifications are queued/delivered by the Worker Cron independently of the page.
- Guarded collector deployment workflow now expects GitHub environment secret `GOLD_TELEGRAM_BOT_TOKEN` and passes it to Wrangler as a Worker secret. This workflow was not launched. No secret value was read, set or printed.
- Validation workflow includes Node syntax checks, initData HMAC tests, scheduler-mode tests and migration assertions. The initial PR validation run #51644989070 completed SUCCESS before the later refinement commits; latest-head CI still needs confirmation.
- Runtime activation remains blocked on explicit approval and D1 migration application. The existing remote D1 is known to have only migrations 0001/0002; migration 0003 supplies contract_specs plus the isolated paper ledger schema, and migration 0004 adds server forecasts/Telegram. Applying D1 migrations is a write and was not done.
- No Worker/Cron deploy, Pages publish, FadeHost/main runtime change, secret mutation, virtual paper-engine activation, or real exchange orders.
- Forecast algorithm remains research-only and not OOS-validated. Telegram messages explicitly distinguish `SIGNAL` (research filters passed) from `OBSERVATION` (entry blocked), and state that forecasts are not trading recommendations.
- Next: confirm latest-head CI; audit migration ordering/schema and Telegram API behavior; add tests for outbox retry/duplicate handling; then request explicit user approval for guarded D1+Worker activation and the single Telegram bot-token secret. Keep PR #339 Draft/unmerged until review.

### Immediate next actions
1. Verify PR #339 latest-head CI after the final commit, not only the earlier successful run.
2. Add focused tests for Telegram outbox uniqueness, retry timing, permanent failures, and server forecast generation without paper ledger writes.
3. Review D1 migration sequence 0001 → 0002 → 0003 → 0004 and the Worker secret workflow. Do not apply remotely yet.
4. Only after user approval: add GitHub environment secret `GOLD_TELEGRAM_BOT_TOKEN`, apply dedicated D1 migrations, deploy the isolated Worker/Cron, verify `/health`, subscribe from Telegram and confirm one test notification. Keep `GOLD_PAPER_ENGINE_ENABLED=false` and real orders disabled.

## 2026-12-24 validation refinement — PR #339

- Collector validation initially exposed three defects during incremental implementation; each was corrected and rerun:
  - Run #51645430070: health handler assumed a non-null Worker env in a unit test. Fixed with optional access.
  - Run #51645611046: forecast-only test exposed a missing enqueueForecastAlert import. Added the import.
  - Run #51645768655: outbox success test asserted the wrong SQL parameter position. Corrected the assertion to check the SET clause and actual bind order.
- Latest collector validation run #51645890107 on the feature branch completed its source tests, forecast-only cycle test, Telegram initData HMAC tests, outbox success/retry/permanent-failure tests, migration assertions, and deployment-workflow syntax/safety checks successfully.
- Mini App prototype validation run #51645890019 was still running at this checkpoint; Chromium and WebKit/browser checks were pending after dependency installation. Do not claim browser validation passed until its final conclusion is SUCCESS.
- Current code behavior: Worker Cron runs the isolated server forecast cycle by default; GOLD_PAPER_ENGINE_ENABLED is explicitly false. The forecast-only cycle writes gold_forecasts, not paper_forecasts/paper_trades. Telegram outbox only queues for explicitly enabled subscriptions. Mini App server history polls /api/forecasts; opt-in requires Telegram WebApp initData.
- No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, FadeHost changes, paper-engine activation or real orders.

### Remaining before guarded activation
1. Wait for Mini App prototype validation #51645890019 to finish; inspect any failure and fix it.
2. Review migration 0004 and Worker secret wiring one more time. Keep paper engine false.
3. Request explicit approval before applying remote D1 migrations and deploying the collector/Cron; add only the GOLD_TELEGRAM_BOT_TOKEN secret to the protected GitHub environment.

## 2026-12-24 — Telegram outbox concurrency hardening

- Added a leased SENDING state to the Telegram outbox. A Worker invocation must atomically claim an item before sending; concurrent invocations that lose the claim skip it. The lease expires after 60 seconds so a crashed invocation can be retried.
- The migration status constraint now includes SENDING. Tests cover SENT, 429 retry_after scheduling, permanent chat failure/subscription disable, and duplicate concurrent claim rejection.
- Collector validation run #51646130412 completed SUCCESS on the feature branch after this change, including source syntax, all collector/paper/forecast-only tests, Telegram initData and outbox tests, migration assertions, and deployment workflow YAML/safety checks.
- Mini App prototype validation run #51646130303 was still running (browser dependency setup) at this checkpoint. The prior browser run #51645890019 had Chromium pass and WebKit in progress; wait for final result.
- Feature PR #339 remains Draft/open/unmerged. No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, FadeHost changes, paper-engine activation or real orders.

### Remaining before guarded activation
1. Wait for Mini App prototype validation #51646130303 to finish and inspect final Chromium/WebKit/smoke-test results.
2. Do not deploy until the user separately approves remote D1 migrations and the isolated Worker/Cron. Deployment requires the protected GitHub environment secret GOLD_TELEGRAM_BOT_TOKEN.
3. Keep GOLD_PAPER_ENGINE_ENABLED=false and real orders disabled.


## 2026-12-24 — Mini App validation assertion correction

- Run #51646130303 completed with Chromium, mobile WebKit, JavaScript syntax, and the live read-only market proxy smoke test all SUCCESS. The final static/API/security step failed on a stale assertion that incorrectly prohibited the dedicated `gold-paper-api` meta tag.
- The current GOLD module correctly has two distinct endpoints: `gold-api` for the existing read-only market proxy and `gold-paper-api` for the isolated collector. Updated `.github/workflows/miniapp-validation.yml` to assert both exact endpoint names and URLs instead of rejecting the collector endpoint.
- Fix commit: `bfa5afc2ab34f9cbcafabd8acf9f3ace5440230b`. Exact-head follow-up: collector validation #51646593138 SUCCESS; read-only API validation #51646593176 SUCCESS; Mini App prototype validation #51646584524 still running its browser dependency setup; PR Mini App validation #51646593115 and static preview build #51646593235 also pending at checkpoint.
- PR #339 remains Draft/open/unmerged. No D1 migrations, Worker/Cron deployment, Pages publication, Telegram secret provisioning, paper-engine activation or real orders. Keep `GOLD_PAPER_ENGINE_ENABLED=false`.


## 2026-12-24 — PR #339 latest-head validation complete

- Latest documented head SHA `371674036931a66d2f090976c988e3744c04a175` has the full PR validation set green: Mini App prototype #51646694404 SUCCESS (Chromium, mobile WebKit, JS syntax and static/API/security checks); read-only API #51646694398 SUCCESS; GOLD collector #51646694560 SUCCESS; static preview build #51646694366 SUCCESS with publish skipped as expected for a Draft PR.
- The prior exact-code commit `bfa5afc2ab34f9cbcafabd8acf9f3ace5440230b` also passed browser run #51646584524 and PR browser #51646593115, plus collector #51646593138, API #51646593176 and preview build #51646593235. Latest-head run #51646694404 confirms documentation-only commits did not break the browser build.
- Migration audit: repository migration sequence is `0001_init.sql`, `0002_quotes.sql`, `0003_paper_ledger.sql`, `0004_telegram_alerts.sql`. Prior remote-state evidence says only 0001/0002 were applied. 0003 creates paper ledger tables and seeds a 100-USDT paper account (10-USDT position notional); the paper engine remains disabled by `GOLD_PAPER_ENGINE_ENABLED=false`, but applying 0003 still creates that schema/account row. 0004 adds server forecasts and Telegram subscription/outbox tables. Do not apply remotely until user explicitly approves this exact migration impact and current remote migration status is rechecked.
- The guarded deploy workflow only operates on `research/telegram-mini-app` (after PR integration) and requires explicit manual dispatch confirmation or the protected approval marker, plus Cloudflare credentials and GitHub Environment secret `GOLD_TELEGRAM_BOT_TOKEN`. It applies all pending migrations then deploys the isolated collector with 1-minute Cron. No deployment, migration, Pages publication or secret change has occurred.
- PR #339 remains Draft/open/unmerged. No FadeHost/main production changes, paper-engine activation or real exchange orders. Public Pages still show the previous static release until a separately approved Pages publication.

### Activation decision still required
1. User approval to merge PR #339 into `research/telegram-mini-app` (merge not performed).
2. Separate user approval to apply pending D1 migrations 0003 and 0004; verify remote state immediately beforehand. Explain that 0003 seeds an unused paper account even while the engine is off.
3. User configures `GOLD_TELEGRAM_BOT_TOKEN` directly in protected GitHub Environment; never paste it into chat.
4. Separate approval to dispatch guarded Worker deploy and activate Cron; verify health, forecast endpoint and opt-in Telegram delivery. Keep paper engine and real orders disabled.
5. Separate static Pages publication approval if user wants the new Mini App UI visible at the public URL.


## 2026-12-24 post-PR #339 merge checkpoint
- PR #339 is merged into `research/telegram-mini-app` at `127985f907f51adbbefe62fea649506bcac5356d`.
- Post-merge collector validation #51647782036 and Mini App prototype #51647782051 passed. Static preview build #51647782002 passed but publish skipped; combined Mini App publish #51647782165 and collector deploy #51647782030 were skipped.
- Cloudflare Worker Builds Production branch remains `feature/gold-scalper-module`; merge to research branch did not target the configured Production branch.
- Migration 0003 creates paper ledger schema and seeds a 100-USDT paper account (10-USDT notional). Migration 0004 adds server forecasts and Telegram outbox independently, but current deployment workflow applies all pending migrations sequentially. Paper engine remains false.
- A read-only D1 audit workflow exists: `.github/workflows/gold-collector-d1-audit.yml`; it lists remote migration status and schema objects using SELECT only. It has not yet been dispatched. Last known remote migrations 0001/0002 only; re-audit before any write.
- **Next:** run the read-only D1 audit manually; review exact migration state/schema; design a safe notification-only activation path that does not silently seed or activate the paper ledger. Separate approval remains required for D1 writes, Worker/Cron deployment, Telegram secret and Pages publication.


## 2026-12-24 — D1 audit blocked by Cloudflare authorization
- Manual dispatch button was unavailable because audit workflow exists only on research branch, not default `main`. Kept `main` untouched; audit has a push/path trigger in research branch.
- Audit run #51647948307 failed before returning migration state: Cloudflare API code 7403 on D1 endpoint. Credential presence passed, but account may be wrong or token may lack D1 Read scope. Schema SELECT skipped; no writes.
- Next: verify account ID used by `CLOUDFLARE_ACCOUNT_ID` belongs to the account containing `gold-scalper-research`; ensure the API token has D1 Read permission. Never expose token value. Rerun read-only audit only after correcting access.


## 2026-12-24 — Separate read-only D1 audit credentials

- Updated `.github/workflows/gold-collector-d1-audit.yml` in commit `92db14bc2650de679e22d8f82a93bcd5607ed8a7` to use only `secrets.CLOUDFLARE_D1_AUDIT_TOKEN` for both read-only D1 commands. It still uses the existing environment `CLOUDFLARE_ACCOUNT_ID`.
- The deployment workflow remains unchanged and continues to use `CLOUDFLARE_API_TOKEN`; do not replace or delete that secret. This avoids breaking the deploy credential while granting the audit only read access.
- Required next: create a Cloudflare API token scoped to the account containing `gold-scalper-research`, with permission **Account → D1 → Read** only; add its value as the GitHub Environment secret `CLOUDFLARE_D1_AUDIT_TOKEN` in `miniapp-worker-production`. Never paste token material into chat or logs.
- After the secret is saved, make a harmless audit-workflow-only push to trigger the read-only audit and inspect both migration list and schema SELECT. No migrations, Worker/Cron deployment, Telegram token, Pages publication, paper engine or real trading has been activated.

### D1 audit credential follow-up — run #51650534519
- The audit workflow now fails closed at the preflight guard because `CLOUDFLARE_D1_AUDIT_TOKEN` has not yet been added to `miniapp-worker-production`. Existing `CLOUDFLARE_ACCOUNT_ID` is present. Both D1 commands were skipped; no Cloudflare API request or database operation occurred.
- Cloudflare permission documentation confirms the minimum scope is **Account → D1 → Read**. Do not select D1 Edit/Write, Workers permissions, or any other scope for this audit-only token.
- Keep `CLOUDFLARE_API_TOKEN` untouched for deployment. Add the new token as `CLOUDFLARE_D1_AUDIT_TOKEN`; after it is saved, trigger a new audit-only run.

## 2026-12-24 Cloudflare D1 access checkpoint
- Read-only audit run #51651470558 using the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` passed credential-presence preflight and `wrangler whoami`. Cloudflare identified the expected account; the account ID was accepted.
- `wrangler d1 migrations list gold-scalper-research --remote` failed with API error 7403 (account invalid or not authorized for D1). The schema SELECT was skipped. This isolates the failure to D1 authorization/resource access; missing secret and failed authentication are ruled out. Missing Account-level D1 Read is the leading explanation, not yet conclusively proven by inspecting token permissions.
- The earlier dedicated `CLOUDFLARE_D1_AUDIT_TOKEN` requirement was abandoned. No new token was created; existing token and GitHub secrets remain unchanged. Do not create another token just to repeat the test.
- Next: inspect whether the existing token can be edited in place and verify its permission list before requesting any credential change. After explicit approval and minimal D1 Read authorization, rerun the read-only migration/schema audit.
- No D1 data/schema/migration changes, Worker deployment, Cron activation, paper engine enablement, Pages publication, production bot changes or real orders occurred.

- Cloudflare's current API-token documentation says existing tokens can be edited after creation. Prefer inspecting/editing the existing Account API Token in place and adding only Account → D1 → Read if approved; do not create another token by default. Official reference: https://developers.cloudflare.com/fundamentals/api/get-started/create-token/.


## 2026-12-24 — Cloudflare D1 read access restored (read-only audit passed)

- Existing Account API Token `CI/CD token for gold-bot-miniapp-market-proxy` was updated in place by the user. Added only Account → D1 → Read, scoped to Entire Account; retained the existing single-Worker Individual Workers Editor permission. No D1 Edit/Write or bulk permissions. The separate `gold-bot-github-deploy` token was not modified; no new token or GitHub secret was created.
- Read-only audit workflow [#51651470558, attempt 2](https://github.com/danil0555/gold-bot/actions/runs/51651470558) completed SUCCESS (job `159667831236`).
- Wrangler authenticated to the expected account; remote D1 migration listing succeeded and reports pending `0003_paper_ledger.sql` and `0004_telegram_alerts.sql`.
- Read-only sqlite_master SELECT succeeded. Current remote schema still contains only the existing collection/market tables and indexes; query metadata confirms `rows_written=0`, `changes=0`, `changed_db=false`.
- **Do not apply either migration yet.** 0003 creates the virtual paper-ledger schema and seeds a paper account even while `GOLD_PAPER_ENGINE_ENABLED=false`; 0004 adds server forecasts and Telegram subscription/outbox tables. The guarded deploy currently applies pending migrations together, so a separate notification-only activation design/review is needed before any write.
- No D1 write/migration, Worker deployment, Cron activation, Pages publication, Telegram secret change, paper engine activation, FadeHost/main production change or real exchange order occurred.
- Next: inspect migration files and deployment workflow for safe separation of forecast/Telegram tables from paper ledger; add tests/docs if required; request separate explicit approval before any remote migration or Worker/Cron deployment.


### Notification-only scheduler verification — 2026-12-24

- Source review confirms Cron calls market collection, then the forecast-only cycle, then Telegram outbox delivery when D1 is bound. The virtual trade cycle is called only when `GOLD_PAPER_ENGINE_ENABLED === "true"`; current Wrangler config is `false`.
- The forecast-only test asserts no reads/writes to paper ledger tables. Therefore the merged design supports autonomous server forecasts and opt-in Telegram delivery without activating virtual trade execution.
- Remaining activation prerequisites are still gated: pending D1 migrations 0003/0004, GitHub Environment secret `GOLD_TELEGRAM_BOT_TOKEN`, and explicit approval to run the guarded Worker/Cron deploy. Do not trigger deployment or apply migrations without separate approval.


## 2026-12-24 — Safe notification-only migration split and verified blocker

- Reworked the not-yet-applied migrations on `research/telegram-mini-app`: `0003_contract_specs.sql` and `0004_telegram_alerts.sql` are the default scheduled collector migrations; paper ledger DDL/seed moved to `optional-paper-ledger/0001_paper_ledger.sql`, outside Wrangler's default migrations directory.
- This means the notification collector's normal migration command no longer creates paper account/trade tables or seeds the 100 USDT virtual account. `GET /api/paper/state` is hidden with 404 while `GOLD_PAPER_ENGINE_ENABLED=false`.
- Validation run [#51655092174](https://github.com/danil0555/gold-bot/actions/runs/51655092174) passed all collector, Telegram, migration and safety tests.
- Read-only D1 audit [#51655268954](https://github.com/danil0555/gold-bot/actions/runs/51655268954) passed. Remote database still unchanged; pending migrations exactly 0003_contract_specs and 0004_telegram_alerts; SELECT reports rows_written=0 and changed_db=false.
- Read-only Telegram preflight conclusively found GitHub Environment `miniapp-worker-production` does **not** contain `GOLD_TELEGRAM_BOT_TOKEN`. Add it only after user supplies/configures the existing token for `@ZolotoAnalitiiikBot`; verify via getMe preflight. Never print the token.
- Next: wait for user to configure that one GitHub Environment secret, then verify it read-only. After that, request explicit approval for the default two D1 migrations and isolated Worker/Cron deployment. Keep optional paper-ledger migration separate and engine false. No deployment or migration is authorized yet.


## 2026-12-24 — Resume audit after notification-only migration split

- Re-verified branch `research/telegram-mini-app` at `548f1935134037b6b3c97475caa22a0fb83198ca`. Latest changes after collector code validation are documentation-only. The exact collector source head remains the one validated by [run #51655092174](https://github.com/danil0555/gold-bot/actions/runs/51655092174), SUCCESS.
- Re-checked [D1 audit #51655268954](https://github.com/danil0555/gold-bot/actions/runs/51655268954) job-level results: the `audit` job succeeded (Cloudflare identity, remote migration list and schema SELECT); only `telegram-token-preflight` failed because `GOLD_TELEGRAM_BOT_TOKEN` is absent from environment `miniapp-worker-production`. The overall workflow therefore reports failure; D1 itself was not the failing job.
- Read-only D1 state remains: pending default migrations `0003_contract_specs.sql` and `0004_telegram_alerts.sql`; the last SELECT reported no writes and no schema changes. No remote migration was applied.
- Latest static preview build [#51655457788](https://github.com/danil0555/gold-bot/actions/runs/51655457788) passed its build step; its publish step was skipped. Collector Worker deploy [#51655457794](https://github.com/danil0555/gold-bot/actions/runs/51655457794) and combined Mini App publish [#51655457875](https://github.com/danil0555/gold-bot/actions/runs/51655457875) were skipped by safety gates. Cloudflare's separate Workers Builds check for the branch head reported failure; it is not evidence of a Worker deployment. Do not retry deployment or treat it as live.
- Current open PR [#338](https://github.com/danil0555/gold-bot/pull/338) is documentation-only (Mini App autonomy and main-bot signal-feed boundaries); it remains open and was not merged. The separate GOLD notification implementation is already present in the research branch source.
- Reviewed the Telegram notification path: Mini App subscription is authenticated with fresh Telegram `initData`; recipient IDs are server-derived; subscriptions are opt-in; forecast/outbox rows are unique per forecast and recipient; sender claims rows with a time lease, retries rate limits/transient errors and disables a subscription on permanent blocked-chat errors. Delivery is at-least-once across a crash after Telegram accepts a message but before D1 records SENT; do not claim strict exactly-once delivery.
- The collector validation includes Telegram initData expiry/signature/duplicate-key tests, retry/dead-letter behavior and a competing-claim test. No new code or production settings were changed during this resume audit.
- Next: user must add the existing bot token directly as GitHub Environment secret `GOLD_TELEGRAM_BOT_TOKEN` (never paste it into chat). Then rerun the read-only `getMe` preflight and verify username `@ZolotoAnalitiiikBot`. Only after that request separate explicit approval for the two default D1 migrations and isolated Worker/Cron deployment. Keep optional paper-ledger migration unapplied, `GOLD_PAPER_ENGINE_ENABLED=false`, Pages publication separately gated, and real orders disabled.


## 2026-12-24 — D1 credential separation checkpoint

- Deploy workflow change committed as `07e5d2c68c9ec5509adbaa6b62facc4f54df8946`: D1 migrations require dedicated Environment secret `CLOUDFLARE_D1_API_TOKEN`; isolated Worker deployment continues to use existing `CLOUDFLARE_API_TOKEN`. Preflight checks both credentials independently.
- The user-provided Cloudflare token list did not contain the previously expected proxy CI/CD token. Do not ask the user to locate it again or modify the two tokens shown; create a dedicated D1-only token instead.
- Next: user creates Cloudflare token with only Account → D1 → Edit for the account containing `gold-scalper-research`, then stores it directly as GitHub Environment secret `CLOUDFLARE_D1_API_TOKEN` in `miniapp-worker-production`. Never expose token value in chat. Existing Worker token remains unchanged.
- Before retrying guarded deployment, verify remote migration list remains exactly `0003_contract_specs.sql` and `0004_telegram_alerts.sql`; then use manual workflow dispatch with explicit confirmation. No migration or Worker/Cron deployment occurred in this checkpoint. Paper engine and real orders remain disabled; Pages publish remains separately gated.


## 2026-12-24 — D1 token verification without user rework
- Dedicated GitHub Environment secret `CLOUDFLARE_D1_API_TOKEN` is reported saved by user; clipboard correctness remains unverified, but do not ask for a new token.
- Read-only audit workflow now uses this dedicated token for `wrangler whoami`, `d1 migrations list --remote`, and schema SELECT. Commit: `f6427022acc5e5724d5ea3f335c2a679ca08d682`.
- Run #51665837898 is queued: https://github.com/danil0555/gold-bot/actions/runs/51665837898.
- Next: inspect run. Do not retry deployment or apply migrations until the read-only run proves the credential works and confirms expected pending migrations. Keep paper engine and real orders disabled; no Worker/Cron deployment until the separately approved guarded workflow is deliberately dispatched.


## 2026-12-25 deployment checkpoint — migrations applied, Worker still blocked
- Manual guarded run #51667726466 applied remote migrations `0003_contract_specs.sql` and `0004_telegram_alerts.sql` successfully. Do not rerun these blindly; verify migration state first.
- Worker deploy failed during upload of `GOLD_TELEGRAM_BOT_TOKEN` to the Worker secrets API with Cloudflare `No access to the specified resource`. The D1 credential is verified working; the remaining issue is the existing Worker deployment token's access to the target Worker/account resource. Health step skipped; no Cron activation or Telegram notifications confirmed.
- Worker config remains isolated (`gold-scalper-shadow-collector`, D1 binding `GOLD_RESEARCH_DB`, one-minute Cron declaration) and `GOLD_PAPER_ENGINE_ENABLED=false`.
- Next: read-only verify migration ledger; diagnose least-privilege Workers Scripts/Secrets permissions and token resource scope; avoid asking user to recreate D1 token or expose secrets. No paper engine or real orders.


## 2026-12-25 Cloudflare Worker access finding
- Workflow secret upload precedes wrangler deploy; failed request targets Worker gold-scalper-shadow-collector secret-bulk endpoint.
- Cloudflare current docs: existing Worker deploy/secrets require Editor on that Worker or Workers product; creation of a new Worker requires product-level Admin. Individual Worker Editor cannot grant access before the Worker exists.
- Determine whether gold-scalper-shadow-collector already exists. If it does, update existing token scope to include it; if absent, create the empty Worker once before CI secret upload and then use Individual Worker Editor. Do not recreate token. No permission changes made.


## 2026-12-25 — Collector deployment token remediation

- Corrected root cause: GitHub Environment secret `CLOUDFLARE_API_TOKEN` contains existing Cloudflare token `gold-bot-preview-diagnostic` (confirmed from prior chat), whose permissions are Workers Builds Configuration Edit + Workers Metadata Read + Workers Scripts Read. It lacks write/editor rights; run #959 failed uploading `GOLD_TELEGRAM_BOT_TOKEN` for this reason.
- User's current Cloudflare token list contains only `gold-bot-d1-migrations`, `gold-bot-preview-diagnostic`, and `Workers Builds - 2026-12-23 16:02`. Do not refer to `gold-bot-github-deploy` as an available token.
- User authorized all required project work. Assistant cannot modify Cloudflare dashboard/token policy through available connectors; user must edit existing `gold-bot-preview-diagnostic` once. Set Workers Scripts to Edit (legacy permission) or assign Workers product Editor / Individual Worker Editor scoped to `gold-scalper-shadow-collector`. Do not grant broad Admin. Do not create another token or expose any secret.
- After user confirms permission edit, run the already-approved guarded deployment only after read-only verification that migrations 0003/0004 are already applied. Then verify Worker deployment, /health, and Cron. Never enable paper engine; real trading remains disabled.


## 2026-12-25 — Correct remaining GitHub Worker-token secret value

- Permission policy on existing Cloudflare token `gold-bot-preview-diagnostic` is now saved with account-wide Workers Scripts Edit. Cloudflare docs map this legacy permission to Workers Editor at product scope.
- Retry of failed deploy run #51667726466 attempt 2 still failed on secret upload. Crucially, read-only workflow audit #51669105256 proved GitHub secret `CLOUDFLARE_API_TOKEN` suffix does not match the displayed `gold-bot-preview-diagnostic` token suffix `6a48`; Cloudflare Verify Token API returned HTTP 401. Therefore the GitHub secret contains a different/invalid token value. Do not change permission scope again without further evidence.
- D1 audit #51668927138 succeeded: no pending migrations; schema inspection was SELECT-only, rows_written=0, changed_db=false. Deploy retry reported no migrations to apply. No further D1 changes.
- Required next user action (no new token object): Cloudflare Profile > API Tokens > `gold-bot-preview-diagnostic` > three-dot menu > Roll > Confirm. Copy newly displayed value and replace GitHub Environment `miniapp-worker-production` secret `CLOUDFLARE_API_TOKEN` directly. Rolling invalidates old token value but retains permissions. Never paste value in chat. Then rerun read-only token verification; only after it reports active and matching suffix retry the already-approved isolated Worker deploy.
- No Pages publish, no Cron activation, paper engine false, real trading disabled.


## 2026-12-25 — GOLD Collector deployment completed

- Successful deployment: [GitHub Actions run #959, attempt 3](https://github.com/danil0555/gold-bot/actions/runs/51667726466), SHA `9d163af86464634f3a4a8ab93fde93e98f7f42c4`, branch `research/telegram-mini-app`.
- The rolled existing Cloudflare Worker token was saved by the user as `CLOUDFLARE_API_TOKEN`; read-only audit #51669706196 verified the token and target resource successfully.
- D1 migrations 0003 and 0004 were applied in the first attempt and confirmed by successful migration step on attempt 3; no blind reapplication.
- Worker `gold-scalper-shadow-collector` deploy passed, and workflow health endpoint check passed. Cron `* * * * *` is configured in the deployed Wrangler configuration.
- Runtime verification remains: inspect actual scheduled invocations and D1 collection freshness; separately verify Telegram token preflight and delivery. Do not send an unsolicited Telegram test message.
- Safety: `GOLD_PAPER_ENGINE_ENABLED=false`; real orders disabled; optional paper-ledger migration remains unapplied; no Pages publication or FadeHost/main production modification.


### Attempt 3 log verification
- `GOLD_TELEGRAM_BOT_TOKEN` was present in the GitHub Environment and successfully uploaded as a Worker secret; the secret value remained masked.
- Wrangler explicitly reported `No migrations to apply!`; then Worker upload, secret creation, and trigger deployment succeeded.
- Health response: service `gold-scalper-shadow-collector`, mode `scheduled-shadow-paper-only`, symbol `NCCOGOLD2USD-USDT`; writes are restricted to the separate D1 research database and no exchange orders.
- Remaining validation: observe recurring Cron executions and confirm actual Telegram delivery; do not send an unsolicited test message.


## 2026-12-25 — Collector runtime stable; GOLD Mini App frontend corrected

- Runtime audit #51670854783: 8 scheduled runs since current Worker deployment, 8 successful and 0 failed. One-minute Cron is confirmed operational over this observation window.
- D1 contains 1,214 M1 candles, 273 M5 candles, 813 Bid/Ask snapshots, and one server forecast. Latest collection/quote data were fresh at audit time.
- Historical 665 errors from missing `contract_specs_seen` were last recorded 2026-12-24 08:29 UTC, before the 21:26 UTC deployment. BingX 100410 rate limits were also historical; no errors occurred in the 8 post-deploy runs.
- Health API confirms paper engine false and Telegram token configured. Telegram subscription and outbox tables are empty until the user opts in from the Telegram Mini App.
- Frontend virtual-ledger block no longer calls the stale endpoint; it explicitly states the virtual engine is disabled and removes unnecessary polling. Server forecast history and Telegram subscription remain independent.
- Browser validation #51670561749 passed Chromium and mobile WebKit with no page/console errors; live proxy returned 14 tickers, 20 depth levels and 120 BTC M15 candles. GOLD static build #51670587094 passed.
- Remaining release step: separate explicit approval to publish the GOLD Pages artifact. Main bot personal signal feed/live bot status still need a separately reviewed authenticated relay; do not read or expose FadeHost SQLite directly. No Pages publish, FadeHost/main production change, paper-ledger migration, paper-engine activation, or real orders.


## 2026-12-25 — Static Mini App release completed

- User approved publication of the updated static Mini App and GOLD SCALPER module.
- GitHub Actions [#51671430413](https://github.com/danil0555/gold-bot/actions/runs/51671430413) completed SUCCESS. Contract/M1 freshness gate, static assembly, artifact upload and Pages deployment all passed. Deployment log confirms the Pages URL: https://danil0555.github.io/gold-bot/.
- Publication was static-only: main Mini App shell + GOLD module. No Worker or Collector source, D1, FadeHost/main runtime, secrets, or DB files were deployed. Separate Worker deployment workflow was skipped.
- Next: user opens Mini App from the Telegram menu button, enters GOLD SCALPER, and opts in using “ВКЛЮЧИТЬ TELEGRAM-УВЕДОМЛЕНИЯ”. Then perform a read-only runtime audit to verify a Telegram subscription appears. Do not send unsolicited test messages.
- Remaining product gap: personal production-bot signals and live process health are not connected. Design a minimal authenticated read-only relay separately; do not touch FadeHost/main without separate explicit approval.
- Safety invariants unchanged: GOLD paper engine disabled; real exchange orders disabled.


## 2026-12-25 — Telegram initData authentication root cause and fix
- User retried the opt-in from a freshly reopened Telegram Mini App; `invalid_or_expired_telegram_init_data` persisted.
- Source review found HMAC derivation reversed in `verifyTelegramInitData`: corrected to HMAC-SHA256 with key `WebAppData` and message bot token, as required by Telegram's official Bot API validation procedure. The old test helper mirrored the same bug; corrected it and added Telegram's published signed initData vector with the complete user JSON.
- Read-only Telegram `getMe` preflight verified the configured secret authenticates as `@ZolotoAnalitiiikBot` (audit #51672789967 SUCCESS). No secret value was displayed or changed.
- Collector validation #51672930614 SUCCESS, including Telegram auth tests, schema safety and deploy-guard checks.
- Next: guarded redeploy of isolated Collector Worker only; D1 migration list already confirmed, do not rerun migrations blindly. Frontend did not change; no Pages republish required. Then user opts in once and a read-only D1 audit verifies subscription.
- Safety unchanged: paper engine false; real exchange orders disabled; no FadeHost/main production changes; no unsolicited test messages.
- Full details: `chat_history/2026-12-25-telegram-initdata-fix.md`.


## 2026-12-25 current deployed service and notification gate
- Current active scope is the isolated GOLD Collector Worker on research/telegram-mini-app; do not rely on the older 2026-12-23 "not deployed" notes above for the market collector / notification path.
- Worker deploy with Telegram initData HMAC correction completed successfully in run #51673072601.
- Telegram authentication test uses Telegram's official validation example; bot-token identity preflight matched @ZolotoAnalitiiikBot.
- Alert policy: only status=SIGNAL is eligible for Telegram delivery. OBSERVATION forecasts remain research-visible but do not notify. Regression test and exact-head validation passed in run #51674115217.
- A signal-only Worker redeploy was triggered by commit 36e5ccf8e37db737636c19dee323042830d486f4; verify Actions before calling it deployed.
- The public-data forecast engine runs every five minutes from closed M1/M5 candles; Cron collector runs every minute. No message is expected unless a forecast passes directional, quote freshness, contract metadata, spread and minimum-contract gates.
- Telegram subscription status is not yet independently verified in D1 after the user's latest opt-in. Do not claim active until read-only audit confirms enabled subscription.
- GOLD_PAPER_ENGINE_ENABLED remains false. No paper-ledger operation or real exchange order is enabled.
- Next research priority: establish signal frequency/rejection-reason baseline, then chronological out-of-sample replay and fee/slippage sensitivity. Avoid in-sample threshold optimization and profitability claims.


## 2026-12-25 post-deploy audit update
- Signal-only Worker version cb1dcb4c-1481-49f6-af22-c6e17f60f7a3 deployed successfully; health confirms paper_engine_enabled=false and telegram_delivery_configured=true.
- Read-only audit #51674300584 confirms one enabled Telegram subscription. Outbox is empty because the latest stored forecast predates the subscription timestamp; wait for a new five-minute forecast after opt-in. Do not send an unsolicited test message.
- The first post-deploy Cron collection completed successfully (1/1, 0 failures). D1 totals at audit: 1,952 collection runs, 1,240 M1 candles, 278 M5 candles, 838 quotes, 6 forecasts.
- No pending D1 migrations. Historical `contract_specs_seen` and BingX 100410 errors predate the current deployed code; post-deploy sample has no failures so far.
- Next: collect another few hours of observations, measure SIGNAL frequency and rejection distribution, then run chronological out-of-sample replay with fees/slippage sensitivity before tuning thresholds.


## 2026-12-25 forecast-quality baseline (short sample)
- Read-only audit extended with recent forecast detail. At 22:00:47Z: six stored forecasts, all LONG/SIGNAL, scores 0.3338–0.5425. This short contiguous sample is not enough to validate signal quality or change thresholds.
- The single enabled subscription was created after the latest forecast; outbox remained empty. At that audit snapshot, the 22:00Z candle boundary had not yet been collected (latest M1 open 21:58Z). Wait for the next Cron run and five-minute boundary to test the first eligible post-opt-in forecast.
- Two successful Cron collection runs since signal-only Worker deployment, zero failures. No changes to the forecast model or trading controls.


## 2026-12-25 first post-opt-in forecast
- Follow-up audit #51674652610 found the first post-opt-in forecast at 22:00Z was SHORT / OBSERVATION / LOW_CONVICTION with score -0.2887. It correctly generated no Telegram alert under the SIGNAL-only gate.
- Subscription remains enabled; outbox remains empty. No delivery/authentication failure is indicated. Wait for a later forecast to pass the quality and execution gates.
- Collector: 3/3 successful runs since deployment, 0 failures; current research sample 1,954 collection runs, 1,242 M1 candles, 279 M5 candles, 840 quote snapshots and 7 forecasts.


## 2026-12-25 next iteration: explainability and challenger research
- User confirmed Telegram notifications are working. Keep the delivery gate strict: only qualified SIGNAL rows; no OBSERVATION push alerts.
- Mini App server forecast history now displays signed score as technical bias (never label it probability/confidence) and translates known blocked-entry reasons into Russian. Commit 76f3279a09ef3cc5c93723d104a640f4acce6132.
- Mini App validation #51675780371 is pending at last check; static artifact build #51675780418 passed. Do not publish the updated frontend until the separate Pages publication gate is approved.
- Strategy review: current server candidate is a 1m EMA9/EMA21 momentum + price-vs-EMA50 trend + 30-bar breakout composite (0.55/0.30/0.15), with a 0.30 conviction gate plus quote freshness, spread, contract metadata and min-notional checks. M5 is currently a data-continuity gate, not a directional confirmation. Do not change these production parameters based on the small sample.
- Next strategy work: implement a deterministic offline challenger for multi-timeframe M5 trend alignment and volume/volatility regime, replay chronologically against the incumbent, report forecast coverage, unresolved/data-gap rate, gross/net outcomes and fee/slippage stress. Keep challenger shadow-only; do not change production model, D1 schema, Worker or alert routing without review.

- Validation completed successfully on 76f3279a09ef3cc5c93723d104a640f4acce6132: Chromium + mobile WebKit, syntax/unit tests, live market proxy, static/API/security checks all passed (run #51675780371). Static artifact build #51675780418 also passed; Pages publication was skipped by gate.


## 2026-12-25 Telegram opt-out reliability
- Fix unsubscribe semantics: disable subscription and atomically terminalize queued PENDING/RETRY/SENDING rows using existing DEAD status; do not introduce a D1 migration.
- Delivery claim must require an enabled subscription. Regression tests cover queue cancellation and the claim guard.
- Frontend now explains expired Telegram initData without weakening the 10-minute authentication freshness policy.
- Validation runs #51679012235 and #51679012218 were started for commit 084d932; asset cache version was subsequently bumped in f9c7e73. Await validation on latest branch head.
- Deployment remains gated: Worker source fix requires the isolated Collector deploy approval; frontend source fix requires Pages publication approval. Do not merge or publish automatically.


## 2026-12-25 opt-out reliability shipped
- Isolated Collector Worker deployment #51679315876 SUCCESS: existing D1 migrations already applied/no pending migrations, Worker deploy succeeded, /health passed, one-minute Cron unchanged. Paper engine false.
- Static Mini App publication #51679349548 SUCCESS; URL https://danil0555.github.io/gold-bot/. Only static shell + GOLD module were published.
- Opt-out now disables the subscription and closes queued rows as DEAD; delivery claim requires enabled subscription. Existing schema only; no migration.
- Ask user to test after opening a fresh Telegram Mini App. A notification already in flight cannot be recalled.

## 2026-12-25 offline challenger v1
- Added research-only M5 EMA9/EMA21 alignment + M1 relative-volume + ATR regime challenger, using closed candles only and fail-closed continuity checks.
- Experimental defaults: min incumbent conviction 0.30; relative volume 0.80x prior-20 median; ATR14/close max 0.0040. These are challenger parameters only, not production gates.
- Future-row invariance, gap rejection, volume filter and boundary tests added; integrated validation #51679521254 running at last checkpoint.
- Next: use a read-only provenance-preserving D1 export (M1/M5/quotes/contract specs) to compare incumbent vs challenger chronologically, including gross/net returns, coverage, missing-data rate and fee/slippage stress. Do not tune production or claim profitability from synthetic tests.


## 2026-12-25 — Replay readiness audit (read-only)

- Confirmed the integrated offline challenger validation #51679521254 completed SUCCESS on SHA `83d0ec1b1fbfff4f74d73153f1c2860a1654c5cd`.
- Audited current migrations and active collector source. The remote schema includes 0001–0004; the former export guide incorrectly described only 0001/0002 and an undeployed collector. Corrected `miniapp/gold-collector/READ_ONLY_EXPORT.md` in commit `4c89ec8a25f2e18ede7ff5f85cdf92d725ebfbf8`.
- Found material historical-replay blockers: market rows lack row-level source/endpoint/version/capture IDs and a collection-run foreign key; `contract_specs` is upserted as a single latest row rather than retained historically; persisted K-lines are last-price candles; mark-price parsing helpers are not used in the active collection persistence path.
- Consequence: do not fabricate provenance or copy current contract metadata backward. A multi-day replay using the current fixture contract would not be historically defensible. Existing quote snapshots are sampled top-of-book, not tick/fill evidence.
- Safe work completed: read-only code/schema audit and corrected export/replay documentation only. No D1 query/write, migration, Worker/Cron deploy, Pages publish, FadeHost/main change, secret change, Paper Engine activation, real order, or PR merge was performed in this audit.
- Next: prepare a proposed append-only contract-spec history + capture-provenance design and a read-only export artifact workflow. Any D1 migration or Worker deployment remains blocked pending separate explicit approval. In the meantime, only run read-only inventory, coverage and forecast-frequency diagnostics; do not claim historical profitability.


## 2026-12-25 — Replay provenance design proposal prepared

- Added `miniapp/gold-collector/REPLAY_PROVENANCE_DESIGN.md` (proposal only; no migration applied). It specifies append-only capture provenance, exact candle/quote-to-capture mapping, contract-spec history, replay fixture v2 and validation gates.
- Design explicitly accounts for `INSERT OR IGNORE` semantics: base candle `collected_at` is not a record of every later capture, so mapping rows are needed for every observation.
- No D1 migration, Worker change/deploy, replay run, or production setting change was made. Obtain separate explicit approval before applying the proposed schema or deploying collector changes.


## 2026-12-25 D1 audit and replay-export checkpoint
- Read-only D1 audit #21 passed on `research/telegram-mini-app` (run [51733363968](https://github.com/danil0555/gold-bot/actions/runs/51733363968)); 446/461 post-deploy collection cycles succeeded. Market inventory: 1,700 M1, 370 M5, 1,283 quote snapshots, 90 forecasts (83 SIGNAL). No strategy performance conclusions are supported.
- Added a SELECT-only paginated D1 export utility and dedicated workflow; excludes Telegram subscription/outbox identifiers and records current provenance limitations. Export run #2 [51733957219](https://github.com/danil0555/gold-bot/actions/runs/51733957219) was queued at checkpoint; inspect artifact before analysis.
- Next: artifact integrity + data-gap/coverage diagnostics; then implement and test append-only capture provenance and historical contract-spec design on the research branch. No remote migration or Worker deployment without separate explicit approval.


## 2026-12-25 export workflow validation correction
- Exporter query path has been exercised against live D1: six datasets returned 1,704 M1, 371 M5, 1,287 quote, 91 forecast, 2,416 collection-run and one latest contract-spec row. These counts are from the export attempt and are not yet a preserved artifact.
- Fixed two exporter defects (SELECT guard escaping; JSON output newline). Run #3 [51734043834](https://github.com/danil0555/gold-bot/actions/runs/51734043834) is the current verification. Do not start replay analysis until the artifact is successfully uploaded and inspected.


## 2026-12-25 verified D1 export and coverage result
- Export artifact run #3 passed: [51734043834](https://github.com/danil0555/gold-bot/actions/runs/51734043834), artifact ID 17828206713. Export contains 1,705 M1, 371 M5, 1,288 quotes, 91 forecasts and 2,417 collection runs; no Telegram identity/outbox tables.
- Overall history includes a 710-minute M1 gap and 620-minute M5 gap. Post-deploy data is stronger: 466/466 M1 and 93/93 M5 candles continuous over ~7h45m; 451 quotes with 15 >90s gaps (max ~120.4s). Post-deploy collection errors are BingX 100410 only.
- 91 forecasts: 84 SIGNAL, 7 OBSERVATION; all source candle/quote references resolve. Forecast quote snapshots occur ~47s after forecast boundaries and must not be backdated.
- Latest contract specs postdate all forecasts; historical contract-spec as-of remains unresolved. Therefore no financial execution replay or profitability claim yet. Next: improve append-only capture provenance and historical contract-spec support on research branch only; require separate approval before remote migration/deployment.


## 2026-12-25 append-only provenance implementation
- Added migration draft 0005, run-scoped capture manifests, candle/quote observation mapping and append-only historical contract specs. Worker code uses one run ID per cycle and records capture receipt time, source endpoint, collector version and LAST_PRICE basis.
- SQLite schema tests and mocked collector/D1 integration tests passed in Collector Validation run [51734679254](https://github.com/danil0555/gold-bot/actions/runs/51734679254). Read-only exporter now includes lineage datasets when available and marks them unavailable before migration; export run [51734605723](https://github.com/danil0555/gold-bot/actions/runs/51734605723) passed.
- All changes remain on research branch. Migration 0005 is not applied remotely and Worker/Cron not deployed. No backfill of old rows.
- Next: review latest preflight [51734687636](https://github.com/danil0555/gold-bot/actions/runs/51734687636), review migration/query/write limits, then seek separate explicit approval before remote migration/deploy. Preserve Paper Engine and real orders disabled.


### Replay provenance quota hardening (2026-12-25)
- Keep full validated M1/M5 windows in the candle base table, but map only the newest closed candle per interval per capture to reduce redundant D1 lineage writes.
- Verify Collector Validation run #51753614949. Before any remote migration/deploy, estimate actual D1 `rows_written` from live telemetry after an explicitly approved rollout and confirm safe margin under the Free daily allowance.
- Do not apply migration 0005 or deploy Worker until separately approved; do not activate Paper Engine or real orders.


### Scheduled collector failure-path test (2026-12-25)
- `runScheduledCycle` now has a deterministic test proving the error row uses the same run ID as the failed collect attempt.
- Collector Validation #51759349615 passed. Keep migration 0005 and Worker deployment gated; next perform an independent review of D1 write volume, retention strategy, and migration execution safety before requesting rollout approval.


### D1 API constraints review (2026-12-25)
- Official Cloudflare docs confirm `db.batch()` atomic rollback and current per-statement/Worker invocation limits. Estimated collection batch is ~30 statements and is comfortably below documented binding capacity.
- Remaining pre-rollout gates: read-only audit of live D1 schema/migration history and explicit rollout approval; after approved rollout, measure actual D1 row/index write consumption and ensure quota headroom. No migration or deployment performed in this stage.


### Remote D1 baseline audit (2026-12-25)
- Read-only audit #51759706168 passed. Remote migration list shows only `0005_capture_provenance.sql` pending; four provenance tables are absent as expected. Existing parent tables and Worker/Telegram health checks are present and pass.
- Since Worker deployment boundary: 650/665 collection runs succeeded; 15 failed. Overall remote inventory: 1,904 M1, 411 M5, 1,487 quote snapshots, 131 forecasts (119 SIGNAL). Do not attribute the 15 post-deploy failures to historical BingX 100410 without a dedicated filtered query.
- All inspected D1 reads reported rows_written=0 / changed_db=false. No remote mutation or deployment.
- Next: extend read-only audit to verify exact live column definitions and FK targets against migration 0005, then local re-run; keep migration/deploy gated for explicit approval.


### Remote D1 key compatibility verified (2026-12-25)
- Audit #51765025900 confirms live DDL parent PKs match migration 0005 references (`collection_runs.run_id`, composite `gold_candles`, composite `gold_quotes`); remote existing FK check returns no violations. `contract_specs` contains expected source columns.
- Migration 0005 remains pending and unexecuted. No D1 writes/deployment. Read-only inspection rows_written=0.
- Current sample since deployment: 691/706 successful cycles, 15 errors. Next diagnostic isolates those 15 errors by error string before any rollout decision.


### Post-deployment collector failures classified (2026-12-25)
- Read-only audit #51765210017 isolated the 15/708 post-deploy failures: all 15 are BingX `100410` rate limits; none are the old missing `contract_specs_seen` schema issue. Success rate 97.88%.
- Keep current cooldown/backoff and do not increase API request pressure or relax forecast quality gates. Treat failed cycles as missing data.
- No D1 writes, migration, or deployment. Migration 0005 still awaits explicit rollout authorization.


### BingX 100410 diagnostic follow-up
- Official current API docs describe 100410 as an endpoint-specific fixed 300-second temporary rate-limit block; honor Retry-After and unblock timestamp/message. Do not retry more frequently during cooldown.
- Current collector error path drops response message and Retry-After and records only `bingx_code_100410`; endpoint attribution is unavailable in existing rows.
- Next isolated code task: add bounded diagnostics (endpoint + response msg + Retry-After) and deterministic tests. Do not add retries, raise request frequency, or change live scheduling until endpoint-specific evidence is collected. No deployment without separate authorization.


### BingX 100410 diagnostics (research branch only)
- Collector error path now retains endpoint path, bounded BingX response message and Retry-After in the existing <=200-character error field. Added mocked 100410 test.
- Corrected validation run #51765603624 passed collector tests, migration/schema checks and deploy safety-gate checks.
- Diagnostic-only: no retries, no Cron changes, no live deployment. Use future endpoint-specific evidence before considering caching or per-endpoint scheduling.



### BingX HTTP 429 diagnostic coverage (2026-12-25)
- `bingx()` now captures endpoint, `Retry-After`, and bounded response message for both HTTP non-2xx responses and BingX JSON error codes; non-JSON bodies fail safely.
- Mocked HTTP 429 regression test and full Collector Validation #51768394189 passed.
- No retry, request-rate, Cron, D1, or production deployment changes. Migration 0005 remains unapplied; Worker deployment and Pages publication remain gated.
- Next: collect endpoint-specific evidence from future scheduled runs before considering a narrowly scoped cooldown/cache. Never retry during the server-provided cooldown or increase request pressure.



### BingX rate-limit cadence review (2026-12-25)
- Source review: five sequential public requests per successful cycle, once per minute each; no retries. Current published contracts endpoint limit is 1/10s IP, so current single-collector cadence is below that quota in isolation.
- Official materials use both rate-limit and invalid-request language for 100410. Existing historic errors lack endpoint/msg/header and cannot distinguish shared IP traffic, endpoint-specific quotas, or invalid-request triggers.
- Do not change Cron, add retries/cooldown persistence, or reduce required datasets until diagnostics identify the exact endpoint and response message. Research-only; no D1 or production action.


## 2026-12-25 — separate provenance migration and Worker rollout

- Split the previously coupled workflow into two independent approval gates: D1 migration only, and Worker deployment only.
- The migration-only Wrangler config discovers exactly `migrations/0005_capture_provenance.sql`; it cannot sweep future migration files into this rollout.
- Worker deployment no longer runs migrations. It first fails closed unless all four provenance tables exist and remote foreign-key integrity is clean.
- Exact-head Collector Validation must be checked before calling this CI-passed. No migration, Worker/Cron deploy, Pages publish, or D1 write has occurred.
- The current `research/telegram-mini-app` collector still has no persistent 100410 cooldown; endpoint-aware error diagnostics are present. Do not infer the old cooldown implementation from a different historical branch. Do not add retries or alter Cron without endpoint-specific evidence.
- Next: verify CI for the exact branch head; then leave both production gates closed pending separate explicit approval.


- Exact-head Collector Validation #51777328156 passed on `e8faae6dfdee0ec360d260925f6aa203f4fcadec`; all validation steps succeeded. Migration workflow #51777240526 and Worker deploy #51777328225 were skipped by their approval gates. Read-only static preview #51777328155 succeeded; Pages publication was skipped.


## Persistent BingX 100410 cooldown — research-branch implementation

- Added D1-persisted endpoint cooldown state to pending migration 0005.
- Collector preflights active cooldowns before any outbound request and skips the complete collection cycle while blocked; no retries or Cron changes.
- A 100410 failure stores the collection error and cooldown in one D1 batch. Retry-After/server message is preferred; documented 300-second fallback is used only when timing is absent.
- Added parser, no-request-while-blocked, atomic persistence and SQLite schema/expiry tests.
- Updated both migration and Worker deploy preflights to require the cooldown table.
- CI for the latest implementation commits is not yet confirmed; do not describe as passed. No remote migration, Worker/Cron deploy, Pages publish or D1 write.
- Next: obtain an exact-head Collector Validation run, inspect logs, then evaluate forecast freshness behavior during the cooldown before requesting separate approval for D1 migration and Worker deployment.


- Follow-up review confirms forecast generation fails closed on stale candle boundaries and stale bid/ask (90-second freshness gates), so a 5-minute endpoint cooldown should not create fresh forecasts from stale data. Existing outbox delivery remains independent for messages already queued.
- Added tests for independent forecast-cycle execution during collection cooldown and RFC HTTP-date Retry-After normalization. Latest Actions run is not yet visible; CI remains unverified.


- CI regression fixed: ordinary non-100410 collection failures use the original single-statement D1 `run()`; only 100410 failure + cooldown uses atomic `batch()`. Fixed the cooldown-skip test double and isolated downstream callbacks.
- Collector Validation #51778314906 SUCCESS on `9304ccf4537d6c8ccb923e74a7f76da97a5d8da9`; all source, schema and workflow safety stages passed. Static Preview #51778314956 SUCCESS (artifact only); Worker deploy and Pages publication skipped.
- No remote D1 migration/write, Worker/Cron deploy or Pages publish. The later workflow-comment-only commit's exact-head validation run was queued; code/test tree already passed.


- Added explicit parsing for server message delays such as `retry after 420 seconds`; deterministic test confirms it overrides the default 300 seconds. Collector Validation #51778448917 SUCCESS on latest implementation head `feea48e5f4ce1bb795b714fd5feaee98b8122b13`. Static Preview #51778448902 SUCCESS (artifact only). Worker deploy and Pages publication skipped.
- Current code is validated on the research branch only. D1 migration 0005 and Worker deployment still require separate fresh approval; no remote writes or deployment occurred.


- Final read-only remote audit #51779817304 SUCCESS: migration 0005 remains the only pending migration; remote DDL/FK checks pass; target Worker and Telegram bot identity verified; 2,778 runs, 2,066 M1 candles, 443 M5, 1,649 quotes, 163 forecasts (146 SIGNAL). Since current deployment 827 runs: 812 success, 15 BingX 100410 errors. Telegram shows one enabled subscription and 140 SENT outbox rows (queue count, not receipt proof). All SQL read-only (0 rows written).
- Migration 0005 is technically preflight-ready but NOT applied. Separate fresh approval remains required for D1 mutation; Worker deployment is a separate later approval.

- D1 migration 0005 was applied successfully after explicit user approval via workflow #51783480274. Post-migration verification: all five provenance/cooldown tables present and FK check clean (`provenance_schema_ready`). Collector Validation #51783480356 passed; static preview artifact built, publication skipped. Worker deployment and Pages publication were skipped. Current Worker code is therefore still old; a separate explicit approval is required before deploying the Worker with provenance capture and persistent 100410 cooldown logic.


- Approved Worker deployment completed: run #51783773514 SUCCESS; version ae7b64b3-9486-40f3-8d3a-694ea3910149; Cron remains every minute; health JSON reports paper_engine_enabled=false and Telegram delivery configured. Collector validation and Mini App prototype validation passed. Static Pages publication skipped. Follow up with read-only audit #51783907832 to verify new provenance capture records and scheduled cycles. No real trading/Paper Engine.


- Post-deployment read-only audit #51783907832 SUCCESS. First scheduled cycle after Worker v ae7b64b3-9486-40f3-8d3a-694ea3910149 succeeded (1/1). Provenance now live: one capture/mapping each for M1, M5, quotes, contractSpecs; historical contract snapshot row=1. No active cooldown rows; cooldown logic remains unexercised by a new production 100410. Health and forecast API passed; Paper Engine false. All audit SQL read-only, zero rows written. Continue passive observation; do not increase BingX request cadence.


## Post-provenance Worker observation checkpoint (2026-12-25)

- Read-only audit #51784299575 SUCCESS. Worker v `ae7b64b3-9486-40f3-8d3a-694ea3910149` has 864 cycles since deploy: 849 success / 15 errors, all 15 BingX 100410. Latest four scheduled cycles were 4/4 successful; old `contract_specs_seen` schema error did not recur.
- Four provenance captures exist for each dataset (M1, M5, quotes, contract specs); historical contract snapshots are accumulating. Remote FK check clean. Every audit SQL query was read-only (0 rows written).
- No active endpoint cooldown at audit time. Cooldown code is deployed and tests pass, but post-deploy natural 100410 activation has not yet been observed; do not claim live cooldown efficacy.
- Health: scheduled-read-only-forecast; Paper Engine false. Forecast endpoint reachable. SIGNAL/OBSERVATION counts are not performance evidence.
- Next: passively accumulate continuous provenance and historical contract metadata; perform another read-only audit later. Check whether natural 100410 diagnostics identify the exact endpoint and whether cooldown records are written/expire correctly. Keep request cadence unchanged; no retries, threshold tuning, migrations, Worker/Cron deploys, Pages publish, FadeHost/main edits, or trading activation without separate explicit approval.


### 2026-12-25 — provenance checkpoint follow-up
- Read-only audit #51786083952 passed. Since Worker v `ae7b64b3-9486-40f3-8d3a-694ea3910149`: 879 cycles, 864 success / 15 BingX 100410 errors; latest 19 cycles 19/19 successful. Four datasets have 19 captures each; 19 historical contract-spec snapshots; FK check clean; no active cooldown at audit time. All D1 audit queries read-only.
- Next: passively accumulate data, then quantify uninterrupted M1/M5 intervals and quote freshness from a read-only export/audit before considering a bounded technical replay. Do not treat 19 recent successful cycles as proof of strategy performance. Keep request cadence, thresholds, Paper Engine and real-trading state unchanged.



## Latest verified checkpoint — 2026-12-25 audit #51786083952

- Read-only audit passed. Worker v `ae7b64b3-9486-40f3-8d3a-694ea3910149`: 879 cycles since deployment, 864 success / 15 BingX 100410 errors; latest 19 cycles all succeeded.
- Provenance is accumulating: 19 capture manifests/mappings for each of M1, M5, quotes and contract specs; 19 historical contract-spec snapshots. FK integrity clean.
- Cooldown behavior has now appeared in the persisted error history (`bingx_endpoint_cooldown` and persisted-cooldown skips); no cooldown currently active. Do not increase request cadence or add retries.
- Current inventory: 2,118 M1, 454 M5, 1,701 quote snapshots, 174 forecasts (155 SIGNAL). Counts alone are not performance evidence.
- Next engineering task: perform a read-only export/analysis of post-deployment provenance to calculate contiguous M1/M5 coverage, quote age/gaps, capture-to-decision alignment, and historical contract-spec as-of coverage. Only then decide whether a bounded technical signal diagnostic is defensible. Keep all replay assumptions explicit; no financial profitability claim without robust fill/fee/slippage evidence.
- Safety remains unchanged: no real orders, Paper Engine off, no threshold/cadence changes, no FadeHost/main changes, no secrets, no unapproved Worker/Pages deployment, no D1 writes or migrations.



## Replay gate refined from export #51786572500 — 2026-12-25

- Verified artifact contains 2,121 M1, 454 M5, 1,704 quote, 174 forecast, 88 provenance manifests and 22 historical contract-spec snapshots.
- Latest 24h M1/M5 windows are fully continuous; latest 6h quote intervals are all <=90s. Wider quote history still has material gaps.
- All 174 forecast quote references resolve, but their observations are 46.5–47.7s AFTER forecast creation; never backdate these into decision-time inputs.
- Only 4/174 forecasts are within the current historical contract-spec window; explicit provenance mapping covers 4/174 M1, 5/174 M5 and 4/174 quote references. This is insufficient for a meaningful historical strategy replay.
- Next: passively accumulate a materially longer contract-spec history and provenance horizon. Consider a research-branch-only enhancement to capture lineage that directly resolves each forecast source observation. Repeat read-only export and assess as-of coverage before replay.
- No production setting changes, no cadence increase, no D1 writes, no Worker/Pages deploy, no Paper Engine or real orders.



### Forecast timestamp semantics clarification

- Forecast `created_at` stores the logical five-minute boundary. The actual forecast calculation runs after the collection cycle and can legitimately use the quote received ~47.5s later. Do not call this look-ahead without considering actual evaluation time; equally, do not backdate the quote to the slot boundary.
- Future replay needs explicit `evaluated_at` and a run/capture association, or a deterministic unambiguous join to the collection run. Keep ambiguous associations unresolved.



- Documentation maintenance: refreshed `miniapp/gold-collector/README.md` to remove stale pre-deployment statements and document current Worker/D1/forecast/provenance safety state. Static Preview #51786905991 passed; deploy and Pages publish were skipped. Commit `d1005297`.



## Forecast evaluation lineage — next rollout gate (2026-12-25)

- Research branch now contains migration 0006: `evaluated_at`, `evaluation_run_id`, and nullable capture FKs for source M1/M5/quote/contract specs. Forecast cycle receives scheduler run ID and resolves source captures by exact row key; missing mappings remain NULL.
- Read-only exporter checks schema presence before selecting new fields, remaining compatible with current remote D1 migration 0005.
- Separate migration workflow `.github/workflows/gold-collector-d1-migrate-forecast-lineage.yml` requires explicit `confirm_gold_forecast_lineage_migration=true` or commit marker `[apply-approved-gold-forecast-lineage]`. It has not been run. Worker deploy preflight now requires all six columns and FK integrity.
- Tests added for evaluation timestamp, run propagation, exact capture references and FK behavior. Initial exact-head validation failed only because an expected status-label grep was stale; fixed. Rerun #51787559972 pending at log time.
- **Do not deploy the new Worker code before migration 0006 is separately approved and verified.** No production changes are authorized by this implementation task. Paper Engine and real orders remain disabled.



- Forecast lineage code/migration draft at `3702521d5773b861b2bbf502eec7cc129c91a27b` passed exact-head Collector Validation #51787664355. Forecast-only tests verify evaluated_at, evaluation_run_id, exact M1/M5/quote/contract capture IDs and latest-capture selection by receipt timestamp. SQLite FK/migration tests and YAML/gate checks passed. Migration 0006 remains unapplied; Worker deploy #51787664451 and Pages publication #51787664356 skipped. No production changes.


## Telegram / Mini App forecast reconciliation — 2026-12-26

- Read-only audit #51787955936: last 24h D1 has 177 GOLD forecasts (156 SIGNAL, 21 OBSERVATION), 150 Telegram outbox rows all SENT; all 150 join to 150 unique persisted forecasts; no missing forecast FK. No data loss detected inside GOLD Collector path for audited window.
- Main bot personal signal history (`/api/v1/me/signals/history`) and GOLD Worker forecast history (`/api/forecasts`) are separate sources. Determine which notification source the user refers to before claiming all overnight bot signals are accounted for.
- Research-branch pagination change: API limit/offset/total/has_more; UI shows loaded/total and explicit load-more; server history no longer constrained by local 230px scroll. Tests added. Not deployed.
- Priority next: design and implement server-side TP/SL outcome evaluation independent of Paper Engine. Use closed M1 LAST_PRICE OHLC only; distinguish TP_HIT, SL_HIT, NOT_TRIGGERED, EXPIRED, AMBIGUOUS and DATA_GAP. If both TP/SL touched in one candle, mark AMBIGUOUS, do not invent intrabar order. Historical fees/contract specs only when as-of data exists. Require separate additive migration and deployment approvals.
- No migration, D1 write, Worker/Cron deploy, Pages publication, FadeHost/main change, Paper Engine activation, or real order.



- Implemented research-only pagination/total count and explicit load-more for server forecast history; removed hidden 230px cap from server list. Added conservative TP/SL outcome evaluator, resolver and outcome summary split by SIGNAL vs OBSERVATION. Migration 0006 draft now includes evaluation lineage and outcome fields (12 columns total). Worker evaluator/resolver tests passed #51788608160; latest summary API validation #51788651231 pending. Do not deploy before separate migration 0006 and Worker approval. No real orders/Paper Engine.


## Forecast history/outcome rollout — 2026-12-26

- User explicitly approved rollout. Migration 0006 applied and verified in D1 workflow #51789126101 SUCCESS; 12 evaluation-lineage/outcome columns exist and FK integrity is clean.
- Isolated GOLD Collector Worker deployed successfully in #51789218175; schema preflight and FK check passed; health endpoint passed; one-minute Cron retained.
- Read-only market proxy and static Mini App/GOLD pages published successfully in #51789299385. Live GOLD contract and fresh M1 candle smoke checks passed.
- Browser validation #51789126110, Collector validation #51789218132 and static preview #51789218200 all SUCCESS.
- Next: complete post-rollout read-only D1 audit, inspect distribution of PENDING/TP_HIT/SL_HIT/NOT_TRIGGERED/EXPIRED/AMBIGUOUS/DATA_GAP by SIGNAL vs OBSERVATION, verify resolver is progressing and API summary matches persisted rows. Do not equate TP_HIT with fill or realized profit; no fee-aware PnL without defensible historical execution inputs.
- Then verify public Mini App from a fresh Telegram launch, including load-more and outcome labels. User-side visual confirmation is helpful but not required for backend audit.
- Main bot's multi-symbol signal history remains separate from GOLD Collector history and is not merged by this rollout.
- Safety unchanged: real orders disabled; Paper Engine disabled; no FadeHost/main edits, secrets changes, or PR merge. No strategy threshold or request-cadence changes.


## Post-rollout read-only audit — 2026-12-26

- Audit [#51789615517](https://github.com/danil0555/gold-bot/actions/runs/51789615517) SUCCESS. All audit SQL was SELECT-only (`changed_db=false`, `rows_written=0`); remote FK integrity check passed. Worker health and `/api/forecasts?limit=5` smoke checks passed.
- Deployed Collector Worker version: `2f96052f-543b-4269-a62b-23faad022a9e`; mode `scheduled-read-only-forecast`; Cron remains every minute; health reports `paper_engine_enabled=false` and `telegram_delivery_configured=true`.
- Outcome distribution at audit time, split by class:
  - SIGNAL: 38 `TP_HIT`, 46 `SL_HIT`, 57 `AMBIGUOUS`, 16 `EXPIRED`, 1 `PENDING` (158 total).
  - OBSERVATION: 8 `TP_HIT`, 6 `SL_HIT`, 7 `AMBIGUOUS`, 1 `EXPIRED` (22 total).
- For SIGNAL only, TP/(TP+SL) = 38/84 = 45.2% among the 84 unambiguous TP/SL barrier classifications. This is not a realized win rate: OHLC barrier touches do not prove order fills, and the 57 ambiguous + 16 expired + 1 pending are not included in that ratio. No fee/slippage/funding-adjusted PnL is claimed.
- Latest 25 forecast inspection confirms persisted terminal labels and reasons; recent examples include TP/SL barrier touches and explicit `ENTRY_AND_BARRIER_IN_SAME_CANDLE` ambiguity. API source returns `signal_outcome_summary` and `observation_outcome_summary` separately, plus pagination metadata.
- The audit found the single Telegram subscription row currently has `enabled=0` (0 enabled subscriptions). The 150 prior outbox rows remain SENT. New Telegram alerts will not be delivered until the user enables notifications again; do not silently change this setting.
- Main bot's multi-coin signal history is still a separate backend and is not included in these GOLD-only totals.


## 2026-12-25 current Mini App completion checkpoint

- GOLD-only server forecast history is persisted in D1 and exposed by `GET /api/forecasts` with offset pagination and separate SIGNAL/OBSERVATION outcome summaries. The Mini App displays loaded/total counts and a load-more control.
- The one-minute Collector cycle resolves conservative closed-M1 LAST_PRICE OHLC outcomes. Do not equate TP/SL barrier touches with exchange fills or realized PnL.
- D1 migrations 0001–0006 are applied; the latest read-only audit found no pending migrations and clean FK integrity. Migration 0006 must remain immutable and must not be rerun.
- Latest audited distribution: SIGNAL 38 TP_HIT, 46 SL_HIT, 57 AMBIGUOUS, 16 EXPIRED, 1 PENDING; OBSERVATION 8 TP_HIT, 6 SL_HIT, 7 AMBIGUOUS, 1 EXPIRED. This is a small, uncalibrated sample, not a profitability claim.
- One Telegram subscription currently has enabled=0. Do not silently re-enable; user opt-in is required. 150 historical outbox messages were SENT.
- Fixed periodic UI refresh resetting loaded pagination in commit `48d9fdf85bc76396419d3fbe42d4ea68a22bc17d`; it now refreshes only aggregate totals without replacing the loaded list. Await Mini App browser validation #51791190701 and static preview #51791190735.
- README status corrected in commit `1cd08f61b4e9ae62fa441028570d3453b20c432f`.
- Scope remains: finish GOLD Mini App only. No Paper Engine, real exchange orders, FadeHost/main changes, new D1 migrations, Worker deploy, Pages publication or Telegram subscription changes without separate explicit approval.

- Cache-busted the GOLD Mini App JS asset URL (`gold-forecast-pagination-3`) in source commit `0e50f7529867f959d1a807186d50cc814462672e`; this is source-only until the separately gated Pages publication is approved.

- Validation completed successfully: Mini App #51791310586 and static preview #51791310537. Chromium, mobile WebKit, frontend/Worker syntax/tests, live market-proxy smoke and security/static asset checks passed. The source fix is ready; publish remains approval-gated. No Worker deploy needed for frontend-only change.

- Published the validated Mini App frontend only on 2026-12-26. Pages run #51791606101 SUCCESS; Worker job skipped. Release commit `be3dbf5f7bc1bbea26674b4c6f0031ae1b0ca3f8`. Live URL: https://danil0555.github.io/gold-bot/gold/. Next: user refreshes Telegram WebView by fully closing/reopening Mini App; verify pagination and summary refresh visually; investigate why subscription is disabled without re-enabling it. No Worker/D1/Telegram/production trading changes were made.


## Local shadow forecast accuracy breakdown — 2026-12-25

- Retain the five-minute LONG/SHORT forecast rows; add summary above the list.
- Hit Rate formula: correct / (correct + incorrect), split overall, LONG and SHORT. Flat outcomes, pending, neutral and DATA_GAP are excluded from denominator and shown separately.
- Display TP hits, SL hits and horizon closes as separate counts. They are OHLC barrier/close classifications, not fills or realized PnL.
- Implementation commits: 8ac4370e, 7e71af4d, 5a2579af, 51b033d0, 116cbf0f. Tests added; validation #51792404120 in progress, static preview #51792404090 queued.
- This localStorage stream runs only while the Mini App is open and remains distinct from server-backed GOLD forecasts. Do not imply local counts represent all Collector forecasts.
- No Pages publish without separate approval; no Worker/D1/Telegram/Paper Engine/live-order changes.

- Validation follow-up: test fixture expectations corrected (pending/DATA_GAP are included in per-side total counts) in dfb1f17e; CSS/JS cache keys bumped in f6472c37. Static preview #51792586737 SUCCESS. Latest validation #51792762047 in progress at checkpoint. Production Pages publication still needs a separate explicit approval; Worker deploy was skipped.


### Local shadow statistics validation complete

- Validation #51793023132 SUCCESS (Chromium, mobile WebKit, JS syntax, live read-only proxy, static/API/security checks).
- Static preview #51793023162 SUCCESS; production Pages publish skipped by explicit approval guard. Worker deploy #51793023185 skipped separately.
- Retain the list; show total/closed, overall + LONG/SHORT Hit Rate, correct/incorrect/flat, TP/SL/horizon, neutral, pending and data-gap counts. Hit Rate denominator excludes flats, pending, neutral and gaps.
- Same-candle TP+SL is conservatively classified SL-first because minute OHLC cannot determine intraminute order; clearly disclose this limitation.
- Current source head: 4f3cca726e4bfcf390ccfde61ad2c4bd9a512656. Do not publish production Pages without explicit approval for this exact build.

## 2026-12-25 Mini App navigation checkpoint
- User confirmed local five-minute LONG/SHORT shadow statistics are visible, but the long single-page layout is inconvenient on mobile.
- Implemented three sticky tabs on `research/telegram-mini-app`: РЫНОК, ПРОГНОЗЫ, СТАТИСТИКА. Server and browser-local forecast histories remain distinct; their summaries are separated from the lists.
- Background market polling remains active across tab switches; chart redraws on return to Market.
- Exact-head browser validation #51796847927 passed Chromium and mobile WebKit, JS syntax, existing tests, live read-only market proxy and static/security checks. Static preview #51796847917 passed; Pages publication was skipped.
- No Worker deployment, D1 mutation/migration, Pages publication, Telegram subscription change, Paper Engine activation, real order or merge.
- Next: request explicit approval to publish this tested tabbed UI version to GitHub Pages; use Pages-only path, not Worker deployment.


## 2026-12-25 — profitability-first strategy architecture

- User decisions: target average qualified short signal every 10–15 minutes during active conditions (never forced); select models primarily by robust net profitability after costs and controlled drawdown; implement long-horizon signals as a separate model/statistics stream.
- Added `miniapp/gold-collector/PROFITABILITY_FIRST_STRATEGY_RESEARCH.md` with literature synthesis, regime classification, short-horizon Trend Pullback / Breakout Retest / conditional Range Mean Reversion candidates, separate H4/H1 long-horizon design, realistic cost model and chronological walk-forward validation requirements.
- Key evidence: intraday crypto exhibits both momentum and reversal depending on regime; gross Bitcoin intraday trend-following results are promising but not net-of-cost proof; 2026 perpetual-futures research reports weak/negative out-of-sample predictability after costs; order-book imbalance may be statistically predictive but sub-spread; data-snooping is a major false-discovery risk.
- Current incumbent remains frozen as baseline. Existing M5/relative-volume challenger remains offline-only and unvalidated. No score threshold/weights changed.
- Next implementation: deterministic offline regime/feature module and candidate evaluator tests, then an event-driven replay harness with conservative fee/spread/slippage/funding scenarios. Require complete historical as-of metadata/provenance; unresolved periods remain excluded.
- No D1 writes/migrations, Worker deploy, Pages publication, Paper Engine activation, real orders, FadeHost/main edits, secrets or PR merge.


## AI/ML strategy research extension — 2026-12-25

- Reviewed research on cost-aware XGBoost/LSTM/iTransformer, DQN strategy selection, CNN-LSTM direction models, probabilistic regime-aware forecasting, constrained LLM factor discovery, chart-image ViT and DeepLOB/order-book learning.
- Priority order: (1) cost-aware XGBoost/LightGBM challenger on point-in-time numerical features; (2) HMM probabilistic regime challenger; (3) constrained LLM hypothesis generator over a fixed factor DSL with deterministic evaluator; (4) DQN meta-selector only after sufficient independent candidate outcomes; (5) CNN-LSTM/Transformer numerical-sequence benchmark; (6) chart-image ViT ablation; (7) DeepLOB only after genuine synchronized L2/trade capture.
- ML target should be expected net edge / probability of clearing round-trip costs and stop risk, plus uncertainty; output LONG/SHORT/NO_TRADE. Calibrate probabilities chronologically; accuracy alone is not objective.
- Key papers and caveats are appended to `miniapp/gold-collector/PROFITABILITY_FIRST_STRATEGY_RESEARCH.md`. Particularly relevant: 2026 walk-forward BTC study finds naive ML sign strategies fail at 10 bps but cost-aware filters restore selected configurations; XGBoost descriptively outperforms LSTM/iTransformer, without formal statistical dominance. A constrained LLM factor-discovery paper supports auditable DSL-based hypothesis generation.
- No neural model is production-ready based on published headline metrics. No large model inference inside the minute Worker. Research/offline only.
- Next: build deterministic feature/label dataset contract and compare logistic/ridge + XGBoost-style baseline against frozen incumbent; then HMM probabilities. Existing regime classifier remains transparent initial candidate and needs exact-head tests. No Worker/D1/Pages deployment or production change.


## 2026-12-25 — ML research continuation

- User decisions remain: short-signal frequency target 10–15 minutes during active conditions (never forced); primary selection by robust net profit after fees/spread/slippage/funding and controlled drawdown; long-horizon model and statistics separate.
- Added offline `miniapp/gold-collector/ml-dataset-contract.mjs` and `test-ml-dataset-contract.mjs`. The contract separates logical decision boundary from actual evaluation time, enforces feature availability <= evaluation time, requires source provenance and cost-model version, and admits only resolved post-decision net LONG/SHORT labels with complete costs for supervised training.
- New tests cover leakage, pre-decision labels, ambiguous outcomes, missing costs/provenance and invalid numeric features.
- Existing rule-based regime classifier is at `miniapp/gold-collector/market-regime.mjs`; exact-head validation for its commits passed Mini App prototype and Collector validation. It is not a neural model and is not wired to production.
- Data blocker: classifier requires 220 contiguous H1 + 120 contiguous M15 candles. Collector persists M1/M5 core candles; do not assume H1/M15 availability. Derive higher timeframes only from contiguous, provenance-valid lower-timeframe history; otherwise return UNCERTAIN.
- Next: verify exact-head CI for the new ML contract; inspect data availability/coverage read-only; only then implement feature extraction and chronological dataset export. Compare Logistic Regression/Ridge first, then XGBoost/LightGBM challenger. HMM, constrained LLM factor discovery and CNN-LSTM remain later research tracks; DQN requires independent strategy outcomes; DeepLOB requires true synchronized L2/trade capture.
- No D1 writes/migrations, Worker deploy, Pages publication, Paper Engine activation, real orders, FadeHost/main edits, secret changes or PR merge.

- Validation checkpoint: GOLD Collector validation #51799426742 SUCCESS, including the new dataset-contract regression; static preview #51799426731 SUCCESS with Pages publish skipped. Mini App validation #51799421042 still in progress at checkpoint. Worker deploy #51799426708 skipped by approval gate. Do not mark the full Mini App validation complete until its run concludes.


## 2026-12-25 — provenance-gated model readiness

- Fresh read-only D1 export #51800821143 / artifact 17853199828: 2,238 M1, 478 M5, 1,821 quotes, 198 forecasts, 2,950 collection runs, 556 capture headers, 278 candle mappings, 139 quote mappings and 139 historical contract snapshots.
- Only 139 M1 rows have verified capture lineage; they form a continuous 139-minute sequence. 2,099 other M1 rows are excluded from ML because base `collected_at` is assigned at cycle start, not at actual post-close fetch completion. Use capture-header `captured_at` joined through `gold_candle_capture_rows`.
- Readiness report: 1 complete H1 and 8 complete M15 candles; classifier requires 220 H1 / 120 M15; regime remains UNCERTAIN. No production wiring. Approx. nine days of uninterrupted verified M1 capture required for the existing H1 warm-up.
- Export ordering was hardened: row-to-capture mappings are read before capture headers and base market rows last; latest audit found zero orphan M1 mappings.
- Current 198 forecast labels: SIGNAL 43 TP / 51 SL / 61 ambiguous / 18 expired / 1 pending; OBSERVATION 8 TP / 8 SL / 7 ambiguous / 1 expired. 45.7% SIGNAL TP share among 94 clear barrier labels is not realized win rate or profitability.
- 19/198 forecasts have the new complete evaluation/source capture lineage; do not infer lineage for older forecasts.
- Implemented strict closed-M1 resampling into M5/M15/H1 with post-close receipt-time validation, provenance carry-through, gap/duplicate/invalid OHLC rejection and future-row exclusion. Added snapshot readiness audit that excludes unmapped rows.
- CI: Collector validation #51800873606 SUCCESS, static preview #51800873616 SUCCESS; Mini App validation #51800873647 was still running at checkpoint. Worker deploy and Pages publication skipped by separate approval guards.
- Next: keep collecting provenance; build point-in-time feature extractor; define 15m scalping and separate 1h/4h/8h net-return labels with costs/funding; compare incumbent/no-trade/Logistic/Ridge before boosted trees.
- No D1 writes/migrations, Worker deployment, Pages publication, Paper Engine activation, real orders, FadeHost/main edits, secrets changes or PR merge.

- Final validation status: Mini App prototype validation #51800873647 SUCCESS; Collector validation #51800873606 SUCCESS; static preview #51800873616 SUCCESS. The earlier in-progress checkpoint is closed. No Worker deployment or Pages publication.

- Added `miniapp/gold-collector/GOLD_ML_FEATURE_SPEC.md`: separates 15m scalping labels from 1h/4h/8h long-horizon labels; specifies point-in-time price/trend/momentum/volatility/volume/quote/cost features, next-available quote entry/exit semantics, funding completeness, baselines, walk-forward/purged validation and offline-only training. Training remains blocked until provenance-complete history and cost/quote labels accumulate.


## Offline ML feature builder

- Implemented `miniapp/gold-collector/gold-ml-features.mjs`: 74 point-in-time numeric features across M1/M5/M15/H1, fresh Bid/Ask spread and top-of-book imbalance, and cross-timeframe alignment. Strict GOLD symbol, 5-minute decision boundary, source capture references, per-feature availability and <=15s quote freshness.
- Warm-up requires 50 M1 / 50 M5 / 50 M15 / 60 H1 contiguous verified bars. Current history has only 139 verified M1 minutes, one H1 and eight M15 bars; at current cadence the H1 warm-up needs about 2.5 days more. Existing regime classifier still needs 220 H1 bars (~9 days).
- Regression test `test-gold-ml-features.mjs` added to both Collector and Mini App validation. Collector validation on the feature prototype passed #51801625249; the follow-up corrected 74-feature count is in a new CI run. Mini App validation and static preview for the corrected count are pending/queued at this checkpoint.
- No training, labels, inference artifact, Worker wiring, D1 writes, deployment or Pages publication.

- Final validation status for the 74-feature prototype: Mini App #51801625224 SUCCESS, Collector #51801625249 SUCCESS, static preview #51801625264 SUCCESS. All three are exact-head checks on the corrected feature implementation; Pages publication and Worker deployment skipped.

## Current existing Mini App audit (2026-12-25)

- User confirmed scope: continue only the existing GOLD SCALPER in `miniapp/gold/` and its current Collector in `miniapp/gold-collector/`; do not create a separate project.
- Existing three tabs and market/server forecast/local shadow history separation were inspected. Market UI uses public proxy for `NCCOGOLD2USD-USDT`; local five-minute stats are browser-local, while server forecasts come from Worker `/api/forecasts`.
- Latest read-only export #51800835871: 2,238 M1, 478 M5, 1,821 quote snapshots, 556 capture manifests, 278 candle mappings, 139 quote mappings, 139 historical contract specs, 198 forecasts, 2,950 collection runs. Only 139 M1 rows had verified capture mapping and formed a continuous 139-minute tail. Regime readiness correctly returned UNCERTAIN; no historical rows may be silently treated as provenance-verified.
- Latest exact-head checks: Collector #51801625249 SUCCESS (including ML contract, resampler, readiness, feature tests); Mini App #51801625224 SUCCESS (Chromium/WebKit/live proxy/security); static preview #51801625264 SUCCESS. Worker and Pages publication skipped.
- Immediate engineering priority: review D1 capture-mapping cadence/retention and find a safe, low-write way to build enough point-in-time history. No D1 migration or Worker changes without separate approval. Continue offline model baselines only after sufficient provenance and labels.
- Real orders remain disabled; Paper Engine remains disabled; no FadeHost/main, secrets, Telegram subscription or production deployment changes.

- Corrected current-health interpretation from export #51800835871: all 720 cycles in the latest 12h succeeded; 665 missing-column errors are historical and ended Dec 24 08:29Z; last error overall was BingX 100410 at Dec 25 01:45Z. Full 24h: 1,252/1,441 success, 189 failures mainly rate limit/cooldown.
- Forecast cadence currently median 5 minutes (198 rows across 17h; 174 SIGNAL), more frequent than desired target. Do not force a 10–15m timer; introduce only validated edge/regime filters in a shadow challenger and measure qualified cadence.

## Cost-aware label and funding history

- Added offline parse-funding-history.mjs for BingX settled funding fields and gold-net-labels.mjs for quote-markout net LONG/SHORT outcomes.
- Label builder requires first captured quote after evaluation, first quote at/after horizon, executable-side Bid/Ask, explicit as-of fee schedule, per-side slippage, verified available notional, contract metadata and complete funding coverage. Funding is signed: positive settlement rate means longs pay and shorts receive.
- Labels are TOP_OF_BOOK_MARKOUT_PROXY, not actual fills; no queue-position or market-impact reconstruction.
- BingX public endpoint /openApi/swap/v2/quote/fundingRate returns settled rates/time/mark price; premiumIndex provides latest updated rate and next settlement timestamp, not a forecasted next rate. Parser always marks coverage UNVERIFIED.
- Current D1 has no funding history capture, so real net-return labels remain blocked. Adding funding persistence requires a separately approved D1 migration and Worker deployment. No such changes performed.

- Validation checkpoint: Collector #51802393131 SUCCESS, including 74-feature extraction, cost-aware quote markout labels and BingX settled funding parser tests. Mini App validation #51802393145 still in browser dependency setup at checkpoint. Funding capture itself remains absent; do not generate net labels until D1/Worker funding capture is separately approved and deployed.

- Final validation update: Mini App prototype validation #51802393145 SUCCESS; Collector validation #51802393131 SUCCESS. New feature/label/funding parser tests pass. No D1 migration, Worker deployment or Pages publication.


## 2026-12-25 — ML provenance contract hardening

- Review found that the offline feature builder trusted the caller to provide post-close source receipt timestamps and internally consistent capture ID arrays. Hardened the module boundary: every source receipt must be at/after the source candle close and at/before actual evaluation; capture ID arrays must match their receipt-time records; source availability must remain the maximum receipt timestamp.
- Added adversarial tests for pre-close source capture and mismatched capture IDs. Commits: `9693f20bc77adf3baa290467303479ab293094f8`, `6f89e27138c9a723e3523f1d6aa7fdc3c6928d2e`.
- Exact-head Collector Validation is not yet available; previous feature-builder CI does not validate these new changes. Do not mark the new tests green until an exact-head run completes.
- Earlier M5/volume challenger guard now preserves incumbent quote/spread/contract gates; it remains a research filter only. Its 0.80x median-volume threshold is not a validated volume-expansion edge.
- Next: exact-head Collector Validation; then implement a deterministic chronological candidate-comparison harness with overlapping-label purge/embargo, fee/spread/slippage/funding scenarios, net expectancy, drawdown, turnover, sample size and data-coverage reports. Preserve untouched final holdout and keep 15m scalp vs 1h/4h/8h long-horizon labels separate.
- No D1 writes/migrations, Worker/Cron deployment, Pages publication, Telegram subscription change, Paper Engine activation, real orders, FadeHost/main edits, secrets changes or PR merge.


## 2026-12-26 — Manual-entry signal freshness (design checkpoint)
- User will manually execute trades after receiving Mini App/Telegram alerts; signal price and entry constraints must remain current at notification time.
- Audit found one-minute Worker Cron, five-minute candidate generation, up-to-90-second forecast quote freshness allowance, static alert text, and outbox retries without expiry/current-quote revalidation.
- Added `miniapp/gold-collector/EXECUTION_FRESHNESS_DESIGN.md` with two-stage FORECAST vs ENTRY_VALIDATED contract, <=2s validation target (not yet implemented), executable Ask/Bid side rules, spread/net-edge checks, expiry/cancellation, Mini App revalidation, fast-stream architecture and adversarial tests.
- Next: pure deterministic validation module + tests only; inspect deployed outbox schema before considering any migration. No production call-path changes, migration, Worker/Cron deploy, Pages publication, Telegram changes, Paper Engine activation or real orders.

- [prototype only] Isolated `manual-entry-freshness.mjs` + tests added: 2-second quote receipt target, forecast expiry, exchange clock, spread, LONG Ask / SHORT Bid, entry zone and TP/SL geometry. Not wired into live path; exact-head CI not yet available. Next: test locally/CI, extend net-cost inputs, inspect deployed outbox schema, then design a fast market-data path and user-side revalidation. No deploy/migration/publication.

## 2026-12-26 — fast feed research and stale-alert suppression
- BingX USDT-M public `bookTicker` WebSocket is documented at `wss://open-api-swap.bingx.com/swap-market`; exact GOLD TradFi contract compatibility is not yet proven. Do not assume it works based on generic USDT-M docs.
- Cloudflare Durable Objects support outgoing WebSockets but those do not hibernate; persistent feed can consume duration quota/cost. Do not deploy or select architecture until reconnect and free-tier cost are modelled.
- Outbox delivery now marks expired forecast alerts DEAD and filters/checks `expires_at` at queue selection and claim, using existing schema (no migration). Regression tests added; exact-head CI not available.
- Next: build a read-only exact-symbol WebSocket compatibility probe behind test/approval gates, or verify a public REST fallback; record event timestamp, receipt timestamp, heartbeat/reconnect and p50/p95/p99 freshness. Then implement backend final-quote validation and Mini App user-side revalidation. No runtime/deployment changes.

- [research branch only] Telegram alert enqueue now rejects already-expired forecasts; delivery marks expired queued rows DEAD, filters forecast expiry at selection and repeats the expiry condition at claim. Messages explicitly say `ПРЕДВАРИТЕЛЬНЫЙ СИГНАЛ · НЕ ВХОДИТЬ БЕЗ ПОВТОРНОЙ ПРОВЕРКИ` because current delivery still lacks a final fresh Bid/Ask validation. Tests added, exact-head CI not available. No deploy/migration/publication.


## 2026-12-26 — provenance aggregation correction

- Fixed a false rejection in gold-ml-features.mjs: capture receipts are checked against the close of their original M1 source candle, not the later close of the derived M5/M15/H1 aggregate.
- resample-m1.mjs now carries sourceOpenTime for each source capture; adversarial tests cover inconsistent source timing.
- Final head 27a325fd9fcb829f45f6e11547337339f4e492ec; Collector validation #51804692991 SUCCESS and static preview build #51804692955 SUCCESS. Mini App validation #51804693047 was still running at checkpoint.
- Next: confirm Mini App validation; then resume the read-only exact-symbol BingX GOLD public WebSocket compatibility investigation and design the final quote validation / user-side revalidation contract. No production wiring yet.
- No D1 migration, Worker/Cron deployment, Pages publication, Telegram subscription change, Paper Engine activation, real orders, FadeHost/main edits, secrets changes or PR merge.


## 2026-12-25 — exact-symbol GOLD WebSocket compatibility probe

- Added a 45-second read-only BingX USDT-M `NCCOGOLD2USD-USDT@bookTicker` probe and dedicated Actions workflow. It reports subscription acknowledgement, valid quotes, Bid/Ask changes, Ping/Pong, receive intervals and percentiles. No credentials or private trading endpoints.
- Probe run #51805140354 was still in progress at checkpoint. Inspect the completed log before claiming the exact contract supports the channel.
- Critical caveat: BingX documents `bookTicker` event fields but warns that the limited-depth `ts` timestamp is server message-construction time, not the underlying book's age. A 300ms push interval is not a guarantee of 300ms source freshness or fillability. Validate timestamp semantics for bookTicker separately and retain strict local receipt TTL plus independent final validation.
- Next: inspect probe output; if subscribed but no quotes, distinguish closed session from unsupported channel using contract/trading schedule and one paced public REST cross-check. If quotes arrive, run repeated observations across active sessions and reconnect tests before architecture selection. Then implement fee/slippage/funding-aware net-edge gate and Mini App user-side revalidation. No production wiring or deployment.
- No D1 migration, Worker/Cron deployment, Pages publication, Telegram subscription change, Paper Engine activation, real orders, FadeHost/main edits, secrets changes or PR merge.


## 2026-12-25 — GOLD WebSocket compatibility and net-edge prototype

- Exact symbol `NCCOGOLD2USD-USDT@bookTicker` is accepted on BingX public USDT-M WebSocket: probe #51805140354 returned 97 valid Bid/Ask messages in 45 seconds, 8/8 Ping/Pong replies, p50/p95/p99 receive interval 397/826/1,198 ms, and only two distinct top-of-book states. Channel compatibility is confirmed; source book age and executable freshness are not.
- A follow-up probe #51805405063 tests three sequential connections/resubscriptions (in progress at checkpoint). Do not choose permanent Cloudflare/DO hosting until reconnect behavior, active-session coverage and cost are measured.
- Added a research-only second-stage net-edge gate requiring explicit fee, slippage, funding coverage and a versioned cost model. Collector validation #51805442275 SUCCESS on `cce2f52b9b79a7e1d5b3e5fbd21b1cb944127061`. Real fee/slippage/funding inputs are not yet integrated; no production wiring.
- Next: inspect reconnect run; extend observation across active GOLD sessions; verify `bookTicker.data.T` semantics independently and compare with a single paced public REST bookTicker request if needed; then complete backend final quote validation, outbox send-time checks and Mini App user-side revalidation. No production deployment/migration/publication.


## 2026-12-25 — reconnect, REST/depth cross-check and quantity-unit caution

- Exact GOLD bookTicker stream survives three sequential connections; 117 valid updates, 9/9 Ping/Pong, no malformed/out-of-order timestamps. Receive interval p50/p95/p99 420/1,001/1,035 ms. A one-minute sample had unchanged top-of-book, but the subsequent REST bookTicker and depth snapshots were fresh and exactly matched WS.
- BingX public contract data confirms active status, API open/close flags true, brokerState false, and base taker/maker rates 0.05%/0.02%; tradingSchedule reported open/REGULAR. The official broker-state definition says false is permitted, true is prohibited for broker users.
- Added `estimateDepthExecution()` to compute VWAP and slippage from a depth snapshot without assuming quantity conversion. Do not compute a user's requested USDT notional into order quantity until the TradFi GOLD quantity/contract-size units are independently verified. Existing paper-cycle size multiplier is not sufficient proof by itself.
- Collector #51806230211 SUCCESS; Mini App #51806230126 SUCCESS; static preview #51806230106 SUCCESS. New read-only probe now adds premiumIndex/funding context before the next implementation decision.
- Next: inspect premiumIndex result and resolve GOLD quantity units; then implement final quote/depth validation at alert-send time and explicit user-side Mini App revalidation. Keep all production deployment/migrations/publication approval-gated.


## 2026-12-25 — funding and depth-quantity conversion verified

- Exact GOLD WebSocket probe #51806994947 SUCCESS: 3/3 sessions and subscriptions, 109 valid quotes, 9/9 Ping/Pong, p50/p95/p99 receive interval 404/909/1,069ms. Server clock offset +7ms; REST bookTicker/depth ages clock-adjusted ~289ms/~128ms and exact best-price match to WS.
- `premiumIndex` sample: +0.005% last funding, next settlement ~31.5 minutes away, 4-hour interval. Positive funding means LONG pays SHORT; funding can continue during TradFi market closures.
- Ticker quoteVolume/(volume×lastPrice) ≈0.9989. Depth quantities are base-asset quantities; contract size converts contract order units into base-asset quantity. Added `calculateManualOrderSizing()` so notional→contract quantity→depth quantity conversion is explicit and tested; never multiply depth levels by contract size.
- Added combined `validateManualEntrySnapshot()` requiring quote + matching fresh depth; net-edge gate now rejects quote-only input. Collector CI #51807363270 SUCCESS; Mini App validation #51807363365 still running at checkpoint.
- Next: finish Mini App validation; implement Worker send-time quote/depth/market-status gate and user-side Mini App revalidation UI, with signal expiry and explicit NO_ENTRY states. Keep production deploy/migration/publication approval-gated.


## 2026-12-25 — Telegram send-time quote/depth gate

- Implemented and wired `validateForecastForDelivery()` into the existing scheduled outbox path. It requires a live regular GOLD session, current exchange clock, fresh bookTicker and depth, matching best prices, <=2s event/receipt freshness, <=1.5s snapshot skew, acceptable spread and executable Ask/Bid inside the forecast band.
- Outbox now suppresses permanently invalid/stale signals, retries transient BingX failures with full revalidation, and fails closed if validator wiring is missing. Alert includes the last checked Bid/Ask/spread/age but explicitly warns that Telegram transit can stale it.
- Exact-head Collector Validation #51808840888 SUCCESS (`055c5be0d6bafaea365a5086eb93f8f06462868f`); static preview #51808840894 SUCCESS; Mini App validation #51808840938 still running. Worker deploy and production Pages publication skipped by approval gates; no D1 migration.
- Remaining: user-side Mini App `ПРОВЕРИТЬ ВХОД` UI and API, notional/contract sizing, depth VWAP and fee/funding net edge, end-to-end iPhone/Telegram latency replay, and Telegram subscription re-audit. Last known D1 audit had zero enabled GOLD subscriptions; no subscription was enabled.
- ETA estimate: 3–5 working days for the first integrated testable manual-entry flow; roughly 7–12 working days for a stable, replay-tested release, assuming no new API/UI blockers. Production rollout still requires separate explicit approval.


## 2026-12-25 — Accelerated manual-entry MVP

- Added `POST /api/entry-check` and a per-forecast `ПРОВЕРИТЬ ВХОД` control in the existing GOLD Mini App. The Worker loads the immutable forecast row from D1, revalidates the live regular session, contract-spec freshness, exchange clock, fresh depth and final executable bookTicker, and returns explicit no-entry reasons. The UI shows LONG Ask / SHORT Bid, spread and quote age only on a successful snapshot and warns that this is not a fill guarantee.
- Fetch order now puts depth first and bookTicker last to maximize freshness of the executable quote. Controls are hidden for resolved forecasts and disabled for expired ones.
- Collector CI #51809533390 SUCCESS on `936f249f2d1d5482217e69d5eb1246f0c5abc386`. Mini App mobile WebKit validation #51809533355 still in progress at checkpoint; unresolved-only UI guard committed as `dbe0dc857b21b21591c26a03410ac41efe338798`.
- Accelerated target: testable quote-check MVP within this work session / a few hours after CI. Full entry decision including user notional, contract sizing, account-specific fees, exit slippage, funding and end-to-end notification latency is a separate follow-on, estimated 1–3 focused days depending on data/API constraints. No production deploy or migration without separate approval.


## 2026-12-25 — manual-entry UI wiring audit and safety correction
- Prior browser validation #51810082367 completed SUCCESS on its exact prior head, including Chromium and mobile WebKit. Static Preview #51810082287 build succeeded; publish remained skipped.
- Audit found the check button was incorrectly attached to local browser shadow forecasts, which do not carry the authoritative D1 forecast ID; the server-backed forecast list lacked the button. Moved the control to unresolved server SIGNAL rows. Commit: `2b77f5c9d6aec8f0e6c1ef11f4da07c9ff306d82`.
- A successful quote/depth snapshot is not a full entry decision. Until notional sizing, complete fee schedule, exit slippage and funding coverage are integrated, the UI now explicitly displays red `НЕ ВХОДИТЬ`, even when quote/depth validation succeeds. Commit: `99e5efd271c4b3c27034bbe971e1320a06de65fa`.
- Exact-head CI for these two commits is still pending; prior green CI must not be attributed to them.
- Next: add UI regression coverage; wire notional -> contract order quantity -> base-asset depth quantity; calculate depth VWAP, conservative entry/exit fees and slippage, funding coverage; apply the net-edge threshold and fail closed for incomplete costs.
- No Worker deployment, Pages publication, D1 migration, subscription changes, Paper Engine, real orders, secrets or FadeHost/main changes.


## 2026-12-25 — notional sizing and entry VWAP estimate
- Added optional user notional (2–5,000 USDT) to `/api/entry-check`; uses current D1 contract spec to calculate rounded contract quantity and corresponding base-asset depth quantity. Estimates entry VWAP and visible-book slippage using matched depth. Public taker fee is shown as informational only.
- Mini App server-backed forecast cards accept position notional and show sizing/entry estimate. Any such check deliberately returns `NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED`; no false green signal while exit slippage, account fee schedule and funding are missing.
- Collector Validation #51817986047 SUCCESS; Mini App Validation #51817986046 SUCCESS. Static Preview #51817972186 SUCCESS. Production Worker and Pages deploys skipped by separate approval guards.
- Next: add exact-branch regression tests, conservative TP/SL exit-cost policy, premiumIndex funding coverage, then connect complete inputs to `validateManualEntryNetEdge()`. No production deployment, D1 migration, Telegram subscription change, Paper Engine or real orders.


## 2026-12-26 — manual-entry validation hardening

- Fixed missing taker-fee metadata being serialized as 0%; null now remains unavailable.
- Fail closed on missing contract size, quantity precision, minimum quantity, minimum notional and price precision. Reject invalid notional before any exchange requests.
- Added exact regression coverage for sizing/VWAP (still NO_ENTRY), missing fee/spec data, and insufficient depth. Mini App has a clear incomplete-contract-spec message.
- Await exact-head Collector Validation and Mini App Validation before accepting the changes as verified.
- Next: build conservative TP/SL exit-slippage stress assumptions, fetch and validate fresh premiumIndex/funding coverage, then connect complete costs to validateManualEntryNetEdge() with a documented minimum net R:R. If any cost component is unavailable or stale, keep НЕ ВХОДИТЬ.
- No production Worker deploy, Pages publish, D1 migration, secret change, FadeHost/main edit, Paper Engine activation, real orders or PR merge.

- Follow-up refinement: classify missing price precision as CONTRACT_SPECS_INCOMPLETE (not CONTRACT_SPECS_STALE), and distinguish a missing spec row from stale specs. Exact-head tests for 91a315ac6f53aa3d7048a2a3f77560deb724122d are running; earlier full Collector Validation passed before this refinement.


## 2026-12-26 — funding-window gate

- Fetch fresh BingX premiumIndex in the existing manual-entry and pre-send validation path. Validate `updateTime`, symbol, mark price, latest funding rate, `nextFundingTime`, and `fundingIntervalHours`.
- Block pre-send alerts and manual entry if settlement may occur before forecast expiry plus a 5-minute buffer. Never present `lastFundingRate` as a guaranteed next-settlement rate.
- Mini App now displays the latest rate and countdown with a non-predictive warning.
- Exact-head Collector and Mini App Validation are running on commit 82f0073f87eb3d95af299d835e63997e597fedd0.
- Remaining: calibrated exit-slippage stress scenarios, account-fee treatment, net-edge integration using VWAP-adjusted entry, latency/replay evidence. Keep `НЕ ВХОДИТЬ` until complete.
- No Worker deployment, Pages publication, migration, Paper Engine, real orders, secrets, FadeHost/main or merge.

- Funding gate integration fixture was updated after CI caught the missing premiumIndex mock. Collector Validation #51819235699 and Static Preview #51819235768 passed on exact commit 276412796d6e0cf298d22a299000fc7c9ab708ea; Mini App browser validation remains pending.

- VWAP refinement: require depth-derived average entry price to remain within the forecast entry band; recalculate gross TP/SL reward and risk at VWAP. Add rejection if deeper book consumption pushes VWAP outside the band or invalidates TP/SL geometry. Gross R/R is informational only, not a net-edge pass.

- Hardened pure net-edge helper: recompute gross reward/risk from actual selected entry (VWAP supported), verify direction and TP/SL geometry, bind snapshot to forecast expiry, and reject stale quote/event timestamps. Added regression tests. Exact-head Collector/Mini App CI pending for commit f5ffb3ad4afbd6544d49e95c79c081f7abad3932.


## 2026-12-26 — historical depth data requirement

- Audited current GOLD research schema: `gold_quotes` contains best Bid/Ask and top-level quantities only, not historical order-book levels. Therefore historical exit-side VWAP/slippage cannot currently be calibrated.
- Added `miniapp/gold-collector/DEPTH_HISTORY_PROPOSAL.md`: append-only validated top-20 snapshots, exchange/capture timestamps, run lineage, point-in-time replay constraints, storage estimate and test checklist.
- Design only. Do not create/apply a migration, add collector endpoint traffic, change Cron or deploy without separate explicit approval.
- Continue using `НЕ ВХОДИТЬ` until exit-side slippage and full net costs are validated.

- Fixed funding timestamp clock-domain edge: tolerate only bounded sub-RTT negative age, reject materially future timestamps; added regression. Collector Validation #51820219433 passed on code head e3317e2ee7aab91e9b55e4fd432a56ad57741490; Mini App browser validation pending.


## 2026-12-26 — order-book depth history implementation

- Implemented branch-only D1 migration 0007 (`gold_depth_snapshots`), isolated migration Wrangler config and environment-gated workflow.
- Collector requests up to 20 levels per side once per successful collection cycle and stores validated arrays, exchange event time, request/response timestamps, SHA-256 hash, run ID, endpoint and collector version.
- Parser and integration/SQLite tests cover stale/future data, crossed/unsorted books, invalid levels, timestamp order, append-only linkage and foreign keys.
- Worker deployment guard now requires the new table. No remote migration or Worker deployment has occurred; production Collector still runs its previous schema-compatible version.
- Next: pass current CI; apply migration 0007; verify schema; deploy Worker; audit health and depth rows; accumulate observations for strictly walk-forward exit-side slippage research.
- All entry checks remain `НЕ ВХОДИТЬ` until exit-side slippage and round-trip costs are adequately validated.


## 2026-12-26 — depth-history migration and deployment complete

- Migration 0007 applied successfully: D1 table `gold_depth_snapshots` exists; read-only FK verification passed. Workflow #51820942565 SUCCESS.
- Collector Validation #51820942603 SUCCESS.
- Isolated Worker deployment #51821031001 SUCCESS; source validation, credentials, remote schema check, FK check and `/health` all passed.
- Read-only D1 audit #51821158583 SUCCESS; includes the new depth table aggregate query.
- Read-only export #51821143989 succeeded. At export timestamp `2026-12-25T17:22:03.505Z`, inventory included 1 depth snapshot with 20 levels per side. This proves end-to-end capture only, not a calibrated slippage model.
- Exporter and audit now include depth history. The design proposal is marked implemented.
- Next: accumulate a meaningful sample; build point-in-time, walk-forward TP/SL exit VWAP/slippage estimates by notional/spread/volatility. Keep manual entry as `НЕ ВХОДИТЬ` until all net costs are covered.
- No Pages publish, Telegram send/subscription change, Paper Engine activation, real exchange orders, FadeHost/main edits, secrets changes or PR merge.


## 2026-12-26 — post-deployment follow-up audit

- Reconciled the depth-history implementation record: migration 0007 is applied and verified; isolated Worker deploy #51821031001 succeeded. The earlier plan entry saying deployment had not occurred is superseded by this checkpoint.
- Research branch head at audit start: `b73a3d8857400b578eb71688abe05ee37953ba76`. Static preview #51821336230 passed on that head; Mini App validation #51821284814 and Collector validation #51821284780 passed on the preceding implementation head, with only documentation changes afterward. Deploy and Pages publication workflows remained skipped.
- The last D1 export (#51821143989, 2026-12-25T17:22:03.505Z) contained one depth snapshot. No newer export was obtained in this follow-up, so accumulated sample size and capture continuity are explicitly unverified.
- Next: obtain a fresh read-only D1 export after forward collection; quantify depth snapshot count/time span/freshness/gaps/errors; then run point-in-time walk-forward TP/SL exit-side VWAP/slippage research. No arbitrary slippage multiplier and no model promotion from a tiny sample.
- All manual entry decisions remain `НЕ ВХОДИТЬ`. REAL_TRADING and Paper Engine remain disabled. No new deploy, migration, Pages publish, Telegram send, secrets change, FadeHost/main edit or PR merge was performed.


## 2026-12-25 — fresh D1 depth export reviewed

- Read-only export #51822232465 SUCCESS; artifact #17862857836 analyzed. Ten consecutive minute-spaced top-20 depth snapshots are present, spanning only ~9 minutes. This is proof of ongoing capture, not enough observations for a stable exit-slippage distribution.
- 2,412 M1 candles are present, but strict provenance verifies only 313; regime readiness is 4 contiguous H1 bars (220 required) and 20 M15 bars (120 required). Regime remains `UNCERTAIN`; trading eligibility false.
- 3,124 collection runs: 1,995 success / 1,129 errors. 670 historical D1 schema errors end by 2026-12-24 08:29Z; latest 20 runs succeeded. Preserve BingX cooldown behavior; do not increase polling.
- Static top-20 depth VWAP spot checks on the 10-snapshot sample are descriptive only and must not be used as calibrated slippage, fill probability or entry approval.
- Next: continue one snapshot per successful minute cycle; accumulate time-diverse depth and provenance; then run chronological point-in-time exit-side VWAP/slippage analysis segmented by notional/spread/volatility. LONG exits consume bids; SHORT exits consume asks.
- Keep manual entry `НЕ ВХОДИТЬ` until exit-side slippage, full round-trip fees/funding, latency and live revalidation are integrated and validated. No production Pages publish, Paper Engine, real orders, Telegram send, secrets, FadeHost/main edits or PR merge.
- Detailed evidence: `chat_history/2026-12-25-gold-depth-export-analysis.md`.


## 2026-12-25 — provenance lineage follow-up

- Latest Static Preview #51822560455 passed contract/M1 freshness checks, static build and artifact upload. Its publication job was skipped; Worker deploy #51822560476 and Mini App publish #51822560414 were also skipped.
- Source audit confirms candle capture mapping intentionally records only the newest closed M1/M5 candle per collector cycle to limit D1 writes. Historical candle rows without mappings are not backfilled; do not synthesize provenance or relax the strict resampler.
- No D1 export newer than #51822232465 was available in the latest Actions run list. Its 10 depth snapshots cover only ~9 minutes; 313 M1 mappings remain a short verified forward window against 2,412 total candles. Regime readiness remains UNCERTAIN.
- Next: let the existing one-minute Collector Cron accumulate naturally; obtain a later read-only export only after a materially longer interval; measure provenance coverage by event-time range, capture continuity, depth snapshot gaps and errors. Then build chronological point-in-time exit-side VWAP/slippage distributions by notional/spread/volatility. Do not increase request frequency or apply arbitrary slippage assumptions.
- All manual entries remain `НЕ ВХОДИТЬ`. No production publish/deploy, D1 mutation, Telegram message/subscription change, Paper Engine, real orders, secrets, FadeHost/main edit or PR merge.
- Detailed audit: `chat_history/2026-12-25-gold-lineage-followup-audit.md`.


- Final CI reconciliation: Collector Validation #51822821099 and Mini App Validation #51822821156 both SUCCESS; Static Preview #51822869343 SUCCESS on docs head `a4f516e4` (build/artifact only; publish skipped). Worker deploy #51822869344 and Mini App production publish #51822869325 were SKIPPED. No application source changed in the docs-only follow-up commits. No later D1 export was found, so do not claim new sample growth. Continue existing one-minute collection and obtain a fresh read-only export after a materially longer interval. Detailed final status: `chat_history/2026-12-25-gold-lineage-followup-audit.md`.


- Latest-head preview #51823155082: build and artifact upload SUCCESS; artifact #17863121874 (103,399 bytes, SHA-256 `836efb620a8a56fb680f01a061d087944c829d42bc149b0f1be1b1c5b6f61c28`). Publish job SKIPPED. This validates packaging only and does not change production Pages or provide new D1 depth/provenance observations. Latest analyzed export remains #51822232465.

- Read-only review on 2026-12-25: latest static preview #51823321923 passed build/artifact checks; publication skipped. Entry-check integration intentionally remains fail-closed as `NO_ENTRY` until exit slippage and funding costs are adequately covered/calibrated. Next evidence gate remains a materially later read-only D1 export with substantially more depth snapshots and verified provenance; do not increase BingX polling or infer readiness from static previews.

- Documentation checkpoint refreshed: README now records Static Preview #51823474530 artifact #17862999217 (build success; Pages publish skipped). Do not treat this as new market data. Latest analyzed D1 export remains #51822232465; next research gate is a later read-only export after sufficient natural collector runtime.


- Mobile validation checkpoint: Mini App Validation #51823603155 completed SUCCESS on rerun attempt 2 (Chromium passed initially; the isolated-fixture mobile WebKit step passed on retry after a transient access-control failure). No source fix or production publication was required. Keep real-device Telegram WebView validation distinct from this CI result. Latest analyzed D1 export remains #51822232465; continue natural collection and wait for a materially larger read-only sample.


- Latest CI checkpoint on `3b6ff9f3`: Mini App Validation #51824199831, Collector Validation #51824199742 and Static Preview #51824199743 all SUCCESS. Chromium/WebKit and live read-only proxy smoke test passed. Preview artifact is not a Pages production deployment; deploy/publish jobs were skipped.
- Next technical gate: integrate net-edge policy only after defensible exit-side slippage, account/public fee treatment and funding coverage are available; currently helper remains unwired and `/api/entry-check` returns `NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED` for notional checks.
- Latest analyzed D1 export remains #51822232465 (10 depth snapshots). Wait for materially larger naturally collected history before another read-only export; do not increase request frequency. Actual Telegram iOS WebView verification remains separate from CI.


## Ускоренный исторический replay — 2026-12-25
- Использовать официальный BingX Swap Klines API (M1 до 360d, M5 до 30d, M15 до 90d, H1 до 730d), Mark Price Klines и исторические funding rates; сначала проверить доступность точного контракта NCCOGOLD2USD-USDT. См. `chat_history/2026-12-25-gold-accelerated-historical-screening.md`.
- Уже выполнен упрощённый exploratory replay текущих 2,412 M1 свечей: 398 кандидатов, 140 TP, 213 SL (15 ambiguous, SL-first), 45 expiry; gross mean +0.064 б.п., при 10 б.п. round-trip fee sensitivity −9.936 б.п. Кандидаты перекрываются, это не fills и не portfolio OOS backtest.
- Следующий быстрый путь: bounded historical download -> continuity/closed-bar validation -> coarse chronological parameter screen -> untouched OOS -> cost sensitivity -> strict point-in-time quote/depth validation только финалистов. Никаких random splits, look-ahead, backfill provenance или повышения polling.
- Не менять Strategy A и production thresholds. Не деплоить, не публиковать Pages, не включать Paper Engine/real orders. Manual entry remains `НЕ ВХОДИТЬ`.


- Added bounded, serial, read-only BingX historical API probe: `miniapp/gold-collector/research/probe-bingx-historical.mjs`, workflow `.github/workflows/gold-historical-api-probe.yml`. It checks the exact GOLD contract and up to 1,000 newest closed candles per M1/M5/M15/H1; artifact expected from GitHub Actions. Exact-symbol API availability remains unverified until run/artifact inspection. Replay outcome counts remain preliminary until reproduced by a committed runner.

- Первый публичный BingX probe подтвердил активный контракт и 999 возвращённых строк на каждом интервале M1/M5/M15/H1. Первоначальный parser был ошибочным (требовал необязательное closeTime); исправлен, но новый artifact ещё не получен. Не планировать длительный исторический replay до проверки parsed rows, закрытых свечей и диапазона дат. См. chat_history/2026-12-25-gold-accelerated-historical-screening.md.

- Историческая база: подтверждён парсер BingX Klines — 999 корректных и 998 закрытых свечей на каждом M1/M5/M15/H1, без пропусков в тестовом окне. Добавлен постраничный downloader с 1.2s паузой, backoff, dedup и gap-report для M1 7d / M5 30d / M15 90d / H1 180d. Workflow #51826508206 был pending/queued при последней проверке; дождаться artifact и подтвердить фактическую глубину истории.
- Следом: воспроизводимый chronological walk-forward replay Strategy A (не менять) против B/C/D/E и pattern discovery; затем regime-conditional expectancy и только при достаточной выборке ML meta-labeler. Сначала исследовательские отчёты; production и сигнальные параметры не менять. Методика: `miniapp/gold-collector/research/HISTORICAL_REPLAY_AND_PATTERN_DISCOVERY.md`.

- Проверка расширения истории: endTime-only paging вернул перекрывающиеся окна и был отклонён. Реализован forward paging по startTime с ограничением endTime и fail-closed проверками перекрытий/курсора. Исправлен синтаксический дефект в генерации скрипта. Дождаться Actions run #51826698581 (run 11); только после проверки artifact запускать replay.

- Последний artifact #17864048193 подтвердил только 999 свечей/интервал и `reachedCutoff=false`; workflow success не равен достижению целевого периода. Исправлена пагинация: каждая страница ограничивается окном `cursor .. cursor + interval×limit`, далее курсор продвигается. Исправлены syntax и short-page остановка. Дождаться run #51826971397 и проверить target coverage/gaps перед историческим replay.


## Historical replay checkpoint — 2026-12-25
- [x] Download verified public BingX LAST_PRICE OHLCV: M1 7d (10,080), M5 30d (8,640), M15 90d (8,640), H1 180d (4,320), no gaps in each returned interval.
- [x] Add offline A-H historical replay runner with next-M1-open non-executable entry proxy, ATR TP/SL labels, conservative ambiguous handling, candidate ledger, one-position filter, chronological 60/20/20 splits and 15-minute embargo.
- [x] Verify corrected Wilder ATR replay CI artifact: run #51827775128 SUCCESS, artifact #17865127113; incumbent source SHA recorded in report.
- [ ] Add independent pattern/regime/session analysis without test-set parameter tuning.
- [ ] Expand verified point-in-time quote/depth capture; current 10 depth snapshots are far too few to calibrate slippage.
- [ ] Keep measured fees, spread, exit slippage and funding separate; do not infer net profitability from OHLCV.
- [ ] Do not promote challengers until robust untouched OOS and full cost coverage; Strategy A unchanged.

Current preliminary finding: no A-H candidate shows a positive mean after illustrative 10 bps round-trip fee sensitivity; F's gross test segment is negative. Research only; no production, Worker, D1, Telegram, Pages, Paper Engine or real-order changes.


Corrected replay summary: F had the strongest gross mean (+0.4859 bps; 85 candidates) but only 16 untouched-test candidates (+0.2119 bps); C had only two candidates and none in test. Every strategy A-H remained negative under illustrative 10 bps round-trip fee sensitivity. No strategy is ready for promotion. Continue with larger sample, pattern stability and measured costs.


## Current GOLD SCALPER research branch checkpoint — authoritative continuation
The historical replay work below supersedes older pending notes in this plan where they conflict. Current working branch is `research/telegram-mini-app`; do not infer the branch/PR status from older plan headers or checkpoints.

- Verified historical BingX data artifact: 31,680 closed LAST_PRICE OHLCV candles (M1 7d, M5 30d, M15 90d, H1 180d), zero reported gaps in the downloaded windows.
- Corrected Wilder-ATR A–H replay passed in workflow #51827775128; artifact #17865127113. No candidate showed positive mean under the illustrative 10 bps round-trip fee sensitivity. F's gross test sample was only 16 candidates; no strategy is promotable.
- Latest replay audit commit `c637c4e1384d6c56aee7a04d4f461645108d3744` renames the overlapping-candidate drawdown diagnostic to `candidateSequenceDrawdownBps` and adds chronological splits for the one-position-filtered candidate stream. Exact-head CI still needs verification.
- Next: verify the exact-head historical replay workflow; then add independent session/regime/pattern diagnostics without tuning on test. Prioritize a truthful non-overlapping evaluation and measured Bid/Ask/depth/funding cost evidence. ML remains blocked until point-in-time labels and execution costs are sufficient.
- Hard boundaries remain: Strategy A unchanged; no real orders; Paper Engine disabled; no FadeHost/main, secrets, production Pages, Telegram delivery/subscriptions, D1 mutation or Worker deployment without separate explicit approval; do not merge PR.


## Exact-head replay audit completed
- [x] Replay reporting fix verified: commit `c637c4e1384d6c56aee7a04d4f461645108d3744`; workflow #51828216421 SUCCESS; artifact #17864971584 inspected. Mini App validation #51828216403 and Collector validation #51828216412 also SUCCESS. Publish/deploy jobs skipped.
- [x] Overlapping sequence drawdown is labelled `candidateSequenceDrawdownBps`, not portfolio drawdown; one-position filter now has its own chronological splits.
- Latest one-position test means remain negligible: A -0.1044 bps (N=290), B +0.0187 (N=141), D -0.1366 (N=82), E +0.0880 (N=12), F +0.0616 (N=20, all LONG), G -0.1624 (N=121), H -0.0737 (N=100); C has no test sample. All below the illustrative fee-only 10 bps hurdle, before spread/slippage/funding.
- Next research: build descriptive regime/session/volatility stratification with minimum sample reporting and strict train/validation/test isolation; do not convert exploratory full-sample slices into filters. Continue capturing real Bid/Ask/depth/funding data; no ML training or strategy promotion yet.


- [x] Add LONG/SHORT-specific chronological splits to both overlapping candidate diagnostics and one-position-filtered replay output (commit `47dd3151376644c2d07f4a23a1d3c3c139c78ae6`). Await exact-head CI before relying on output. This is analysis-only; no direction-specific threshold tuning or production changes.


## Direction-specific replay CI verified — 2026-12-25
- [x] Direction-specific chronological splits verified in workflow #51828643372 on commit `47dd3151376644c2d07f4a23a1d3c3c139c78ae6`; artifact #17865001939, SHA-256 `b7dd79d0a7179797a888046a4128a518a8c8a99c888f0439a569e1c34260de9e`.
- [x] Mini App validation #51828643506 and Collector validation #51828643394 SUCCESS. Production publish and Collector deploy skipped; static preview cancelled.
- Latest one-position test means (gross bps): A -0.1146 (N292), B -0.0014 (N122), C no test, D -0.2475 (N78), E -0.1848 (N12), F +0.0719 (N18), G -0.0737 (N114), H +0.0285 (N99). None is close to illustrative 10 bps round-trip fees, before spread/slippage/funding.
- Directional splits expose asymmetry (e.g. A LONG -0.3146 vs SHORT +0.0870 bps; F LONG +0.1951 vs SHORT -0.3647, with only 8/9 observations). These are small exploratory test slices, not validated trading rules.
- Next: keep collecting point-in-time executable Bid/Ask, depth and funding/fee evidence; improve replay to model executable entry/exit prices and cost coverage before any promotion. No tuning on test slices.
- Strategy A unchanged; real orders disabled; Paper Engine disabled; no production deployment, Pages publish, D1 mutation, Telegram changes or PR merge.


## Regime/session diagnostic milestone — 2026-12-25
- [x] Add deterministic read-only regime analyzer `miniapp/gold-collector/research/analyze-replay-regimes.mjs` (commit `714dcfc95b3adb029dc982f9dd621516b0a3d1d9`).
- [x] Wire analyzer into historical replay workflow (commit `3f4405f15935879d3afa7d84593a0e6a583b8e1a`); CI run #51829413201 was in progress at checkpoint.
- [x] Local reproduction on artifact #17865001939 matched one-position split counts. Quartile cutoffs are derived from train only; validation/test use frozen cutoffs.
- [x] Verify CI run #51829413201 SUCCESS and inspect replay/regime-analysis artifact #17865826041 (SHA-256 `a0e8cb25e586e1efcc40ad88eef08acde47314daf1b3ced2ecf1f93d45a2118f`).
- [ ] Treat A's both-M15/H1-opposed SHORT bucket (gross +0.1265/+0.1062/+0.2507 bps train/validation/test; test N=74) as a hypothesis only; test on a new untouched time window and then with measured execution costs. Do not change Strategy A.
- [ ] Continue point-in-time Bid/Ask/depth/funding capture and build executable-price replay before any profitability conclusion.
- Hard boundary: no production publish, Worker deploy, D1 mutation, Telegram changes, Paper Engine or real orders; no PR merge.


## Regime/session CI verification complete — 2026-12-25
- Workflow #51829413201 SUCCESS on `3f4405f15935879d3afa7d84593a0e6a583b8e1a`; artifact #17865826041 inspected. M1/M5/M15/H1 coverage 10,080/8,640/8,640/4,320, zero reported gaps. Incumbent source fingerprint unchanged.
- Latest one-position test remains gross-only and non-executable: A +0.1066 bps (N290), F +0.4108 (N18), D +0.0434 (N82); B/E/G/H negative; C no test. None covers illustrative 10 bps fees, much less spread/slippage/funding.
- A's both-M15/H1-opposed test bucket +0.4308 bps (N66) was negative in validation (-0.2476, N106); reject as unstable, do not invert/filter Strategy A.
- Next: build stronger point-in-time executable-price/cost replay from captured quote/depth/funding evidence; continue natural collection. No ML training/promotion until sufficient leakage-safe, execution-aware data. No production publish/deploy, D1/Telegram/Paper Engine/real-order changes; no PR merge.


### Direction split from workflow #51829413201
Strategy A's one-position LONG/SHORT test split is also asymmetric: LONG N=150, gross mean -0.1277 bps (train N448 -0.0276; validation N148 -0.0451; test N150 -0.1277); SHORT N=140, +0.3496 bps (train N424 +0.2681; validation N139 +0.0335; test N140 +0.3496). This is a more repeatable gross directional observation than the MTF-opposed bucket, but still tiny relative to costs and is only one instrument/window using next-M1-open proxies. It does not justify disabling LONG, enabling SHORT-only production, or changing A; validate on a genuinely new time window with executable Bid/Ask, full fees, slippage and funding first.


### Interpretation guardrail: 180-day history is not a 180-day scalping backtest
The downloaded coverage is mixed by timeframe: M1 = 7 days, M5 = 30 days, M15 = 90 days, H1 = 180 days. Strategy decisions/replay use intraday M1/M5/M15 data and therefore do NOT represent 180 continuous days of scalping opportunities. The 180-day H1 series supplies longer-term context only. Do not extrapolate replay means into a 180-day account PnL or assert the user would certainly profit/lose. Current evidence only says tested candidate strategies have not demonstrated positive net expectancy after realistic costs; execution costs and fills are not historically reconstructed.


## 2026-12-25 — high-recall opportunity discovery (new priority)
- User explicitly raised a product risk: overly strict entry gates can reduce signal count while the bot still misses major GOLD moves. Do not solve this by simply loosening the execution gate or lowering thresholds blindly.
- Separate the pipeline into (1) high-recall market-event discovery and (2) precision/execution permission. Discovery must record candidate events even when stale quotes, spread, depth, contract size, or net-cost checks later reject entry. Track candidate count, entry-approved count, rejection reasons, and missed large moves independently.
- Verified incumbent limitations on `research/telegram-mini-app`: Worker Cron is one minute; successful collection stores one Bid/Ask and one depth snapshot per minute; forecast creation is limited to five-minute boundaries and closed M1/M5 candles; directional score is M1 EMA9/21 momentum + price/EMA50 + 30-bar breakout. There is no independent impulse/range-expansion/failed-breakout detector in that path.
- Added research-only `research/movement-event-detector.mjs` with impulse expansion, range breakout and failed-breakout reversal events, past-only rolling baselines, strict M1 continuity validation and diagnostic-only volume. Added deterministic tests and Collector Validation workflow integration.
- Exact GOLD public WebSocket support remains unverified. Do not claim one-minute sampling captures intraminute moves. Next: verify CI on the PR head, then run offline candidate/forward-markout evaluation on immutable GOLD data. A bounded read-only exact-symbol WS compatibility test is a separate data-quality task.
- No Worker/Cron/Pages deployment, D1 write/migration, Telegram subscription/message, Paper Engine, production Strategy A or real order change. Strategy A remains frozen. Candidate detector is not wired to live signals and has no profitability claim.


## 2026-12-25 — large-move coverage audit prototype
- Previous PR #342 CI run #51832153960 (Collector), #51832153970 (Mini App API), #51832154020 (browser) all completed SUCCESS on the earlier detector-only head. Static preview build #51832153989 succeeded and publish was skipped.
- Added `research/movement-coverage-audit.mjs`: evaluates fixed-horizon large M1 LAST_PRICE moves, labels same-side detector coverage as early / late / missed, merges overlapping same-direction episodes, and reports LONG/SHORT separately. Defaults are 10 bps / 5 minutes, explicitly research diagnostics only.
- Added deterministic tests and included them in Collector Validation. The new head is `ca2684c202e8b697d103203f5b9f2f7db8e4f255`; exact-head CI result not yet returned at the time of this update. Do not describe the new audit test as passed until run conclusion is SUCCESS.
- Important: OHLC coverage audit is not executable PnL. It cannot infer intrabar ordering, Bid/Ask, slippage, or fill availability. The 10 bps threshold is not a net-profit threshold.
- Next: verify CI for this exact head; run coverage audit against the immutable GOLD M1 history artifact if accessible, and report data interval, row count, gaps, early/late/missed rates. Do not tune against holdout. No deployment, D1, Telegram, Paper Engine or order changes.


## 2026-12-25 — first 7-day GOLD movement coverage result
- Downloaded immutable history artifact `gold-bingx-historical-history` ID `17866185054`, SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`.
- M1 history: 10,080 closed LAST_PRICE candles, 7 days (2026-12-18 18:29 UTC to 2026-12-25 18:29 UTC), 0 gaps, 0 invalid rows. It contains no historical Bid/Ask, depth or fills.
- Detector produced 2,403 raw candidate events (1,993 unique timestamp+side), 14.3 raw events/hour. These are not trade alerts. Family counts: impulse 1,025; range breakout 794; failed-breakout reversal 584.
- Fixed 10 bps / 5m coverage audit, strict time ordering: LONG 191 episodes — 46.6% detected before crossing, 27.7% same-minute ambiguous, 2.1% late, 23.6% missed. SHORT 196 — 42.9% early, 23.0% ambiguous, 1.0% late, 33.2% missed. Overall 387 episodes: 44.7% early, 25.3% ambiguous, 1.6% late, 28.4% missed.
- Threshold sensitivity at 5m: 5 bps produced many episodes and misses (LONG 40.9%, SHORT 50.1%); 20 bps sample was only 22 LONG/27 SHORT and unstable. Do not optimize threshold on this period.
- Important correction: same candle close timestamps are now marked ambiguous, not early, because OHLC cannot establish intrabar event order.
- Result confirms the detector is reactive and still misses a material share. Next research family should anticipate moves before impulse onset using compression/acceleration, evaluated under the same frozen audit. No executable profitability claim is possible without point-in-time quotes/depth.
- Latest Collector Validation run #51832747541 is still in progress at note time; do not mark corrected JS audit CI passed until final SUCCESS. Mini App API #51832747618 succeeded; Preview build #51832747542 succeeded and publish was skipped.


## 2026-12-25 opportunity-discovery validation checkpoint
- Isolated draft PR #342 on `research/gold-opportunity-discovery-20261225`; do not merge without explicit user approval.
- Detector families remain research-only: M1 impulse expansion, range breakout, failed-breakout reversal. They are not wired into Telegram or entry authorization.
- Historical artifact: 10,080 M1 LAST_PRICE candles / 7 days / 0 gaps; no historical Bid/Ask, depth or fills.
- Fixed the coverage audit timing rule: only `detectedAt < crossingAt` is early; equal timestamps are ambiguous; later is late. M1 OHLC cannot order intrabar events.
- Exact-head commit `be35dc20dbcdb1ab5f34d0fe706477d9976c39cf`: Collector #51832549916, Mini App API #51832549912, browser #51832550156 and static preview #51832549920 passed; publication skipped.
- Coverage diagnostic on the 10 bps / 5m setting: 387 episodes; 173 early (44.7%), 98 ambiguous (25.3%), 6 late (1.6%), 110 missed (28.4%). LONG early 46.6%, SHORT early 42.9%; SHORT missed 33.2%. This is a local mirror calculation on LAST_PRICE OHLC, not executable performance or PnL.
- Candidate count: 2,403 raw events / 168h (14.3 per hour), including overlapping labels; not alerts or trades.
- Next: add a separate pre-breakout compression/acceleration discovery family, then evaluate it against the same frozen audit and untouched chronological data. Keep discovery independent from execution validation; do not loosen entry gates or claim profitability.
- No Pages publish, Worker deployment, D1 mutation, Telegram message/subscription changes, Paper Engine activation, Strategy A change, FadeHost/main change or real orders.


## 2026-12-25 — pre-breakout compression research prototype
- Added detector v2 family PRE_BREAKOUT_COMPRESSION on the isolated PR #342 branch. It identifies five-bar true-range compression relative to a past-only baseline, price within 20% of a prior 15-bar channel edge, and drift toward that edge.
- It emits a closed-M1 WATCH candidate only; it is not a prediction, entry signal or Telegram alert. The future breakout is not consulted.
- Defaults are fixed research thresholds (compression ratio <=0.65; boundary proximity <=0.20). They are not optimized or promoted.
- Added synthetic LONG fixture; Collector source validation step passed on code commit a176b0353db9a4f32942a9783fab7651d4cc8558. Full Collector workflow #51833540828 was still in progress at checkpoint; browser #51833540778 still installing browser dependencies. Mini App API run #51833540833 was cancelled by superseding push; static preview #51833540844 succeeded, publish skipped.
- The original seven-day historical figures describe only the first three detector families. The new family has not yet been replayed against the archive; no recall/false-positive or profitability claim.
- PR #342 remains Draft/unmerged. Cloudflare preview for prior head a1bf106 reported Failed / Not deployed. No deployment, D1 write, Telegram changes, Paper Engine, Strategy A or real orders.
- Next: verify all exact-code-head CI, run v2 on the immutable seven-day M1 artifact, measure candidate density and whether candidates precede later 10 bps moves, count candidates that do not lead to a break, then repeat on an untouched period before considering integration.


## 2026-12-25 — pre-breakout compression first replay
- Replayed detector v2 against the immutable seven-day M1 LAST_PRICE artifact (10,080 candles, 168h, no gaps) using the committed detector rules and the same candle-resolution audit.
- PRE_BREAKOUT_COMPRESSION emitted 139 WATCH candidates (71 LONG / 68 SHORT; 0.83/hour). Full detector v2 produced 2,542 raw events, including the original 2,403 events plus these 139.
- 10 bps / 5m episode audit changed from v1 173 early / 98 ambiguous / 6 late / 110 missed to v2 178 / 95 / 6 / 108 across 387 episodes: +5 early, -2 missed. This is modest, not a demonstrated breakthrough.
- Candidate forward markout on next five M1 candles: 25/139 reached 5 bps (18.0%); 8/139 reached 10 bps (5.8%, LONG 3/71, SHORT 5/68); 3/139 reached 20 bps (2.2%). LAST_PRICE excursions only, not executable returns. This period is exploratory, not holdout.
- Conclusion: the new watch family adds some early coverage but most candidates do not reach 10 bps in five minutes. Keep it research-only; do not wire to Telegram. Next evaluate acceleration/volume context on an untouched period, measuring both recall and false-watch rate. Do not optimize on this seven-day sample.
- Exact-head PR state: Collector Validation #51833559965 SUCCESS, Mini App API #51833559988 SUCCESS, static preview #51833559959 SUCCESS (publish skipped); Mini App browser #51833560040 still running at checkpoint. These are on docs head a25a346; detector code is unchanged from a176b035.
- PR #342 remains Draft/unmerged. Cloudflare preview for prior head a1bf106 failed/not deployed. No Worker deployment, D1 mutation, Telegram change, Paper Engine activation, Strategy A change, FadeHost/main change or real orders.

- Additional diagnostics: compression-candidate five-minute MFE median was 1.21 bps LONG and 2.03 bps SHORT; 75th percentile 2.89 / 5.14 bps. Volume-ratio medians did not separate the few 10 bps hits from non-hits reliably (hit samples n=3 LONG, n=5 SHORT). No volume filter or threshold promotion is justified.


## Final code-validation reconciliation
- Detector v2 code is unchanged from `a176b0353db9a4f32942a9783fab7651d4cc8558`; exact-code Collector #51833540828 SUCCESS and browser #51833540778 SUCCESS. Follow-up head `a25a346d4f114ed46271471d00226130bb7c9fdc` also passed Collector #51833559965, API #51833559988, browser #51833560040 and static preview #51833559959 (publish skipped).
- Later documentation-only heads triggered fresh CI. At this checkpoint, latest head `ca94d22dc2577adf61e39c1dc0ce61c29d288aad` has Collector #51833990186 queued, API #51833990287 queued, browser #51833990183 in progress, static preview #51833990171 pending. Do not claim latest docs-head suite complete until these finish; code changes themselves already passed the exact-code checks above.


## 2026-12-25 — reproducible exact-JavaScript movement replay
- Added `research/replay-movement-coverage.mjs` and executed the committed detector/audit modules against immutable artifact #17866185054 (10,080 M1 LAST_PRICE candles, 7d).
- Exact JS v2 output: 2,542 total events; 139 PRE_BREAKOUT_COMPRESSION candidates; 387 10-bps/5m episodes; 178 early / 95 ambiguous / 6 late / 108 missed. Candidate next-5m excursion counts: LONG 7/71 >=5 bps, 3/71 >=10, 1/71 >=20; SHORT 18/68, 5/68, 2/68. Median MFE LONG 1.2079 bps / SHORT 2.0255 bps. Not executable returns.
- Original v1 aggregate in this report remains a local mirror; v2 now has exact committed JavaScript replay. The replay CLI is syntax-checked in Collector CI, but CI does not download the archive.
- Fixed stale audit comment describing <= as early; strict `<`/`===`/`>` semantics are now documented in code.
- No model/threshold promotion. Keep compression family research-only due weak five-minute excursion quality. Need independent new historical period before evaluating improvements.

- Five-minute grouping diagnostic (same-side candidate gap <=5m, first candidate used): 95 clusters total (50 LONG, 45 SHORT) from 139 raw candidates; first-candidate forward 10 bps hits were 2/50 LONG and 4/45 SHORT. This demonstrates raw counts overstate distinct setups; grouping is reporting-only, not a live cooldown rule.


## Final replay-CLI validation checkpoint
- Replay CLI + five-minute compression cluster reporting code commit `7270b61b64a5a5c6fac194ce05711aafb1cdcb22` passed Collector Validation #51834538082, Mini App API #51834538074, Mini App prototype #51834538111 and static preview build #51834538162. The static preview publish step was skipped; the browser workflow's live market-proxy smoke step was skipped. No production deployment.
- The CLI was also executed locally against immutable history artifact #17866185054. It reports 139 raw compression candidates / 95 descriptive same-side clusters (50 LONG, 45 SHORT). Using only the first candidate in each 5m cluster, 2/50 LONG and 4/45 SHORT reached 10 bps in the next 5m. This is poor forward excursion quality and is not an entry or alert policy.
- PR #342 latest documentation head `7657da90f9cea00ca94105744352d99b8b31c743`, Draft/open/unmerged. The code head above passed CI; latest subsequent commits only updated report/plan/session/index and PR description.


## Signed three-minute momentum diagnostic (2026-12-25)
- Added `research/analyze-leading-context.mjs` and executed the exact script against immutable artifact #17866185054 (10,080 closed M1 LAST_PRICE candles). It evaluates signed 3m momentum bins against next-five-M1 maximum favorable/adverse excursions and compares chronological first 70% with final 30% (descriptive stability check, not a clean holdout).
- In the >2 bps aligned-momentum bin: LONG 1,850 windows, 10 bps MFE 14.2% (first70 14.7%, last30 13.1%), MAE >=5 bps 40.8%, median MFE 3.81 / MAE 4.09 bps. SHORT 1,879 windows, MFE10 11.8% (first70 13.1%, last30 7.9%), MAE>=5 37.5%, median MFE 3.91 / MAE 3.53 bps. Unconditional MFE10 baselines: LONG 6.85%, SHORT 6.97%.
- Interpretation: a possible ranking-context feature, not a reliable signal; most windows do not reach 10 bps, adverse excursion is frequent, and SHORT weakens in the final 30%. MFE/MAE ordering is unknown from OHLC. No alert, filter or entry logic changed.
- Collector CI syntax-checks the script; exact Node replay was run locally against the immutable artifact. No production deployment.


## 2026-12-25 — opportunity feature interaction audit
- Added `research/analyze-opportunity-interactions.mjs`; exact CLI syntax check and replay succeeded locally against immutable artifact #17866185054 (10,080 closed M1 LAST_PRICE candles; 10,054 eligible anchors per side).
- Combined signed 3m momentum >2 bps with prior-15-bar channel-edge proximity (<=20% of channel width): LONG N=524, MFE10=15.84%, MAE5=39.50%; SHORT N=585, MFE10=11.28%, MAE5=38.12%. Momentum-only groups: LONG N=1,848, MFE10=14.23%, MAE5=40.80%; SHORT N=1,871, MFE10=11.81%, MAE5=37.41%.
- Compression+momentum+edge intersection is too sparse and not consistently better: LONG N=23, MFE10=8.70%, MAE5=30.43%; SHORT N=45, MFE10=11.11%, MAE5=44.44%. SHORT edge+momentum MFE10 weakens from 13.02% in first70 (N=453) to 5.30% in last30 (N=132).
- No feature combination promoted. The modest LONG edge-context difference is exploratory and same-period; overlapping five-minute windows, LAST_PRICE-only MFE/MAE, no Bid/Ask/costs/fill data. First70/last30 is not independent OOS. No signal/filter/entry changes.
- Collector validation now syntax-checks the new CLI. Current PR #342 head checks are to be re-verified after this commit; no publish/deploy.

## Next opportunity-discovery research
1. Obtain a genuinely new M1 period before drawing conclusions; do not keep mining the same seven days for thresholds.
2. Investigate whether a public, permitted higher-frequency GOLD market-data source can be recorded without production/D1/deployment changes; current one-minute sampling cannot see intraminute paths.
3. Keep discovery candidate metrics (early/missed/false-watch) separate from executable entry checks and net expectancy.
4. Do not integrate any candidate feature into Telegram, Mini App signals or Paper Engine until independent-period validation and cost-aware evidence justify it.


## Next: extended GOLD M1 history acquisition
- A research-only 360-day M1 probe has been added on the isolated opportunity-discovery branch. Await the workflow artifact and inspect actual coverage before assuming the endpoint supports the entire lookback for this TradFi symbol.
- If the symbol returns adequate history, validate continuity, session gaps, duplicate candles, listing start and market-closure periods; then reserve a chronological untouched period for discovery validation. Do not tune against the entire downloaded set.
- In parallel, plan a minimal public WebSocket compatibility probe for GOLD trades, 1m kline and bookTicker; treat subscription ack, live data, timestamps, disconnect/reconnect, and heartbeat as separate checks. No persistent service/deployment until resource and cost design is approved.


## BingX higher-frequency / extended-history feasibility (2026-12-25)
- Reviewed BingX-API's published USDT-M WebSocket market-data reference. It documents public no-auth streams for trades, K-lines, last price, best bid/ask and depth on `wss://open-api-swap.bingx.com/swap-market`; K-lines update while the active candle is trading, and trade stream provides individual trade records. The limited-depth channel's `ts` is only message-construction time and does not prove source-book age. Sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/SKILL.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- The same published swap-market reference lists 1m historical K-lines with up to 1,440 rows per request and a 360-day lookback. This is materially more than the previously downloaded seven days. It does NOT prove that this specific TradFi GOLD contract returns all 360 days; the exact contract must be probed and coverage/gaps measured. BingX's public TradFi material confirms commodity perpetual markets including Gold, but does not establish exact WS channel compatibility for `NCCOGOLD2USD-USDT`: https://bingx.com/en/support/articles/15673690243055/.
- Added isolated read-only probe `research/probe-bingx-extended-m1.mjs`: exact active contract check, serial 1.2s pacing, 1,440 1m rows/page, bounded 400-page ceiling, retries, closed-candle validation, duplicate/gap accounting, and LAST_PRICE-only caveats. Added workflow `.github/workflows/gold-extended-m1-history.yml`, scoped to the isolated research branch and artifact upload only; no replay, D1 write, Worker deploy, Pages publish, or Telegram action.
- This workflow is expected to run on the next branch push because it watches its own file and probe path. At documentation time, result not yet verified; do not claim 360d history was retrieved until its artifact is inspected.
- If 360d M1 is available, this yields a materially stronger chronological research set. It still cannot reconstruct historical Bid/Ask, depth, fees, funding or fills; it will not alone validate net profitability.


## Current execution checkpoint — 2026-12-25
- Corrected 360-day M1 downloader now skips empty date windows caused by market closures rather than treating the first empty day as end-of-history. Wait for run #51835837469 and inspect its artifact.
- Exact GOLD public WebSocket compatibility test is queued/in progress via run #51835907779; it tests trades, active M1 K-line, best Bid/Ask and limited depth. An acknowledgement alone is not considered data support.
- No change to production Collector, Worker, D1, Telegram, Pages, Paper Engine, Strategy A, secrets or real trading.


## Extended-history probe execution correction and WebSocket compatibility probe
- First 360d probe run #51835733457 completed successfully at the workflow level but exposed a pagination flaw: it stopped on the first empty daily page (closed session) after only 2,919 candles across 2025-12-30 to 2026-01-02. This was NOT evidence of a three-day API lookback; empty daily windows can occur during market closure.
- Fixed the M1 downloader to advance across empty pages, count them, and stop only after the requested latest window is reached or the bounded 400-page ceiling is exhausted. Second run #51835837469 is executing the corrected scan; artifact must be inspected before stating actual coverage.
- Added exact-symbol public WebSocket probe `research/probe-gold-websocket.mjs` for `NCCOGOLD2USD-USDT`: trade, active 1m kline, bookTicker and 20-level depth at 500ms; GZIP/Ping-Pong handling; separate subscription acknowledgements from actual data updates; per-channel message counts, timestamps, intervals, and unique top-of-book/depth states. 90-second read-only test, no credentials/orders/deploy/persistence. Workflow #51835907779 was pending at checkpoint.
- Current PR #342 head after probe changes: `59c92c6be94027be9aafa8a196aeaecccddc0ffd`. Collector/API/browser CI is not yet fully reconciled on this head; no production publish/deploy.


## Long-history probe hardening checkpoint
- During review of the 360d pagination loop, identified a scale bug: `Math.max(...byTime.keys())` could exceed the JavaScript argument limit once many pages had been accumulated. Replaced it with a scalar `previousNewest` cursor, preserving constant-time page-overlap checks. Also moved history artifact serialization after latest-age/reached-latest metadata is populated.
- Fix commit: `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`; exact-head history probe rerun #51836199617 queued at checkpoint. Earlier corrected-but-pre-hardening run #51835837469 still in progress; don't treat it as final evidence.
- Exact-symbol WebSocket probe #51835907779 still in progress after subscription and syntax steps passed. Its output artifact is not yet available; no conclusion on symbol support.
- Latest PR head is `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`, Draft/open/unmerged. Latest baseline validation on prior head `f72a6d3f3ff7c5866687becb39e0abe0cc76276b`: Collector, API, Chromium/mobile WebKit and static preview build passed; static publish skipped. New head-specific validations are queued.


## Immediate next checks
- Inspect run #51835907779's artifact for per-channel subscription ack vs actual data events. A channel counts as supported only if valid payloads arrive for the exact GOLD symbol; a success ack alone is insufficient.
- Inspect #51836199617 after the scalar-cursor fix. Verify candle count, oldest/newest timestamps, requested horizon, empty-session pages, duplicates and gaps. If the endpoint returns less than 360 days, distinguish symbol listing age from API lookback cap.
- Keep all results research-only. Do not start a long-lived socket collector or change production Worker/D1/Pages/Telegram.


- Failure diagnosis for #51835837469 is now confirmed from the completed job log: after 3m20s and many daily windows, Node threw `RangeError: Maximum call stack size exceeded` at `Math.max(...byTime.keys())`. This was the exact large-array spread issue, not an API lookback limit or BingX rejection. The scalar-cursor fix is committed in `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`; corrected run #51836199617 is now in progress. No artifact from it yet.


## Exact GOLD WebSocket compatibility result — 2026-12-25
- Workflow #51835907779 completed SUCCESS; artifact #17868725425 inspected from its immutable ZIP. Exact symbol `NCCOGOLD2USD-USDT`, public endpoint `wss://open-api-swap.bingx.com/swap-market`, duration 91.58s, clean close 1000, no socket errors.
- Actual valid payloads (not just subscription acknowledgements): `@trade` 236/236; `@kline_1m` 213/213; `@bookTicker` 158/158; `@depth20@500ms` 180/180. All four exact-symbol channels emitted real payloads.
- Client receive intervals: trade p50 400ms/p95 555ms/p99 715ms; kline p50 410ms/p95 584ms/p99 750ms; bookTicker p50 493ms/p95 1192ms/p99 1599ms; depth p50 500ms/p95 503ms/p99 510ms. These are receive intervals in one short sample, not exchange execution latency or SLA.
- Conclusion: exact GOLD symbol compatibility for trade, live 1m kline, bookTicker and 20-level depth is empirically demonstrated for this 91.58s test. It does NOT prove continuous availability, matching-engine freshness, reliable event ordering, or execution quality.
- This materially changes the feasible architecture: a separately scoped read-only stream collector is now technically plausible. Still do not deploy it yet. First design bounded resource usage, persistence/retention, reconnect/backoff, ping/pong, GZIP, gap detection, Worker limits/costs, and failover. No production Worker/D1/Pages/Telegram or trading changes made.
- Artifact: GitHub Actions run #51835907779, artifact #17868725425 (`gold-gold-websocket-probe`).


## 2026-12-25 — GOLD WebSocket architecture / cost gate
- Exact-symbol public WS compatibility is now demonstrated for a 91.58s sample: trade 236, 1m kline 213, bookTicker 158, depth20 180. Continuous reliability and freshness remain unproven.
- Read the incumbent Collector implementation: one-minute Cron + REST snapshots is not a continuous intraminute feed.
- Added miniapp/gold-collector/WEBSOCKET_COLLECTOR_DESIGN.md as a design-only artifact. It separates discovery observations from entry validation and defines parser tests, dedupe, gap detection, reconnects, bounded batch persistence, health states, staged measurement, and cost gates.
- Cloudflare caveat: Durable Object outbound WebSockets do not hibernate; an active outbound connection prevents eviction for at most 15 minutes, while Cron invocations are limited to 15 minutes. Workers Free request/CPU limits and separate DO charges mean no cost can be assumed. Measure first; set a spending limit and budget before any deployment.
- No continuous collector implementation or deployment. No D1 writes/migrations, Worker/DO/Cron/Pages changes, Telegram, Paper Engine, real trading, secrets or billing changes.
- Next: (1) finish and inspect corrected 360d M1 artifact #51836199617; (2) verify browser CI on current PR head; (3) build offline parser fixtures for each WS channel, GZIP/Ping/Pong, duplicate/out-of-order messages, reconnects and partial/final klines; (4) repeat bounded probes across sessions; (5) only then cost a persistence prototype. Keep all work on the isolated branch and PR #342 Draft/unmerged.


## 2026-12-25 — WebSocket probe evidence hardening
- Code review found that the first probe's validPayloads counter only meant data != null; it did not fully validate per-channel schemas. Corrected to dataPayloads and added bounded raw JSON samples (first five per channel, capped at 4KB each) in commit cb3a9451d421df7d75dd36178814b8424bc55ce8.
- New exact-symbol probe run #51836838850 queued; Collector #51836841190 queued; static preview #51836841184 queued; browser #51836838839 queued. No results claimed yet.
- Next: use captured actual payload samples to implement/test a pure normalizer for trade, kline, bookTicker and depth, including timestamp semantics, numeric validity, depth ordering, dedupe and final-vs-forming candles. Until then, report prior counts as actual data-bearing messages, not fully schema-validated messages.


## 2026-12-25 — Offline WebSocket parser/test layer
- Implemented research-only pure normalizers for GOLD trade, 1m kline, bookTicker and depth20 snapshots, plus GZIP/plain decoding, subscription-ack distinction, bounded trade-ID dedupe and kline-close tracking. Tests cover malformed fields, large string trade IDs, crossed/unsorted books, compression, out-of-order candles and missing intervals.
- Synthetic Node tests passed locally. Collector CI now syntax-checks the probe/normalizer and runs the normalizer tests (commit 85aaef678b3dde11e2ebbef64a35bace176624b5); exact-head CI still running/queued at checkpoint.
- BingX docs confirm kline payload T is the candle period open time; no isClosed flag exists, so finalize prior candle only when a later T arrives. Limited-depth ts is only server message-construction time, not source-book time. Preserve these as separate timestamp semantics.
- Raw payload sample rerun #51836838850 remains in progress; validate parser against its artifact before calling real exchange payloads schema-valid. Extended M1 #51836199617 also still in progress.


## 2026-12-25 — Actual GOLD WebSocket frame fixtures
- Second 91.637s exact-symbol probe #51836838850 succeeded (artifact #17868841242): trade 238, M1 kline 221, bookTicker 159, depth20 180 data-bearing frames; no socket error and clean close.
- Captured first five raw JSON payloads per channel. All 20 actual raw samples were accepted by the normalizer locally, yielding 26 events due to batched trades. Regression test now embeds observed payload examples for all four channels.
- Observed fields: trade t is string ID (preserve exact), T event timestamp, s symbol, p/q price/quantity, m maker flag; kline T is candle open timestamp and stream has no explicit close flag; bookTicker has E/T and update ID u; limited depth has top-level ts and sorted asks/bids.
- Exact-head CI after fixtures is running/queued (Collector #51837141392 in progress at checkpoint). Do not call all live frames schema-valid beyond the tested sample.
- Extended M1 #51836199617 remains in progress.


## 2026-12-25 — Final parser detail / CI checkpoint
- BookTicker parser retains update ID u as a string and keeps E and T timestamp fields separate. Actual GOLD payload fixture asserts these fields; local tests pass.
- Code head cf8cf12891ee0ee45ebd357a51551dc0150c267f: API #51837290408 SUCCESS; static preview build #51837290484 SUCCESS, publish skipped; Collector #51837290499 and browser #51837290397 still running at checkpoint.
- Extended 360d M1 acquisition #51836199617 still in progress, artifact absent. Do not infer history depth yet.
- Continue with: verify latest CI; inspect 360d artifact; then test reconnect/backfill and stream health before any persistence/deployment proposal.


## CI reconciliation — 2026-12-25
- Collector #51837290499 SUCCESS on code head cf8cf12891ee0ee45ebd357a51551dc0150c267f; this includes normalizer syntax and tests with captured GOLD raw-frame fixtures.
- Read-only API #51837290408 SUCCESS; static preview build #51837290484 SUCCESS, publish skipped. Browser #51837290397 still in progress; docs-head browser #51837395854 also in progress.
- Extended history #51836199617 still in progress; inspect artifact when available.


## 2026-12-25 — Trade-flow discovery features (research only)
- Added a pure rolling-window trade-flow calculator: buy/sell aggressor volume, signed delta, normalized imbalance, VWAP, short-horizon price change, counts, duplicates and out-of-order diagnostics.
- BingX m=true means buyer is maker, therefore seller is aggressor; m=false means buyer aggressor. No thresholds, model, alerts or entry logic were added.
- Synthetic tests pass locally. Collector CI includes the feature tests (commit 1c9ffa7d7efd1634566d5e3ca3159bfc7f710c65); exact-head Collector #51837555066 and browser #51837555070 queued.
- Next: use a longer verified stream capture to test whether order-flow features precede large moves, with chronological holdout and false-watch/coverage metrics. Until then this is not a signal.


## Latest trade-flow validation checkpoint — 2026-12-25
- Collector #51837555066 SUCCESS on feature-code head 1c9ffa7d7efd1634566d5e3ca3159bfc7f710c65; trade-flow tests included.
- Current PR/docs head 5b62a1d419aef2b1982b42d9824edff7a8900eaa: Collector #51837594598 in progress; API #51837594655 queued; preview #51837594626 pending; browser #51837594637 in progress. Browser is still installing Chromium/WebKit.
- 360d history #51836199617 still in progress, no artifact. Do not claim coverage.


## 2026-12-25 — 360-day M1 history verified; segmented replay next
- Corrected BingX exact-GOLD M1 acquisition #51836199617 SUCCESS; artifact #17868128907, 9.4 MB compressed, SHA-256 `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`.
- Coverage: 487,734 valid closed M1 LAST_PRICE candles across the 360-day lookback (2025-12-30 19:26 UTC to 2026-12-25 19:25 UTC), 0 invalid, 9 empty daily pages, 51 gaps / 30,666 missing minutes, 94.08% of the full first-to-last minute grid. Not uninterrupted 360-day history. 52 segments; 50 usable segments >=30 candles; two 2-candle fragments ignored. Longest continuous segment: 424,581 bars from 2026-03-05 23:05 UTC to 2026-12-25 19:25 UTC.
- No interpolation or gap bridging. No historical Bid/Ask/depth/trades/fills/costs/funding; no executable PnL claim.
- Added segmented replay CLI/test and wired a conditional replay job into Collector PR validation to download immutable artifact #17868128907, split at gaps, replay movement candidates, measure LONG/SHORT early/ambiguous/late/missed coverage and compression MFE/clusters, and upload summary artifact. Current PR head `6999642faad9fb258793b1b01b0944e8614e5722`; checks pending/in progress.
- Next: verify replay job completes; inspect its summary; compare 360d coverage with the prior 7d results without changing detector thresholds; then evaluate order-flow features only when longer time-aligned trade samples exist. Keep PR #342 Draft/unmerged and no production changes.


## 2026-12-25 — First 360-day opportunity replay result
- Segmented replay #51838276111 SUCCESS; summary artifact #17867779354 SHA-256 `c011dcc0839d7ebbfb98a02ee92e413d510b74e1016287b2013a01fe689f83e8`.
- On 487,730 usable M1 bars across 50 continuous segments, detector v2 emitted 109,751 raw events (13.50/hour), 93,545 unique timestamp+side events (11.51/hour). Family counts: impulse 38,609; breakout 37,316; failed-breakout reversal 26,679; pre-breakout compression 7,147.
- At 10bps / 5m / 5m episode merge: 36,780 episodes; 30.57% strictly detected before crossing, 16.79% same-close ambiguous, 5.10% late, 47.54% missed. LONG early 31.28%, missed 46.22%; SHORT early 29.86%, missed 48.85%.
- Compared with the recent 7d sample (45.99% early, 27.91% missed, 11.86 unique events/hour), full-year early recall is materially worse while candidate frequency is similar. The recent week is not representative; current detector misses nearly half of full-year 10bps/5m episodes.
- Compression candidates: 7,147 total; only ~10% reach 10bps MFE in next five minutes; median MFE ~1.9–2.0bps. Keep WATCH-only.
- Next: monthly stability and family attribution; then collect a longer aligned trade-flow sample to test whether aggressor-flow features lead moves. Do not loosen execution checks or treat candidates as trade alerts. No strategy promotion, production change or Telegram integration.


## 2026-12-25 — Monthly stability result
- Added `miniapp/gold-collector/MONTHLY_MOVEMENT_COVERAGE_2026-12-25.md`; replay #51838537166 SUCCESS, artifact #17868918862 SHA-256 `cb517799ff06c92a8810d546820cdd4b7a93496cfc37ef3ca89444dfa42480e2`.
- 2026 monthly strict early recall 23.9–43.1%; missed share 37.6–55.9%. No month has a majority strictly early. Candidate rate broadly 9.69–12.96 unique events/hour. Q1 25.4% early / 50.1% missed; Q2 28.2% /52.5%; Q3 35.7% /44.3%; Q4 through Dec25 35.4% /41.5%.
- Recent 7d 45.99% early remains unusually strong vs full-year and every complete 2026 month. No month-specific threshold tuning.
- Next: first-family attribution for early detections, then longer time-aligned trade-flow capture to test leading value. No signal/entry/Telegram integration.


## 2026-12-25 — First-family attribution completed
- Replay #51839030369 SUCCESS; artifact #17869248252 SHA-256 `f1f57258410d6be2a79f0a2a5adfdba55c38839030f2c2fef557f9aa8914c9da`.
- Of exclusive first-family early detections, FAILED_BREAKOUT_REVERSAL accounts for 41.1% LONG / 38.8% SHORT; RANGE_BREAKOUT 27.6%/29.6%; IMPULSE_EXPANSION 25.6%/26.1%; PRE_BREAKOUT_COMPRESSION only 5.7%/5.5%. Co-first ties occur in ~10% of early episodes.
- This is descriptive attribution, not prediction or profitability. Keep the four families; don't tune compression thresholds. Next: test failed-breakout/edge-rejection context and independent trade-flow acceleration on a longer time-aligned tape.


## 2026-12-25 — Trade-flow tape analyzer / live public capture
- Added pure past-only analyzer for 1m/3m/5m aggressor imbalance, signed delta, VWAP and price change at 15s anchors; future 1m/5m trade-price MFE/MAE are kept separate. Synthetic tests pass.
- Added isolated 30m exact-GOLD WebSocket capture workflow; stores normalized trades, bookTicker, sampled depth, finalized M1 bars and time-aligned flow markouts in a 7-day artifact only.
- Run #51839405454 is currently capturing after validation passed; second run #51839458988 queued behind it. No result claims until artifact inspection.
- No account credentials, orders, DB writes, production deployment, Telegram or Paper Engine activation. One 30m sample is pipeline validation only, not evidence of prediction. Next: inspect tape quality, repeat across sessions, then evaluate on chronological blocks.


## 2026-12-25 — Trade-flow capture queue status
- 30m public capture #51839405454 still running; validation passed; no artifact yet.
- Timer-cleanup rerun #51839458988 cancelled; next capture #51839628054 pending after kline gap/rejected-update counters were added.
- Latest head 1cddd9fb8afcb1270c2841cc4b06d4fda7ce1f17: API #51839633490 passed; static preview #51839633463 built with publish skipped; browser #51839628051 passed and #51839633354 running; Collector #51839633566 running.
- Keep all stream data in 7-day Actions artifacts; no D1 persistence/deployment or production integration.


## Trade-flow CI checkpoint
- Collector #51839633566 SUCCESS on code head 1cddd9fb8afcb1270c2841cc4b06d4fda7ce1f17, including analyzer tests and capture syntax. API #51839633490 SUCCESS; static preview #51839633463 SUCCESS with publish skipped; browser #51839633354 in progress.
- Capture #51839405454 still running, artifact absent; follow-up #51839628054 pending.


## 2026-12-25 — Two public trade-flow captures completed and audited
- Capture runs #51839405454 and #51839628054 succeeded; artifacts #17869419852 / SHA-256 `cb5a64b9336a4312c21c5b81517cf323e387c61bbf695f3e065498f82eb6b1b0` and #17872416934 / SHA-256 `5028f4f1834db3c59f6cfd4e00e30a59c6e5587aeac93dfeb5a24d4ade8a3a2b`.
- Both had ~9.2k unique trades, no duplicates/out-of-order arrivals, 30 finalized M1 candles, 81 flow anchors, all four channels active, no socket errors. First tracker rejected 144 kline updates; revised tracker counted 0 gaps and 7 rejected updates. Root cause of remaining rejects unknown; add bounded rejected-update metadata before relying on candle stream.
- Exploratory past 5m imbalance vs subsequent 5m LAST_PRICE endpoint-return correlations +0.341/+0.376 across two N=81 heavily overlapping samples. Not independent, no holdout, inconsistent shorter windows; no predictive edge claim or signal threshold.
- Samples were quiet (range ~0.99bps and 3.59bps; median absolute 5m endpoint returns ~0.082bps / 0.027bps), far below illustrative 10bps taker-fee hurdle. No execution-cost evidence.
- Full audit: `miniapp/gold-collector/TRADE_FLOW_CAPTURE_AUDIT_2026-12-25.md`.
- Next: bounded kline reject diagnostics, multiple sessions across active/quiet regimes, non-overlapping or block-aware statistical evaluation, chronological holdout and incremental recall versus price-only baseline. Keep research-only; no strategy, signal, entry, Telegram, Paper Engine, D1 or production changes.



## Rejected-kline diagnostics hardening
- Follow-up commit `cd18d9ec07d526b38a458628be6f0bf3ffe397b9` adds a bounded (max 50 records) diagnostic sample for rejected M1 kline updates, retaining only reason, receive time and previous/incoming candle OHLCV/openTime/final flag. No raw unbounded frames or secrets.
- This is instrumentation only; it does not relax validation or change which candles are accepted. A new read-only capture and CI checks are queued/in progress on this commit. Inspect its artifact before deciding whether the remaining rejections are valid exchange revisions or a parser/tracker defect.


## Kline tracker invariant tests added
- Commit `31f7c6371c01f84998aaa8c2173aaedfa4e7da4f` adds regression cases asserting that a same-minute update with a lower high, higher low, decreasing cumulative volume, or changed open is rejected as `NON_MONOTONIC_ACTIVE_CANDLE`, and that a rejected update does not mutate tracker state.
- These tests document the current integrity policy; they do not prove whether BingX's seven rejected live updates were valid revisions or stale/out-of-order frames. The new capture artifact remains necessary.


## Third exact-GOLD WebSocket flow capture — run #51846810924
- Completed successfully at 2026-12-25T21:26:26Z; artifact #17874080210, ZIP 293,585 bytes, SHA-256 `dd7b803e20443b108e682e0354fc55b83b3aed8c0b927ce37c7bae378b55dbf4`. Artifact retained through 2027-01-01 per GitHub metadata.
- Actual capture duration 1,802,161 ms (~30m); normal WebSocket close 1000, no socket error, 360 Ping/Pong pairs.
- 9,123 unique trades; zero duplicate trade IDs and zero out-of-order trade arrivals. 3,199 bookTicker frames; 849 sampled depth snapshots; 30 finalized M1 candles; zero kline gaps.
- Channels: trade 4,602 frames (receive interval p50/p95/p99 399/575/719ms); kline_1m 4,322 (406/546/630ms); bookTicker 3,199 (501/1,174/1,494ms); depth20@500ms 3,601 (500/501/504ms). These are client receive intervals, not matching-engine freshness.
- Exactly one kline rejection, `NON_MONOTONIC_ACTIVE_CANDLE`: same openTime 1798233600000, same OHLC except close moved 3646.96 -> 3646.97, while cumulative volume decreased 375.6796 -> 375.678. The bounded diagnostic preserved both snapshots. This is consistent with a corrected/revised cumulative volume or stale/inconsistent update; the evidence does not establish which. No proof of a price/OHLC corruption. The tracker correctly failed closed under its monotonic-volume invariant.
- This is fewer rejected updates than the previous capture's seven, but captures occurred at different times and market conditions; do not infer a code fix or stable rejection rate.
- Flow analysis: 81 overlapping anchors at 15s spacing, only 30m duration. This capture's trade-price range was only ~0.0274 bps; median absolute forward 5m endpoint move was ~0.0274 bps. Correlations of 1m/3m/5m aggressor imbalance with signed forward MFE-minus-MAE were approximately -0.077/-0.203/-0.143 (81 overlapping samples). The market barely moved, so this is not a meaningful opportunity-recall or predictive-edge test and cannot be compared directly to earlier sessions' correlation values.
- No thresholds changed, no feature promoted, no production/Telegram/D1/Pages deployment. LAST_PRICE only; no executable Bid/Ask/fill/cost evidence.

## Validation after third-capture documentation
- Latest PR head `e7dc2fd1d3b98a77706b5939108f412bbc141512`; all three required validation workflow runs completed successfully: #51850611862, #51850611888, #51850611899.
- PR #342 remains Draft and unmerged, base `research/telegram-mini-app`.
- No schedule was added: current probe workflow remains push-triggered only, with a fixed 30-minute capture. Automatic recurring captures are deliberately not enabled until runner-minute budget and sampling cadence are agreed from actual account limits.


## 2026-12-26 — PR-head validation and recurring-capture trigger boundary
- Verified repository visibility: `danil0555/gold-bot` is PUBLIC. Latest PR #342 head `251ee8e5a443e20c8663443d5e937b3c13402f19` has all four exact-head PR workflows completed SUCCESS: Mini App read-only API #51856967415, static preview build #51856967431 (publish remains skipped), Mini App prototype #51856967411, GOLD shadow collector validation #51856967472.
- PR #342 remains OPEN, Draft, unmerged; base `research/telegram-mini-app`. No production publish/deploy.
- Reviewed the exact GOLD WebSocket capture workflow: it is push-triggered on the isolated research branch and captures a fixed 30 minutes; it has no schedule or workflow_dispatch.
- Verified current GitHub Actions documentation: both `schedule` and `workflow_dispatch` require the workflow file to exist on the repository default branch; scheduled runs execute from the default branch. The repository default branch is `main`, while this project’s safety boundary prohibits modifying main or moving research-only capture code there without separate approval. Therefore a recurring schedule cannot safely be enabled from this isolated PR branch alone. This is a branch-policy constraint, not a reason to put the research collector on production.
- GitHub documents standard hosted runners as free/unlimited for public repositories, so the earlier generic runner-minute-budget concern is not the primary blocker for this public repo. Still avoid an unattended 30-minute schedule until the trigger architecture and sampling cadence are chosen; scheduled workflows can also be delayed/dropped under GitHub load.
- Decision: preserve the isolated branch and current push-only workflow; do not add a schedule, modify `main`, publish Pages, deploy Workers, write D1, or send Telegram messages. Next safe path is to design an explicitly isolated dispatch mechanism that does not require placing research capture code on `main`, or obtain separate approval for a minimal default-branch scheduler wrapper that only checks out this research SHA/branch and runs the read-only capture.
- No detector thresholds, trade logic, Strategy A, Telegram integration, Paper Engine, real orders, production settings or deployment state changed.


## 2026-12-26 — Three-capture trade-flow aggregate audit
- Independently downloaded and re-analysed immutable artifacts #17869419852, #17872416934 and #17874080210 from runs #51839405454, #51839628054 and #51846810924.
- Combined counts: 27,555 trades, 9,900 bookTicker snapshots, 2,503 depth snapshots, 90 finalized M1 candles (30/run), 243 overlapping 15-second flow anchors. No duplicate trade IDs or out-of-order trade arrivals; each run had no within-run M1 gaps. The runs are short adjacent windows, not a continuous 90-minute tape or independent market regimes.
- Across the 243 anchors, no forward 1m/5m LONG or SHORT MFE reached 5 bps. 5m imbalance vs forward MFE−MAE Pearson r was −0.195 LONG / +0.195 SHORT; windows overlap heavily and the captures contain no material move episodes, so this is not evidence of predictive edge.
- BookTicker spread median/p95/max ≈0.02742 bps; receive-minus-`eventTime` p50/p95/p99/max 119/144/162/233ms (timestamp diagnostic only, not exchange latency SLA). All 2,503 depth samples had `sourceBookTime=null`; depth freshness cannot be established. Kline rejects total 152 across captures (144/7/1), but bounded rejection payloads exist only for the third capture.
- Audit: `miniapp/gold-collector/TRADE_FLOW_THREE_CAPTURE_AGGREGATE_AUDIT_2026-12-26.md`. Keep flow features research-only; next capture must cover active/moving market sessions and support non-overlapping/block-aware evaluation against the price-only baseline.
- No Worker/D1/Pages deployment, Telegram/Paper Engine, production runtime, Strategy A/B, FadeHost, secret or real-order changes.


## 2026-12-26 — Static Mini App artifact boundary audit
- Inspected the actual `github-pages` artifact #17876721315 from static preview build #51858220110 after successful Chromium/mobile WebKit checks #51858220106. Build job succeeded; Pages `publish` job was SKIPPED.
- ZIP contained one `artifact.tar`; unpacked static output contained 11 files (641,015 uncompressed bytes): root `index.html`, `styles.css`, `app.js`, GOLD static assets and `session_open_event_study.json`.
- No `gold-collector` source, `wrangler.toml`, Worker entrypoint, D1 migration or Worker source appeared in the artifact. This validates the artifact boundary for this exact build only; it is not a Pages publication.
- Exact code head validated: `b76b581d578f0c59bb72390e0f7d37a748535bb9`; API #51858220091, Collector #51858220102, browser #51858220106, static build #51858220110 all SUCCESS. Subsequent commits `4381709`, `6fbed0f`, `554fa67` are documentation-only and have no exact-head workflow runs at this checkpoint.
- PR #342 remains Draft/open/unmerged. Cloudflare's preview build reports Failed / Not deployed for the code head; no Worker deployment. Do not equate GitHub static artifact build with Cloudflare Worker Preview success.


## 2026-12-26 — Cloudflare Preview configuration gap identified (not yet confirmed as build failure cause)
- Inspected current branch `miniapp/gold-collector/wrangler.toml`: production D1 binding `GOLD_RESEARCH_DB` is declared at top level; `[previews]` exists but is empty.
- Current Cloudflare documentation (updated 2026-12-16) says Preview settings do not inherit production settings; D1 bindings for Preview must be configured separately and should point to a dedicated test database to avoid sharing production data. This makes the Preview's D1 binding absent unless separately configured.
- `miniapp/gold-collector/package.json` has no pinned Wrangler dependency. Current Cloudflare docs require Wrangler >=4.135.0 for Worker Previews. This is a second item to verify against the inaccessible failed-build log, not a confirmed cause.
- The Cloudflare build status is Failed / Not deployed, but the exact build log is not accessible through the connected GitHub integration. Do not claim either configuration issue is the confirmed failure cause. Do not point Preview at the existing research D1 UUID merely to make it pass: Preview must use an isolated test DB, and no new remote D1 resource/migration or Worker deployment is authorized in this task.


## 2026-12-26 — Cloudflare Worker Preview configuration audit
- Confirmed from repository files: `wrangler.toml` has production D1 binding `GOLD_RESEARCH_DB` but an empty `[previews]`; `package.json` has no Wrangler dependency/version pin. These are concrete Preview configuration gaps.
- Current Cloudflare docs require Wrangler >=4.135.0, Preview-specific bindings, and a separate test D1 database; Previews do not inherit production bindings. Reusing the existing research D1 would share data/schema and is rejected. Cloudflare also states Preview Cron Triggers do not invoke `scheduled()`.
- The exact failed Cloudflare build log is not accessible through the connected GitHub integration, so these gaps are not asserted as the proven cause of the Failed / Not deployed status.
- Audit: `miniapp/gold-collector/CLOUDFLARE_PREVIEW_AUDIT_2026-12-26.md`. No Wrangler dependency, D1 resource, migration, secret, billing, Worker, Pages, Telegram or trading change was made. Next safe path requires an isolated test D1 resource before wiring Preview; no production/research DB reuse.


## 2026-12-26 — Three-capture endpoint-return re-analysis
- Independently downloaded and re-analysed the three immutable 30-minute tapes #17869419852, #17872416934, #17874080210. Combined 27,555 unique trades and 243 anchors (81/capture). All three captures had zero duplicate/out-of-order trade IDs and zero M1 gaps; these are separate short sessions, not a continuous tape.
- Recomputed endpoint return directly from exchange-event-time-sorted trade tapes. Per-capture 5m imbalance-vs-forward-endpoint Pearson r: +0.341, +0.376, then -0.140 in capture 3. Pooled 243 anchors: 1m r=-0.077, 3m r=+0.057, 5m r=+0.226; pooled 5m Spearman only +0.091. 5m sign agreement 79/243 (32.5%); 93 endpoint returns were zero at tick precision. Among 150 nonzero pairs, sign agreement 79/150 (52.7%), with capture-specific results 52.3%, 63.0%, 41.0%.
- 15s-spaced 5m windows overlap heavily; 243 anchors are not independent. Every-20th anchor leaves only 15 five-minute-spaced samples across captures. Observed price ranges only 0.99bps, 3.59bps, and 0.0274bps. Across anchors median absolute endpoint return was ~0.0274bps; 5m p95 ~0.247bps, p99 ~0.329bps. No forward 1m/5m MFE reached 5bps.
- This endpoint-return result is a different target from the earlier MFE-minus-MAE audit (LONG r=-0.195, SHORT r=+0.195); they are not contradictory. Neither establishes predictive edge. Keep flow research-only; do not promote thresholds or connect to signals/entries/Telegram.
- Detailed report: `miniapp/gold-collector/TRADE_FLOW_THREE_CAPTURE_ENDPOINT_AUDIT_2026-12-26.md`. The previous capture report remains valid for its per-capture 5m endpoint correlations; this addendum provides the pooled analysis and clarifies the third capture reversal.


## 2026-12-26 — Reproducible GOLD flow endpoint audit
- Added `miniapp/gold-collector/research/analyze-trade-flow-endpoints.mjs`, a dependency-free Node CLI that reconstructs past-only 1m/3m/5m aggressor imbalance vs later LAST_PRICE endpoint returns, per-capture/pooled Pearson and Spearman, nonzero sign agreement, zero-return counts, return quantiles and non-overlapping 5m subsamples.
- Added `miniapp/gold-collector/test-analyze-trade-flow-endpoints.mjs`; wired syntax and fixture tests into `gold-collector-validation.yml`. Local Node 22 syntax check and fixture test passed. Exact-head PR CI is pending/not yet returned at this checkpoint.
- Replayed all three immutable GOLD capture tapes. Pooled 5m Pearson +0.226 but Spearman +0.091; 79/150 nonzero sign matches; only 15 five-minute-spaced samples. Capture-specific Pearson sequence +0.341, +0.376, -0.140. This is not predictive proof and flow remains research-only.
- Full report: `miniapp/gold-collector/TRADE_FLOW_THREE_CAPTURE_ENDPOINT_AUDIT_2026-12-26.md`. The detailed chat history and prior trade-flow report were updated. No Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.
- Code commits: analyzer `ec062a27298537b230a7ebde5f321cd3162284e4`, tests `74106ab0944f5dd0d23c8bc558ce0f341cf71aad`, CI `950e73cf37b2836ec8674ee683060f1c45be4930`. Follow-up report/history commits: `a5f4e6e3fd2d33fd0aa09ad503ab762a3ee6b153`, `83969604e967599a2d832620a14ed84d95af29e6`.


## 2026-12-26 — Family lead-time audit
- Re-downloaded the immutable 360d M1 history artifact #17868128907 (487,734 rows; SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`) and replay artifact #17869248252. Reproduced the exact v2 detector and 10bps/5m episode logic independently with a vectorized Python implementation. Counts matched stored report exactly: LONG 18,382 episodes (5,749 early / 3,174 ambiguous / 962 late / 8,497 missed); SHORT 18,398 (5,493 / 3,002 / 915 / 8,988).
- Exclusive first-family attribution (co-first ties excluded; 1,164 tied episodes): failed-breakout reversal 4,030 (40.0% of 10,078 exclusive firsts; 24.3% of all raw detector events), range breakout 2,880 (28.6%; raw share 34.0%), impulse expansion 2,600 (25.8%; raw share 35.2%), pre-breakout compression 568 (5.6%; raw share 6.5%). Failed-breakout is overrepresented as the first early event, but this is not profitability evidence.
- Exact exclusive-first lead time to the 10bps crossing: failed-breakout reversal median 3m (p25–p75 2–4) on both sides; range breakout 1m (1–3); impulse expansion 2m (1–3); compression 2m (1–4). This is closed-M1 timestamp resolution, not executable intrabar timing.
- Updated `research/replay-extended-m1-opportunity.mjs` to emit exclusive and co-first lead-time quantiles overall and by month; test extended. Added PR-scoped `gold-extended-m1-replay-validation.yml` to download immutable artifact, verify SHA-256 and run full 360d replay. Important: array-valued lead-time samples are aggregated separately from numeric family counters to avoid accidental string coercion.
- Detailed report: `miniapp/gold-collector/FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`. No detector thresholds changed, no strategy promoted, no production/Worker/D1/Pages/Telegram/Paper Engine/Strategy A/real-order changes.


## Validation follow-up — full-history lead-time replay succeeded
- PR-scoped workflow #51917211731 `GOLD extended M1 replay regression (immutable artifact)` completed SUCCESS on code head `f117c363d889e5a67adf0393c2774c56e57bd779`. It downloaded the original 360-day artifact #17868128907, verified exact `history.json` SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`, passed the synthetic lead-time regression test, replayed all 487,734 candles and uploaded result artifact #17899428114 (`gold-family-lead-time-replay`).
- Verified from the produced Node replay artifact: LONG/SHORT coverage counts and exclusive first-family counts match the independent vectorized Python parity replay exactly. Exclusive first-family lead-time distributions: failed-breakout reversal median 3m (p25–p75 2–4), range breakout 1m (1–3), impulse expansion 2m (1–3), compression 2m (1–4), for both sides.
- Found and fixed a lead-time aggregation bug before success: array-valued minute samples had initially been merged as numeric counters, coercing arrays into strings. The full-history regression exposed it; array samples are now appended separately. Also corrected a Collector CI path typo so it checks `research/replay-extended-m1-opportunity.mjs`.
- Collector validation #51917211680 SUCCESS; Mini App API #51917211675 SUCCESS; static preview #51917211698 SUCCESS (publish skipped); separate full-history replay #51917207982 SUCCESS. Browser validation #51917211689 was still installing Chromium/WebKit at last poll. No production Pages publish, Worker deployment, D1 write/migration, Telegram, Paper Engine, Strategy A or real-order changes.
- Final lead-time report: `miniapp/gold-collector/FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`; replay code/test/workflow are committed in the research branch.


## 2026-12-26 — Candidate-level excursion audit by discovery family
- Added `research/analyze-movement-family-excursions.mjs` and `test-analyze-movement-family-excursions.mjs`. CLI computes candidate-level next-five-closed-M1 LAST_PRICE MFE/MAE by family and side, without crossing gaps; outputs threshold counts/rates and medians. Added synthetic regression test, Collector CI checks, and full-history replay workflow artifact upload.
- Full-year exact Node replay workflow #51917444025 SUCCESS on code head `2d786a4c0b7a2bc244ee4eea377b4ed6600a8acc`; source SHA verified; artifact #17900406479 `gold-family-candidate-excursions`. Candidate outcomes: 109,690 of 109,751 events had a complete forward window; 61 tail events excluded.
- Pooled MFE10 / MAE5 rates: failed-breakout reversal 17.2% / 40.0% (N=26,653); range breakout 19.1% / 41.8% (N=37,299); impulse expansion 12.5% / 26.9% (N=38,594); pre-breakout compression 10.0% / 25.8% (N=7,144). Median MFE: 3.88, 3.42, 1.60, 1.96 bps respectively. LONG/SHORT MFE10 rates are similar (FBR 17.7/16.6%; range 19.1/19.2%; impulse 12.4/12.6%; compression 9.8/10.2%).
- Interpretation: FBR is the earliest/most common exclusive first family (median lead 3m) but range breakouts have a somewhat higher chance of 10bps MFE (19.1% vs 17.2%) and higher 5bps adverse excursion (41.8% vs 40.0%). Impulse and compression lower MFE10 rates. Keep all families in broad discovery; lead time and excursion quality are separate ranking axes. Do not promote or turn candidates into entry signals.
- Detailed report: `miniapp/gold-collector/MOVEMENT_FAMILY_EXCURSION_AUDIT_2026-12-26.md`; lead-time report cross-references it. All metrics are retrospective overlapping LAST_PRICE OHLC excursions, not executable PnL; MFE/MAE order unknown.
- No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## 2026-12-26 — Relative-volume context by detector family
- Extended `research/analyze-movement-family-excursions.mjs` to stratify candidate MFE/MAE by the detector's past-only `volumeRatio` (current closed-M1 volume / median positive volume of prior 20 M1 bars). Descriptive bins: <0.5, 0.5–1, 1–2, >=2; these are not tuned thresholds, not hard gates. Added synthetic regression coverage.
- Full 360d Node replay #51917698728 SUCCESS on code head `4d377a2904370a464e65734cf790d7ab1b4fe695`; Collector validation #51917698669 SUCCESS; immutable source SHA verified. Volume-stratified artifact #17900143137. 109,690 candidate events with complete forward windows were all assigned to a volume bin; 61 tail events excluded.
- Key strata (N / MFE10 / MAE5): FBR volume 1–2: 8,753 / 19.4% / 44.6%; FBR >=2: 12,016 / 15.3% / 36.1%. Range breakout <0.5: 2,484 / 8.9% / 21.2%; 1–2: 11,469 / 20.3% / 45.2%; >=2: 17,438 / 20.7% / 43.7%. Impulse <0.5: 4,440 / 2.5% / 6.8%; >=2: 18,172 / 15.3% / 31.6%. Compression is non-monotonic: 0.5–1 MFE10 12.2%; >=2 only 7.7%.
- This suggests relative volume can add family-specific context for a separate discovery-ranking layer, but it does not support a universal volume filter. Do not suppress low-volume candidates; preserve broad coverage and report volume context separately. MFE/MAE are overlapping same-window LAST_PRICE excursions, order unknown; not executable PnL.
- Detailed report: `miniapp/gold-collector/MOVEMENT_FAMILY_VOLUME_CONTEXT_AUDIT_2026-12-26.md`. Full history, chat, index and plan updated. No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## Monthly stability check for first-family attribution
- From the validated monthly lead-time replay artifact, failed-breakout reversal was the largest exclusive first family in 10 of 12 full/partial 2026 months; range breakout led in September and October. FBR share varied from 29.7% (Sep) to 53.7% (Jun), so the family attribution is regime-dependent rather than universal.
- FBR median lead remained 3 minutes for LONG and SHORT in 11 of the 12 months; March LONG was 2 minutes. December is partial through Dec 25. Added monthly table to `FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`. This is same-history retrospective stability, not OOS validation.


## Chronological volume-stability check
- Extended `analyze-movement-family-excursions.mjs` to emit first-70% / last-30% candidate volume-ratio strata by source-candle chronology. Synthetic regression test added. This split is a same-history stability diagnostic, not independent OOS.
- Full-history PR replay #51918034437 SUCCESS on code head `dea1ded49763b26375015f5ac761a1c92b5878d4`; Collector validation #51918034477 SUCCESS; API #51918034544 SUCCESS; static preview #51918034660 SUCCESS (production publish skipped). Browser #51918034519 was still in progress at last poll. Artifact #17899434149.
- Volume association weakens in last30 for every family. Examples: FBR ratio1–2 MFE10 21.1% to16.2%; range breakout ratio>=2 22.6% to16.1%; impulse >=2 17.4% to10.8%; compression ratio0.5–1 13.3% to9.9%. This is a warning against fixed volume filters; retain all discovery candidates and report context, do not hard-gate.
- Updated `MOVEMENT_FAMILY_VOLUME_CONTEXT_AUDIT_2026-12-26.md` with chronology table and caveat. No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## 2026-12-26 — PR head reconciliation and next validation gate
- Re-read PR #342 directly: OPEN, Draft=true, merged=false; head remains `cd58043583956b07d6c32e2ffbb4389d7c1a62d3`, base `research/telegram-mini-app`. The branch has not advanced beyond the last documented head.
- Exact-head GitHub Actions reconciliation: Collector #51918155483 SUCCESS; Mini App read-only API #51918155395 SUCCESS; Mini App prototype #51918155338 SUCCESS; static preview #51918155370 SUCCESS; immutable extended-M1 replay #51918155344 SUCCESS. Static publish step is not production publication; no Worker deployment occurred.
- Validation confirms build/tests and deterministic replay, not strategy efficacy. The existing first70/last30 splits are same-history diagnostics, not untouched holdouts. The 360d archive has 51 gaps / 30,666 missing minute intervals and contains LAST_PRICE OHLC only.
- Decision: freeze detector v2 thresholds and all four event families. Do not optimize against the already-inspected 360d archive, suppress candidates by volume, or loosen downstream entry validation. Keep discovery and execution as independent layers.
- Next evidence gate: collect a genuinely new forward period with timestamped GOLD trades, bookTicker and depth, preserve raw event/receipt times and gap/reconnect diagnostics, then evaluate frozen detector/ranking candidates on non-overlapping chronological windows. Report recall of independently defined large moves, lead-time distribution, candidate burden/hour, family attribution, MFE/MAE and quote/depth coverage separately. No predictive/profit claim until a point-in-time executable-side replay with costs is possible.
- No production/Worker/D1/Pages deployment, Telegram messages/subscription changes, Paper Engine activation, Strategy A change, secrets change or real orders.


## 2026-12-26 — Forward multi-session market-data capture protocol
- Reviewed the three immutable 30-minute GOLD trade-flow tapes: 27,555 unique trades, 9,900 bookTicker snapshots, 2,503 sampled depth snapshots, 90 M1 candles. Observed full price ranges were only ~0.99 bps, ~3.59 bps and ~0.0274 bps; no forward 1m/5m MFE reached 5 bps. These windows validate transport/parsing but cannot test major-move discovery or 10bps/5m recall.
- Added `miniapp/gold-collector/FORWARD_MARKET_DATA_CAPTURE_PROTOCOL_2026-12-26.md`. It freezes a 10-session / 5-day forward sample, pre-registered UTC windows across open hours, past-only activity strata, full retention of quiet windows, frozen detector v2, non-overlapping 5m outcomes, and a final chronological holdout of at least 3 sessions.
- Minimum screening sample: 30 non-overlapping 10bps/5m episodes overall and at least 10 per direction; otherwise continue collecting and make no recall-readiness claim. Trade-flow may annotate/rank but cannot suppress price-only candidates. Executable edge remains NOT MEASURABLE without Ask/Bid, costs and fills.
- Existing 30m probe is push-triggered and not a persistent collector. Current checkpoint is Saturday 2026-12-26; no arbitrary capture was launched during a likely closed-market period. Confirm current exchange schedule before next run.
- Documentation only. No detector/entry thresholds, runtime, D1, Worker, Pages, Telegram, Paper Engine, Strategy A, secrets or real orders changed; PR #342 remains Draft/unmerged.


## 2026-12-26 — PR #342 merged and post-merge validation
- User explicitly approved merge. PR #342 was marked Ready for review (required because GitHub refuses merging Draft PRs), then squash-merged into `research/telegram-mini-app`. Merge commit: `20e9feef348566c5bb791a0fdb8345bee5e145e6`; prior head: `887964f7ed5d86dd1f88590efca6bd36f779c3d0`. PR is CLOSED/MERGED; base branch points to merge SHA.
- Exact merge-head checks: Mini App prototype validation #51925456462 SUCCESS; GOLD shadow Collector validation #51925456430 SUCCESS; static read-only preview build #51925456369 SUCCESS. Static preview publish job was SKIPPED. Manual Mini App publish workflow #51925456458 SKIPPED. Separate Collector deployment workflow #51925456365 SKIPPED. No Worker deployment, Pages production publication, D1 mutation or migration.
- The preview artifact #17902634859 was built and uploaded, but not published. It is not the production Mini App.
- Research evidence reviewed: full-year M1 v2 detector emitted 109,751 events; 109,690 had five complete forward candles. In pooled five-minute LAST_PRICE excursions, MFE >=10bps occurred in 17.2% FBR, 19.1% range breakout, 12.5% impulse and 10.0% compression candidates; MAE >=5bps occurred in 40.0%, 41.8%, 26.9% and 25.8%, respectively. Overlapping candidates are not independent trades. No Ask/Bid execution reconstruction, fills or net PnL are available.
- Volume context is family-dependent and weakened in the final 30% of the same history; it must remain descriptive/ranking context, not a hard discovery filter. Feature interaction audit did not establish robust combined value. Compression stays WATCH-only.
- Post-merge branch still contains the four-family research detector, replay/coverage tools and forward capture protocol. The protocol requires >=10 distinct sessions / >=5 days and sufficient non-overlapping 10bps/5m episodes before recall claims; current three short tapes are too quiet to assess major moves.
- Next: use the frozen detector on genuinely new, pre-registered forward GOLD sessions, preserving trade/bookTicker/depth event and receive timestamps, gaps and reconnects. Report independent large-move recall and lead time separately from candidate burden and entry rejection reasons. Do not tune against the inspected year. Only after evidence should we propose a read-only UI panel for discovery candidates; do not connect candidates to Telegram trade instructions or relax the entry gate.
- Safety: Strategy A frozen; real orders disabled; Paper Engine disabled. No production Pages publish, Worker deployment, D1 migration/write, Telegram message/subscription change, secrets change, FadeHost/main modification or real trade execution.


## 2026-12-26 — forward-capture trigger investigation
- Checked BingX's official instrument guidance: GOLD(XAU) perpetuals are designated 24/7, but BingX warns of temporary suspensions due to unstable external data sources and holidays; the live trading page remains authoritative. Sources: BingX TradFi FAQ (updated 2026-04-01) and 24/7 announcement (2026-03-27).
- Inspected the existing 30-minute trade-flow capture workflow. It is read-only/artifact-only, but is triggered only by a push to the isolated research branch when selected paths change; it has no workflow_dispatch or schedule trigger.
- A workflow-file update was pushed to test whether a new capture would start. No Actions run appeared for that commit. The workflow file was restored byte-for-byte to its previous content. No capture is claimed to have started and no market data was collected in this step.
- Current limitation: the connected GitHub integration exposes workflow-run inspection and rerun, but not workflow_dispatch. GitHub App/API-created commits did not launch the push workflow in this test. Do not keep changing watched files to try to force a capture; do not add a schedule to the default/production branch. A safe next implementation is a dedicated manually dispatchable, artifact-only capture workflow on an approved research branch, with a supported trigger mechanism; alternatively user-triggered Actions UI is required. A true multi-session recorder needs an explicit approved trigger/scheduler, bounded artifacts and no Worker/D1/Pages deployment.
- Market context: official BingX material says GOLD perpetual supports 24/7 trading, subject to temporary suspensions. This means Saturday is not automatically an invalid session, but stream availability must be confirmed from actual subscription acknowledgements and live data frames. The previous probe's single 30m duration is only one window, not the required >=10 sessions / >=5 days.
- Safety unchanged: no production publication, Worker deploy, D1 mutation, Telegram, Paper Engine, Strategy A, secrets or real orders.

- Workaround found and used: an earlier successful artifact-only 30m capture job (#51846810924, job #160290149184) was rerun through the supported GitHub job-rerun action. Rerun attempt 2 was confirmed QUEUED on 2026-12-26; it is not yet a completed capture. This reuses the immutable original capture workflow/code and does not change any deployment/runtime settings. Check the run and its new artifact after it completes; this is one additional 30m window only, not the required multi-session sample.


## Full-year historical v2 recall reassessment (2026-12-26)
The user correctly challenged the decision to wait for new forward captures: discovery recall can and should be tested on the existing 360-day archive. Inspected and reused immutable history artifact #17868128907 (487,734 M1 LAST_PRICE candles, 359.999 days, 51 gaps / 30,666 missing minute intervals, 50 usable continuous segments) and exact v2 replay #51917444025 (SUCCESS; report artifact #17900013283; family excursion artifact #17900406479).
- v2 emitted 109,751 events / 93,545 unique timestamp+side events (11.51/hour): 38,609 impulse, 37,316 breakout, 26,679 failed-break reversal, 7,147 compression.
- 36,780 merged +10bps/5m directional episodes: 11,242 early (30.57%), 6,176 same-minute ambiguous (16.79%), 1,877 late (5.10%), 17,485 missed (47.54%). LONG early 31.3% / missed 46.2%; SHORT early 29.9% / missed 48.9%.
- Monthly early coverage ranged 23.9% (March 2026) to 43.1% (October); complete months missed at least 37.6%. Earlier seven-day audit (~46% early) was not representative of the year.
- Family five-minute MFE>=10bps: range breakout 19.1%, failed-break reversal 17.2%, impulse 12.5%, compression 10.0%; MAE>=5bps 41.8%, 40.0%, 26.9%, 25.8%. These are overlapping LAST_PRICE excursion diagnostics, not trade win rates. Failed-break reversal exclusive first-family early lead median 3m; breakout/impulse 1–2m; compression 2m (conditional on being detected early).
- Decision: current v2 is NOT a satisfactory high-recall discovery layer; it misses 47.5% of the historical 10bps/5m episodes. Do not promote it to alerts or loosen entry gate. Next build a candidate-independent move census and investigate precursors for missed episodes; use chronological blocks, reserve final block untouched, do not tune on full year. Forward capture remains useful only for live quote/depth realism, not a prerequisite for historical discovery recall.
- Detailed report: miniapp/gold-collector/FULL_YEAR_V2_COVERAGE_REASSESSMENT_2026-12-26.md.


## Missed-move precursor audit (2026-12-26)
An additional past-only context study was run against the same 360d archive. Exact v2 detector event count (109,751) and independently merged episode outcomes (36,780: 11,242 early / 6,176 ambiguous / 1,877 late / 17,485 missed) matched the committed replay artifact exactly. Features were measured at each episode anchor close: signed prior 3/5/15/30m returns, 5-bar vs 20-bar median true-range ratio, current range vs prior 20-bar median, close position in prior 15-bar channel, and current volume vs prior 20-bar median.
- Strong descriptive association: when prior aligned 5m momentum was countertrend <= -3bps, only 25.6% of episodes were detected early and 56.0% were missed (N=20,536). Neutral prior momentum: 37.5% early / 38.1% missed (N=9,601). Already-aligned >= +3bps: 36.5% early / 34.3% missed (N=6,569).
- LONG countertrend early/missed 26.7%/54.3%; SHORT 24.4%/57.7%. Early vs missed anchor prior 5m return medians: LONG -2.70 vs -6.59bps; SHORT +2.07 vs +6.20bps. Volume differences small; recent range ratios near 1.0 in both groups. Do not hard-filter on volume/compression.
- This points to a separate past-only countertrend transition / failed-continuation / exhaustion discovery family as a research hypothesis, not a proven prediction. It must not be a new trade signal or entry rule. Full report: miniapp/gold-collector/MISSED_MOVE_PRECURSOR_AUDIT_2026-12-26.md. Feature table is exploratory local analysis, not yet emitted by committed CI code; event/episode totals were cross-checked exactly against the committed replay artifact.


## Countertrend Transition v1 experiment — final validated run (2026-12-26)
- Added separate research-only files: `research/countertrend-transition-detector.mjs`, `research/replay-countertrend-transition.mjs`, and synthetic regression tests. Frozen v2 code was not modified. The new family is not imported by runtime/Worker/Telegram and has no trading authorization.
- Final exact 360d CI replay #51928013150 SUCCESS on commit `4dc6753a4eca8a5563edcf369cc6b925bb6642e0`; source artifact checksum verified; synthetic tests passed; output artifact #17904366310.
- 36,780 directional +10bps/5m episodes. v2 early 30.57%; true misses 17,485 (47.54%). New v1 produced 43,039 raw events (5.29/hour). Strict rescues (no v2 event anywhere in window plus v1 before crossing) 7,023 (19.10% of all episodes). v1 fired early in 9,124 episodes where v2 was not early, but 2,101 of those were v2 ambiguous/late, not strict misses. Combined early coverage 20,366/36,780 =55.37%. Remaining true misses after strict rescue 10,462/36,780 =28.44%. Combined non-early 44.63% includes ambiguous/late and must not be called true misses.
- Chronological 60/20/final20 check: combined early coverage first 60% LONG/SHORT 53.42/51.29%, middle 20% 62.90/63.15%, final 20% 58.37/61.55%. Final block: 7,080 episodes, 1,354 strict rescues (19.12%), 1,625 remaining true misses (22.95%), 5.52 raw add-on events/hour. IMPORTANT: this is not a blind holdout because the entire year was already examined in the prior precursor-distribution audit before the prototype was specified. It is chronological stability evidence only.
- Candidate quality: 32,835 first-per-five-minute same-side clusters. Cluster-first MFE>=10bps 7,574/32,835=23.07%; MAE>=5bps 16,207/32,835=49.38%. Median MFE ~5bps and median MAE ~4.9–5bps. Not trade-entry quality; requires ranking/dedup and forward validation.
- Report: miniapp/gold-collector/COUNTERTREND_TRANSITION_V1_RECALL_AUDIT_2026-12-26.md. Decision: keep v1 separate, do not activate user-facing signals or loosen entry gate. Next research task is candidate ranking/dedup that lowers burden while preserving strict rescue recall, then confirmation on genuinely unseen future sessions.


## Countertrend ranker v1 — implementation and full-history audit queued (2026-12-26)
- Added `research/countertrend-candidate-ranker.mjs`: deterministic 0–100 past-only score from five-bar countertrend drift, candle body fraction, directional close location and range quality; no future bars/episode labels used. Added same-side strongest-score-per-fixed-five-minute-bucket deduplication.
- Added synthetic tests in `test-countertrend-candidate-ranker.mjs`; first CI attempt #51929255449 exposed an incorrect expected short-side score in the test (not detector failure). Corrected the mirrored LONG/SHORT expectation and committed.
- Added `research/analyze-countertrend-ranker.mjs` to measure candidate count/hour and next-five-M1 MFE/MAE for all deduped candidates and top 75/50/25 score cohorts. Optimized its historical lookup with a timestamp index after noticing an avoidable O(events × candles) scan. Ranking remains diagnostic, not entry permission.
- Latest ranker/audit branch head at time of note: `ed66d66956a33b2032192eb1d2c110ebf724a2d1`. Exact immutable 360d replay + ranker audit run #51929423128 was still in progress at note time; do not report ranker metrics until its artifact exists and run concludes SUCCESS.
- Previous exact replay and synthetic tests for transition v1 remain SUCCESS (#51928194294); static Mini App/Worker checks on current PR have passed in prior run(s). No production Pages publish, Worker deployment, D1 mutation, Telegram change, Paper Engine activation, Strategy A change, secrets change or real orders.
- Next: retrieve run #51929423128, inspect `gold-countertrend-ranker-audit` artifact; compare top-score cohorts' candidate/hour, MFE10 and MAE5 against all candidates. If score ranking fails to improve quality at a tolerable recall cost, discard/revise it. Do not merge PR #343 without explicit user approval.


### Follow-up correction / current replay status
- Full-year ranking audit #51929423128 exposed a timestamp-field mismatch in segment construction; corrected it to use normalized `open_time`. Added synthetic test for the full audit, including nonempty candidate generation and all four score cohorts.
- Latest PR validation replay run #51929606321 is currently in progress on PR head `bd734e6838e5a357cb7441b69433d32ddb322b0f`. It must finish SUCCESS and upload `gold-countertrend-ranker-audit` before any ranker cohort metrics are accepted. Earlier failures were code/test issues and did not invalidate the already-successful transition-v1 replay.


## 2026-12-26 — Countertrend ranker audit correction and next gate
- Corrected the ranker analyzer's `{candles,index}` lookup destructuring; added fail-closed checks for invalid/empty forward windows and synthetic regression assertions for non-empty MFE/MAE results. The earlier artifact #17904249417 reported zero excursions due to this code bug and is invalid.
- Exact full-history replay #51936129372 SUCCESS at code head `37e1cbe2f02a5cc1ef727d6dfe044a205377106e`; corrected artifact #17907456607. Source: 487,734 M1 LAST_PRICE candles, 50 usable segments, 8,128.83 observed hours, 51 gaps / 30,666 missing intervals.
- 43,039 raw add-on events (5.29/hour), 38,198 same-side five-minute deduplicated candidates (4.70/hour); 38,174 complete forward windows. ALL: MFE10 23.50%, MAE5 50.51%. TOP75: 3.52/hour, MFE10 24.78%, MAE5 51.37%. TOP50: 2.35/hour, MFE10 26.03%, MAE5 51.72%. TOP25: 1.17/hour, MFE10 30.60%, MAE5 55.95%. Top quartile cuts burden ~75% and increases MFE10 by 7.10pp, but worsens MAE5 by 5.44pp.
- This is not sufficient to deploy a score filter. The audit has not measured retention of the 7,023 strict v1 rescue episodes by score cohort. Next: implement ALL/TOP75/TOP50/TOP25 strict-rescue retention replay, split LONG/SHORT, with candidates/hour and excursion metrics. If recall is materially lost, preserve candidates and use rank only for ordering/annotation.
- Exact-head checks all SUCCESS: replay #51936129372; Mini App browser #51936129414; read-only API #51936129311; Collector #51936129296; static preview build #51936129322 (production publication not performed).
- PR #343 remains Draft/open and must not be merged without explicit user approval. No Worker deployment, D1 mutation/migration, Pages production publish, Telegram, Paper Engine, Strategy A, secrets, FadeHost/main or real-order changes.
- Detailed record: `chat_history/2026-12-26-countertrend-ranker-audit-fix.md`.


## 2026-12-26 — Countertrend ranker strict-rescue retention gate
- Added `research/analyze-countertrend-ranker-recall.mjs` and regression test. It measures strict pre-crossing rescue retention for ALL/TOP75/TOP50/TOP25 score cohorts, pooled and LONG/SHORT, using frozen v2 + countertrend v1 and chronological non-overlapping episode logic. Sorted cursors keep the full-year replay bounded.
- Exact immutable-history replay #51936709228 SUCCESS on head `e0ec259aa9dbb3a8bb925c9fc2372808d3edd4ea`; artifact #17907542043, SHA-256 `b30ee9008bccf5f460620e6d80a26a48cc13479ff6d084fca283fa8a99b611a3`.
- Deduped baseline: 38,198 candidates / 4.70 per observed hour, 6,742 strict rescues. TOP75: 3.52/hour, retains 80.85% rescues (LONG 81.15%, SHORT 80.57%). TOP50: 2.35/hour, retains 58.16% (56.95% / 59.30%). TOP25: 1.18/hour, retains 34.69% (34.46% / 34.91%). Combined early coverage: 54.40% ALL, 49.63% TOP75, 44.06% TOP50, 38.31% TOP25.
- Decision: ranker is NOT safe as a suppressing filter. It may order or annotate candidates, but preserve all broad-discovery events. TOP25 removes 75% of candidates but also loses 65.31% of strict rescues; TOP75 still loses ~19.15%.
- Exact current-head CI all SUCCESS: replay #51936709228, Mini App #51936709229, API #51936709244, Collector #51936709270, static build #51936709218 (publish skipped). PR #343 remains Draft/open and unmerged. No production/Worker/D1/Pages/Telegram/Paper Engine/Strategy A/secrets/real-order changes.
- Detailed record: `chat_history/2026-12-26-countertrend-ranker-audit-fix.md`.
- Next: keep score as ordering metadata only; research a recall-preserving event-level ranking/aggregation approach without dropping low-score candidate families, then validate on a genuinely unseen forward multi-session tape. Do not tune against the inspected 360d archive or promote to entry permission.


## 2026-12-26 — Non-suppressing opportunity-event aggregation
- Added `research/analyze-opportunity-event-clusters.mjs` + regression test. It groups same-side v2 + countertrend v1 events into max-five-minute clusters, but retains every raw event member and measures episode coverage independently from raw events. No detector/entry filter or suppression is introduced.
- Full-history immutable replay #51938345106 SUCCESS on head `19d236247a9aa972c49d339ec29dea8cc70fd191`; artifact #17908278320, SHA-256 `adae8c9fd1de526fb0cdf8296284107d8d3514fef77b5d72d4a09196009231c9`. True 50 continuous segments preserved; do not use interim month-split artifact.
- 152,790 raw events / 18.80 per observed hour compress to 77,371 clusters / 9.52 per hour (49.36% fewer rows) while exact raw-vs-cluster coverage equality holds LONG and SHORT. LONG 77,757 -> 39,070 clusters (4.81/h); SHORT 75,033 -> 38,301 (4.71/h). 16,892 LONG and 16,230 SHORT clusters are multi-family.
- Combined early discovery coverage remains 55.75% LONG / 55.00% SHORT. Strict countertrend rescues 3,416 LONG / 3,607 SHORT; remaining true misses 5,081 / 5,381. Baseline v2 early 5,749 / 5,493. This is aggregation, not improved detector efficacy.
- Decision: use clusters only as expandable UI grouping, retaining all underlying events, family tags, side separation and timestamps. Do not suppress low-score candidates or families; no trade alerts/entry permission. 9.52 clusters/hour remains substantial; future UI needs compact rows + drill-down.
- Exact-head CI all SUCCESS: replay #51938345106, Collector #51938345105, API #51938345209, browser #51938345178, static build #51938345084 (publish skipped). No Worker/D1/Pages/Telegram/Paper Engine/Strategy A/secrets/real-order changes.
- Detailed record: `chat_history/2026-12-26-countertrend-ranker-audit-fix.md`.
- Next: use non-suppressing clusters for event-feed presentation only after a separately reviewed UI proposal; keep discovery candidates separate from execution eligibility. Prioritize forward multi-session tape to validate timing/freshness and a truly unseen period. No strategy efficacy claim from this inspected LAST_PRICE archive.


## 2026-12-26 — Opportunity clustering + forward flow capture check
- Non-suppressing same-side cluster analyzer and tests added. Exact full-history replay #51938345106 SUCCESS (artifact #17908278320, SHA-256 `adae8c9fd1de526fb0cdf8296284107d8d3514fef77b5d72d4a09196009231c9`). 152,790 raw v2+countertrend events -> 77,371 max-five-minute clusters (49.36% fewer rows) with exact raw-event coverage preserved. LONG/SHORT remain distinct; no candidates are discarded. Combined early coverage remains 55.75% LONG / 55.00% SHORT; strict rescues 3,416 / 3,607; true remaining misses 5,081 / 5,381.
- Decision: clusters may support an expandable research-discovery UI only. This is display aggregation, not a strategy improvement. Do not send as trade instructions or use as entry permission.
- Additional public read-only 30m GOLD tape: existing capture run #51846810924 attempt 2 SUCCESS; artifact #17906360572, SHA-256 `b2ce93c847750d035dd6fc8a4001f24ba76b2f48ad6371758fb496064e7fb591`. 9,214 trades, 3,403 bookTicker, 839 sampled depth, 30 finalized M1 bars, 81 overlapping anchors. Price range ~3.59bps; max next-five-minute MFE 3.566bps LONG / 0.0549bps SHORT; no 5bps episode. 22 non-monotonic active kline updates rejected. Still a quiet sample, not the >=10-session/5-day forward evidence gate.
- Latest docs-head #8c0ba9a1638614cd6d9f96cd7401aa379a484c7a checks all SUCCESS: Collector #51938627565, replay #51938627553, Mini App browser #51938627543, API #51938627528, static build #51938627551 (publish skipped). PR #343 remains Draft/open/unmerged.
- No Worker/D1/Pages production/Telegram/Paper Engine/Strategy A/secrets/FadeHost/main/real-order changes.
- Detailed session: `chat_history/2026-12-26-opportunity-clustering-and-flow-capture.md`; capture protocol update: `miniapp/gold-collector/FORWARD_MARKET_DATA_CAPTURE_PROTOCOL_2026-12-26.md`.
- Next: continue collecting pre-registered quiet and active sessions through the existing read-only capture path; no fixed 30m sample can pass the forward gate alone. Research candidate-independent missed-move precursors only on the already-inspected archive for hypotheses, then freeze before a truly unseen multi-session evaluation. Keep clusters as non-suppressing display metadata.

- Final docs-head reconciliation: `321752effb7d8bafdd2c756907ff38d71655a9da`; replay #51939053202, Collector #51939053172, API #51939053196, Mini App browser #51939053188, static preview build #51939053183 all SUCCESS; static publish SKIPPED. PR #343 remains Draft/open/unmerged.

- Final post-session docs head `c8154fe917f0d5292fe76be190a35be32b6e802b`: replay #51939274348, Collector #51939274331, API #51939274363, Mini App browser #51939274292, static preview build #51939274386 all SUCCESS; publish SKIPPED. PR #343 remains Draft/open/unmerged.


## 2026-12-26 — GOLD early precursor joint cohort audit
- Full-universe precursor replay #51944293641 SUCCESS on `97065b89d44b937c1b78b82e40dd0cb99d7e4ed2`; total episodes 36,780 (LONG 18,382; SHORT 18,398). Strong descriptive associations: 5m countertrend <= -6 bps strict v1 rescue 29.36% LONG / 32.11% SHORT; directional channel lower quartile combined early coverage 63.15% LONG / 63.19% SHORT.
- Next experiment adds joint cross-tab of direction-aligned 5m return bucket × directional channel position, preserving all episodes and side-specific outcomes. It is an analysis only, not a feature gate or new detector. Exact-head replay/test pending on `ecced4589a522dfc2a68d4b8fdf7189f0f9db33b` (workflow #51944735579 queued at update).
- After joint cohort inspection, decide whether any combined feature family has enough breadth and side symmetry to justify a separately versioned research candidate. Validate on new forward tape; do not tune against the inspected 360d archive or suppress existing discovery events.
- Keep PR #343/#344 Draft; no merge, production deployment, D1 mutation, Telegram, Paper Engine, Worker cron, Strategy A or real trading changes.


## 2026-12-26 — joint precursor cohort audit completed; forward validation gate
- Exact-head full-history replay #51944821956 SUCCESS on `7e25717758446575bea730192938d6332f224a18`; all companion Collector/API/Mini App workflows SUCCESS. Joint artifact #17910672064, SHA-256 `a4387e285dac65e61e77f72262206faf5bd075c1f6b153bf1af08697478f8565`.
- Canonical episode universe reconciled: 36,780 total (LONG 18,382; SHORT 18,398); joint table independently sums to both side totals.
- Countertrend <= -6bps × directional channel lower-quarter intersection: LONG N=5,711, strict v1 rescue 27.89%, combined early 64.65%; SHORT N=5,441, strict rescue 31.04%, combined early 64.95%. These strict rescue rates are below the broader countertrend-only cohorts (29.36% / 32.11%); higher combined early coverage is descriptive, not incremental detector proof.
- Do not implement this intersection as a trigger, filter or rank-based suppression. Keep v2 and v1 frozen; keep all broad discovery events, with LONG/SHORT separate. Ranker remains ordering/annotation only.
- Next: define and freeze one candidate-independent transition hypothesis from past-only data, then evaluate on genuinely unseen forward sessions using public trades + best Bid/Ask + depth, with closed M1 bars, explicit gap/session coverage and pre-registered metrics. Do not tune against the inspected 360d archive. Require enough active and quiet sessions; LAST_PRICE OHLCV cannot validate executable PnL.
- Safety: PR #344 stays Draft; no merge, Worker deploy/cron, D1 mutation, production Pages, Telegram, Paper Engine, Strategy A, secrets, FadeHost/main or real orders.
 

## 2026-12-26 — GOLD forward capture preparation
- Reuse the exact-symbol WebSocket probe rather than the generic multi-symbol collector. Extended it for bounded 0.5–4.5h sessions with larger explicit buffer ceilings and reliable early-close detection.
- Added manual-only 4h default workflow `.github/workflows/gold-forward-microstructure-capture.yml`; it checks all four public channel acknowledgements, full duration, minimum sample counts and buffer headroom, then stores a 30-day artifact. It is not scheduled or auto-triggered.
- Do not claim a forward capture has occurred until the workflow is manually run. Obtain multiple separate sessions across UTC days and market regimes before evaluation. Freeze detector and evaluation rules before examining outcomes.
- Preserve Ask/Bid execution-side convention and separate LONG/SHORT. LAST_PRICE markouts are not executable PnL. No feature gate or candidate suppression.
- PR #344 remains Draft; no production deployment or trading activation.
- Detailed report: `2026-12-26-gold-forward-capture-extension.md`.

- Forward capture workflow #51945613953 started from one-shot marker commit `d9913bebf53b589621896f110595216c1bfa438f`, configured 4 hours. Still running at update; do not analyze until duration/channel/capacity checks pass. No recurring schedule.


## 2026-12-26 — Forward capture workflow correction
- Initial 4h run #51945613953: collector step SUCCESS; final validation FAILURE; artifact upload SKIPPED. No artifact accepted and no tape analysis performed.
- Cause: `inputs.capture_hours` is undefined on push events; capture command had `|| 4`, final validation did not. Fixed final validation default to 4h in `a363491c7d23fe40f654ef7c95ad54f4759c77dd`.
- Retried once via path-gated marker commit `2a093de3680e7522138f97d1d54db6aef73211ee`. Wait for workflow success and verify `DURATION_REACHED`, actual duration, four channel acknowledgements, tape counts and all capacity flags before analysis.
- Keep v2/v1 frozen; no threshold tuning, candidate suppression, entry permission, production deployment or real trading.


## 2026-12-26 — forward GOLD tape recovery and workflow hardening
- First 4h run #51945613953 did collect normally: 75,420 unique trades; 27,577 best Bid/Ask; 6,677 sampled depth; 240 closed M1 candles; zero M1 gaps; no capacity hits. All four channels delivered data frames, but ACK counters were zero.
- The workflow failed after collection because push-event `CAPTURE_HOURS` was empty; the artifact upload was skipped. The raw tape existed only on the ephemeral runner and cannot be recovered from logs. Logs preserve only summary metadata and 921 overlapping-anchor count; do not claim raw flow/markout analysis.
- Retry #2 #51978371174 started 2026-12-26 16:53:08Z and uses the prior ACK-required validation; check its terminal result and artifact list. Do not infer success from the collector step alone.
- Hardened subsequent workflow runs to require actual data frames on all four channels, keep ACK count diagnostic, and upload tape after any successful capture even if a validation step fails.
- To avoid another four-hour wait for already-supported work, continue analysis using the three prior complete 30m tapes (27,555 trades; 9,900 bookTicker; 2,503 depth; 90 M1 candles; 243 overlapping anchors), the ~40h sample and immutable 360d M1 archive. New forward sessions remain needed only for genuinely unseen microstructure validation.
- Frozen v2/v1, LONG/SHORT separation and non-suppressing discovery remain unchanged. No entry permission, Paper Engine, Worker/cron, D1, production Pages, Telegram, FadeHost/main, Strategy A/B or real trading changes.


## 2026-12-26 — five recovered public microstructure sessions analysed
- Downloaded and audited five complete 30m artifacts (46,123 trades; 16,762 Bid/Ask; 4,185 sampled depth; 150 M1 candles; 405 overlapping 15s flow anchors).
- The tapes are mostly quiet: session full M1 high-low range 0.027–3.592 bps; one-tick quoted spread ~0.0274 bps median/p95. Depth quantity units still require contract-spec verification before estimating 10 USDT executable capacity.
- Aggressor imbalance vs next-5m LAST_PRICE excursions was non-monotonic across cohorts and horizons. No stable predictive rule, no hard filter, no candidate suppression, no trade-entry permission. Keep v2/v1 frozen and LONG/SHORT separate.
- Five 30m sessions support collector/quiet-regime diagnostics only; not a broad active-regime or executable PnL validation.
- Detailed report: `chat_history/2026-12-26-gold-five-session-microstructure-audit.md`.
- Next: check retry #51978371174 and its artifact. If saved, add it as a separate session, then continue research with frozen definitions; schedule additional bounded sessions only when needed to cover distinct market regimes. Do not wait idly for capture to analyse already available history.
