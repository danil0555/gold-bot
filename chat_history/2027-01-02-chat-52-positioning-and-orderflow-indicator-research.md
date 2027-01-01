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


## Addendum — continuity and research-map operating protocol (2027-01-02)

The user explicitly asked that information from this chat be preserved as completely as practical because the Free plan may require frequent new chats and sessions can stop unexpectedly. Treat continuity as a required deliverable, not an optional recap.

### Continuity protocol
- Current working chat remains №52; the next newly opened work chat is №53. Do not increment merely because the same chat continues.
- At every meaningful stopping point, persist: current objective; exact last confirmed state; sources/artifacts/SHAs/run IDs; completed vs pending work; decisions and rejected hypotheses; safety/permission boundaries; unresolved questions; one concrete next action.
- Update this report, `chat_history/INDEX.md`, and `BOT_CONTEXT_LATEST.md` on `research/chat-35-log-20261231`. Re-fetch all three after writing and verify their contents and blob SHAs. A tool call or intention to save is not proof of persistence.
- At the start of a new work chat, recover the latest report, INDEX and BOT_CONTEXT before acting; continue from the last verified state, do not repeat completed checks without a reason, and never infer that a stopped response completed an operation.
- Distinguish confirmed facts, hypotheses, failed access attempts, and pending work. Preserve exact run IDs, commit SHAs, artifact IDs and hashes.

### Market-manipulation / participant-behaviour research direction
- Run this as a parallel research track alongside the existing GOLD strategy; do not blend unvalidated ideas into live or primary signals.
- Research map to develop: (1) stop/liquidity sweeps and failed breakouts; (2) spoofing/layering and order-book deception; (3) absorption/iceberg/replenishment candidates; (4) liquidation cascades and forced-flow feedback; (5) price × open-interest × funding regimes; (6) aggressive trade flow/CVD and large-print outliers; (7) crowding and trader-position ratios; (8) macro/news/political statements and central-bank communication; (9) FX benchmark fixes, interventions and fragmented liquidity; (10) cross-asset transmission and instrument-specific dislocations.
- For every mechanism document: operational definition; observable data fields; what cannot be inferred; event timestamp/latency; pre-event detector (no hindsight); LONG/SHORT-separated outcomes; 1/3/5/10-minute markouts; favourable/adverse excursion; measured spread/depth/fees/funding/slippage where possible; baseline; independent chronological holdout; false-positive rate and sample coverage.
- Do not claim that public prints identify a named institution, that a large print is institutional, that an order-book snapshot proves spoofing, or that OI identifies which side opened positions. Label these as observable proxies/candidates.
- FX differs structurally from centralized crypto venues: no single complete global spot-FX order book. Do not transfer a BingX-trained feature directly to FX without venue-specific validation.
- The user has not authorized API-key creation, signal integration, production changes, deployment, merge or real orders. No such action follows from this research request.

### Immediate continuation point
- Recheck the already-authorized read-only BingX capture run #53207653597 (exact SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`) and retrieve/validate artifacts only if the run has completed. Do not restart or dispatch another capture without separate explicit authorization.
- In parallel, prepare the research map and source/data matrix; keep it descriptive until the capture has been validated. No indicator has been implemented or enabled.


## Research map v1 — mechanisms, observable evidence and limits

This is a research taxonomy, not a list of enabled indicators. Each item must be tested as an event detector using only information available at its detection timestamp.

| Mechanism / hypothesis | Observable evidence to collect | Candidate detector | Main confounder / what it cannot prove |
|---|---|---|---|
| Liquidity sweep / stop run | Trades, local highs/lows, depth changes, fast return inside level | Level breach + abnormal aggressive volume + close/re-entry within a defined short window | Stops are not directly visible in public tape; ordinary breakout failure can look identical |
| Spoofing / layering | Order-book updates with order IDs if available, add/cancel/replace rates, distance from mid, persistence, executed volume | Large displayed liquidity repeatedly appears and cancels before execution while market moves | A snapshot or disappearing size is not proof of intent; queue and venue visibility matter |
| Absorption / iceberg candidate | Aggressor-side trade volume, price response, repeated executions at same price, replenishing displayed size | High signed aggressive volume with low price impact and repeated liquidity replenishment | Hidden orders cannot be confirmed from partial public depth; passive replenishment may have benign causes |
| Liquidation cascade | Liquidation prints/feeds where available, price velocity, volume, OI change, spread/depth deterioration | Fast adverse move + liquidation burst + worsening liquidity + follow-through | Many BingX liquidation analytics are estimates/snapshots; no verified complete historical M1 liquidation tape in current dataset |
| Position build/close regime | Price, OI quantity and notional, funding, basis; authenticated L/S history if symbol-supported | Joint price/OI/funding state transitions, separated by LONG/SHORT outcome | OI is paired outstanding exposure, not side identity; rising OI does not say who is long or short |
| Aggressive flow / CVD | Trade side, quote notional, timestamp, trade count, signed volume | Rolling CVD, imbalance, burst z-score, divergence from price | Aggressor classification is inferred from venue flags; verify GOLD quantity/notional units |
| Large-print outliers | Per-trade notional, rolling distributions, local volatility and liquidity | Robust percentile/z-score by instrument and time-of-day | A large print may be a hedge, liquidation, block-like execution or ordinary institutional/retail trade; identity unknown |
| Failed breakout / crowd trap | Range levels, trade flow, volume, close location, re-entry speed | Breakout beyond prior range + failure to hold + return + flow reversal | Retrospective chart patterns create severe selection/hindsight bias; detector must timestamp before outcome |
| News / political / central-bank shock | Timestamped official releases/statements, news publication times, cross-asset prices, pre-event expectations where available | Event surprise + synchronized cross-asset move + volatility/volume change | Headline direction is not enough; market may price expectations beforehand; post-event explanation is not a predictor |
| FX fixing / intervention / fragmented liquidity | Venue-specific quotes/trades, benchmark windows, central-bank announcements, futures/spot basis | Abnormal volume/price/quote behaviour around documented windows, compared with matched controls | Spot FX has no single consolidated global tape or order book; one broker feed cannot establish whole-market manipulation |
| Cross-asset transmission | GOLD, DXY/FX proxies, rates, BTC/ETH/SOL, index futures, synchronized timestamps | Lead/lag and conditional response analysis, rolling correlations and event windows | Correlation is not causation; different trading hours, stale quotes and instrument basis can fake lead/lag |

### Evidence grading
- **Level 0 — narrative:** chart/story after the move; no predictive value established.
- **Level 1 — observable anomaly:** a reproducible tape/book/price condition, but mechanism and intent unknown.
- **Level 2 — event association:** anomaly statistically precedes a defined outcome in an in-sample event study.
- **Level 3 — out-of-sample predictive evidence:** same frozen detector works on a chronological holdout with reasonable coverage and false-positive accounting.
- **Level 4 — executable evidence:** replay includes contemporaneous bid/ask, depth, fees, funding, latency and conservative fill assumptions; edge remains after costs.
- Only Level 3 may be considered for shadow candidate ranking; only Level 4 may be considered for any future signal integration, subject to separate approval. No current hypothesis has reached those levels based on the work summarized here.

### Common experiment contract
For each hypothesis freeze parameters before evaluation; record timestamp and data freshness; preserve LONG and SHORT separately; measure 1/3/5/10-minute signed markout and favourable/adverse excursion; include no-signal baseline, matched-time controls where appropriate, event coverage and false positives; split chronologically; avoid overlapping-event inflation or report it explicitly; and distinguish observed spread/depth proxies from realized fills. Do not tune against the final holdout.

### Data acquisition priority
1. Complete and validate the already-authorized short BingX capture for GOLD/BTC/ETH/SOL. This is a microstructure snapshot, not a multi-regime sample.
2. Correct OI units/field naming in any analysis layer before displaying values; current collector stores quote-notional in a field named `open_interest_base`.
3. For comparable depth, calculate notional liquidity within fixed distance bands from mid (e.g. 5/10/20 bps), not only top-N level counts.
4. Preserve raw trades and book updates with UTC timestamps and explicit freshness/gap metrics. Partial depth snapshots do not reconstruct queue position or exact fills.
5. Defer authenticated historical crowd/position series until a demonstrated research need justifies a read-only key and the supported-symbol/time-resolution limits are verified. No key is authorized or created.


## Chat №52 — addendum: проверяемые детекторы и доказательная база

### Новая проверка источников (2027-01-02)

Проверены первичные материалы регуляторов и BIS:

- CFTC, 2018, Bank of Nova Scotia precious-metals futures spoofing: описан паттерн небольшой genuine-заявки на одной стороне и крупной отображаемой spoof-заявки на другой стороне, создававшей ложное впечатление спроса/предложения; spoof-заявка отменялась до исполнения. Источник: https://www.cftc.gov/PressRoom/PressReleases/7818-18
- CFTC, WTI futures spoofing: описан iceberg/genuine order с одной стороны и серия отображаемых заявок с другой, отменявшихся после получения genuine fills. Источник: https://www.cftc.gov/PressRoom/PressReleases/8760-23
- FCA Occasional Paper 46, 2018: эмпирическое исследование WM/Reuters 4pm FX fix на trader-identified order-book data. Удлинение окна фикса до пяти минут повысило price efficiency/robustness, но увеличило tracking error; quoted spreads и price impact после изменения окна выросли, HFT торговали агрессивнее в окне. Это показывает, что временные benchmark windows могут менять структуру ликвидности и поведения, но не даёт универсального торгового сигнала. Источник: https://www.fca.org.uk/publications/occasional-papers/occasional-paper-no-46-fixing-fix-assessing-effectiveness-4pm-fix
- FCA, 2014 FX enforcement: расследование выявило недостаточные контроли банков в отношении попыток воздействовать на WM/Reuters 4pm и ECB 1:15pm fixes, попыток активировать клиентские stop-loss и ненадлежащего обмена конфиденциальной информацией. Источник: https://www.fca.org.uk/news/press-releases/fca-fines-five-banks-billion-fx-failings-and-announces-industry-wide-remediation-programme
- BIS, 2025 FX execution landscape: spot FX и большинство FX derivatives торгуются OTC, рынок децентрализован и фрагментирован; значительная доля клиентских сделок внутренне матчится дилерами и не видна в едином публичном стакане. Источник: https://www.bis.org/publications/qr-202512/fx-trade-execution-landscape-through-prism-2025-bis-triennial-survey
- BIS Working Paper 1094 (2023): описывает эволюцию FX spot, роль dealer intermediation, fragmentation, algorithmic trading, non-bank liquidity providers и cross-asset links. Источник: https://www.bis.org/publ/work1094.htm
- BIS Working Paper 405 (2013): на proprietary customer-segment data order flow был информативен для будущих валютных курсов, причём predictive information различалась по клиентским сегментам. Это исследование подтверждает экономическую ценность некоторых order-flow data, но не означает, что публичный агрегированный поток BingX идентифицирует институциональные позиции. Источник: https://www.bis.org/publ/work405.htm
- CFTC advisory: pump-and-dump схемы в thinly traded crypto assets могут использовать социальные сети и мессенджеры для создания ажиотажа; источник: https://www.cftc.gov/LearnAndProtect/AdvisoriesAndArticles/beware_virtual_currency_pump_dump.html

### Спецификации первых трёх детекторов

#### A. Liquidity Sweep / Stop-run candidate

**Наблюдаемые данные:** последовательность M1/M5 OHLC, сделки с aggressor side, локальные экстремумы, доступный depth snapshot до/после пробоя.

**Кандидатные условия (исследовательские, не торговые пороги):**
1. До события существует локальный high/low, определённый только по прошлым барам (например, rolling 20–60 минут).
2. Цена пересекает уровень на заданный минимальный буфер, нормированный на недавний spread/ATR.
3. В момент пересечения наблюдается необычный trade notional/агрессивный поток относительно rolling baseline.
4. В течение следующих 1–3 минут цена закрывается обратно за уровнем либо удерживается за ним.
5. Сравнить последующее движение на горизонтах 1/3/5/10 минут с matched controls: обычные пробои аналогичной волатильности и времени суток.

**Отдельные классы:** sweep-and-reclaim, breakout-and-hold, breakout-failure без сильного объёмного подтверждения. Не объединять их в одну категорию.

**Метрики:** частота возврата за уровень; signed markout; MFE/MAE в bps и ATR; time-to-reclaim; spread/depth deterioration; conditional outcomes отдельно LONG/SHORT и по сессиям.

**Главные ложные объяснения:** обычная волатильность, новостной скачок, низкая ликвидность, естественный breakout/retest. Вынос стопов конкретных клиентов не наблюдается напрямую; термин «stop hunt» не использовать как установленный факт.

#### B. Absorption Candidate

**Наблюдаемые данные:** tick/trade aggressor, quote notional, mid-price response, depth changes/replenishment, spread.

**Кандидатные условия:**
1. Агрессивный taker flow в одну сторону попадает в верхний rolling percentile по notional за короткое окно.
2. Несмотря на этот поток, mid-price displacement остаётся малым относительно ATR/spread.
3. Противоположная сторона стакана сохраняет или восстанавливает глубину после сделок (если поток depth данных достаточно частый и согласованный).
4. Проверяется повторяемость на нескольких последовательных интервалах, а не один снимок.

**Разделять:** passive absorption candidate (видна встречная ликвидность/пополнение) и price-impact failure (поток большой, но цена не двигается; встречная сторона неизвестна).

**Метрики:** signed aggressive notional; price impact per unit notional; replenishment proxy; spread/depth before-after; subsequent 1/3/5/10m markout и MFE/MAE.

**Ограничения:** без order-level event feed нельзя достоверно восстановить queue, отмены и скрытые iceberg orders. Частичные depth snapshots не доказывают absorption конкретным участником. Сильная агрессия без движения может объясняться встречными маркет-ордерами, скрытой ликвидностью, venue-specific matching или плохой синхронизацией.

#### C. Spoofing / Layering Candidate

**Наблюдаемые данные, необходимые для строгого теста:** order-level add/modify/cancel events, стабильные order IDs (или надёжная реконструкция), timestamps с достаточной точностью, trades/fills и side/price/size. Snapshot-only depth недостаточен.

**Исследовательские признаки:**
1. Крупный displayed size возникает на одной стороне относительно локального распределения.
2. Заявки быстро перемещаются/отменяются по мере приближения рынка.
3. Низкая доля displayed quantity исполняется до отмены.
4. Повторяется паттерн размещения крупного давления с одной стороны при реальном исполнении на противоположной стороне.
5. Проверяется, меняется ли mid-price/агрессивный поток после появления/снятия заявок.

**Выход детектора:** только «кандидат на нестабильную displayed liquidity / layering-like pattern», не юридический вывод о spoofing. Для вывода о намерении требуется полная история приказов и контекст участника, которых у нас нет.

**Решение по текущему BingX capture:** текущий сбор trades + depth snapshots/WS partial depth не даёт достаточной информации для строгого spoofing detector. Можно измерять depth instability/cancel-like disappearance только если payload позволяет надёжно сопоставлять уровни между снимками; это будет слабый proxy, не доказательство spoofing.

### Дополнительные ограничения по ликвидациям и Forex

- Если нет полной исторической ленты liquidation events, нельзя маркировать движение как «ликвидационный каскад» только по большой свече и объёму. Можно создать proxy: резкий price move + всплеск агрессивного потока + изменение OI (если частота и качество достаточны), но называть его liquidation-pressure candidate.
- Текущий BingX public capture не раскрывает личность участника и не является полной картиной всех площадок. Исторический OI/long-short crowd data может требовать аутентификации и иметь более грубую частоту (часто hourly); не считать это M1 сигналом.
- Forex не имеет единого центрального публичного стакана. Любые FX выводы должны привязываться к конкретному venue/фьючерсу/поставщику и не называться полной картиной spot FX.
- Новости/публичные заявления: фиксировать оригинальное время публикации, время первого доступного market reaction, неожиданность относительно ожиданий (если можно измерить), активы/сессии и matched non-event controls. Не приписывать конкретному человеку намерение манипулировать без доказательств.

### Приоритеты после этого addendum

1. Дождаться окончания уже разрешённого run #53207653597; не запускать повторно. На момент проверки capture step всё ещё in_progress, report/upload pending, artifacts отсутствуют. Fetch job logs returned Azure BlobNotFound/404; подробные логи не доступны.
2. На полученных данных сначала валидировать качество временных рядов, синхронизацию, cadence, freshness, gaps и notional units.
3. Реализовать offline research notebook/scripts только после просмотра схемы и покрытия артефакта; никакой интеграции в Mini App/основную стратегию.
4. Первый empirical batch: liquidity sweep candidates + absorption candidates. Spoofing остаётся data-gap/research-only до order-level event feed.
5. Сравнивать с matched controls и chronological holdout; не настраивать пороги на holdout. Отдельно LONG/SHORT, GOLD/BTC/ETH/SOL.
6. Все исходы — candle/trade markouts до тех пор, пока реалистичный fill simulation не обоснован. Depth proxy не равен фактическому исполнению или net PnL.



## Chat №52 — addendum: code-level audit of capture and event-study pipeline

### Reviewed exact source
- Capture workflow: .github/workflows/microstructure-capture.yml, exact reviewed workflow commit e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65.
- Collector source: scripts/market_data_collector.py at pinned research checkout d90b12e03da7190d8d0a6a3332e6fbe902195bd7.
- Event study source: scripts/microstructure_event_study.py at the same pinned checkout.
- No code files changed; this was read-only source review.

### What the collector actually records
- WebSocket subscriptions per symbol: @depth20@500ms, @trade, @kline_1m.
- Trades are deduplicated by symbol + trade ID where present. BingX m=true is treated as buyer maker, hence seller taker; m=false as buyer taker. Quote turnover is currently calculated as price * qty; this assumption must be checked against contract quantity semantics for GOLD before treating values as USDT notional.
- Per-minute trade aggregates: trade count, buy/sell taker counts, buy/sell quote turnover, CVD quote turnover and taker imbalance.
- Per-minute depth aggregates: spread, top-5/top-20 bid and ask notional, top-5/top-20 imbalance, microprice offset and number of depth samples. These are top-N levels, not fixed distance bands in bps.
- Closed M1 candles are persisted. Collector includes REST reconciliation for recent closed klines and diagnostics for kline payload variants, reconnect epochs, late events and persisted candle counts.
- Derivatives polling is configured at 30 seconds in workflow: public current open interest plus premium-index funding/mark/index fields. This is a short capture of snapshots, not historical crowd-position series.

### Important limitations and code-level findings
1. OI field naming is semantically wrong: API openInterest is quote-currency notional (USDT/USDC), but stored in SQLite column open_interest_base. Percentage changes are scale invariant, but do not display or interpret it as base-asset quantity. The previous report's warning remains.
2. The 30-second OI polling cycle is sequential across symbols and REST calls; inspect actual timestamp spacing and failures per symbol rather than assuming exact 30-second cadence.
3. load_panel() inner-joins closed candles and minute features, then backward-merges derivatives with a 120-second tolerance. Rows without matching minute features are dropped. OI freshness must be measured from original timestamps; stale rows can still be accepted up to 120 seconds.
4. Depth is sampled as partial depth20 snapshots every 500ms, then collapsed to minute averages. It does not preserve order IDs, queue priority, add/cancel/modify events or exact fill paths. It cannot prove spoofing, layering, iceberg intent or executable market impact.
5. The event-study script currently defines four exploratory hypotheses: seller flow + muted downside progress → LONG sell-absorption hypothesis; buyer flow + muted upside progress → SHORT buy-absorption hypothesis; bid-side top-20 imbalance + positive microprice offset + spread condition → LONG bid-support hypothesis; positive OI change + unusually negative taker imbalance → SHORT OI-expansion/sell-pressure hypothesis.
6. Rolling thresholds use past-only shifted 120-minute windows with minimum 60 observations. Missing minute gaps start new segments; forward outcomes are only kept when exact horizon timestamps exist. Events are thinned to one per symbol per five minutes. Uncertainty is clustered by 24-hour time blocks, but the code marks uncertainty available at only four clusters; four clusters are not enough for strong generalization.
7. Horizons currently tested by the script are 1, 5 and 15 minutes, not 3 and 10 minutes. A later expanded study can add the other horizons without changing the original results.
8. The script subtracts a fixed --cost-bps 12 scenario from directional markout. It is not a measured fee, spread, slippage, fill probability or user-specific cost. Report gross and scenario-adjusted results separately; never label this actual net PnL.
9. Crucially, current event-study script has no explicit liquidity-sweep/stop-run detector. It must be designed separately with prior-only local levels, normalized penetration, taker-flow confirmation, reclaim/hold classification and matched breakout controls.
10. Current event_bid_support and absorption rules are candidate definitions only. The bid-support hypothesis can be confounded by visible depth spoofing/withdrawal and top-N depth composition; test persistence and out-of-sample markouts before interpreting it.
11. OI expansion does not reveal whether new positions are long or short: every futures contract has both sides. Combining rising OI with sell taker flow is a short-pressure hypothesis, not proof that institutions are opening shorts or that liquidation cascade is occurring.

### Revised empirical workflow after artifact arrives
- First inspect SQLite integrity, schema, per-symbol time coverage, exact minute cadence, trade IDs/deduplication, reconnects, late events, depth sample counts, spread outliers, OI timestamp intervals/freshness and REST errors.
- Check price * qty quantity/notional semantics for NCCOGOLD2USD-USDT before trusting CVD magnitudes.
- Keep raw observations and compute taker CVD / total taker notional and flow persistence; top-N depth imbalance plus notional depth in fixed mid-distance bands if raw levels are available; spread and depth instability; microprice offset; OI percentage changes only with freshness/units explicitly stated; price impact per unit taker notional.
- Run separate event studies for absorption and liquidity sweeps. Use matched non-event controls by symbol, time-of-day, volatility and spread; keep LONG/SHORT separate.
- A 4-hour snapshot is a microstructure case study, not a multi-regime training set or proof of a persistent edge. Do not tune a detector to one capture and call it validated.
- No strategy, Mini App, Worker, D1, Telegram, production, API credentials, deployment, merge or orders changed.

### Capture run state at this checkpoint
- Run #53207653597, exact head e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65, still in_progress.
- Job 164768987893: capture step still in_progress; event-study report and both artifact upload steps pending; artifact list empty.
- Job-log fetch returned Azure BlobNotFound/404; do not claim log review or collection progress beyond the job step state.
- Workflow sets timeout-minutes: 300; requested default duration 4 hours. Do not restart or dispatch another capture without separate explicit user permission.


## Chat №52 — переход к рабочему read-only коду (2027-01-02)

### Решение по срокам и scope
Пользователь отметил, что ранее обсуждавшийся ориентир «два дня до завершения» прошёл, и попросил быстрее переводить доказуемые части исследования в код Mini App. Зафиксировано: не ждать окончания длительного market capture для функций, которые можно безопасно вычислять из уже имеющихся публичных свечей и стакана. При этом не превращать неподтверждённые признаки в LONG/SHORT сигналы.

### Реализация в Mini App
- Рабочая ветка Mini App `integration/miniapp-clean-main-20261230` обновлена от прежнего head `21999642896630f6669ba18f48e7d0eee48ba0db` до feature commits; актуальный head на момент записи: `c8d4dda2829d4bb940ba149132697142a8dfb652`.
- Изменения находятся в Draft PR #355 (open, unmerged): https://github.com/danil0555/gold-bot/pull/355. PR base `main`; branch currently diverged/behind main and mergeable=false. Не объединять и не публиковать.
- Добавлен `miniapp/gold/market-behavior.mjs`:
  - `calculateBookPressure`: top-5/top-20 notional imbalance, spread bps, microprice offset; требует свежий depth <=10s, минимум 20 уровней и правильную сортировку bids/asks; fail-closed для stale/incomplete/unsorted book.
  - `detectLiquiditySweep`: использует только закрытые M1 свечи, 20 предыдущих свечей для локальных high/low и prior-only median true range; ищет верхний/нижний прокол с возвратом и достаточной wick fraction; возвращает только UPPER/LOWER_SWEEP_RECLAIM_CANDIDATE с overshoot в bps и ATR units. Требует непрерывную историю и свежую последнюю закрытую свечу; пропуски/устаревание блокируют вывод.
- UI в `miniapp/gold/index.html`, `gold.css`, `gold.js`: новая панель «Поведение рынка»; отдельно показывает свежесть стакана, дисбаланс, microprice, spread и последний M1 sweep candidate. Обновляется из существующих endpoints; depth refresh уже был каждые 5s, quote каждые 2s, candles каждые 15s. Нет нового API/секретов.
- Cache token assets обновлён на `gold-release-market-behavior-20270102-1`; contract test `miniapp/gold-collector/test-miniapp-api-contract.mjs` синхронизирован с этим токеном.
- Добавлены `miniapp/gold/market-behavior.test.mjs` и расширен `miniapp/gold/multi-market.test.mjs`: top-5/top-20 imbalance, microprice, stale rejection, reject incomplete/unordered depth, upper/lower sweep candidates, gap rejection, panel/module contract.
- `.github/workflows/miniapp-integration-validation.yml` теперь проверяет syntax нового модуля, запускает его deterministic tests и копирует модуль в non-production static artifact.

### Безопасность/ограничения
- Это наблюдательная аналитика, не торговый сигнал. Дисбаланс заявок не доказывает покупки/продажи, наличие крупного участника или намерение манипулировать. Sweep-кандидат не доказывает, что сработали чужие стопы.
- Нет ленты сделок в текущем GOLD Mini App market-proxy contract, поэтому CVD/aggressor flow пока не добавлен. Нет order-level add/cancel/modify feed, поэтому spoofing не добавлен. OI/liq cascade не добавлены, пока не проверены capture данные и частота/units.
- Новый блок не подключён к `createDirectionalForecast`, `engine.js`, entry-check, Worker, Paper Engine, risk или order logic.
- Никаких merge, Pages publish, Worker deploy, D1 migrations/writes, Telegram, API keys, secrets или exchange orders.

### Validation evidence
- Push workflow run #53211905047, exact SHA `93cf0c292a963a611c8af35807f74507c2a44b9a`: GOLD Collector integration validation SUCCESS, including client/Worker API contract, Telegram auth/outbox, forecast/freshness, D1 schema/store, Wrangler dry-run and default-off checks.
- Push workflow run #53211905029, exact SHA `93cf0c292a963a611c8af35807f74507c2a44b9a`: Mini App clean integration validation SUCCESS. Node syntax, Worker tests, deterministic GOLD tests, Chromium + mobile WebKit app smoke, GOLD SCALPER browser smoke (Chromium + WebKit), static artifact/reference checks and artifact upload all need exact step review; at time of this report only first portion of this run was checked. This run preceded final depth-completeness hardening below.
- After final hardening, current exact head `c8d4dda2829d4bb940ba149132697142a8dfb652` has Mini App clean integration validation run #53212181974 IN PROGRESS at last check. On exact SHA: Node syntax SUCCESS, Worker deterministic tests SUCCESS, GOLD deterministic tests SUCCESS, Chromium Mini App smoke SUCCESS; mobile WebKit smoke was IN_PROGRESS, GOLD SCALPER browser smokes and artifact verification pending. Do not claim full validation until this exact run completes.
- A prior intermediate run #53211838671 failed because static cache contract test still expected old cache token; fixed in subsequent commit and exact run #53211905047 passed.
- External GET-only Collector smoke #53211905147 failed at `/api/forecasts?limit=1&offset=0` with HTTP 503 `forecast_history_unavailable`, same pre-existing live dependency problem. This is separate from frontend market behavior code and must not be hidden or described as success.

### Separate live microstructure capture
- Authorized run #53207653597 remains `in_progress` at last check, exact workflow SHA `e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65`; capture step active, report/uploads pending, no artifacts. Do not restart. This capture is needed for validating trade-flow/CVD and historical microstructure hypotheses, not for current live top-of-book and candle-based panel.

### Next step
- Finish exact-head CI run #53212181974 and inspect all browser + static-artifact steps. If green, update PR #355 description and continue next independent research feature: add public trade-tape/aggressor-flow collection only after the data path and BingX quantity semantics are verified; then build CVD/absorption shadow metrics, still detached from signal generation.


### Final exact-head CI completion update
- Run #53212181974 completed SUCCESS on exact Mini App head `c8d4dda2829d4bb940ba149132697142a8dfb652`.
- All 15 steps completed successfully: Node syntax, Worker deterministic tests, GOLD module tests (including new book-pressure/sweep tests), root Mini App Chromium + mobile WebKit smoke, GOLD SCALPER Chromium + mobile WebKit smoke, static artifact/reference verification and non-production artifact upload.
- This confirms code syntax, deterministic behavior, browser smoke and static packaging on exact SHA. It does not validate live trading edge, order-flow economics, production deployment, Pages reachability or real fills.
- Current PR #355 body updated to describe the panel and exact-head CI; PR remains Draft/open/unmerged, mergeable=false because base `main` is behind/diverged. No merge or publication.
- Separate Collector integration run #53211905047 SUCCESS on predecessor SHA `93cf0c292a963a611c8af35807f74507c2a44b9a`. External GET-only smoke #53211905147 FAILED with HTTP 503 `forecast_history_unavailable` at `GET /api/forecasts`; do not present this as live service success.
- Authorized microstructure capture #53207653597 remains in_progress; capture step active, report/uploads pending, artifacts empty. No restart.


## Chat №52 — additional trade-flow CVD layer and responsive correction (2027-01-02)

### Verified existing trade-tape route
- Read-only source review of `miniapp/worker/src/index.js` found an existing public `GET /api/v1/trades?symbol=...&limit=100` route, distinct from `miniapp/gold-collector/src/index.js`.
- It is limited to the Worker `ALLOWED` crypto symbol set (includes SOL/SUI/ETH, excludes `NCCOGOLD2USD-USDT`). It validates BingX `fillId`, `price`, `qty`, `time`, boolean `isBuyerMaker`, and `quoteQty` (fallback `price*qty`), sorts ascending, and normalizes aggressor side: `isBuyerMaker=true` → SELL taker; false → BUY taker.
- Therefore CVD can be shown for supported crypto markets now, but not GOLD. Do not silently add GOLD to the allowlist until the authorized capture validates public trades/quantity semantics for `NCCOGOLD2USD-USDT`.

### Added rolling trade-flow metrics
- `calculateTradeFlow(snapshot)` added to `miniapp/gold/market-behavior.mjs`: sums `quote_qty` by aggressor BUY/SELL over the latest 100 trade sample, returns CVD, delta ratio, BUY-taker share, sample count and age; rejects stale (>30s), empty, duplicate-ID, unsorted or malformed tape.
- Mini App `gold.js` now calls the existing `/api/v1/trades` route every 5 seconds for supported crypto markets and displays CVD (USDT notional), BUY-taker share, sample count and latest trade age. GOLD displays `GOLD: НЕТ ЛЕНТЫ` and leaves CVD blank; no fake or inferred tape.
- `market-behavior.test.mjs` now tests buy/sell aggregation, exact CVD, stale tape and duplicate IDs. Existing deterministic integration test checks the route is used for supported crypto and GOLD remains isolated.
- Cache token advanced to `gold-release-market-behavior-20270102-3`; collector static cache contract test updated.

### Responsive browser test finding and fix
- First exact-head Mini App CI run #53212979945 failed GOLD SCALPER Chromium smoke at 320px: new second status badge in the market-behavior card title caused horizontal overflow. The failure was recorded, not hidden.
- Fixed by allowing the market-behavior card title/status badges to wrap on narrow screens and shortening the GOLD trade-tape badge. Cache token advanced to v3.
- New exact branch head after these fixes: `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`.
- Current Mini App validation run #53213324845 is in_progress on exact head `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`. At last check syntax, Worker deterministic tests and GOLD deterministic tests passed; Chromium smoke was still running. WebKit, GOLD SCALPER Chromium/WebKit, and static artifact steps pending. Do not claim final validation yet.
- Earlier full run #53212181974 succeeded on prior exact head `c8d4dda2829d4bb940ba149132697142a8dfb652`, validating the orderbook/sweep-only version before CVD and responsive correction.

### Updated release boundaries
- CVD for crypto is a rolling sample of last 100 public trades, not session-cumulative CVD and not a measure of whole-market positioning. It cannot identify institutions.
- GOLD CVD remains unavailable until its public trade route is explicitly supported and validated.
- No spoofing detector, OI interpretation, liquidation cascade, signal integration, risk/entry changes, production deploy, merge, API key, D1, Telegram or orders.
- Run #53207653597 (authorized read-only BingX capture) remains in_progress at last check, no artifacts; do not restart.


### Final validation update — CVD + responsive fix
- Exact current Mini App head `4e8b0479303598c258a84d5fb7ecff7c5f405cb8` validated by Mini App clean integration run #53213324845 — SUCCESS. All syntax, Worker deterministic tests, GOLD deterministic tests (including trade-flow CVD), root Mini App Chromium/WebKit, GOLD SCALPER Chromium/WebKit, static asset/reference verification and non-production artifact upload steps passed.
- Exact same head validated by GOLD Collector integration run #53213324877 — SUCCESS; route contract, Telegram auth/outbox, freshness, D1 schema/store, Wrangler dry-run and default-off checks passed.
- External GET-only Collector smoke #53213324848 — FAILURE on exact same head because existing live `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 `forecast_history_unavailable`. This is a known Collector runtime/dependency issue, not a Mini App CVD/browser failure; do not describe live API as healthy.
- First CVD-enabled browser run #53212979945 failed the 320px layout check because the second status tag widened the card; fixed with wrapping CSS and shorter label. Exact final run #53213324845 passed the same browser smoke at 320px and other browser checks.
- PR #355 body updated to exact head, CVD scope, responsive fix and passed/failed workflow distinction. PR remains Draft/open/unmerged/not mergeable pending base reconciliation. No production publish/deploy/merge.
- Current branch head at final check `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`; cache token `gold-release-market-behavior-20270102-3`.
- Authorized capture #53207653597 still in_progress at last check, no artifacts; do not restart.
