## 2027-01-02 — чат №53 follow-up: GOLD CVD test correction

- Capture #53207653597 is complete SUCCESS. Artifacts #18438244655 and #18438753435 SHA-256 verified; SQLite integrity OK. Four-hour sample, 2 independent 24h clusters; pooled four-symbol event study does not validate any strategy edge. GOLD OI constant in this sample; `open_interest_base` is quote notional, not base quantity.
- GOLD CVD route and UI added in commit `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`; Worker safety #53297804804 and Collector validation #53297804866 SUCCESS. External Collector smoke #53297804826 FAILURE.
- Mini App suite #53297805016 failed because an old assertion in `miniapp/gold/multi-market.test.mjs` still prohibited GOLD tape. Fixed the test only in commit `767eab45a1401d0b7fb61371504490116202cc3a`, requiring dedicated GOLD route and explicit quoteQty fail-closed behavior. Follow-up Mini App suite #53298042448 is IN_PROGRESS at browser dependency installation; no browser test success yet.
- PR #355 Draft/open/unmerged; latest head `767eab45a1401d0b7fb61371504490116202cc3a`; main remains one commit ahead of branch ancestry, PR non-mergeable. No merge/deploy/publish, D1, Telegram, FadeHost, secrets, strategy/risk or order changes.
- Next: check exact-head Mini App run #53298042448 through terminal result and all job steps; then update PR body/continuity with final status.

## 2027-01-02 — чат №53: latest GOLD Mini App continuation

- Read Chat #52 saved report and rechecked repository/PR state. The earlier capture status was stale: BingX read-only run #53207653597 completed SUCCESS on SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`.
- Artifacts: raw DB #18438244655 SHA-256 `7726686a89e282abf920f55a97fad17b3ca230181cdd1409b2076b42d55e1075`; event report #18438753435 SHA-256 `65b0ddfc13a105db4db4c752f194fb516eb55c2c63bd19cb42e0145d43c5def3`. SQLite integrity OK. Four-hour data, 244 candles/symbol, 240 minute features/symbol, ~299k aggregated trades, 480 OI snapshots/symbol. Event study pools four symbols and has only 2 independent 24h clusters; no inference/edge. GOLD OI stayed constant across 480 snapshots; field `open_interest_base` is actually quote-notional. Depth cadence differs BTC/ETH (~299 samples/min) vs GOLD/SOL (~120/min). Do not use pooled results as GOLD-specific validation.
- Added fixed GOLD route `GET /api/v1/gold/trades?limit=100` and rolling CVD UI. Exact head `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`; files: `miniapp/worker/src/index.js`, `miniapp/worker/test.mjs`, `miniapp/gold/gold.js`. GOLD route requires explicit positive BingX `quoteQty`; no price×qty fallback. `isBuyerMaker=true` maps to SELL taker, false to BUY taker. Generic crypto allowlist unchanged. CVD is descriptive only and does not affect forecasts/strategy/orders.
- Exact-head CI: Worker safety #53297804804 SUCCESS; Collector integration #53297804866 SUCCESS; Mini App browser suite #53297805016 IN_PROGRESS at latest poll; external Collector smoke #53297804826 FAILURE. Earlier Mini App run #53213324845 passed on prior head only.
- PR #355 remains Draft/open/unmerged. Latest head `febcab12bf394e1e5f4069dd50213e7fecf7e2c0`; base old `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`; compare 314 ahead/1 behind, diverged/non-mergeable. PR body updated. No merge/deploy/publish, D1/Telegram/FadeHost/secrets/strategy/risk/order changes.
- Next: verify terminal result and all steps of Mini App clean integration validation #53297805016 on exact SHA; then reconcile PR branch with current main without merging/publishing. User has not authorized production publication or PR merge.

## 2026-12-23 — GOLD shadow collector deployment continuation (latest)

- User explicitly authorized proceeding with the isolated GOLD shadow collector deployment and all permissions requested for that work. This authorization covers only public market-data collection into the separate research D1 and deployment of the dedicated Worker; it does not cover real orders, private BingX account access, main bot/Strategy A/B/risk changes, FadeHost, production DB, or Pages publication.
- Verified repository main head: `4c580b6aed1fd318dfea48c08c49346bddb591e9`; isolated collector branch head: `df44ba815d14984bdcd532104fb1aea929e94819`.
- Worker `gold-scalper-shadow-collector`, D1 `gold-scalper-research` (UUID `8f2c116c-6342-4e90-b34f-70d162207d00`), binding `GOLD_RESEARCH_DB`, symbol `NCCOGOLD2USD-USDT`, 1-minute Cron.
- Exact collector validation Action #51327814930 passed. Guarded deploy Action #51328836011 failed at D1 direct-read preflight with Cloudflare error 10000; migration/deploy/health steps were skipped. No D1 migration or Worker deployment is confirmed.
- Alternate route under preparation: Cloudflare Workers Builds GitHub integration for existing Worker; set repository `danil0555/gold-bot`, production branch `feature/gold-scalper-module`, root directory `miniapp/gold-collector`, deploy command `npx wrangler deploy`, path filter scoped to `miniapp/gold-collector/**`. Cloudflare docs say Wrangler config is source of truth for runtime D1 binding and Cron. Auto-generated Builds token does not include D1 permission; use D1 Console for migration bookkeeping, and if deploy itself fails on D1 binding authorization, diagnose exact permission before changing credentials.
- D1 migrations must be applied in order and recorded in Wrangler-compatible `d1_migrations` table. Preflight schema/journal first; never manually mark migrations applied before SQL succeeds.
- Next: guide user to open the exact D1 dashboard URL, inspect Console and existing schema, then apply/verify migrations. Only after schema is confirmed should Worker GitHub Builds be connected and deployed. Verify /health and first D1 collection rows; no claim of live collection before evidence.
- Session detail: `chat_history/2026-12-23-gold-shadow-collector-deployment.md`; operational checklist: `planned_tasks/gold-shadow-collector-deployment.md`.

## 2026-12-22 — protected signal API and performance research (latest)

- Subsequent CI hardening merges: PR #253 `e3558f74...`, PR #255 `db92e2ea...`, PR #256 `b406eae9...`. All third-party Actions are now pinned to full commit SHAs; checkout credentials are not persisted; actions upgraded to Node 24-compatible releases where supported; read-only workflow permissions and concurrency guards tightened. PR #255 full Python/API/paper CI passed; PR #256 full Python validation passed. Latest actionlint passes. `zizmor` no longer reports unpinned action references or persisted checkout credentials; it still exits non-zero on six warnings for Gemini/Cloudflare repository secrets outside GitHub Environments. Moving those secrets needs environment-scoped settings and is intentionally not automated.
- Merge status: PR #252 was approved for merge and squash-merged to `main` as `5e8d53c82d8e26a339cc4caff2b7b8edad578c79`; exact PR-head tree passed full Python validation plus dedicated protected-API and paper-portfolio workflows. API listener is explicitly opt-in (`ENABLE_SIGNAL_API=false` by default); no API enablement, FadeHost setting, production DB write/migration, outcome writer, strategy/risk change or intentional deployment/restart was performed. Paper portfolio now withholds headline return/equity/drawdown whenever unmodelled gap/liquidation outcomes are excluded.
- Final safety review follow-up: `ENABLE_SIGNAL_API` now defaults to `false` in `main.py`, so merging the API does not bind a public listener until the host is explicitly configured. Paper portfolio now sets `INCOMPLETE_UNMODELLED_OUTCOMES` and nulls headline return/final equity/drawdown whenever a gap-through-stop or unmodelled-liquidation trade is excluded; regression tests assert this fail-closed behavior. Latest branch head `acefcf8bd76481f7ca3958ca667a50c77f58f131`; full Python CI still running, API-specific and paper-portfolio workflows have passed.
- Draft PR #252: https://github.com/danil0555/gold-bot/pull/252, branch `research/signal-api-readonly-2026-12-22`. Research only; do not merge/deploy without separate approval.
- Read-only Mini App API validates Telegram initData HMAC/freshness, scopes reads through telegram_outbox, opens SQLite read-only, and only exposes rows with outbox `status='sent'` plus non-null `sent_at`. API returns `delivered_at`; legacy `signals.result` is suppressed as `NOT_TRACKED`.
- Research outcome resolver `scripts/paper_signal_outcomes.py`: market entries only; starts at next complete 1m candle after Telegram delivery; respects expiry and 0.5R drift; handles TP/SL, stop gaps, same-candle ambiguity, data gaps, duplicate candles and right-censoring. Portfolio-ready net results require sourced fees, spread, slippage and funding; signal-time estimates alone do not qualify.
- Research portfolio simulator `scripts/paper_portfolio.py`: compounds on realized equity; default 100 USDT / 1% risk / 5x cap; margin reservation; one position per symbol; concurrency and aggregate-risk caps; excludes unmodelled gap/liquidation outcomes; if no verified trades, PnL/return/drawdown are null rather than 0%.
- Dedicated paper workflow passed 30 deterministic tests; dedicated protected API workflow passed 3 tests. Full Python validation passed on code head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1`; a docs-only follow-up is pending CI.
- Source audit: production `signals.result` has no verified TP/SL writer; `signal_events` records creation/expiry only. Historical performance percentages cannot be reconstructed reliably. Existing research-only Decision Ledger v2 tools on `research/market-walkforward-regimes` should be reused, not duplicated.
- Four-hour public market pilot: run `51013211483`, branch `research/book-ticker-pilot-4h`, head at capture `c0322a91bde80582a6288437addc5108ae61c9dc`, artifact `17547713031`. Capture completed; SQLite integrity `ok`; quality status `LIMITED`. BookTicker coverage: BTC 100%, ETH 99.99%, SOL 63.45% (max interval 6s); REST 1m candles 243 closed valid per symbol; minute features 240 per symbol; 80 derivatives snapshots per symbol; depth samples 71,931 BTC / 71,923 ETH / 28,775 SOL; zero persisted WS candles. 34 REST rate limits recovered to full candle coverage. REST-only exploratory event study had 717 rows and only one independent 24h cluster; all mean net bps negative at 12 bps assumed costs, but inference insufficient and this is not Strategy B or signal PnL. A T-only WS candle persistence bug was fixed on `research/book-ticker-pilot-4h` (commit `421edddb608812d2e84e7a2b3dd147d59364921d`); current artifact predates fix. Audit summary: `research-output/book_ticker_pilot_4h_quality_report.json`. No profitability conclusions from this pilot.
- No production DB writes, schema migrations, strategy/risk changes, real trading, API deployment or FadeHost restart.

## Newest checkpoint — 2026-12-16: WS/REST timestamp offset confirmed by replay #49800753770

### Verified run and artifact
- Replay run: https://github.com/danil0555/gold-bot/actions/runs/49800753770; completed successfully on main commit c88e55e0d84e1b92bd593abb9d0322c5bef2df7f.
- Artifact ID 17001037760, `ws-rest-artifact-reconciliation`, 8,041 bytes; JSON report downloaded and inspected.
- Exact input: historical BingX `@kline_1m` capture artifact 16053276961, 7 symbols × 241 closed candles (1,687 REST and 1,687 WS closed rows); exact timestamp alignment had 1,687 overlap, 0 missing each direction, but 1,685 price-mismatch and 1,639 volume-mismatch candles.
- PR #195 is merged: `scripts/ws_rest_offset_diagnostics.py` compares REST open_time = WS open_time + offset for -60s, 0, +60s. This is diagnostic only and never alters timestamps or source authority.
- At +60,000 ms, all seven symbols become near-exact: ADA, DOGE, LINK have 240/240 matched candles with zero price/volume mismatches; BTC, ETH, SOL also 240/240 with zero mismatches at configured tolerances (sub-bps residual max price diff; sub-1% max volume diff); XRP has 238/240 within tolerance, with two close-price residuals about 1.24 bps and volume differences 2.88% and 0.0135%.
- At 0 and -60,000 ms, large divergences remain. +60s is therefore a compelling common one-minute alignment signal, not seven unrelated feed-quality failures. The 240 overlap (rather than 241) is expected at the shifted edge of a 241-candle sample.
- Important: this confirms the best timestamp correspondence in this artifact, but does not yet prove the exact collector root cause. Investigate why WS stored open timestamps are one minute earlier than the REST candle carrying matching OHLCV; inspect raw K.t/K.T handling and fallback path. Do not patch based on this single capture alone.
- Keep canonical reconciliation unchanged; do not normalize/shift timestamps in production, blend sources, fill gaps, or promote WS authority. No Strategy B changes, production imports, DB/schema changes, FadeHost deployment, or real trades.
- Next research step: add/obtain a second independent genuine WS/REST capture and repeat the same offset diagnostics. If +60s repeats, write a focused regression fixture reproducing the observed Kline timestamp-field case and separately review collector fallback semantics. Only then propose a research-only correction with exact-head CI.
- Strategy B remains REST-authoritative and frozen; all research modules remain disconnected from main.py, scanner, Telegram and orders.

---

## Newest checkpoint — 2026-12-15: per-symbol feed-health diagnostics merged

### Verified GitHub state
- PR #182 event-driven trade core merged after full CI #49640585268.
- PR #183 single-flight scheduler and signed aggressor flow merged after full CI #49641265443.
- PR #186 synthetic 14-symbol benchmark merged after full CI #49642093007.
- PR #188 read-only WS/REST closed-candle reconciliation merged after full CI #49642845906.
- PR #190 per-symbol feed-health classifier merged after full CI #49643498449; merge 8c62c7c49b3accab5da7831473b22d6c5205c075.
- Documentation continuity PRs #181, #184, #185, #187, #189 merged. Latest docs updates archive all prior results.
- All research modules remain unimported by main.py. CI checks this explicitly. No production scanner, dependencies, DB/schema, strategy parameters, risk, orders, secrets or FadeHost deployment changed.

### Research modules now on main (inert)
- scripts/event_driven_market_core.py: immutable BingX trade normalization, bounded dedup, rolling features, conservative minute bars, gap/reconnect handling, single-flight scheduling, signed aggressor flow.
- scripts/benchmark_event_driven_market_core.py: synthetic 14-symbol benchmark; only runs on its named research branch in CI.
- scripts/ws_rest_reconciliation.py: read-only comparison of closed REST and WS candles with 2s grace; reports overlap, missing/duplicate/invalid candles and OHLCV divergence. Never blends or repairs sources.
- scripts/feed_health.py: per-symbol NO_DATA / STALE / RECONNECTING / DEGRADED / HEALTHY classification using exchange/receive freshness, stream epoch, missing minutes, queue backlog, maker-flag coverage and REST/WS reconciliation status. It only marks shadow-observation eligibility and always returns trade_authorization=false.
- No live WebSocket subscriber, no Strategy B trigger, no Telegram delivery, no DB writes and no real orders.

### Benchmark evidence
- Run #49642093007: 21,000 synthetic events across 14 symbols; 27,794 events/sec on GitHub runner; p50 0.0216 ms / p95 0.0296 ms / p99 0.0355 ms; tracemalloc peak 3,941,598 bytes including latency sample list; 21,000 events coalesced into 14 follow-ups; zero overflow.
- Artifact ID 16928686182 expires 2026-12-29. GitHub runner measurements are not FadeHost estimates; do not infer 256MB host performance from them.

### Next engineering stage
1. Add replayable WS/REST fixtures using actual observed closed candles; verify timestamp alignment, close grace and reconciliation thresholds across 14 symbols.
2. Add a feed-health replay harness to test stale, reconnect, gap, backlog and unknown maker-flag behavior under deterministic event sequences.
3. Design a separate live shadow-only observer with strict per-symbol and global memory caps, one subscriber, no REST per trade, and no strategy/Telegram actions. Do not integrate until fixture and resource gates pass.
4. Strategy B remains frozen on its current REST candle path. Never feed partial WS candles into B's indicators.

### Next user action
- Next non-overlapping 12-hour matrix replay: 2026-12-15 20:00–2026-12-16 08:00 UTC. Dispatch after 08:00 UTC / 11:00 Moscow on 2026-12-16, branch main, lookback_hours=12.
- Workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml. Send completed run URL.
- No FadeHost action/redeploy.

---

## Newest checkpoint — 2026-12-15: read-only WS/REST candle reconciliation merged

### Verified GitHub state
- PR #181 replay archive/context merged after CI #49639684477.
- PR #182 event-driven trade core merged after full CI #49640585268.
- PR #183 single-flight scheduler and signed aggressor flow merged after full CI #49641265443.
- PR #184/#185 continuity docs merged; PR #186 synthetic benchmark merged after full CI #49642093007; PR #187 benchmark context merged.
- PR #188 read-only WS/REST candle reconciliation merged after exact-head full Python validation #49642845906; merge f478b0cad1bc0b8fe3cdb06fac53aa536a79ad44.
- No production main.py, requirements, DB/schema, strategy parameters, risk, order execution, secrets, or FadeHost deployment changes. CI asserts neither research module is imported by main.py.

### Current research-only modules on main
1. scripts/event_driven_market_core.py — immutable BingX trade normalization, bounded dedup, rolling trade features, conservative minute bars, gap/reconnect handling, single-flight scheduling, signed aggressor flow and unknown maker-flag coverage.
2. scripts/benchmark_event_driven_market_core.py — deterministic synthetic 14-symbol benchmark; only run in the named research branch in CI.
3. scripts/ws_rest_reconciliation.py — read-only comparison of closed REST and trade-built WS candles. Excludes candles within a 2s close grace period; reports overlap, missing minutes, invalid/duplicate rows, OHLC price divergence (bps) and volume divergence (%). It never blends sources, fills gaps, or promotes WS candles to authoritative status.
- All remain disconnected from live WebSocket, Strategy B scan loop, Telegram, DB and orders.

### Benchmark evidence
- Run #49642093007, artifact 16928686182: 21,000 synthetic events across 14 symbols; 27,794 events/sec on GitHub runner; p50 0.0216 ms / p95 0.0296 ms / p99 0.0355 ms; tracemalloc peak 3,941,598 bytes including latency sample list; 21,000 coalesced events into 14 follow-ups; zero overflow.
- GitHub runner metrics are not FadeHost estimates; 256MB host still needs independent profiling before integration.

### Next engineering stage
1. Build feed-health state model: per-symbol event freshness, last exchange/receive times, reconnect epoch, missing-minute count, maker-flag coverage, queue backlog and stale thresholds.
2. Add replayable WS/REST fixture tests for timestamp alignment and closed-candle reconciliation.
3. Define explicit source authority: Strategy B continues using existing REST closed candles; no partial WS candle may enter its indicators.
4. Only after offline fixture tests, add a separate live shadow-only observer with hard memory/CPU caps; no strategy decisions or Telegram alerts until validated.

### Next user action
- Next non-overlapping 12-hour matrix replay window: 2026-12-15 20:00–2026-12-16 08:00 UTC. Dispatch after 08:00 UTC / 11:00 Moscow on 2026-12-16, branch main, lookback_hours 12.
- Workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml. Send the completed run URL.
- No FadeHost action/redeploy.

---

## Newest checkpoint — 2026-12-15: synthetic 14-symbol event-core benchmark passed and merged

### Verified GitHub state
- PR #181 replay archive/context merged after CI #49639684477; merge efef795afaa46e466ab75b0b6dd8d41e3a393fbe.
- PR #182 isolated event core merged after full CI #49640585268; merge d4fb210f5e152dc0434460deb60b34d1d7735df6.
- PR #183 single-flight scheduler and signed aggressor flow merged after full CI #49641265443; merge b156d2143f44e6e9c88ba34fecbc3385d918998c.
- PR #184 and PR #185 continuity/documentation updates merged; latest docs merge fb9ec1f99b9e1eb5d99ed0c7487f0efe5b965117.
- PR #186 synthetic event-core benchmark merged after exact-head full Python validation #49642093007 passed; merge 4d85886b3aa200a837df9e40110af45efec3d9e8.
- No production main.py, requirements, DB/schema, strategy parameters, risk, order execution, secrets, or FadeHost deployment changed. CI verifies the research module is not imported by main.py.

### Synthetic benchmark #49642093007
- 14 symbols; 1,500 events per symbol; 21,000 total deterministic synthetic events accepted.
- GitHub runner throughput: 27,794 events/sec.
- Per-event processing latency: p50 0.0216 ms; p95 0.0296 ms; p99 0.0355 ms.
- tracemalloc peak 3,941,598 bytes including the benchmark's latency-sample list.
- 21,000 events coalesced while symbols were active; exactly 14 follow-up evaluations; zero queue overflow; zero pending/running symbols at end.
- 854 rolling events retained at snapshot; 336 minute bars finalized.
- Artifact ID 16928686182, name event-driven-core-benchmark, 833 bytes, expires 2026-12-29. Run: https://github.com/danil0555/gold-bot/actions/runs/49642093007.
- Important limitation: this is a Python microbenchmark on GitHub's runner, not FadeHost. tracemalloc does not include every native/runtime allocation and includes measurement samples. Do not extrapolate its speed or memory to the 256 MB production host.

### Research module status
- main.py still does not import the event-driven module. No live WS subscriber, scanner trigger, strategy evaluation, Telegram delivery, DB writes or orders are connected.
- Core includes immutable BingX trade normalization, bounded per-symbol deduplication, rolling 60s features, conservative minute OHLCV, late/out-of-order and gap handling, reconnect epoch resets, single-flight scheduler, signed aggressor flow and unknown-maker-flag coverage.
- Official BingX docs define m=true as buyer maker/aggressive sell and m=false as aggressive buy. Signed quantity is a trade-print flow proxy, not order-book imbalance or a standalone signal.

### Next engineering stage
1. Add feed-health metrics and explicit stale/reconnect/coverage states.
2. Design WS/REST reconciliation and authoritative closed-candle policy; no mixing partial WS candles into B's REST candle path.
3. Build a replayable fixture corpus and compare event-core output against observed REST/WS data before any live shadow subscriber.
4. Only then measure memory/CPU on the actual 256 MB runtime and consider a separate live shadow-only integration PR. No production deployment now.

### Next user action
- Next non-overlapping 12-hour matrix replay window is 2026-12-15 20:00–2026-12-16 08:00 UTC. Dispatch after 08:00 UTC / 11:00 Moscow on 2026-12-16, branch main, lookback_hours 12.
- Workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml. Send the completed run URL.
- No FadeHost action or redeploy is needed.

---

## Newest checkpoint — 2026-12-15: event-driven research core and single-flight scheduler merged

### Verified GitHub state
- PR #181 archived matrix replay #49635180999 and refreshed context; exact-head validation #49639684477 passed; squash merge efef795afaa46e466ab75b0b6dd8d41e3a393fbe.
- PR #182 added isolated event-driven trade core and deterministic tests; exact-head full Python validation #49640585268 passed; squash merge d4fb210f5e152dc0434460deb60b34d1d7735df6.
- PR #183 added single-flight per-symbol scheduler and signed aggressor flow; exact-head full Python validation #49641265443 passed; squash merge b156d2143f44e6e9c88ba34fecbc3385d918998c.
- PR #184 documentation/continuity refresh merged at b351bee03890c9c49228d8a3381819d60c0d3c39.
- No PR changed production main.py, requirements, DB/schema, strategy parameters, risk, order execution, secrets, or FadeHost deployment. Validation includes an explicit assertion that main.py does not import the research module.

### What is now on main (research-only, inert)
- scripts/event_driven_market_core.py: immutable normalized BingX trade events, bounded per-symbol deduplication, bounded rolling event window, minute OHLCV aggregation, late/out-of-order handling, gap accounting without synthetic candles, and reconnect epoch reset.
- Bounded per-symbol single-flight scheduler: at most one active evaluation per symbol; any burst during evaluation produces at most one follow-up evaluation. It manages state only and does not create asyncio tasks or execute strategies.
- Trade-flow features use official BingX m semantics: true means buyer maker / aggressive sell (negative signed quantity); false means aggressive buy (positive signed quantity). Unknown flags are excluded and coverage is exposed. This is a trade-print flow proxy, not order-book imbalance or a complete liquidity signal.
- The production runtime remains unchanged and continues its existing REST-based Strategy B path. The new core is not connected to the live WS or scanner.

### Validation / research boundaries
- PR #182 full Python validation passed, including event-core tests and production-isolation guard.
- PR #183 full Python validation passed, including event-core tests, scheduler tests, signed-flow tests, and all existing regression suites.
- BingX official docs: swap trade stream returns an array of trade records with t string ID, T timestamp, p/q price/quantity and m maker flag; contract docs define aggressor direction. See https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md and https://github.com/BingX-API/BingX-Standard-Contract-doc/blob/main/REST%E6%8E%A5%E5%8F%A3.md.
- No live data subscriber, no order-book local state, no strategy trigger, no Telegram delivery, no DB writes, no real orders, and no FadeHost deployment.

### Next engineering stage
1. Add a deterministic synthetic 14-symbol load/latency benchmark for event normalization, rolling features, signed flow and single-flight coalescing.
2. Measure p50/p95/p99 processing latency, bounded memory, queue coalescing and overflow behavior; benchmark results from GitHub runners are not a substitute for FadeHost measurements.
3. Add feed-health instrumentation and WS/REST reconciliation design before any live shadow subscriber.
4. Only after offline tests and measured resource budget, consider a separate live shadow-only branch. No production integration without a distinct reviewed PR.

### Next user action
- Next non-overlapping 12-hour matrix replay should cover 2026-12-15 20:00–2026-12-16 08:00 UTC. Dispatch after 08:00 UTC / 11:00 Moscow on 2026-12-16, branch main, lookback_hours 12.
- Direct workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml.
- User should send the completed run URL. No FadeHost action or redeploy is needed.

---

## Newest checkpoint — 2026-12-15: event-driven core PR #182 merged; single-flight + signed flow PR #183 under CI

### GitHub / replay continuity
- PR #181 (archive replay #49635180999, refresh context/roadmap) passed exact-head Python validation run #49639684477 and was squash-merged. Merge commit: `efef795afaa46e466ab75b0b6dd8d41e3a393fbe`.
- PR #182 (isolated event-driven trade core) passed exact-head full Python validation run #49640585268 (run number 1379) and was squash-merged. Merge commit: `d4fb210f5e152dc0434460deb60b34d1d7735df6`.
- PR #182 added only `scripts/event_driven_market_core.py`, `tests/test_event_driven_market_core.py`, and one step in `.github/workflows/python-validation.yml`. It did not change `main.py`, dependencies, DB/schema, risk, order execution, or deployment. CI explicitly verifies the research module is not imported by production `main.py`.
- Replay #49635180999 remains archived: closed window 2026-12-15 08:00–20:00 UTC; contiguous/non-overlapping with #49502425961. Results and cautions are in `research/multi-strategy-matrix-replay/2026-12-15-run-49635180999.md`.

### Event-driven research core now on main (but inert)
- Strict immutable trade event parser for observed BingX swap `@trade` fields `t/T/p/q/s`; bounded per-symbol deduplication.
- Bounded rolling features and minute OHLCV aggregation; out-of-order within active minute handled by exchange timestamp; late trades after finalization rejected; gaps counted but never filled with synthetic candles.
- Reconnect stream epochs discard in-flight state; bounded 60-second event window and maximum event count.
- A simple bounded dirty-symbol queue coalesces duplicate pending symbols.
- Entire module remains disconnected from production runtime and has no network/DB/strategy/Telegram/order side effects.

### New official protocol verification and PR #183
- BingX official swap WebSocket reference documents trade `data` as an array of objects with `t` string trade ID, `T` millisecond trade time, `p/q` price/quantity and `m` boolean. Legacy official contract docs define `m=true` as buyer maker / aggressive sell, `m=false` as aggressive buy.
- PR #183 adds a state-only bounded single-flight scheduler: at most one active evaluation per symbol; multiple events during execution collapse into at most one follow-up. It does not create tasks or execute evaluation.
- PR #183 also adds signed aggressor quantity flow: positive for aggressive buys, negative for aggressive sells; unknown `m` flags excluded and coverage reported. This is a trade-print flow proxy, not order-book imbalance or a standalone trading signal.
- PR #183 branch: `research/event-driven-singleflight-scheduler`; current head `9831265785c6bf82fd23bff615f2f2ab7a210011`; PR URL https://github.com/danil0555/gold-bot/pull/183.
- Current exact-head CI run #49641265443 is in progress. At last check, event-core tests and the guard that main.py does not import the research module passed; remaining full regression suite still running. Do not merge until the entire workflow concludes success.

### Hard constraints / next work
- Keep Strategy B frozen; Strategy A remains benchmark; C/D/E shadow-only. Real exchange orders disabled.
- No FadeHost redeploy or local LLM. FadeHost free memory budget 256 MB; no DB/schema/risk/SL/TP changes.
- After PR #183 CI passes, merge only the research-only scheduler/feature additions; then add synthetic load/latency and memory benchmark (14 symbols, bounded queue, p50/p95/p99) before any live shadow subscriber. Do not connect event triggers to main.py yet.
- Next 12h matrix replay: dispatch only after 2026-12-16 08:00 UTC / 11:00 Moscow to capture 2026-12-15 20:00–2026-12-16 08:00 UTC without overlap. Workflow https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml, branch main, lookback_hours=12. User sends completed run URL; no FadeHost action.

---

## Newest checkpoint — 2026-12-15 late session: matrix replay #49635180999 and next event-driven slice

### Verified repository and replay
- GitHub `main` at replay dispatch: `225625f2ae67306155a629e5c399c81307c373e2`; workflow #7 completed successfully, artifact `multi-strategy-matrix-replay` (6,085,445 bytes; artifact ID 16925329424).
- Replay #49635180999 used a closed 12h UTC window 2026-12-15 08:00–20:00 UTC, 14/14 symbols, 10,080 evaluations per strategy. It is contiguous and non-overlapping with immediately preceding matrix replay #49502425961 (2026-12-14 20:00–2026-12-15 08:00 UTC).
- Unique setups / accepted scan rows: B 5 / 26 (all SHORT); C 34 / 170 (19 SHORT, 15 LONG); D 12 / 12 (10 LONG, 2 SHORT); E 24 / 24 (19 SHORT, 5 LONG). All 14 per-symbol reports completed for each strategy.
- Fixed-horizon OHLC first-touch: at 60 bars B 3 SL-first, 2 neither; C 26 SL-first, 3 TP-first, 3 neither, 2 unavailable; D 8 SL-first, 3 TP-first, 1 unavailable; E 13 SL-first, 10 TP-first, 1 unavailable. At 240 bars B 5 SL-first; C 26 SL-first, 4 TP-first, 4 unavailable; D 6 SL-first, 3 TP-first, 3 unavailable; E 13 SL-first, 2 TP-first, 9 unavailable.
- These are candidate-builder and hypothetical OHLC labels, not fills or realized PnL. No fees, funding, spread, slippage, latency, market impact or quote validation are modeled. C/D/E remain shadow-only; B remains frozen. Do not promote strategies or alter filters from this one window.
- Previous replay #49502425961 covered 2026-12-14 20:00–2026-12-15 08:00 UTC. The two consecutive 12h windows are not overlapping, but remain adjacent episodes and should not be treated as independent market regimes.

### Current engineering direction
- Read-only audit #180 is merged on main. Existing `@trade` WS is diagnostic-only; B still uses sequential REST candles (1m/5m/15m/1h/4h), one global scan lock, 14 symbols sequentially, then a 60s post-cycle pause. Actual cycle interval is scan duration + 60s.
- Next implementation is Phase 0/1 in an isolated research branch: deterministic offline trade-event normalizer/feature accumulator, bounded per-symbol coalescing queue design, and tests for timestamp/order/deduplication/gap/reconnect/freshness semantics. Start with replayed fixtures; do not wire triggers into `main.py`.
- Do not launch five REST requests per trade, use partial WS candles as closed candles, bridge reconnect gaps, or let event bursts create overlapping scans. Existing `api_get` globally serializes REST calls at a 1.2s minimum interval.
- FadeHost memory ceiling remains 256 MB. No local LLM, no LLM per tick, no DB/schema change, no strategy/risk/SL/TP change, no production deployment and no real orders.
- AI news remains asynchronous/outside the scalp critical path; Mini App remains separately hosted/read-only in the initial phase.

### Next user action
- The matrix workflow closes windows on 4h UTC boundaries. Replay #7 ended at 20:00 UTC Dec 15. To obtain the next contiguous non-overlapping 12h window (20:00 UTC Dec 15–08:00 UTC Dec 16), dispatch after 08:00 UTC Dec 16, i.e. after 11:00 Moscow time Dec 16. Dispatching earlier would repeat/overlap the prior window. Workflow: https://github.com/danil0555/gold-bot/actions/workflows/multi-strategy-matrix-replay.yml; branch main; lookback_hours 12.
- No FadeHost action is needed. User should send the completed run URL after dispatch.

---

## Newest checkpoint — 2026-12-15: event-driven platform / AI / Mini App architecture

# Session checkpoint — 2026-12-15: AI/event-driven platform direction

## Repository and continuity audit
- Re-read the current repository tree and continuity index. Canonical files are `BOT_CONTEXT.md`, `BOT_CONTEXT_LATEST.md`, `planned_tasks/`, `research/`, and `chat_history/INDEX.md`; `chat_history/` contains concise session summaries, not full transcripts.
- GitHub `main` is `77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6` (PR #178 merge). `main.py` remains blob `29d04d8d04611b1908afee45510ddf15598226a8`, 2,966 lines. No runtime change since the previously verified checkpoint.
- Last independently verified FadeHost runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; no new deployment evidence and no redeploy.
- The previous `BOT_CONTEXT_LATEST.md` still had a Dec 10 checkpoint; this session updates it to Dec 15 and records the newer PR/replay status.
- Run #49502425961: manual workflow dispatch on `main` SHA `77a89b8c1d0f2807a3f999b57c72ca6d3f231ca6`, completed successfully; replay job succeeded; artifact `multi-strategy-matrix-replay` present (6,132,609 bytes). Results are one 12h market episode, not independent evidence. Existing prior two-window aggregate and caution against promoting C remain in force.

## New product direction recorded
- User wants faster market reaction, more high-quality scalping opportunities, separate medium/long-horizon alerts, AI-assisted news analysis, and a Telegram Mini App; limited FadeHost compute/memory is a hard constraint.
- Architecture proposal: lightweight exchange-data/feature engine; event-driven bounded incremental evaluation with periodic REST reconciliation; independent strategy candidates and post-evaluation arbitration; separate scalp/intraday/swing/position horizons; asynchronous external AI news analysis outside the critical signal path; separately hosted read-only Mini App; decision ledger and human promotion gate.
- No local LLM on 256 MB FadeHost, no LLM per tick, no weakening production filters, no production auto-learning, no real order execution, no DB migration or runtime change in this proposal.
- Important current-code observation: `main.py` has public `@trade` WebSocket subscriptions that aggregate diagnostic 1m candles, but scanning remains cycle-based and the WS-derived candle buffer is diagnostic-only; REST klines remain authoritative for B with a 60-second pause after each completed cycle. This is a credible latency investigation target; it does not yet prove that event-driven scanning will improve net signal quality.
- C/D/E remain shadow-only; B remains frozen; Strategy A remains a documented benchmark. The prior two-window C aggregate was 14 TP-first vs 22 SL-first among 36 labelled 240-bar setups; the newest 12h replay is not independent proof.

## Files updated in this documentation PR
- Added `planned_tasks/ai-event-driven-platform-architecture.md`.
- Updated `BOT_CONTEXT_LATEST.md`.
- Updated `planned_tasks/market-research-roadmap.md`.
- Added this session summary and updated `chat_history/INDEX.md`.

## Next work and user action
- Next engineering slice: read-only audit of exact WebSocket channel semantics, scan scheduling, addon arbitration, signal persistence/delivery, and runtime memory/latency; then deterministic design/tests for a bounded event queue. Do not edit `main.py` in this first slice.
- The next 12h matrix replay should use a non-overlapping UTC window after 23:00 Moscow on Dec 15. User does not need to dispatch before the reminder; a reminder was scheduled for 22:45 Moscow.
- When a manual workflow run is needed, user should only dispatch it from the supplied direct workflow URL and send the run URL. No FadeHost action is needed for research/docs.


---

# Latest project checkpoint — 2026-12-10 (Strategy B replay #48602712544)

## Verified state
- PR #160 documentation-only archive passed exact-head CI and merged to production `main` at `26a33869f9902bacad7e5a6f7ac69a6abd725a58`.
- Strategy B replay #48602712544 completed successfully on that `main` SHA. Artifact #16433671956 inspected; SHA-256 `6e3dce6078d7c317d87c34ce6d2b34aeba20f2c8c42e6f56785f490d8db5f915`.
- Actual window: 2026-12-10 04:00–16:00 UTC (07:00–19:00 Moscow), 14/14 symbols, 10,080 evaluations, no incomplete reports.
- Result: 38 accepted scan rows collapse to 6 unique setups: LINK 3 SHORT, SOL 2 SHORT, DOGE 1 SHORT. Eleven symbols had zero; no LONG candidates. All six were concentrated between 15:00 and 15:30 UTC in one late-window bearish episode.
- First-rejection counts: trend/impulse 4,820 (47.82%), ADX 4,290 (42.56%), EMA20 extension/exhaustion 840 (8.33%), BOS/sweep 82 (0.81%), volume 10 (0.10%), accepted rows 38 (0.38%).
- Limited path audit to 16:00 UTC: none of the six setups touched TP1/TP2/SL; MFE 0.339R–1.330R and MAE 0.107R–0.663R. These are right-censored paths with only 29–59 later 1m bars, not fixed-horizon outcomes or realized PnL.
- Previous distinct-day replay #48391902255 covered 2026-12-09 04:00–16:00 UTC and yielded 3 unique SHORT setups (DOT 2, SUI 1). The two windows do not overlap; combined count is 9 setup keys across two days, but outcomes/episodes are correlated and sample remains small and SHORT-only.
- Full report: `chat_history/2026-12-10-strategy-b-replay-48602712544.md`.

## Research decision
- Do not loosen Strategy B filters. ADX and trend/impulse account for most first rejections, but this alone is not evidence that filters are too strict.
- Keep Strategy A frozen, C/D/E disabled, real order placement disabled, and risk/leverage/SL/TP unchanged.
- Replay is candidate-builder only with quote=None; excludes live quote validation, fills, fees/funding, market impact, latency and production alert delivery. No profitability inference.
- No production code, runtime, DB/schema or exchange behavior changed. No FadeHost redeploy is required.
- FadeHost's last verified runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; do not infer deployment from main.

## Next step
- Continue distinct UTC windows and market episodes; require complete cost-aware outcomes, multiple regimes and LONG/SHORT coverage before any threshold decision.
- Workflow: https://github.com/danil0555/gold-bot/actions/workflows/strategy-b-current-universe-replay.yml. User sends only completed run URL; no FadeHost action needed for replay/docs.


---

# Latest project checkpoint — 2026-12-04

## Verified GitHub state — 2026-12-04

- Production GitHub main is `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` after docs-only PR #136 merged. Production `main.py` blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`. Last known FadeHost SHA is historical and not reverified; no deployment/restart was performed.
- Research base `research/market-walkforward-regimes` now includes PR #138 at squash merge commit `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`, after PR #135 validator merge at `b223fe0e15e3614325b38ce96d3aa2f388443b30`. Both are research-only; neither changed production.
- PR #135 exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a`: 141 deterministic tests + 5 EVAA tests; optional live research stages skipped.
- PR #138 exact-head push CI #47209697798 and PR CI #47209894566 passed on `6896dcee6e2e268df513803a1512ed3d2cc54e22`: 148 deterministic tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage.
- The 180-day spot-perpetual backtest reported 99.93% data coverage and 13 closed trades total: ADA 10, LINK 2, LTC 1; BTC/ETH/SOL/XRP/DOGE had zero. All 13 net trades were positive, but the sample is too small to infer an edge and profit factor is undefined because there were no losses. Model assumptions included 1h basis entry 0.45%, target 0.05%, spot fee 0.10%, swap fee 0.05%, synthetic slippage 0.02% per fill and no historical order book. This is a separate basis-arbitrage research stage, not the core futures-scalping Strategy B.
- Validator `scripts/decision_ledger_validate.py` is offline structural validation only. It rejects duplicate JSON keys/non-standard NaN/Infinity, malformed schema and IDs, invalid event ordering, incomplete scan lifecycles, missing feature provenance, non-UTC timestamps and look-ahead candle/feature inputs. It does not collect production events, prove source authenticity, model fills or establish strategy edge.
- PR #137 was closed unmerged because its branch diverged from the updated research base. Its replacement PR #138 merged successfully; the importer preserves scan-log and signal-markout streams separately with SHA-256 provenance and stable source keys, and deliberately does not infer a scan-to-signal join.
- PR #139 is the documentation-only follow-up against main. It updates canonical context, index, summary and roadmap to record PR #138 and its evidence. Exact-head CI is pending; do not merge until it passes.
- No production code, DB/schema, Strategy B parameters, C/D/E activation, risk/leverage/SL/TP, credentials, FadeHost or deployment changes. Real order placement remains disabled.

## Four-hour BingX capture — run #46935600634
- Completed successfully on research commit `1afec1539267147bfb11c156f9ff225460e3cb33`.
- Capture artifact ID `15660041942`; event-study artifact ID `15659428745`. Raw SQLite SHA-256: `b4b9cd1d51853a6c6f83849203d99826ef7c2e8f388a8b17e795e5e959e02d84`.
- 7 symbols: BTC, ETH, SOL, XRP, ADA, DOGE, LINK. Database: 1,687 closed candles (241 per symbol), 1,680 feature rows, 3,360 derivatives snapshots, 29 collector events. Feature/depth coverage 99.59% per symbol; 240 minute features per symbol; no missing minute intervals between first and last candle. The first closed candle per symbol had no paired feature row.
- Collector stores spread in bps as `(best_ask-best_bid)/mid*10,000`; depth fields are aggregated average USDT value across top 5/top 20 levels. They are descriptive aggregates, not full price-level books.
- Read-only CEX profile from PR #129 was run against the downloaded capture DB with no fee assumption. Median observed spread (bps): BTC 0.0168, ETH 0.0599, XRP 1.0679, LINK 1.1169, SOL 1.2024, DOGE 1.7014, ADA 6.8178. Median displayed top-5 depth (USDT, approximate): BTC 1.78m, ETH 1.33m, XRP 2.03m, LINK 0.325m, SOL 2.74m, DOGE 1.16m, ADA 4.38m. These values require repeated-window validation; they are not executable-cost or fill estimates.
- No taker fee was supplied because a verified account-specific fee was unavailable. No fee-inclusive cost proxy was calculated. No market impact, latency, partial fills, funding cashflows or stop execution are modeled.
- Event study used fixed 12 bps round-trip cost. Four exploratory event hypotheses (sell absorption LONG, buy absorption SHORT, bid support LONG, OI expansion sell pressure SHORT); all reported net mean returns were negative at 1m/5m/15m. Every horizon had only one independent 24h cluster, so inferential status was `insufficient_independent_clusters`. This is a pipeline/data-quality result, not a strategy rejection proof or trading instruction.
- The capture spans about four hours and one short market window. It cannot establish regime robustness or a durable edge. Require multiple independent capture windows/days and untouched regime holdout.

## Next research priorities
1. Run multiple independent 2.5–4.5h captures across different UTC windows/days and, if possible, market regimes; merge with provenance-safe multi-capture tooling.
2. Re-run coverage, spread/depth and event-study reports on merged captures; verify cross-window spread/depth stability and independent event clusters.
3. Build the complete immutable decision ledger with decision-time feature snapshots. Existing signal markout exporter and scan-log parser remain partial inputs.
4. Extend empirical cost work only when full price-level depth, latency/fill evidence, verified fees and funding cashflows are available.
5. Compare B (frozen control), C/D/E hypotheses and new candidates on identical point-in-time samples, costs and purged walk-forward/untouched holdout. No auto-promotion.

## Safety and deployment
- Strategy B remains frozen in production; C/D/E/add-ons disabled by default; real order placement disabled; manual-only signals.
- No production code, DB/schema, secrets, risk, leverage, SL/TP, FadeHost or deployment changes in this checkpoint.
- Last known deployed FadeHost SHA is historical and not reverified here. Never infer deployment from a GitHub merge; user must verify Console SHA. No redeploy was performed.

## Resume protocol
At the next bot continuation, restore `BOT_CONTEXT.md`, this file, `chat_history/INDEX.md`, the latest session summary and `planned_tasks/`; then recheck current GitHub PRs, branch heads, exact-head CI, capture artifacts and deployment evidence. Treat facts above as a checkpoint, not a substitute for live verification.


## Follow-up verification — 2026-12-03 01:17 Moscow
- PR #131 (docs-only capture archive) merged into main at `c30c2f3cf4037e4cebffcbb85e87e11a1421feda`; exact-head Python validation run #46983312389 completed successfully. Compile/import, safe-default checks, all deterministic strategy/reliability/API/scan/position/audit/Strategy B/WebSocket/historicalTrades/replay/early-reversal tests passed. Conditional 7d diagnostics, BCH replay and 7d backtest were skipped; no live data research stage was run.
- PR #131 changed only `BOT_CONTEXT_LATEST.md` and the dated capture summary. No production code or runtime change.
- The current ChatGPT GitHub integration exposes run inspection/artifact download but no workflow-dispatch action. Therefore another capture cannot be launched through this session. A second independent capture must be manually dispatched by the user; use 2.5–4.5 hours and preferably a different UTC window. The existing aggregate workflow requires at least two successful capture run IDs and at least four qualifying UTC-day clusters per symbol, so two short runs alone may still fail its coverage gate.
- Repository contains no `planned_tasks/ROADMAP.md` at current main; do not assume that path exists. Continuity index and latest supplement are the maintained current references.


## Follow-up verification and decision-ledger design — 2026-12-03 01:56 Moscow
- PR #132 (docs-only continuity/index checkpoint) passed exact-head syntax check #46986695512 on head `36c59e200f0435b1a77ebfe78fb8598f103bd95d` and was squash-merged into `main` at `2f73d56a750ced6cf744b6db7f9871a4528b353c`. Changed files: `BOT_CONTEXT_LATEST.md`, `chat_history/INDEX.md`. This was a syntax check, not a full production Python test suite.
- Re-read canonical context, roadmap, current production `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3`, and the existing read-only Trader Skills adapters. Confirmed `scan_market()` logs only a small subset of accepted/rejected information; `save_signal()` stores accepted non-cancelled signals and can suppress duplicate/cooldown candidates; current log parser lacks decision-time feature vectors; accepted-signal markouts do not cover rejected candidates. No complete decision ledger exists.
- Created research-only PR #133: https://github.com/danil0555/gold-bot/pull/133. Branch `research/decision-ledger-contract`, exact head `ba495361a96a0ff917722f49b302329b0e7d5f89`, base `research/market-walkforward-regimes` at `126301e92eabbd3db4591b0c4b692b1ac854562e`. Adds only `research/decision-ledger/README.md`: append-only event model, point-in-time feature provenance, accepted/rejected coverage, atomicity trade-offs, no-lookahead labels, quality gates and staged implementation. Workflow #46989948525 was in progress at the time of this checkpoint; validate exact head before merging.
- PR #133 is a design specification only. No `main.py`, production DB/schema, strategy parameters, risk/leverage/SL/TP, credentials, private exchange endpoints, FadeHost or deployment changes.
- The 4-hour capture #46935600634 remains one UTC date only. The existing aggregation coverage rule needs at least four qualifying UTC dates per symbol; plan at least three more separate qualifying dates using the same seven symbols and varied UTC windows. The capture workflow still requires manual user dispatch in this session; no automatic/scheduled capture was started.
- Next: inspect PR #133 exact-head workflow #46989948525 and review the design for consistency; then archive this checkpoint and the eventual PR #133 result. Continue with multi-day capture accumulation and the full ledger only after the design and production instrumentation permissions are separately reviewed.


## CI and merge verification — 2026-12-03
- PR #133 exact-head CI run #46989948525 completed successfully on `ba495361a96a0ff917722f49b302329b0e7d5f89`. Compile/import, safe-default checks, deterministic strategy/research tests, 5 EVAA helper tests, public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest stage passed. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional research, BingX-only research, microstructure capture/event study and 180-day walk-forward were skipped by workflow conditions. No strategy edge/profitability conclusion follows from this run.
- PR #133 merged research-only into `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. It adds the decision-ledger contract document only; no runtime implementation or production change.
- PR #134 exact-head CI run #46990066628 completed successfully on `56f8ebdd9872161e64d9c672388b4ec97cc4cb0e`: Python compile/import, safe defaults, addon/reliability/API/scan diagnostics, signal/balance/position sizing, atomic signal/audit persistence, Strategy B score/REST/reversal, WebSocket reconnect, historicalTrades probe, BCH replay and early-reversal offline tests passed. Optional live diagnostics/replays/backtest were skipped. This is a docs PR but CI ran production regression tests; no deployment occurred.
- PR #134 still needs a fresh exact-head check after this context update before merge.


## PR #134 merge and Decision Ledger validator prototype — 2026-12-03 15:24 Moscow
- PR #134 documentation-only continuity update passed exact-head CI #47105367049 on head `025891db5b63db2e9089a025ff57e0a8654113da` and merged into `main` at `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`. Its regression workflow passed compile/import, safe-default checks, deterministic addon/reliability/API/scan, signal/balance/position, persistence, Strategy B, WebSocket, historicalTrades, BCH replay and early-reversal offline tests; optional live diagnostics/replays/backtest were skipped.
- PR #133 merged into research branch at `5f474ab301ba06183b11ea0a5e8b89521855a4fc` after exact-head CI #46989948525 passed. The run included compile/import, safe defaults, deterministic tests, EVAA helper tests, public BingX spot-perpetual smoke and 180d spot-perpetual backtest stage; optional EVAA historical source audit, 7d/futures portfolio/cross-sectional/BingX-only/microstructure/walk-forward stages were skipped. This is not a strategy-profitability result.
- PR #135 opened: https://github.com/danil0555/gold-bot/pull/135. Branch `research/decision-ledger-validator`, exact head `36e0ee694565c7e330cef5db1aa6ea56dd3b8a9c`, base `research/market-walkforward-regimes` at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. Adds `scripts/decision_ledger_validate.py`, deterministic tests and CI inclusion, plus validator documentation. Exact-head workflow #47105830052 is running. It validates proposed JSONL event structure and lifecycle/no-lookahead invariants; it is not a production writer, DB migration, importer or proof of authentic events.
- Code review focus for PR #135: verify malformed input never crashes, per-decision sequence is checked in file order, event lifecycle reconciliation is strict, and tests are included in CI. Do not merge before exact-head CI and review pass.
- Production `main.py` remains unchanged at blob `f7146677f4f59ef624c396e13453cca9236af3a3`; no DB/schema, Strategy B, C/D/E, risk, leverage, SL/TP, secrets, private API, FadeHost or deployment changes.
- Capture #46935600634 remains one qualifying UTC date; at least three more separate qualifying dates are needed. No capture workflow dispatch action is available through the connected GitHub tools in this session; do not claim new collection has started.

- A dated session summary `chat_history/2026-12-03-decision-ledger-validator.md` was added to `main` in docs-only commit `87974e39a9a83ecfd0dc8ffb11ff57e6fcb93b9e`; this is the current `main` head at this checkpoint. PR #136 brings the remaining context/index/roadmap updates into the same canonical checkpoint.


## Replay and fixed-horizon checkpoint — 2026-12-11
- PR #163 merged to production `main` at `50751f5a6909f34b5173cb367bead77050d483a6`; it integrates the offline fixed-horizon evaluator and tests into the read-only Strategy B current-universe replay workflow. No `main.py` runtime, database, strategy or exchange behavior change; no FadeHost redeploy required.
- Latest replay #48681275839 completed on the new workflow. Window 2026-12-10 12:00–2026-12-11 00:00 UTC; 14/14 symbols, 10,080 closed-1m evaluations, 14 unique setups, all SHORT and no LONG. Fixed-horizon average SHORT markouts: +15.63 bps (1bar), +12.72 (5bars), −10.87 (15bars), −16.37 (60bars), −20.39 (240bars; 9 available). No TP1-first outcomes; 3 stop-first at 60bars and 6 at 240bars. Sample is small and regime-clustered; no profitability conclusion.
- Earlier runs #48640576423 and #48602712544 overlap the latest window; do not pool them as independent observations. Replay excludes live quote validation, Telegram delivery, actual fills, fees/funding, latency, slippage, market impact and realized PnL.
- Decision: preserve Strategy B thresholds, Strategy A control, C/D/E disabled and real order placement disabled. Require more non-overlapping periods, LONG samples and distinct regimes before considering changes.
- Last independently verified FadeHost runtime remains `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`; GitHub main does not prove deployment.
- Next 12h non-overlapping replay window: 2026-12-11 00:00–12:00 UTC (03:00–15:00 Moscow); dispatch after 15:00 Moscow, branch `main`, `lookback_hours=12`.


## Latest replay checkpoint — #48805453318 (2026-12-11)
- Non-overlapping window 2026-12-11 00:00–12:00 UTC; 14/14 symbols, 10,080 evaluations, 18 unique setups, all SHORT/no LONG.
- Fixed-horizon mean SHORT markouts: +23.12/+32.72/+12.47/−17.61/−8.83 bps at 1/5/15/60/240 bars (240: 15 available). 240-bar barrier outcomes: 12 stop-first, 2 target-first, 1 neither, 3 unavailable. No cost/fill model.
- Decision: preserve filters; this small, clustered sample is not profitability evidence. No runtime changes or FadeHost redeploy. Last verified runtime `3ce5c59ca13f78a6224ee9d269401d61bd6a0dc8`.
- Next 12h window 12:00–24:00 UTC (15:00–03:00 Moscow), dispatch after 03:00 Moscow Dec 12.


## Follow-up read-only event-driven core audit — 2026-12-15
- PR #180: https://github.com/danil0555/gold-bot/pull/180 (draft; exact-head CI run #49516044002 was still in progress at checkpoint).
- Added `research/event-driven-market-core/read-only-audit-2026-12-15.md` with verified current WebSocket, candle aggregation, REST scan, global lock, addon post-pass and API serialization behavior; phased measurement-first shadow plan.
- Confirmed current USDT-M public trade endpoint is `wss://open-api-swap.bingx.com/swap-market`, channel `{symbol}@trade`; source consumes array payloads and correctly keeps trade ID `t` as a string and uses exchange timestamp `T`. Current aggregator does not use aggressor flag `m` (buyer-maker); this is a possible future signed-flow feature after validation.
- Current WS data is diagnostic-only; B still fetches five timeframes sequentially via REST and runs on a sequential 14-symbol scan under one global lock. `api_get` globally serializes requests with a 1.2s minimum interval and retry/cooldown; naively parallelizing all REST fetches is unsafe and may not improve latency.
- Background scanner waits 60s after each completed cycle, so wall-clock cadence is scan duration + 60s. C/D/E remain disabled by default and, if enabled, are a post-pass; B acceptance on a symbol suppresses addon delivery, and the shared signal cap can suppress other candidates.
- Correctness constraints: trade stream ACK is not proof of completeness; in-flight 1m candle closes only when a later-minute trade arrives; reconnect clears WS buffers; no synthetic candle or gap bridging; bounded/coalesced per-symbol event processing and REST reconciliation required.
- Official protocol references consulted: BingX API docs for swap WebSocket market data (trade, depth, kline). Source links are in the audit report.
- No production code, runtime, DB, strategy, risk, order execution, dependency or FadeHost changes. Do not deploy.


## Replay #49502425961 — detailed artifact analysis (2026-12-15)
- Archived full summary at `research/multi-strategy-matrix-replay/2026-12-15-run-49502425961.md`; artifact downloaded and parsed directly.
- Window 2026-12-14 20:00–2026-12-15 08:00 UTC, 12h, 14 symbols, 10,080 evaluations/strategy. B=22 unique setups (21 SHORT/1 LONG); C=35 (all SHORT); D=4 (3 LONG/1 SHORT); E=18 (all LONG).
- 240bar first-touch: B 9 TP-first/2 SL-first/2 neither among 13 labelled (9 unavailable); C 7 TP-first/14 SL-first among 21 labelled (14 unavailable); D 0 TP-first/1 SL-first (3 unavailable); E 3 TP-first/10 SL-first among 13 labelled (5 unavailable).
- Single VOLUME bypass: 308 attempts, 45 unique counterfactual SHORT setups; 240bar 28 TP-first/3 SL-first/2 neither among 33 labelled, 12 unavailable. STRUCTURE bypass: 629 attempts, 25 setups (24 SHORT/1 LONG), 240bar 12 TP-first/2 SL-first/2 neither among 16 labelled, 9 unavailable. ADX bypass: 3 SHORT setups, all 3 TP-first at 240 bars. EMA20_EXTENSION bypass: 14 SHORT setups, 5 TP-first among 5 labelled and 9 unavailable. Pairwise variants also produced high TP-first counts but overlap and must not be summed.
- Strongly episode-specific; all 45 VOLUME bypass candidates SHORT, one market episode, selected only when volume was the baseline first rejection. No gate change or production promotion. OHLC-only, no live quote validation, costs, funding, slippage, latency, market impact or fills.
- This run does not override the earlier two-window C aggregate; C/D/E stay shadow-only and B stays frozen.


## Offline feed-health replay harness — 2026-12-16
- [x] PR #192 merged to main at `7baf81b0e83b82da149d2e771962e8c6f068bfb2`; exact-head Python validation run #49645553181 passed all required steps, including deterministic feed-health replay tests and production-isolation guard.
- Added `scripts/replay_feed_health.py` and `tests/test_replay_feed_health.py`: bounded offline JSONL replay (32 MiB / 100,000 records), per-symbol status counts/transitions, backwards-time rejection and no-overwrite output. `trade_authorization` remains hard false.
- The first CI attempt exposed a timestamp-field bug; fixed by comparing source snapshot `now_ms` values rather than expecting the classifier to return that input field. The corrected exact head passed CI.
- No observed WS/REST candle fixtures were found, so no market data was fabricated. These fixtures remain the next evidence gap.
- No production runtime imports, strategy, DB/schema, dependencies, secrets, order execution, FadeHost or deployment changes. No restart required.
- Next: find or collect genuine closed-candle WS/REST observations with provenance; validate timestamp alignment, 2s close grace, duplicate/missing intervals and OHLC/volume divergence. Keep Strategy B REST-only and frozen.


## WS/REST artifact reconciliation replay — 2026-12-16
- [x] PR #193 merged to main: `4468b3605da12e6fe0417bd441bf1ded13eea21c`.
- [x] Exact-head Python validation run #49647410262 passed all required steps, including artifact-adapter tests, feed-health/replay tests, Strategy B regressions, and the production isolation guard.
- Added `scripts/reconcile_ws_rest_artifact.py`: read-only SQLite access to real historical provider-WebSocket `@kline_1m` closed candles; bounded public REST V3 1m retrieval and existing reconciliation helper. No source blending or gap repair.
- Added manual workflow `.github/workflows/ws-rest-artifact-reconciliation.yml`. It accepts an existing capture artifact ID; default is `16053276961` from Actions run #47768373323 (7 symbols, 241 closed 1m candles per symbol). Artifact is time-limited (listed expiry 2026-12-21).
- REST fetch sequential, 1.1s pause, max 20 symbols / 1,440 candles per symbol / 24h; artifact and DB input bounded. No API keys; public market data only.
- No production imports, main.py behavior, strategies, DB/schema, dependencies, secrets, order execution, FadeHost or deployment changes. No restart required.
- Next: dispatch the manual workflow on main with artifact ID `16053276961`; inspect uploaded JSON report for overlap, missing minutes, OHLC/volume divergence. Then repeat against second capture artifact `15660041942` if first run is sound. Matrix replay reminder remains Dec 17 11:00 Moscow.


## Second WS/REST capture replay and collector timestamp root-cause — 2026-12-16
- [x] Second independent capture artifact 15660041942 replayed successfully by workflow run #49817233413 (report artifact 17009713586); 7 symbols × 241 WS candles and 241 REST candles per symbol.
- Exact-timestamp comparison remained divergent. Across the 7 symbols, zero-offset comparison had 1,676/1,687 price-mismatch candles and 1,645/1,687 volume-mismatch candles.
- Offset diagnostic convention is REST open_time = WS open_time + offset_ms. At +60,000 ms, the 7-symbol comparison had 1,680 overlaps, only 3 price mismatches and 1 volume mismatch. Per-symbol +60s mismatches: ADA 0/0, BTC 1/1, DOGE 0/0, ETH 0/0, LINK 1/0, SOL 0/0, XRP 1/0 (price/volume). This strongly supports a one-minute WS timestamp-labeling error in this capture; it does not authorize shifting historical data or changing the authoritative source.
- Read-only inspection of the original SQLite artifact confirms the first BTC kline event arrived at 2026-12-02 18:06:17.968 UTC, had no t field, and carried T=18:06:00.000. Existing collector code treated aligned T as an exclusive close boundary, assigned minute_ts=18:05:00, and considered the row closed because T was already older than the 2s grace. The saved OHLCV instead matches REST candle open time 18:06. The same first-event pattern was observed across all seven symbols.
- Independent cross-check of the first capture artifact 16053276961 confirms the same shape: all seven first kline events arrived around 2026-12-07 07:01:13 UTC with no t and T=07:01:00; the collector's first stored candle was labeled 07:00. The one-minute early label is therefore reproducible in both historical captures.
- Collector source is scripts/market_data_collector.py on research branch research/market-walkforward-regimes; it is not present on production main. The capture workflow checks out that research branch. Therefore this defect affects research capture artifacts, not Strategy B's REST-authoritative production candle path.
- PR #197 opened against research/market-walkforward-regimes: https://github.com/danil0555/gold-bot/pull/197. Proposed research-only fix buffers minute-aligned T-only updates as the current active candle, persists the last snapshot only after the next minute arrives, and discards incomplete bars across reconnect/shutdown. The documented t + T path and non-aligned inclusive-close fallback remain separate.
- PR #197 exact-head CI run #49834098474 is running against 18f1a0ed722d0dab4dc74edd37d054d6ff88811e; do not merge until exact-head CI and code review pass. First run #49833924816 was canceled after the PR branch was updated and is not the final validation.
- Safety: no main.py, Strategy B, production runtime, DB/schema, dependencies, FadeHost, Telegram, order execution, or trading authorization changes. No production deploy/restart. Strategy B remains REST-authoritative; no source blending or timestamp correction of historical rows.
- Next gate after PR #197 CI passes: run a fresh 2.5–4.5h capture from the corrected research branch, then replay its new artifact against REST and verify exact timestamps/OHLCV. Keep this research-only; only consider production implications after independent validation.


## Chat №37 — corrected volatility-normalized multi-asset replay — 2026-12-31
- PR #360 Draft/open/unmerged; latest head at checkpoint `f130a68e29e7ad3f8632f0a94a86e49661f3257f`, base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`. It is stacked on PR #359's forward-window branch and should not merge before #359.
- Initial #360 research test failed due literal escaped newlines; fixed in test and research module. Deeper audit then found detectedAt was still mapped to the trigger candle. Both MFE/MAE and normalized evaluators now map signal close to the next candle open, evaluate exactly five full post-signal bars, and require 20 complete prior TR observations. Boundary fixtures exclude trigger candle and sixth post-signal candle. Research workflow #52960601423 SUCCESS on exact head. Python validation #52960601417 was still running at last poll; verify before claiming success.
- Replayed existing archive #18318026137; ZIP SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`. 15 symbols, 90 days (2026-10-02 08:34Z to 2026-12-31 08:34Z exclusive); 12 continuous histories, XRP/BNB/LINK each have one 1,440-minute gap processed as separate segments. Reimplemented frozen v2 detector and matched event counts/family totals for all 15 symbols.
- Normalized results: GOLD LONG/SHORT median signed close 0.000 ATR; favorable >=1 ATR 61.9%/61.5%, adverse >=1 ATR 60.8%/60.8%. BTC and BNB medians negative; ADA weak; TRX favorable and adverse both high. First-60 vs last-30 comparison shows no stable positive close edge. GOLD impulse family has highest favorable rate (67.3%) but adverse 63.3%, median signed close +0.025 ATR. ATR here is a past-only 20-bar median true-range proxy, not Wilder ATR.
- These are overlapping OHLC candidate markouts, not fills, win rates or net PnL; no spread, order book, fees, funding, slippage or execution model. No strategy/signal/production changes. No Worker, D1, Telegram, Pages, FadeHost or exchange changes. No new archive download.
- Full report: `chat_history/2026-12-31-chat-37-normalized-multiasset-outcomes.md`.


## Chat №38 — replay verification and macro data sources — 2026-12-31
- PR #360 exact head `f130a68e29e7ad3f8632f0a94a86e49661f3257f`: research workflow #52960601423 SUCCESS; Python validation #52960601417 SUCCESS (35 steps, no failures/cancellations). PR #360 Draft/open/unmerged; PR #359 Draft/open/unmerged. PR #360 targets main and contains both forward-window correction and normalized evaluator; do not merge without resolving stacking/merge ordering.
- Re-downloaded existing artifact #18318026137, SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`. Independent local replay of frozen v2 detector matched raw event counts and per-family totals for all 15/15 instruments. Corrected mapping: signal close timestamp maps to next candle open; outcomes use exactly next five full M1 candles. ATR proxy = median of 20 true ranges strictly before trigger candle. Segments remain isolated across gaps.
- Independent corrected replay confirms normalized metrics saved in chat №37 report. GOLD LONG/SHORT: favorable >=1 ATR 61.9%/61.5%, adverse >=1 ATR 60.8%/60.8%, median signed close 0 ATR both. BTC and BNB signed close medians negative; ADA weak; TRX favorable and adverse both high. GOLD impulse family 67.3% favorable, 63.3% adverse, +0.025 ATR median signed close. No demonstrated edge or net profitability.
- Macro data audit: Official Treasury yield feed is daily only; do not interpolate to M1/M5. London Strategic Edge offers intraday US10Y 1m/5m on a free personal-use API plan but requires account and self-issued API key; provider-generated, not official Treasury. No account/key created. Candl Replay advertises DXY 1m historical CSV in UTC, no signup; DXY computed from six FX pairs with ICE formula; no live API; one month per 1m file and inconsistent statements on free history depth, so verify 90-day availability before use. Raw data cannot be redistributed under provider terms.
- BingX exposes public klines/trades/orderbook and derivatives market stats, but newly announced liquidation/OI/long-short ratio endpoints return latest snapshots only and require signed auth; no historical replay for 90d.
- Full report: `chat_history/2026-12-31-chat-38-replay-verification-and-macro-data-sources.md`. No runtime/strategy/Worker/D1/Telegram/Pages/FadeHost/exchange changes; no PR merge or deployment.


## GOLD SCALPER continuation — chat №43 (2026-12-31)
- Re-read full chat reports #40, #41 and #42 before continuing. #42 report is `chat_history/2026-12-31-chat-42-candl-dxy-export-path.md`.
- Current Candl data tab confirms DXY in free candle CSV markets, 1M timeframe and one month per M1 file. However its FAQ says Free covers only the last 12 months; CSV landing page and 9 Dec changelog say all history since 2016 is free and include bid/ask. This provider documentation conflict remains unresolved without an actual download.
- Current page extraction still exposes only a Download candles button, no href/action/CSV endpoint. Current toolset has no JS-capable browser/DevTools network inspection action. Local direct HTTP attempt failed DNS resolution. Open-source intradayinvestor/Candl is only a data-agnostic chart library, not the Candl Replay website/data backend.
- No DXY CSV downloaded, no SHA-256, no DXY→GOLD study. Do not invent endpoint or treat page claims as data access.
- Next: resume only when JS-capable browser/network inspection or a verified public export endpoint is available. Do not ask user to create account/key or pay. Preserve GOLD window 2026-10-02 08:34 UTC—2026-12-31 08:34 UTC and existing validation gates.
- No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, workflow, migration, deployment or PR merge changes. PR #360 remains Draft/open/unmerged; #359 superseded; #355 external GET 503 unresolved.
- Report: `chat_history/2026-12-31-chat-43-candl-export-access-audit.md`; INDEX updated.


## GOLD session stratification — chat №44 (2026-12-31)
- Re-downloaded and SHA-256 verified artifact 18318026137: `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`. GOLD archive 129,600 continuous M1 rows, 2026-10-02 08:34 UTC—2026-12-31 08:34 UTC.
- Replayed frozen `gold-m1-movement-events-v2` and deduplicated timestamp+side. 26,963 complete GOLD candidate outcomes (summary has 26,964 candidates; one right-censored at archive end).
- Coarse UTC session buckets: Asia 00–07, Europe 07–13, US 13–21, Late 21–24. Five full M1 outcomes after trigger candle; next M1 open as reference entry; 1 ATR excursion threshold from median true range baseline based on 19 true-range observations inside 20 bars strictly before trigger.
- GOLD LONG close-positive by session: Asia 50.7% (n4051), Europe 46.1% (n3283), US 49.6% (n4363), Late 47.7% (n1893). SHORT: 49.8% (n3906), 47.9% (n3335), 47.9% (n4262), 49.9% (n1870).
- Weighted totals: LONG n=13,590, close-positive 48.8%, favourable >=1 ATR 60.2%, adverse >=1 ATR 58.3%; SHORT n=13,373, close-positive 48.7%, favourable 59.6%, adverse 58.4%.
- No session shows convincing directional continuation; Late session has high favourable excursions but equally high or higher adverse excursions. Volatility, not a proven edge. Do not session-gate or alter strategy from this descriptive re-slice.
- Markouts are not fills or net PnL; no bid/ask, spread, depth, fees, funding, latency or slippage. Same 90d archive, no independent OOS.
- Report `chat_history/2026-12-31-chat-44-gold-session-stratification.md`; INDEX updated. No strategy/app/Worker/D1/Telegram/Pages/FadeHost/exchange/production/secrets/workflows/migrations/deployments/PR merges changed.


## GOLD event-family temporal stability — chat №45 (2027-01-01)
- Re-downloaded artifact #18318026137 and verified ZIP SHA-256 `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`. GOLD archive 129,600 continuous M1 rows, 2026-10-02 08:34 UTC—2026-12-31 08:34 UTC exclusive. Frozen detector source `movement-event-detector.mjs` SHA `df72e0a854b636110f5594cce3db8984acb52ae7`.
- Independent replay matched exact frozen v2 totals: 32,203 raw events; IMPULSE_EXPANSION 12,276; RANGE_BREAKOUT 11,453; FAILED_BREAKOUT_REVERSAL 6,596; PRE_BREAKOUT_COMPRESSION 1,878; 26,964 unique timestamp+side candidates.
- Compared first 60 days vs last 30 days (cutoff 2026-12-01 08:34 UTC), preserving trigger-close→next-M1-open mapping, five full post-signal bars, prior-only median true-range ATR proxy, and no gap stitching. IMPULSE_EXPANSION favourable ≥1 ATR fell from 69.5% LONG/68.6% SHORT to 63.6%/63.6%; adverse remained 62.3–64.1%; median signed close shrank from +0.167/0.000 ATR to 0/0. RANGE_BREAKOUT weakened, especially SHORT (favourable 61.2%→56.8%, median signed close -0.002→-0.132 ATR). FAILED_BREAKOUT_REVERSAL had no stable directional close edge. PRE_BREAKOUT_COMPRESSION weak/small; SHORT median +0.032→-0.125 ATR.
- Coarse UTC session cross-check: most family/session positive-close rates near/below 50%; Late session raised favourable and adverse excursion together. Small PRE_BREAKOUT_COMPRESSION Asia exception is not temporally confirmed.
- Conclusion: no family shows robust positive directional markout and acceptable favourable/adverse balance across both periods. IMPULSE_EXPANSION remains descriptive opportunity/volatility detector only, not validated entry signal. No family/session gating, threshold tuning or strategy change.
- Outcomes are overlapping OHLC candle markouts, not fills, win rates or net PnL; no Bid/Ask, spread, depth, fees, funding, latency or slippage. Report: `chat_history/2027-01-01-chat-45-gold-event-family-temporal-stability.md`.
- No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, migrations, workflows, deployments or PR merges changed. PR #360 remains Draft/open/unmerged; PR #359 superseded; PR #355 external GET 503 unresolved.


## GOLD SCALPER — чат №46 (2027-01-01): аудит данных исполнимой экономики
- Проверены artifact #18318026137 (90d multi-asset): только candles.json.gz + summary.json; OHLCV fields open_time/open/high/low/close/volume. Исторических Bid/Ask, quotes, order-book depth или trades нет. ZIP SHA-256 d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645.
- Проверен artifact #18206395173: contract_price_1m, mark_price_1m, funding_history; 14 символов × 15,731 contract/mark rows (около 11 дней), без Bid/Ask и depth.
- В main есть manual-only .github/workflows/microstructure-capture.yml для public BingX trades/depth/candles/derivatives, 2.5–4.5h, но checkout использует плавающую research/market-walkforward-regimes ref. Не запускать до фиксации/проверки exact SHA и schema. Capture не запускался.
- Вывод: net PnL/исполняемую экономику на имеющихся 90d свечах оценить нельзя. Следующий шаг — подготовить exact-SHA read-only microstructure capture, затем spread/depth/adverse-selection/slippage и LONG/SHORT net markout. Параллельно продолжать event timing без tuning frozen thresholds.
- PR #360 Draft/open/unmerged; PR #359 superseded. No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, workflows, migrations or deployments changed.
- Report: chat_history/2027-01-01-chat-46-executable-economics-data-audit.md.


## GOLD SCALPER — чат №46: дополнительный аудит capture workflow
- Exact head research/market-walkforward-regimes = d90b12e03da7190d8d0a6a3332e6fbe902195bd7; collector blob a580bc5e78639bf859b8674ce911f47217b6ee21. Research workflow checkout не pin-ит SHA; inputs.symbols и duration_hours напрямую интерполируются в shell-команду после env validation — потенциальная command injection. Main workflow также напрямую интерполирует inputs в shell. Не dispatch до исправления; требуются env passing, strict validation, explicit contents:read and exact SHA checkout.
- Collector accepts any `-USDT` symbol. BingX official pair list confirms NCCOGOLD2USD/USDT exists, but public API contract metadata/market-data endpoint not yet verified. Default capture universe excludes GOLD; custom symbols must include NCCOGOLD2USD-USDT.
- Event-study's 12 bps is a fixed assumed deduction, not measured execution cost or verified user fee. Spread/depth cost profile is only quote/depth proxy, not fill simulation/net PnL.
- No workflow edit, dispatch, credentials, data capture, production/runtime/strategy changes. User's generic continue was not treated as explicit permission for workflow changes/dispatch.


## GOLD SCALPER — чат №46: исправление capture workflow
- Исправлена реальная проблема только в research workflow: direct shell interpolation of inputs.symbols/duration_hours. New branch `research/fix-microstructure-capture-inputs-20270101`, based on `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`; commit `14d2180449daf53174d67d6deed14369f4152f32`; workflow blob `671059bd89c1eca05f01272d6ed90de59f4ea8fe`.
- Workflow inputs passed via step env and quoted shell vars; strict symbol regex, duplicate/length checks and finite duration/fee validation added; checkout ref explicitly `${{ github.sha }}`.
- Corrected previous false findings: original research workflow already had `permissions: contents: read`; checkout without ref defaults to event SHA; main workflow already passed inputs via env and quoted shell variables. Main unchanged.
- Workflow not dispatched; no CI runtime/YAML test claimed; no capture. Branch unmerged; no production/runtime/strategy changes.


## GOLD SCALPER — чат №47
- PR #361 был создан с неверной старой base history (127 commits/44 files относительно main); закрыт без merge. Не считать его текущим.
- Correct PR #362: draft/open/unmerged, branch `research/fix-microstructure-capture-main-20270101`, head `9325f4a7e319f94b5a8c649701ebb299fe7395b1`, base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`; compare 1 commit / 1 file only. Workflow blob `f0bb7a2443a1a2b9fc2eb619d7e3c93ab9280d3d`.
- Capture workflow pins collector checkout to `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`, keeps input env/quoted shell variables, validates finite duration, 2–20 unique strict USDT-M symbols, preserves `contents: read`.
- Python validation run #53178198445 on exact head was in progress at last check (syntax job 4 steps complete); do not claim success until final run/jobs checked.
- No capture dispatch, no data collection, no secrets/production/strategy changes. Before future authorized capture, verify BingX public API metadata for `NCCOGOLD2USD-USDT` and supply GOLD plus liquid controls.


## GOLD SCALPER — чат №48 (2027-01-01): консолидация BingX capture workflow
- В docs уже был отчёт чата №47, поэтому продолжена нумерация №48; не перезаписывать №47.
- PR #363 (branch `research/fix-microstructure-capture-inputs-20270101`, head `bf922f8f44181577e4cb1aa044ff24d24806731a`, base research branch) создан как дубликат и закрыт без merge. Не использовать.
- Правильный PR #362, branch `research/fix-microstructure-capture-main-20270101`, base main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`, остаётся Draft/open/unmerged. Дополнен default GOLD `NCCOGOLD2USD-USDT` + BTC/ETH/SOL и read-only fail-closed preflight к BingX public `GET /openApi/swap/v2/quote/contracts` (проверяет presence + status==1).
- Exact head `83a7b0a255da5adcd0da4f1ecfa7daef56fd08d9`; workflow blob `8f23f074c510eef5a8adbbbf04fafd6b616ba372`; compare main: 2 commits ahead, 0 behind, 1 workflow file only. Collector source pinned `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`.
- BingX docs confirm endpoint public/no API key and contract metadata response; live API response for GOLD not yet retrieved. Only workflow preflight can confirm actual symbol availability; no API query executed successfully in this chat.
- Python validation run #53178562298 on exact head was queued at report time. No CI success claimed. Capture workflow not dispatched; no market data capture, credentials, production, D1, Telegram, strategy, orders, migrations or deployment changes.
- Report `chat_history/2027-01-01-chat-48-bingx-capture-pr-consolidation.md`.

- Дополнение в PR #362: GOLD non-crypto trading schedule проверяется через /openApi/swap/v1/quote/tradingSchedule; fail closed unless marketStatus=open. Точный head 83a7b0a255da5adcd0da4f1ecfa7daef56fd08d9; Python validation #53178674302 in progress; live API preflight не выполнялся.


## GOLD SCALPER — continuation after chat №48 (2027-01-01)
- Re-read saved reports #47 and #48, INDEX and latest context supplement. These are concise project summaries, not full raw chat transcripts.
- PR #362 exact head `83a7b0a255da5adcd0da4f1ecfa7daef56fd08d9` had Python validation #53178674302 SUCCESS; only `syntax` job ran, all required deterministic steps succeeded, optional research steps skipped.
- Static review then found two fail-open input cases in `.github/workflows/microstructure-capture.yml`: blank comma-separated symbol entries were ignored; missing contract metadata `status` defaulted to active. Fixed both in commit `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`; workflow blob `35150058f71734bd1e43b44d7957d2939546d471`. Now empty tokens rejected, metadata preflight repeats symbol format/count/duplicate validation, and status must be explicitly integer 1.
- Compare from main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`: 4 commits ahead, 0 behind, only workflow file changed. New SHA has no discovered Actions run or commit status yet; do not claim it is CI-green.
- BingX API reference says contract metadata `data` is an array and `status` is integer; tradingSchedule `data` is also array and marketStatus is open/close/pause. Live API request still not performed; GOLD not confirmed.
- PR #362 remains Draft/open/unmerged by last observed state; PRs #361/#363 closed without merge. No capture dispatch, no market data collection, no merge/deployment/production/credentials/strategy/orders changes.
- Next: verify static YAML/embedded Python and check CI for exact new SHA; do not dispatch the multi-hour read-only capture without separate explicit user authorization.

- Follow-up static validation on `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`: fetched workflow snapshot parsed with PyYAML 6.0.3; both embedded Python blocks parse via AST. This is local syntax validation only, not Actions CI or live API evidence.
- Next: wait/check exact-SHA CI for e34bc25...; do not dispatch the manual read-only market capture without separate explicit user authorization.


## GOLD SCALPER — чат №49 (2027-01-01)
- Прочитаны сохранённые отчёты #47/#48, INDEX и latest context supplement. Это краткие summaries, не полные дословные транскрипты.
- На exact SHA 83a7b0a255da5adcd0da4f1ecfa7daef56fd08d9 Python validation #53178674302 SUCCESS (единственная job syntax; обязательные детерминированные шаги success, optional research steps skipped).
- Static audit workflow выявил fail-open: отсутствующий BingX contract status принимался как active; пустые comma-separated symbols игнорировались. Исправлено в commit e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65; blob 35150058f71734bd1e43b44d7957d2939546d471.
- Новый SHA compare с main baadab9eec8a5fe34bc4999b4e5a372171ef3e8c: 4 ahead / 0 behind, изменён один workflow. YAML snapshot parsed with PyYAML 6.0.3; embedded Python snippets parsed with AST. Это не GitHub Actions CI.
- Для e34bc25... не найдено GitHub Actions runs (push/pull_request) и combined commit statuses пусты. Не утверждать, что новый SHA CI-green.
- BingX docs confirm contracts data array + integer status, tradingSchedule data array + marketStatus open/close/pause. Live GET не выполнялся, GOLD availability не подтверждена.
- PR #362 остаётся последним известным Draft/open/unmerged; #361/#363 закрыты без merge. Capture не dispatch-ился; нет market data, credentials, secrets, production, deployment, D1, Telegram, strategy или orders changes.
- Следующий шаг: проверить Actions/status для exact e34bc25...; не запускать multi-hour capture без отдельного явного разрешения.


## GOLD SCALPER — chat №50 continuation (2027-01-02)
- Exact SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65` passed GitHub Actions Python validation run #53178993995 (pull_request event), job `syntax` SUCCESS. Required deterministic steps all success; optional benchmark/online research/live diagnostic/backtest stages skipped.
- PR #362 description updated with exact SHA/run link and clear passed/skipped distinction. PR remains Draft/open/unmerged.
- BingX docs current: contract metadata status integer 1/0; tradingSchedule is only for eligible non-crypto/TradFi contracts and may return 109419 for unsupported symbols. Do not interpret 109419 as market close or silently bypass.
- Attempted read-only GET to both public BingX endpoints for NCCOGOLD2USD-USDT; both failed before HTTP response due DNS resolution failure in current environment. No live contract/schedule data obtained; GOLD endpoint eligibility unresolved.
- No workflow dispatch, market capture, merge, production/deployment, secrets, D1, Telegram, strategy/risk/orders changes.
- Next: verify GOLD contract classification / tradingSchedule eligibility from an environment with network access; retain fail-closed behavior until resolved. Separate explicit approval required for multi-hour capture.


## GOLD SCALPER — чат №52 (2027-01-02): позиционирование и order-flow индикаторы
- Проверен текущий read-only BingX capture run #53207653597 (run #15), exact SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`, branch `research/fix-microstructure-capture-main-20270101`. Job ID `164768987893`: setup/checkout/deps/validation/BingX contract preflight success; GOLD schedule preflight code=0, `marketStatus=open`; capture step still in_progress, report/artifact steps pending, artifacts list empty. Job logs endpoint returned BlobNotFound/404; do not claim log review or collection completion. Do not restart.
- User explicitly authorized this bounded read-only capture for GOLD/BTC/ETH/SOL. This does not authorize PR merge, production, Worker/D1/Telegram, secrets, strategy/risk or orders.
- Current BingX docs: public no-key endpoints support contract metadata, depth, recent trades, klines, funding/mark and current OI. Trade fields include `quoteQty`, `isBuyerMaker`; false means buyer taker, true means seller taker. Public data do not identify individual traders or their legal status.
- Total OI is paired long+short outstanding contracts, not net directional positioning. OI rise alone cannot establish that longs or shorts entered.
- Historical OI and L/S history (`ACCOUNT`, `USER`, `POSITION`) plus liquidation analytics require HMAC-SHA256 signed Read API access. New market-wide liquidation/top-trader analytics require signature and return latest snapshots, not historical replay. No API key created; do not ask user to create one at this stage.
- CFTC COT is weekly context (Tuesday positions, generally Friday publication), categories based on predominant business purpose, not an identity feed and not a 5m signal.
- Proposed research-only indicators: signed aggressor-flow delta/CVD; depth imbalance by bps bands + spread/microprice; OI×price regime hypotheses; rolling large-print outliers (never label as institutions); absorption candidate requiring persistent depth response; failed-breakout/liquidity-sweep detector; crowding series only if signed read-only source later becomes available and symbol is supported.
- Validation: preserve raw timestamps, freshness/gaps/reconnects; distinguish facts/proxies/hypotheses; freeze definitions before chronological replay and holdout; separate LONG/SHORT and 1/5/10/15m; include executable costs. No signal integration until independent net edge.
- Report: `chat_history/2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md`; index updated.
- No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, credentials, migrations, deployment, PR merge or order changes. No indicator implemented/enabled.
- Next: wait for run #53207653597 completion; download and validate artifacts (SQLite integrity/schema, symbol/time coverage, trade/depth cadence, freshness/gaps) before analysis.


### Chat №52 — additional capture/evaluator source audit
- Exact collector `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`: public `/openApi/swap/v2/quote/openInterest.data.openInterest` is quote-currency USDT/USDC notional, but collector stores it in SQLite column `open_interest_base`. Percentage changes remain scale-invariant, but unit label is wrong; never display as base units. Must correct schema/metadata before product use.
- Derivatives polling every 30s; minute evaluator uses backward `merge_asof` with 120s tolerance. Must validate per-row OI freshness/coverage and gaps; this is not 1m participant-position data.
- Depth features are top 5/top 20 levels by count, not fixed bps distance bands; not directly comparable cross-symbol. WebSocket partial `@depth20@500ms` plus minute averages cannot reconstruct sequence-consistent queue or exact fills/market impact.
- Trade taker semantics: `m=true` buyer maker → seller taker; `m=false` buyer taker. Collector estimates quote turnover as price*qty; verify contract-specific units for GOLD before treating as USDT notional.
- Event-study subtracts fixed 12 bps only as a scenario assumption; not measured user fees, spread, depth slippage or fills. No live signal integration.
- Official current BingX docs: public OI endpoint `openInterest` is quote-currency notional; authenticated historical OI endpoint returns both base quantity and quote notional; L/S history series ACCOUNT/USER/POSITION available only for chart-supported symbols and documented sampling often hourly, not M1 crowd feed.
- Run #53207653597 still in_progress at last check; capture active, event-study/artifact steps pending, no artifacts. Job log download returns Azure BlobNotFound while active. Do not restart.
- Chat #52 report updated with these caveats; INDEX updated. No strategy/app/Worker/D1/Telegram/production/secrets/deploy/merge/order changes.


### Chat №52 continuity protocol and market-behaviour research (2027-01-02)
- User explicitly requires robust cross-chat continuity because Free-plan limits and occasional stopped/hung responses can cause context loss. Treat saving as part of the task: update the detailed chat report, `chat_history/INDEX.md`, and this file; then fetch all three again and verify exact content/blob SHAs. Never claim saved before read-back verification.
- Current working chat is №52; next newly opened work chat is №53. Same-chat continuation does not increment the number.
- Each checkpoint must retain objective, last confirmed state, exact run/commit/artifact IDs and hashes, completed vs pending actions, decisions/rejected hypotheses, permissions/safety boundaries, unresolved questions and one next action. New chat starts by recovering latest report, INDEX and BOT_CONTEXT; avoid redundant checks and do not assume an interrupted operation completed.
- Research track to run in parallel with the existing GOLD strategy, isolated from primary/live signals until validated: liquidity/stop sweeps and failed breakouts; spoofing/layering; absorption/iceberg/replenishment candidates; liquidation cascades; price/OI/funding regimes; aggressive flow/CVD and large-print outliers; crowding/position ratios; macro/news/political and central-bank communication; FX benchmark fixes/interventions/fragmented liquidity; cross-asset transmission.
- Each hypothesis needs a pre-event operational definition, observable inputs and limits, timestamp/latency checks, LONG/SHORT-separated outcomes, 1/3/5/10m markouts, favourable/adverse excursions, realistic measured costs where available, baseline, false-positive rate, coverage and independent chronological holdout. No hindsight labels.
- Never infer named institutional identity from public trades, institutionality from a large print, spoofing from one book snapshot, or opening direction from OI alone. Treat all as proxies/candidates. FX has no single complete global spot order book; venue-specific validation is required.
- No API-key creation, strategy/signal integration, Mini App/Worker/D1/Telegram/Pages/FadeHost changes, deployment, merge or real orders are authorized by this research request.
- Immediate next action: recheck already-authorized read-only BingX run #53207653597 at exact SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`; fetch and validate artifacts only if complete. Do not restart or dispatch another capture without separate explicit authorization. In parallel prepare the research/data matrix; no new indicator is implemented or enabled.


### Research Map v1 — market behaviour mechanisms
- Detailed taxonomy added to chat #52 report: liquidity/stop sweeps; spoofing/layering; absorption/iceberg candidates; liquidation cascades; price/OI/funding regimes; aggressive flow/CVD; large-print outliers; failed breakouts/crowd traps; macro/political/central-bank shocks; FX fixing/intervention/fragmentation; cross-asset transmission.
- For each, report observable evidence, candidate detector, confounders and what cannot be inferred. No narrative-only or hindsight-labelled pattern is treated as predictive.
- Evidence grades: L0 narrative; L1 reproducible observable anomaly; L2 in-sample event association; L3 frozen detector with chronological out-of-sample predictive evidence and false-positive/coverage accounting; L4 executable evidence after contemporaneous bid/ask, depth, fees, funding, latency and conservative fills. No current hypothesis has reached L3/L4. L3 may enter shadow candidate ranking; L4 is required before considering future signal integration, with separate approval.
- Common protocol: freeze detector before test; UTC/freshness checks; separate LONG/SHORT; 1/3/5/10m markouts and favourable/adverse excursion; baseline and matched controls; chronological holdout; account for overlapping events; no holdout tuning; never equate depth proxy with realized fills.
- Data priorities: validate already-authorized short BingX capture; correct quote-notional OI field naming (`open_interest_base` is misleading); compute notional depth in fixed mid-distance bps bands rather than top-N level counts; preserve raw trade/book timestamps and gaps; defer signed historical crowd API/key until a demonstrated need and symbol/time-resolution support are established. No key created.


## Chat №52 — market-behavior research addendum (2027-01-02)
- User requires strong continuity across Free-plan chat limits/hangs. Treat durable documentation as part of every work cycle: save detailed chat report, update INDEX and BOT_CONTEXT_LATEST, then fetch all three again and verify. Current work chat #52; next new work chat #53. Do not claim persistence until exact files are re-read.
- Primary-source research confirmed documented market misconduct and market-structure effects:
  - CFTC precious-metals futures spoofing order (2018): https://www.cftc.gov/PressRoom/PressReleases/7818-18
  - CFTC WTI futures spoofing order (2023): https://www.cftc.gov/PressRoom/PressReleases/8760-23
  - FCA FX 4pm fix empirical study: https://www.fca.org.uk/publications/occasional-papers/occasional-paper-no-46-fixing-fix-assessing-effectiveness-4pm-fix
  - FCA FX enforcement: https://www.fca.org.uk/news/press-releases/fca-fines-five-banks-billion-fx-failings-and-announces-industry-wide-remediation-programme
  - BIS 2025 FX execution landscape: https://www.bis.org/publications/qr-202512/fx-trade-execution-landscape-through-prism-2025-bis-triennial-survey
  - BIS FX market structure WP1094: https://www.bis.org/publ/work1094.htm
  - BIS customer order-flow WP405: https://www.bis.org/publ/work405.htm
- Detector specifications added to chat_history/2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md:
  - Liquidity Sweep / Stop-run candidate: prior-only local level, penetration buffer normalized by ATR/spread, unusual taker flow, reclaim/failure vs hold, 1/3/5/10m markouts and matched breakout controls.
  - Absorption Candidate: extreme signed taker notional with muted mid-price response and possible opposing depth replenishment; distinguish observed flow-impact failure from stronger passive-absorption proxy.
  - Spoofing/Layering Candidate: requires order-level add/modify/cancel history, IDs/timestamps/fills; current depth snapshots cannot prove spoofing or participant intent. Current BingX capture supports only weak depth-instability proxies if snapshot matching is reliable.
  - Liquidation cascade proxy must not be labelled a confirmed liquidation cascade without historical liquidation events; price/flow/OI conjunction is only liquidation-pressure candidate.
  - Forex is fragmented OTC; no single public book, so any study must name its venue/instrument/data provider.
- Research priority: validate authorized BingX capture first; if quality sufficient, offline tests for liquidity sweep and absorption candidates on GOLD/BTC/ETH/SOL. No strategy/Mini App integration. No API key, production change, deploy, merge, or orders.
- Run #53207653597 (SHA e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65) remained in_progress at latest poll; capture step active, report/uploads pending, no artifacts. Job logs endpoint returned Azure BlobNotFound/404. Do not restart without new explicit permission.
- Documentation update commits: report 838fd06bc4db796cea65d08d22ba5dd03ce74f5d; INDEX 92fc5c145dcf88fcd80ebab11537732b40cac75d. BOT_CONTEXT update follows and must be re-read after commit.


## Chat №52 — code-level audit of BingX capture pipeline
- Read-only review of workflow `.github/workflows/microstructure-capture.yml` at `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`, collector `scripts/market_data_collector.py` and event study `scripts/microstructure_event_study.py` at pinned checkout `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`. No code changed.
- Collector subscribes to `@depth20@500ms`, `@trade`, `@kline_1m`; stores minute CVD/taker imbalance, top-5/top-20 depth notionals/imbalances, spread, microprice offset and closed M1 candles. REST reconciles recent closed klines. Derivatives poll configured 30s but sequentially across symbols and REST calls; actual cadence must be measured.
- Known OI schema issue confirmed: API `openInterest` is quote-currency notional but stored as `open_interest_base`. Percentage changes scale invariant; never label as base quantity. Event-study backward merges OI with tolerance 120s, so measure snapshot age and stale gaps.
- Depth snapshots do not contain order IDs/add-cancel-modify events; cannot prove spoofing/layering/iceberg or exact fills. Top-N levels not fixed distance bands. GOLD `price*qty` quote notional requires contract quantity-semantics validation.
- Existing event study has four exploratory definitions: sell absorption LONG, buy absorption SHORT, bid support LONG, rising-OI + seller flow SHORT hypothesis. Past-only 120m rolling quantiles/min 60; exact minute gap segmentation; 5m event thinning; horizons 1/5/15m; 24h clustered uncertainty. Four time clusters are not robust generalization. Fixed 12bps is a scenario deduction, not measured execution cost/net PnL.
- Existing event-study script has no explicit liquidity-sweep detector. Add separately after data validation; use prior-only levels, normalized penetration, taker-flow confirmation, reclaim/hold classes, matched controls. OI rise does not identify whether new positions are long or short; no proof of liquidation cascade.
- Run #53207653597 at last check still in_progress, capture active, report/uploads pending, no artifacts; logs unavailable (Azure BlobNotFound/404). Workflow timeout 300 minutes; default capture 4 hours. Do not restart without new explicit permission.
- Documentation code-audit addendum commit `0a828f037d8c40f8dfb2beba62dc304ed7a92813`; INDEX commit `b5e7f1a3de2819eec0c2c9dbc9b6a551d50d164c`. Must re-fetch BOT_CONTEXT, report and INDEX after context write to verify.


## Chat №52 — first market-behavior observation code in Mini App (2027-01-02)
- User says prior two-day estimate elapsed and asks to move safe research components into working code faster. Acknowledge prior timing estimate was not reliable; implement proven observation plumbing without waiting for the long capture where existing public depth/candle feeds suffice.
- Draft PR #355 (`integration/miniapp-clean-main-20261230`) now contains a read-only Market Behavior panel. Current exact branch head at last check: `c8d4dda2829d4bb940ba149132697142a8dfb652`. PR remains Draft/open/unmerged, base main is behind/diverged, mergeable=false. No merge or production publish.
- New `miniapp/gold/market-behavior.mjs`: `calculateBookPressure` (top-5/top-20 notional imbalance, spread bps, microprice offset; requires fresh <=10s depth, >=20 ordered levels; fail-closed), `detectLiquiditySweep` (last closed M1 candle vs prior 20-bar high/low, prior-only median true-range normalization, wick/reclaim condition, gaps/stale bars fail-closed). UI shows observation candidates only.
- New panel in `miniapp/gold/index.html`, styles in `gold.css`, rendering in `gold.js`. Uses existing public endpoints and current refresh loops; no new API keys/endpoints. Cache token `gold-release-market-behavior-20270102-1`. Tests in `market-behavior.test.mjs` and expanded `multi-market.test.mjs`; workflow checks syntax, tests and copies module into preview artifact.
- Explicitly not added: CVD/aggressor flow (no trade tape route in current GOLD Mini App proxy yet), spoofing (no order-level add/cancel/modify feed), OI/liq cascades (capture units/cadence not validated). No new module dependency from `engine.js` or `forecast-stream.js`; no change to signals, entry checks, Paper Engine, risk or order execution. All observations are non-signals and do not identify institutions or prove stop-hunting.
- CI: exact current head run #53212181974 IN_PROGRESS at last check. On exact SHA, Node syntax, deterministic Worker tests, deterministic GOLD tests and Chromium Mini App smoke succeeded; mobile WebKit was in progress, GOLD SCALPER browser smokes and static artifact checks pending. Earlier full run #53211905029 on predecessor SHA `93cf0c292a963a611c8af35807f74507c2a44b9a` completed SUCCESS, but final depth completeness hardening is not covered by that run.
- GOLD Collector validation #53211905047 on predecessor SHA succeeded. External GET smoke #53211905147 failed with HTTP 503 `forecast_history_unavailable`; this is a known Collector runtime dependency and is separate from frontend observation code.
- Authorized microstructure capture run #53207653597 still in_progress at last check, no artifacts; do not restart. Needed for trade-flow/CVD and historical microstructure study, not for current live top-of-book/candle panel.
- Documentation report updated at commit `69b77e70a0b95eb22a0248ea1f12524b9e2a3440`; INDEX updated at `40f4ad16ba7ac570900d881db48abcfc5a087570`; BOT_CONTEXT update follows and must be fetched again to verify. Next action: finish exact-head CI #53212181974, inspect all steps/artifact, update PR #355 body and continue with trade tape/CVD only after verifying public feed/contract quantity semantics.


## Chat №52 — final market-behavior Mini App validation
- Exact Mini App head `c8d4dda2829d4bb940ba149132697142a8dfb652`; run #53212181974 completed SUCCESS. All syntax, deterministic Worker/GOLD tests, root Mini App Chromium/WebKit, GOLD SCALPER Chromium/WebKit, static asset/reference verification and non-production artifact upload steps passed.
- PR #355 body updated with new read-only observation panel and exact-head CI evidence. PR remains Draft/open/unmerged and not mergeable because base main has advanced since its old base; do not merge/publish without separate approval.
- GOLD Collector integration run #53211905047 SUCCESS on predecessor SHA `93cf0c292a963a611c8af35807f74507c2a44b9a`. External GET-only smoke #53211905147 FAILED with `GET /api/forecasts` HTTP 503 `forecast_history_unavailable`, separate existing service issue.
- Authorized microstructure capture #53207653597 still in_progress, capture active, no artifacts; do not restart.
- Latest documentation commits: detailed report `a5c6263df1a36dd231e74887cb1c81b28597497e`; INDEX `59b19ca573edb48e31118baf469e36b236333610`; BOT_CONTEXT update follows and must be fetched to verify.


## Chat №52 — rolling CVD and responsive fix addendum
- Found existing public market-proxy route `GET /api/v1/trades?symbol&limit` in `miniapp/worker/src/index.js`. It supports ALLOWED crypto set (SOL/SUI/ETH included) but excludes GOLD `NCCOGOLD2USD-USDT`. It validates `fillId`, `quoteQty`/price*qty, time and `isBuyerMaker`; maps buyer-maker true to SELL taker and false to BUY taker.
- Added `calculateTradeFlow` in `miniapp/gold/market-behavior.mjs`: rolling latest 100 trade sample, CVD notional, BUY taker share, sample count and age; rejects stale >30s, duplicate/malformed/out-of-order tape. Mini App polls route every 5s for supported crypto only. GOLD CVD remains disabled until its public trade route/quantity semantics are verified from authorized capture.
- Added tests for CVD aggregation, stale/duplicate tape. Cache token now `gold-release-market-behavior-20270102-3`; API contract test updated.
- First browser run #53212979945 failed GOLD SCALPER Chromium at 320px due second status badge horizontal overflow. Fixed card-title wrapping and shortened GOLD tape badge. Do not hide this failed run; retest exact current head.
- Current branch head at last check `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`; Mini App CI #53213324845 in_progress. Node syntax, Worker tests and deterministic GOLD tests passed; Chromium smoke in progress; WebKit and GOLD SCALPER browser/static artifact checks pending. Prior #53212181974 succeeded only for previous orderbook/sweep-only version.
- No signals/risk/entry/Worker route/production integration. No spoofing/OI/liquidation detector. No deploy/merge/API key/D1/Telegram/orders. Authorized capture #53207653597 still in_progress/no artifacts; do not restart.
- Detailed report addendum commit `cbee39fb0b91cd7dc4105633331c2808f95870d2`; INDEX commit `2f9cec8d74b307d3cf33aa7e953f1f5513d47844`; BOT_CONTEXT update follows and must be fetched to verify.


## Chat №52 — final CVD Mini App validation
- Exact current integration branch head: `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`; cache token `gold-release-market-behavior-20270102-3`.
- New read-only panel includes top-5/top-20 book imbalance, spread, microprice offset, upper/lower sweep candidates from closed M1 bars, and rolling CVD over last 100 public trades for supported crypto only (SOL/SUI/ETH). CVD shows BUY taker share, sample count, age; stale >30s/invalid/duplicate/out-of-order tape fails closed. GOLD trade tape is explicitly disabled because market proxy ALLOWED excludes NCCOGOLD2USD-USDT; do not infer CVD for GOLD until route/quantity semantics validated.
- First CVD-enabled Chromium browser run failed 320px overflow due additional status tag. Fixed CSS wrap and shortened GOLD tape badge. Exact final Mini App validation #53213324845 SUCCESS on exact head: syntax, Worker tests, GOLD deterministic tests, Mini App Chromium/WebKit, GOLD SCALPER Chromium/WebKit, static asset/reference verification and non-production artifact upload all passed.
- GOLD Collector integration validation #53213324877 SUCCESS on exact same head. External GET-only Collector smoke #53213324848 FAILURE because `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`; this is an existing Collector runtime issue, separate from frontend validation.
- PR #355 body updated with CVD scope, responsive fix and exact-head CI evidence. PR remains Draft/open/unmerged/not mergeable pending base reconciliation. No deploy/merge/publication.
- Authorized capture #53207653597 still in_progress/no artifacts at last check; do not restart.
- Documentation updates: report commit `c6bbdf73824d837f108d1782233705b5afdb8d44`; INDEX commit `adc7817c2f2e368d1ffb964dbd94a36bebc739d5`; BOT_CONTEXT update follows and must be fetched to verify.
