# Signal performance and hypothetical portfolio statistics — 2026-12-22

## Product requirement
Add a first-class Mini App section: **«Если бы я торговал по сигналам»**. It must report a reproducible hypothetical result, not present a backtest as real user PnL.

Keep three distinct datasets and labels:
1. **Delivered production signals** — only signals actually sent to this Telegram user (recipient mapping through `telegram_outbox`).
2. **Shadow/research candidates** — never mix with production signals or include in the default portfolio result.
3. **Rejected candidates** — separate diagnostic population; never count as delivered trades.

## Two complementary performance views

### A. Signal return (normalized)
- Return per executed hypothetical signal in percent of notional and in R-multiples.
- Gross and net values shown separately.
- Net = gross price PnL minus entry/exit fees, spread, slippage and funding where observable or explicitly modelled.
- Show a cost coverage label: `verified`, `modelled`, or `incomplete`. Never silently replace missing costs with zero.
- Aggregate net return as both arithmetic sum of trade returns (diagnostic only) and compounded sequence; the primary headline must be compounded.

### B. Hypothetical portfolio (equity curve)
- Starting virtual equity is configurable; default display profile can be 100 USDT, 1% equity risk per trade, maximum 5x leverage, with a clear "simulation only" label. Keep the existing user's prior 10% risk / 5x test configuration available as a comparison profile, not as the recommended default.
- Position size is determined from the configured equity risk and entry-to-stop distance, then capped by the leverage/notional limit.
- Apply the same fee/slippage/funding model to every trade in the sequence.
- Process overlapping signals chronologically with a configurable portfolio policy: default one open position per symbol and a global concurrency cap. Never assume unlimited simultaneous capital.
- Mark equity at each closed hypothetical trade. Keep unrealized/open exposure separate from closed equity.
- Report total net return %, final equity, maximum drawdown %, peak-to-trough duration, win rate, profit factor, expectancy in R, average win/loss, longest loss streak, trade count, and monthly returns.

## Execution and outcome rules
1. Market-entry signals: use a documented executable-price assumption at/after signal time (long buys at ask, short sells at bid); if only candle OHLC is available, mark fill as modelled and apply a conservative slippage allowance.
2. Level-entry signals: do not count as trades until the entry condition is verifiably touched under the signal's confirmation rule. An expired unfilled setup is `EXPIRED_NO_ENTRY`, not a loss or a zero-return trade.
3. TP/SL: use timestamp-ordered ticks/trades where available. With OHLC candles, if TP and SL are both touched in one candle and order cannot be proven, outcome is `AMBIGUOUS`; do not choose the favourable barrier. Gap-through stops use the next executable price or a conservative adverse fill, not the stop price by assumption.
4. Separate recommendation lifecycle from position/outcome lifecycle. Signal cancellation/expiry before entry is not a trade loss.
5. Keep gross and net results, entry assumptions, data source, candle interval, cost model version and evaluator version on each outcome so every aggregate can be reproduced.
6. Do not mix fixed-horizon markouts with TP/SL portfolio outcomes. Markouts are research diagnostics, not fills.
7. Do not mix manual user-reported fills with hypothetical signal fills. If user-reported fills are later supported, show a separate personal-trade view.

## Statistical integrity
- Aggregate only resolved, non-ambiguous hypothetical trades for win rate and portfolio return; display unresolved/ambiguous counts alongside coverage.
- No lookahead: only data available after the signal timestamp may resolve that signal.
- Avoid duplicate signal rows and repeated scan snapshots; deduplicate by immutable signal/setup identity.
- Do not pool overlapping replay windows as independent observations. Cluster confidence intervals by market episode/day where feasible.
- Report sample size and time coverage beside every percentage. Suppress or visibly qualify statistics when the sample is too small or cost/data coverage is incomplete.
- Preserve immutable raw signal and outcome events; corrections append a new audit event and recompute versioned aggregates.
- Any strategy comparison must use identical periods, universe, fill assumptions and cost model. Use chronological walk-forward and untouched holdout; no automatic strategy promotion.

## Mini App presentation
Main summary:
- `Итог за период: +X.XX% / −X.XX%` (net compounded, only when supportable)
- `Виртуальный баланс`, `Максимальная просадка`, `Сделок закрыто`, `Доля прибыльных`
- equity curve and drawdown strip
- period selector: 7d / 30d / 90d / all; comparison selector: all delivered / Strategy B / shadow (shadow is a separate view)
- transparent assumptions panel: virtual deposit, risk per trade, leverage cap, fees, slippage, funding, entry model, concurrency cap
- breakdowns by strategy, long/short, symbol, market regime and signal horizon
- history rows show entry, exit, outcome, gross %, net %, R, cost quality, and whether the trade was simulated or verified.

Russian status labels:
- `TP достигнут`, `SL достигнут`, `Ожидает входа`, `Открыта в симуляции`, `Истекла без входа`, `Неоднозначный исход`, `Недостаточно данных`.

## Data/API contract
Extend the authenticated recipient-scoped API only after outcome records and aggregation semantics are implemented:
- `GET /api/v1/me/performance/summary?period=30d&profile=...`
- `GET /api/v1/me/performance/equity?period=...`
- `GET /api/v1/me/performance/breakdown?group_by=strategy|symbol|side|regime`
- `GET /api/v1/me/signals/{id}` includes explicit outcome provenance and cost coverage.
All endpoints must derive Telegram user ID from verified initData and join delivered signals through `telegram_outbox`. Never accept client-supplied user IDs. Cache is `no-store`.

Until the outcome engine exists, the API must not calculate or expose headline portfolio percentages from legacy `signals.result`. Return `NOT_TRACKED` and an explicit coverage state instead.

## Delivery sequence
1. Complete read-only personal signal API CI/security review.
2. Build offline outcome evaluator against immutable signal snapshots and timestamped market data; add deterministic edge-case tests (same-candle TP+SL, gaps, unfilled level entries, missing bars, overlapping signals, fees and funding). **Initial research-only market-signal resolver implemented** in `scripts/paper_signal_outcomes.py`; it uses the next 1m open after acknowledged delivery as a delayed market-entry proxy, rejects unsupported/missing entry mode, excessive drift, ambiguous candles and data gaps, and only emits a portfolio-ready trade when all cost components have explicit sources. Level-entry trigger resolution and exchange-confirmed fills remain unimplemented.
3. Build portfolio simulator and its unit/property tests; compare against hand-calculated fixtures. **Research-only calculator implemented** in `scripts/paper_portfolio.py` with deterministic tests. It accepts only verified closed outcomes with explicit gross R and fee/spread/slippage/funding components; reconciles net R; compounds risk on realized equity; reserves margin; enforces one position per symbol and a global concurrency cap; rejects unmodelled liquidation losses and gap-through-stop outcomes worse than -1R until executable gap fills are modelled. It does not infer fills, resolve signals, or calculate current bot performance.
4. Run historical replay in research-only mode; publish coverage and uncertainty before any Mini App percentage.
5. Add persistent outcome writer/schema only after separate production approval and backup/migration plan.
6. Add performance endpoints and Mini App charts after the verified outcome pipeline is available.

## Explicit non-goals
- No real orders or exchange account trading.
- No automatic strategy/risk/SL/TP changes.
- No blending research candidates into production performance.
- No fabricated percentages, assumed TP/SL order, or treating missing cost data as zero.


## Implementation status — 2026-12-22

- **Implemented (research only):** `scripts/paper_signal_outcomes.py` + `tests/test_paper_signal_outcomes.py`, and `scripts/paper_portfolio.py` + `tests/test_paper_portfolio.py`.
- **CI integration:** isolated workflow `.github/workflows/research-paper-portfolio.yml` compiles both modules and runs both deterministic test suites.
- **Outcome resolver scope:** delivered market signals only; delayed next-1m-open proxy; OHLC TP/SL evaluation; ambiguous same-candle barriers, missing data, excessive entry drift and unsupported entry modes are excluded. Dataset tails are right-censored. A verified outcome still requires explicitly sourced fees, spread, slippage and funding.
- **Portfolio safety properties:** accepts only verified, cost-complete outcomes; reconciles net R; compounds risk on realized equity; reserves isolated margin; enforces concurrency and per-symbol caps; rejects unmodelled liquidation and gap-through-stop cases.
- **Not implemented:** level-entry trigger resolution; exchange-confirmed fills/tick-ordered execution; automated cost/funding provenance collection; ingestion of production delivered signals and historical candles into the evaluator; performance API and Mini App charts.
- **No percentages should be displayed** until upstream market-data and cost inputs are complete, audited and the full end-to-end replay has been validated. Neither module is connected to production DB or runtime.


### Confirmed-delivery population gate

A signal is eligible for the personal signal feed and any delivered-signal performance cohort only when its recipient-scoped `telegram_outbox` row has `status='sent'` and non-null `sent_at`. Pending, inflight, failed and expired deliveries are excluded. This delivery gate is separate from outcome verification: a delivered signal is not automatically a verified trade or a completed outcome.


### Current level-entry limitation discovered during code audit

Strategy B creates some `entry_mode='level'` signals with a human-readable confirmation rule ("hold the zone on 5m") and stores a price zone, but the current runtime does not record a deterministic confirmation/entry event for that rule. A zone touch alone is not proof of the required 5m hold. Therefore the research outcome resolver deliberately excludes level-entry signals as `UNSUPPORTED_ENTRY_MODE` rather than counting a mere zone touch as a trade. To include them, first define a machine-verifiable 5m confirmation predicate and append its timestamp/price as an immutable event; only then replay the resulting entry with the same conservative fill and cost rules.


## Безопасность получения исторических доставленных сигналов — проверка 2026-12-22

Проверены исходники `scripts/signal_api.py`, `scripts/telegram_outbox.py`, соответствующие участки `main.py` и `tests/test_signal_api.py` в GitHub. Production DB не открывалась и не копировалась; переменные окружения не менялись.

### Что подтверждено кодом

- Read-only API запускается только при `ENABLE_SIGNAL_API` со значением true/1/yes/on; значение по умолчанию — false. В ходе этой проверки API не включался.
- API проверяет Telegram WebApp `initData` по HMAC, сроку действия, извлекает user_id только из подписанных данных, проверяет активного пользователя.
- Запросы к SQLite выполняются через URI `mode=ro` плюс `PRAGMA query_only=ON`.
- Список/детали ограничены получателем через `telegram_outbox.user_id`, `status='sent'` и ненулевой `sent_at`. Клиентский user_id не принимается.
- Есть пагинация по `before_id`, лимит 50 записей на страницу; доступны active/history, детали сигнала и события. Legacy `signals.result` всегда очищается и возвращается как `NOT_TRACKED`.
- В тестах есть проверки изоляции двух пользователей, отклонения pending/failed/inflight и sent без timestamp, запрета неактивного пользователя, HMAC/freshness, foreign origin и no-store.
- Outbox после подтверждения отправки очищает `payload_json` до `{}`; поэтому исходный текст Telegram-сообщения не является надёжным историческим снимком в outbox. Для реконструкции доступны поля `signals` и timestamp доставки, но они не доказывают фактическое исполнение или точную цену fill.

### Решение по offline replay

**Сейчас нет разрешённого автоматического пути получить историческую recipient-scoped выборку в этой задаче.** API в production не подтверждён как включённый, а включать его или обращаться к production DB запрещено условиями текущей работы. В репозитории не найден уже существующий статический экспорт recipient-scoped доставленных сигналов, который можно безопасно присоединить к свежему архиву.

Безопасный будущий путь:
1. Отдельно согласовать кратковременное включение уже существующего read-only API или подготовить одноразовый экспортный endpoint с теми же HMAC/recipient checks и read-only соединением.
2. Запрашивать только записи с `status='sent'` и `sent_at IS NOT NULL`, с пагинацией и без клиентского user_id.
3. Сохранять минимальный research snapshot: signal id, user-scoped delivery timestamp, market/symbol/side, entry/SL/TP, entry_mode/zone/confirmation, expiry, strategy version, immutable provenance hash. Не включать username, balance или иные персональные поля.
4. Экспорт подписать/хешировать, сохранить как отдельный research artifact и выполнить replay локально/offline, не соединяясь с production DB.
5. Сначала проверить временное покрытие и тип входа. Level-entry исключать, пока нет машинно подтверждённого 5m hold event. Market-entry моделировать только по следующей полной минутной свече после sent_at, с drift gate и явной пометкой модельного входа.
6. Не считать PnL, пока нет достоверных fees, bid/ask spread, slippage и funding exposure для конкретного периода/сделки. Свежий 7-дневный OHLC/funding архив не содержит bid/ask и fills.

**Следствие:** новый семидневный архив готов к offline replay технически, но персональная когорта сигналов отсутствует. До безопасного recipient-scoped экспорта нельзя сообщать ни win rate, ни гипотетическую доходность. Не использовать все сигналы из таблицы без фильтра доставки и не подменять sent_at временем создания.

