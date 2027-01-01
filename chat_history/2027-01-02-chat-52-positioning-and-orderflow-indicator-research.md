# 2027-01-02 — чат №52: позиционирование участников и собственные order-flow индикаторы

## Статус read-only BingX capture
- Run #53207653597, workflow `Read-only BingX microstructure capture`, run #15, event `workflow_dispatch`.
- Exact branch `research/fix-microstructure-capture-main-20270101`, SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`.
- Job `capture` ID `164768987893`: setup, checkout, Python, script presence, dependency install, capture settings validation, BingX contract metadata preflight — SUCCESS. GOLD schedule preflight returned code=0 and matching `marketStatus=open`.
- Capture step still IN_PROGRESS at latest poll; event-study and artifact upload steps pending; artifact list empty. Workflow job logs fetch returned BlobNotFound/404, so no streaming log evidence. Do not restart or dispatch another capture.
- User explicitly authorized this bounded read-only capture. Authorization does not cover merge, production, Worker/D1/Telegram, secrets, strategy/risk or orders.

## Аудит доступности данных и идентификации участников
- Official BingX API docs expose public no-key endpoints for contract metadata, order book depth, recent trades, mark/funding data, klines and current open-interest snapshot. Recent trades include `quoteQty` and `isBuyerMaker`; `isBuyerMaker=false` means buyer is taker, `true` means seller is taker. Preserve endpoint-specific field names and units.
- Public trades/depth/OI do not identify a trader's legal status or classify a print as retail/institutional. A large print can be labelled only as a size outlier / large aggressive trade, not as a bank, fund or legal entity.
- Total open interest is the total outstanding contracts; every open contract has both a long and a short side. OI growth alone cannot say that net longs or net shorts entered. Interpret jointly with price, aggressor flow, funding and book response.
- BingX trading analytics endpoints for historical OI, long/short ratio history (`ACCOUNT`, `USER`, `POSITION`), liquidation heatmap/levels/statistics require HMAC-SHA256 signed Read API access. Newer market-wide liquidation map/heatmap/stats, market OI and top-trader ratio endpoints require signature and currently return latest snapshots rather than historical series. No API key was created or requested; do not make user create one at this stage.
- BingX product announcement says analytics data are aggregated market data, refreshed about once per minute; liquidation map is a model estimate; top-trader dimensions include accounts, trader count and position volume; coverage is limited to selected popular perpetual contracts. Do not assume GOLD is supported in all analytics endpoints.
- CFTC COT is a useful slow positioning context source for listed futures: positions are reported for Tuesday and generally published Friday; categories reflect trader predominant business purpose and are not an identity feed. It is not a 5-minute signal and COMEX gold futures positioning is not the same as BingX GOLD perpetual positioning.

## Предлагаемая исследовательская спецификация (не внедрена)
1. **Aggressor Flow Delta / CVD**: signed `quoteQty` from public trades; buyer-taker positive, seller-taker negative. Calculate 1m/5m/15m delta, cumulative delta, volume-normalized delta and divergence against price.
2. **Book Pressure**: notional bid/ask depth imbalance within fixed bps bands (e.g. 5/10/20 bps), spread and microprice displacement. Require synchronized, fresh depth snapshots; do not treat static REST depth as sequence-consistent WS book.
3. **OI × Price Regime**: classify joint changes (price↑/OI↑, price↑/OI↓, price↓/OI↑, price↓/OI↓) as hypotheses only, not direct long/short participant labels.
4. **Large Aggressive Prints**: rolling symbol-specific notional percentile / robust z-score; call these size outliers, not institutional trades.
5. **Absorption Candidate**: unusually high signed aggressive flow with muted price response and persistent/replenished opposing depth. Need temporal depth evidence; a single snapshot is insufficient.
6. **Liquidity Sweep / Failed Breakout**: breach of a prior local extreme plus flow/volume shock and quick close back inside. Use only information available at trigger time.
7. **Crowding**: only add BingX ACCOUNT/USER/POSITION or top-trader series if authorized Read-only API access is later made available and the symbol is supported. Never infer crowd positioning from OI alone.

## Validation rules
- Preserve raw observations and timestamps; report freshness, gaps, reconnects and coverage by symbol.
- Separate raw facts, derived proxies and hypotheses in both UI and reports.
- Freeze definitions before replay; use chronological train/validation/holdout splits and purge overlapping forward windows.
- Evaluate LONG and SHORT independently at 1/5/10/15m, including spread/depth, fees, funding, latency and conservative slippage scenarios. Do not call candle markout a fill or net PnL.
- Compare GOLD with BTC/ETH/SOL, but note GOLD has a distinct trading schedule and market structure.
- No indicator is connected to live signals until it beats a simple baseline on independent data and demonstrates executable net edge.

## Sources reviewed
- BingX public swap market API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- BingX authenticated swap analytics API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-account/api-reference.md
- BingX product announcement (17 Nov 2026): https://bingx.com/ru/support/articles/18417651640079
- CFTC Commitments of Traders: https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm
- CFTC Disaggregated explanatory notes: https://www.cftc.gov/MarketReports/CommitmentsofTraders/DisaggregatedExplanatoryNotes/index.htm

## Changes and next step
- No strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, credentials, migrations, deployment or PR merge changes.
- No API key created. No indicator implemented or enabled.
- Next: wait for run #53207653597 to complete, then download and validate artifacts (SQLite integrity/schema, symbol/time coverage, trade/depth cadence, freshness/gaps) before computing any indicator scores.


## Дополнительный source-code аудит capture/evaluator (после первоначального отчёта)
- В exact collector commit `d90b12e03da7190d8d0a6a3332e6fbe902195bd7` поле REST `/openApi/swap/v2/quote/openInterest.data.openInterest` записывается в SQLite `derivatives_snapshots.open_interest_base`. Актуальная BingX API reference определяет это поле как **notional в quote currency (USDT/USDC)**, не base-asset quantity. Относительные изменения математически не меняются при постоянной единице, но колонка названа неверно и её нельзя отображать как базовое количество. Требуется исправить имя/metadata в будущей версии evaluator до продуктового использования.
- Derivatives poll настроен на 30 секунд для четырёх символов; значения в minute panel выбираются через backward `merge_asof` с tolerance 120 секунд. При пропусках поле может быть пустым/устаревшим; отчёт обязан показать фактическую свежесть, возраст последнего OI snapshot и coverage, а не только число строк.
- Current event study computes `oi_change_5m` from the merged panel and uses 80th-percentile rolling threshold; это OI market-wide snapshot, а не long-vs-short net positions.
- Book feature aggregation currently uses top 5 / top 20 levels by count, not fixed distance bands (5/10/20 bps). This is an ordinal-depth proxy; for cross-asset comparisons it is not directly comparable because tick size, price scale and liquidity differ. Future indicator should calculate notional depth inside price-distance bands from raw depth levels.
- WS depth is subscribed as partial `@depth20@500ms`; no sequence-consistent full incremental order book or historical quote-by-quote archive is stored. Current minute averages support coarse imbalance/spread research but not precise queue reconstruction or market-impact/fill simulation.
- Trade direction semantics in the collector: WS `m=true` means buyer maker, hence seller taker; `m=false` means buyer taker. Quote turnover is currently computed as `price * qty`; verify unit semantics per contract (especially GOLD) against contract metadata and observed public trades before interpreting as USDT notional.
- Event-study evaluator's fixed 12 bps deduction is a sensitivity assumption only. It is not user-specific fees, measured round-trip spread, depth slippage or fills. Because depth is aggregated per minute, it cannot fully reconstruct executable entry/exit prices.
- Current run #53207653597 remains `in_progress`; capture step active; event study/artifact uploads pending; artifact list empty. Workflow duration is finite (input constrained to 2.5–4.5 hours, default 4h); don't restart while it is still within its authorized run window. Job log download currently returns Azure BlobNotFound while job is active, so no detailed log claims.
- Official API source reviewed: BingX market reference states public OI endpoint returns quote-currency notional; authenticated historical OI history returns both base quantity and quote notional; authenticated L/S history provides ACCOUNT/USER/POSITION series only for chart-supported symbols. The signed history endpoint samples are coarse (documented point interval often hourly), not 1-minute crowd tracking.
