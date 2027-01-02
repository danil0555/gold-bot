# 2027-01-02 — чат №53: завершение BingX capture и GOLD CVD integration

## Восстановление контекста
- Прочитан сохранённый подробный отчёт Chat №52: `chat_history/2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md`, а также текущее состояние PR #355 и интеграционной ветки.
- Chat №52 оставил read-only capture #53207653597 выполняющимся; это состояние устарело. Run завершился SUCCESS, поэтому ниже записан фактический результат.
- Важная граница: пользователь просит быстрее собирать функциональность в рабочий код, но это не разрешение на production publish, Worker deployment, PR merge, D1 mutation, Telegram/FadeHost changes, strategy/risk changes или реальные ордера.

## BingX capture — завершён и проверен
- Run #53207653597, workflow `Read-only BingX microstructure capture`, run #15, event `workflow_dispatch`.
- Branch `research/fix-microstructure-capture-main-20270101`, exact SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`.
- Job #164768987893 SUCCESS. Все 11 основных steps завершились успешно: checkout, setup, settings validation, BingX public contract metadata preflight, capture, event-study, raw DB upload, report upload.
- GOLD contract metadata and tradingSchedule preflight passed earlier in this run; GOLD schedule reported `marketStatus=open` at preflight time. Это не постоянное расписание и не историческое подтверждение.

### Artifacts and integrity
- Raw DB artifact #18438244655, name `bingx-microstructure-capture`, 226,544 bytes; archive SHA-256 `7726686a89e282abf920f55a97fad17b3ca230181cdd1409b2076b42d55e1075`.
- Event-study artifact #18438753435, name `bingx-microstructure-event-study`, 1,413 bytes; archive SHA-256 `65b0ddfc13a105db4db4c752f194fb516eb55c2c63bd19cb42e0145d43c5def3`.
- Both ZIPs downloaded and SHA-256 matched GitHub artifact digests.
- SQLite `PRAGMA integrity_check` = `ok`.
- DB contains 18 collector events, 1,920 derivatives snapshots, 976 minute candles, 960 minute-feature rows.
- Candle coverage per symbol: 244 closed M1 rows, 2027-01-01 22:08 UTC through 2027-01-02 02:11 UTC, zero missing minutes.
- Minute features per symbol: 240 rows, 2027-01-01 22:13 UTC through 2027-01-02 02:12 UTC.
- Derivatives per symbol: 480 snapshots, 2027-01-01 22:13:50 UTC through 2027-01-02 02:13:20 UTC.
- Trade totals from minute features: BTC 117,612; ETH 82,455; GOLD 75,196; SOL 23,604. This is roughly 299k aggregated trade prints across four symbols.
- Average depth samples/minute: BTC 298.93, ETH 298.93, GOLD 119.57, SOL 119.57. Coverage cadence differs materially; don't assume equal sampling when comparing depth metrics.
- One WebSocket connection epoch, no reconnects. REST kline reconciliation reported 960 requests, 4,800 rows saved, zero REST kline errors. Kline WS diagnostics accepted all messages; no timestamp alignment rejections.

### Event-study interpretation
- The report pools four symbols together: 956 joined rows; event outcomes are not split by symbol.
- Only 2 independent 24-hour time clusters; clustered SE unavailable and each event family marked `insufficient_independent_clusters`.
- 5m event results (gross mean / net mean after fixed 12 bps scenario / positive-net fraction):
  - sell-absorption LONG: +1.427 / -10.573 bps / 11.63%; 43 observations; PF 0.1926.
  - buy-absorption SHORT: +1.375 / -10.625 bps / 15.69%; 51 observations; PF 0.2202.
  - bid-support LONG: -3.860 / -15.860 bps / 13.33%; 30 observations; PF 0.0711.
  - OI-expansion/sell-pressure SHORT: +3.934 / -8.066 bps / 27.27%; 11 observations; PF 0.3261.
- The 12 bps deduction is a fixed sensitivity scenario, not measured fees, spread, slippage or fills. Minute-aggregated depth cannot reconstruct executable entry/exit prices.
- No event family has enough independent clusters or positive scenario-adjusted results. Do not treat this as proof of edge, trade win rate or real PnL. Do not connect any event detector to Strategy A/B or live forecasts.

### Data-quality caveats
- GOLD open-interest value was exactly constant at 2,320,098.55 across all 480 snapshots. Treat GOLD OI as unusable for this capture until the endpoint/contract semantics and snapshot behavior are independently checked.
- The SQLite field is named `open_interest_base`, but BingX public open-interest endpoint supplies quote-currency notional (USDT/USDC); the name/unit is wrong. Relative changes are scale invariant, but do not display this as base quantity.
- Collector aggregates trade quote turnover as price × quantity. For GOLD this is not independently verified as USDT notional. Keep it separate from the new UI CVD route, which requires explicit BingX `quoteQty`.
- Depth uses top-N levels by count, not fixed mid-distance bands (5/10/20 bps). Partial `depth20@500ms` and minute averages do not reconstruct sequence-consistent full book, queue positions, spoofing intent or market impact.
- A four-hour sample is a short microstructure case study, not multiple market regimes or a persistent edge validation.

## Mini App — GOLD rolling CVD route implemented
- Prior exact integration head was `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`. The branch head is now `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`.
- Changed exactly three files:
  1. `miniapp/worker/src/index.js`: added fixed-symbol `GET /api/v1/gold/trades?limit=100`, using the BingX public recent-trades endpoint; no user-supplied symbol and generic crypto allowlist unchanged.
  2. `miniapp/worker/test.mjs`: tests GOLD symbol pinning, limit validation, aggressor-side mapping, explicit quoteQty, cache, generic-route isolation and fail-closed behavior if quoteQty is absent.
  3. `miniapp/gold/gold.js`: GOLD now loads the dedicated route and displays rolling CVD from the last 100 trades. The UI continues to show stale/empty tape as unavailable.
- Critical safety detail: GOLD route accepts only positive explicit `quoteQty`; it does not fall back to `price * qty` because commodity contract quantity semantics must not be assumed. `isBuyerMaker=true` → seller taker; false → buyer taker.
- No strategy, forecast, entry-check, risk, paper engine, orders or other Worker behavior changed. New CVD is descriptive only, not a LONG/SHORT signal.

### Exact-head CI
- Mini App Worker safety #53297804804 — SUCCESS on exact SHA `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`; Worker syntax/behavior and new GOLD route tests passed.
- GOLD Collector integration validation #53297804866 — SUCCESS on exact SHA; collector integration, auth/outbox, schema/default-off and Wrangler dry-run checks passed.
- Mini App clean integration validation #53297805016 — IN_PROGRESS at last check; browser dependency installation active; frontend/browser tests not yet complete. Do not claim full Mini App suite success until terminal status and job steps are verified.
- GOLD Collector external dependency smoke #53297804826 — FAILURE on exact SHA. Existing live Collector dependency check remains failed; no deploy was attempted.
- Earlier exact-head Mini App suite #53213324845 on prior head `4e8b0479303598c258a84d5fb7ecff7c5f405cb8` was SUCCESS, including Chromium, mobile WebKit, GOLD Chromium/WebKit and static artifact validation. This is not a pass on the new CVD head.

## PR / release state
- PR #355: https://github.com/danil0555/gold-bot/pull/355
- Draft=true, open, merged=false. Latest head `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`; base SHA remains old `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; current main is `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Compare main...head: 314 ahead, 1 behind, status diverged; PR is not mergeable until branch/base reconciliation. No PR merge performed.
- PR description updated with GOLD CVD route, exact commit and validation evidence.
- Production Pages, public Worker deployment, Collector Worker, D1, Telegram, FadeHost, secrets and exchange state unchanged. No credentials/API key created. No deployment, migration, production publication or order.

## Next action
- Finish and verify Mini App clean integration validation #53297805016 on exact SHA `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`. If it passes, next engineering task is branch/base reconciliation for PR #355; do not merge/publish without separate approval.


## Addendum — stale regression assertion and follow-up validation (2027-01-02)
- First exact-head Mini App suite #53297805016 on `febcab12bf394e1e5f4069dd50213e7fecf7e2c0` failed at `miniapp/gold/multi-market.test.mjs:129`: stale assertion still required GOLD trade tape to remain disabled. Syntax and Worker tests passed; the new GOLD Worker route tests were already green in Worker safety #53297804804. Browser steps were skipped after the deterministic GOLD test failure.
- Corrected the stale test to require the dedicated fixed-symbol GOLD route, explicit positive `quoteQty`, and fail-closed behavior; retained generic crypto route assertion. No product logic changed in this follow-up, only the integration contract test.
- Follow-up exact head `767eab45a1401d0b7fb61371504490116202cc3a`; changed only `miniapp/gold/multi-market.test.mjs`, blob SHA `2a4801ca2f984e1e5aa21df3cffe09996f321e3b`.
- New Mini App clean integration run #53298042448 started on exact head; at last poll it was IN_PROGRESS in browser dependency installation, later test/browser steps pending. Do not claim success until final status/steps are checked.
- Previous exact-head statuses remain: Worker safety #53297804804 SUCCESS; Collector integration #53297804866 SUCCESS; external Collector smoke #53297804826 FAILURE.
- Next: verify run #53298042448 and inspect exact failing logs if it fails. If it passes, update PR #355 body and continuity files with terminal result. PR remains Draft/unmerged; production remains untouched.


## Addendum — browser smoke false-positive corrected (2027-01-02)
- The follow-up Mini App run #53298042448 completed FAILURE on exact SHA `767eab45a1401d0b7fb61371504490116202cc3a`. Syntax, Worker deterministic tests and GOLD module deterministic tests all SUCCESS. Chromium smoke failed because its safety filter allowed GET `/api/v1/trades` but did not yet allow the new read-only GET `/api/v1/gold/trades`; it incorrectly labelled the public market-data read as an order/trade/position request. WebKit and later browser steps were skipped.
- Corrected only `miniapp/browser-smoke.mjs`: allow GET for both generic public trades and dedicated GOLD trades; order/position paths remain blocked. Blob SHA `a4909820ca9f783ff37fd5db72045dc3f2770f22`.
- New exact head `b9e4536198b47b6e8d214f00d989cceccf468639`. Mini App clean integration run #53298370809 is IN_PROGRESS; at last poll it was installing browser test dependencies. No final result yet.
- PR #355 remains Draft/open/unmerged and non-mergeable. Compare against current main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c` reports 316 commits ahead / 1 behind / diverged. Do not force-rebase or merge until branch history is reviewed and reconciled safely.
- Next: verify all steps and terminal status of #53298370809 on exact head; if green, separately plan branch reconciliation. No production/deployment or live trading changes.
