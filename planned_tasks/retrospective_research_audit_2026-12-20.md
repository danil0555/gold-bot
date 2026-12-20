# Ретроспективный аудит накопленных исследований — 2026-12-20

## Цель
Использовать существующие месячные материалы проекта и ранее сохранённые исследования до разработки новых стратегий. Это исследовательская документация; production, торговые настройки и база данных не изменяются.

## Проверенный исторический материал

### Early-reversal diagnostic (research only)
Файл из Library: `early_reversal_diagnostic.json`.
- Сформирован: 2026-11-30 10:04:57 UTC.
- Период: 2026-11-23 — 2026-11-30 (7 дней).
- Инструменты: BTC-USDT, ETH-USDT, SOL-USDT, BCH-USDT.
- События: baseline 598, candidate 45; cooldown 60 минут на символ и тип события.
- Вход: open следующей 1m свечи после закрытия trigger candle.
- Затраты: фиксированные 12 bps round-trip; funding, latency, market impact, partial fills и stop execution не моделировались.

Итоги short-directional diagnostic:
- Baseline, 60m: средняя net доходность -12.801 bps; медиана -9.124 bps; win rate 42.76%.
- Candidate, 60m: средняя net доходность +5.584 bps; медиана -4.507 bps; win rate 46.67%.
- Candidate, 30m: средняя -7.743 bps; медиана -14.057 bps; win rate 33.33%.
- Candidate, 15m: средняя -10.810 bps; медиана -10.559 bps; win rate 37.78%.
- Candidate, 5m: средняя -10.874 bps; медиана -12.000 bps; win rate 13.33%.

Результат не является доказательством прибыльной стратегии: выборка 45 событий, 7 UTC-day clusters, только 4 символа, один direction, фиксированные условные расходы, не проверены intrabar SL/TP и фактическое исполнение. Средняя +5.584 bps при медиане -4.507 bps указывает на влияние нескольких крупных положительных наблюдений; не использовать как deployment gate.


### Дополнительная декомпозиция early-reversal: среднее вводит в заблуждение
По исходному JSON candidate 60m результат по монетам неоднороден:
- BCH: n=21, mean +14.364 bps, median +11.251 bps, win 57.14%.
- BTC: n=6, mean -5.868 bps, median -11.835 bps, win 16.67%.
- ETH: n=5, mean +12.150 bps, но median -9.812 bps, win 40%.
- SOL: n=13, mean -5.838 bps, median -11.452 bps, win 46.15%.

По 15m regime: trend n=40, 60m mean +6.669 bps, median -9.946 bps; range n=5, mean -3.096 bps, median +11.251 bps. Подвыборка range слишком мала. Это не широкое подтверждение эффекта: BTC и SOL отрицательны, ETH mean/median расходятся, положительный общий mean нельзя трактовать как устойчивую edge.

Особенно важно для текущего продукта: на 5m и 15m кандидатная группа имеет отрицательную среднюю доходность после 12 bps условных затрат; положительное среднее появляется только на 60m. Поэтому это исследование не доказывает улучшение Futures Scalping B. Даже если гипотеза подтвердится, это будет отдельный более длинный holding-horizon research candidate, а не повод ослаблять B или смешивать её фильтры.

### Gate comparison — важная архитектурная гипотеза
В том же диагностическом файле: 45 candidate timestamps, 0 accepted short и 0 accepted long при сравнении с directional gates Strategy B. Причина в отчёте: bearish 1m invalidates Strategy B long gate, а bullish 1h/15m invalidates Strategy B short 1h/15m gates.

Интерпретация: возможное расхождение горизонтов/направлений между ранним reversal-кандидатом и трендовыми воротами B. Это не full Strategy B builder replay, поэтому нельзя заключить, что B систематически пропускает прибыльные сигналы.

## Дополнительная находка: часть инструментов уже существует — не дублировать
Проверен актуальный на доступном исследовательском checkpoint документ `planned_tasks/research-wide-strategy-self-improvement.md` и PR #129.

- PR #129 (`research/trader-skills-adaptation`) уже merged в исследовательную ветку `research/market-walkforward-regimes`, не в production main.
- В нём есть три read-only адаптера:
  1. `scripts/trader_skills_signal_audit.py` — экспорт принятых сигналов из явно указанной копии SQLite и гипотетические markout на 1/5/15/60/240 полных будущих 1m свечах; это не подтверждённые fills.
  2. `scripts/trader_skills_scan_log_ledger.py` — частичный журнал из логов B_REJECT/B_ACCEPT/B_NOT_SAVED, unavailable skips и API/internal errors; сохраняет timezone semantics и помечает неполные сканы.
  3. `scripts/trader_skills_cex_cost_profile.py` — read-only spread/depth profile по collector DB, coverage/gaps и явно заданный fee proxy; не оценивает actual market impact или fills.
- PR #133 добавил immutable Decision Ledger contract; PR #135 — offline structural validator; PR #138 — read-only merger partial-ledger bundles. Все это research-only.
- Важное ограничение, прямо зафиксированное в roadmap: SQLite exporter и log parser — partial inputs, не полный ledger. Merger сохраняет scan-log и signal-markout streams раздельно, с hashes/stable keys, и не делает неподтверждённый join.
- PR #129 exact-head CI run #46976515009 был success, но artifact listing для него сейчас не вернул файлов. Это не доказывает, что в runtime-архиве есть выгрузка реальной FadeHost DB или полный месяц логов.
- Ни один из этих модулей не подтверждает, что исторические логи FadeHost доступны в Library или что весь период сканирований за месяц можно восстановить.

Следствие: следующий шаг — не писать ещё один парсер/ledger с нуля, а проверить доступные реальные входные данные для уже существующих адаптеров: копию DB, runtime logs, старые capture/replay files. Без них код готов, но ретроспективный dataset может быть пустым/частичным.

## Следующий ретроспективный проход
1. Составить inventory реально доступных replay/diagnostic JSON/CSV/manifest artifacts и их временных диапазонов.
2. Найти доступную копию production SQLite и runtime logs; проверить fingerprint, schema, integrity, row counts и timestamp coverage read-only. Не подключаться к live DB и не менять её.
3. Если доступны исходники, запустить существующие read-only adapters на копиях: signal markout, scan-log journal, spread/depth profile.
4. Объединить partial-ledger bundles существующим merger, сохраняя разные stream types раздельно; любые joins делать только по доказуемому stable identity.
5. Вытащить по каждому replay: уникальные setup_key, symbol, side, strategy, entry time, forward returns, MAE/MFE, outcome, cost assumptions, folds/day clusters.
6. Отдельно сравнить Strategy B accepted vs rejected candidates; не смешивать с отдельными reversal research events.
7. Сверить cost assumptions с BingX fees и новым накопительным execution archive; OHLCV/mark данные не выдавать за spread/fill measurements.
8. Выделить подтверждённые слабые места и только затем предложить отдельные shadow experiments.


## Фактическая проверка cumulative execution archive — 2026-12-20

Скачан и независимо прочитан GitHub Actions artifact `gold-bot-cumulative-execution-data`, artifact ID `17363135731`, run `50617776235`. ZIP содержит mark 1m, contract 1m OHLCV, funding history и manifest.

Проверено содержимое:
- 14 USDT-M symbols; по каждому 2,131 mark rows и 2,131 contract rows.
- 29,834 rows в каждом ценовом файле; точное совпадение symbol/time после join.
- Окно: 2026-12-18 23:46 UTC — 2026-12-20 11:16 UTC (около 35.5 часов), а не месяц и не 90 дней.
- Manifest заявляет 100% minute coverage между первым и последним timestamp каждого символа; missing bars = 0.
- Funding: 70 записей, 69 positive и 1 negative. Это небольшой наблюдаемый sample, не оценка долгосрочного распределения funding.
- Contract close vs mark close basis (не bid/ask spread): pooled median -0.663 bps; absolute basis p50 1.065 bps, p90 4.633 bps, p95 7.364 bps, p99 9.353 bps. По монетам распределение неоднородно; например ADA absolute p99 15.232 bps, BTC 1.952 bps.
- Эти basis значения нельзя подставлять в execution-cost model как spread/slippage: это разница двух reference price series. Архив не содержит bid/ask quotes, depth, fills, queue position, latency или impact.

Вывод: cumulative collector работает и данные пригодны для price/mark alignment, funding timestamp inspection и будущих исследований. Но история пока короткая (35.5h); она не покрывает период старых сигналов конца ноября/начала декабря и не может задним числом измерить их исполнение. Нужно продолжать накопление до нескольких недель и отдельно собирать quote/depth snapshots, если цель — калибровать execution costs.

## CI после документации
- Push validation run `50619166130` на commit `82052b66ed90e9b30d2cc6b0d9a1e0228e47c2ec` завершился success.
- Предыдущий push run `50619117407` был cancelled при запуске следующего commit; он не трактуется как test failure. Финальный run на последнем commit — success.

## Guardrails
- Не менять Strategy A baseline.
- Strategy B остаётся текущей рабочей стратегией; C/D/E остаются выключенными.
- Не менять production, main.py, риски, БД или FadeHost.
- Реальные ордера остаются выключенными.
- Не выбирать модель или фильтр по одному положительному среднему; требовать устойчивости по folds, дням, символам и realistic costs.
