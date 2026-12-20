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

Результат не является доказательством прибыльной стратегии: выборка 45 событий, 7 UTC-day clusters, only 4 symbols, один direction, фиксированные условные расходы, не проверены intrabar SL/TP и фактическое исполнение. Средняя +5.584 bps при медиане -4.507 bps указывает на влияние нескольких крупных положительных наблюдений; не использовать как deployment gate.

### Gate comparison — важная архитектурная гипотеза
В том же диагностическом файле: 45 candidate timestamps, 0 accepted short и 0 accepted long при сравнении с directional gates Strategy B. Причина в отчёте: bearish 1m invalidates Strategy B long gate, а bullish 1h/15m invalidates Strategy B short 1h/15m gates.

Интерпретация: возможное расхождение горизонтов/направлений между ранним reversal-кандидатом и трендовыми воротами B. Это не full Strategy B builder replay, поэтому нельзя заключить, что B систематически пропускает прибыльные сигналы. Требуется независимый event-level replay, в котором:
1. Сначала фиксируется момент события только на закрытых свечах.
2. Отдельно воспроизводятся все gates B на том же timestamp.
3. Для каждого gate записывается pass/fail и причина.
4. Далее оценивается forward return и MAE/MFE на одинаковых горизонтах и с одинаковой cost model.
5. Результаты кластеризуются по дню и рыночному режиму; перекрывающиеся события дедуплицируются.

### Старые исходные материалы и журналирование
Проверенные копии кода v10.2.1 показывают, что сканер пишет агрегаты rejection counts/stage counts и addon stats в runtime logs. Это полезно, но не равно долговременному event-level decision ledger. Схема БД содержит signals и signal_events, однако сама по себе не доказывает полноту хранения отклонённых кандидатов. Нужна проверка фактических сохранённых строк и логов; не делать выводы о полном месячном охвате только по схеме.

## Приоритеты следующего ретроспективного прохода
1. Составить inventory всех доступных replay/diagnostic JSON/CSV/manifest artifacts и их временных диапазонов.
2. Вытащить по каждому replay: уникальные setup_key, symbol, side, strategy, entry time, forward returns, MAE/MFE, outcome, cost assumptions, folds/day clusters.
3. Объединить результаты без двойного счёта повторных/перекрывающихся событий.
4. Отдельно сравнить Strategy B accepted vs rejected candidates; не смешивать с отдельными reversal research events.
5. Сверить cost assumptions с BingX fees и новым накопительным execution archive; OHLCV/mark данные не выдавать за spread/fill measurements.
6. Выделить подтверждённые слабые места и только затем предложить отдельные shadow experiments.

## Guardrails
- Не менять Strategy A baseline.
- Strategy B остаётся текущей рабочей стратегией; C/D/E остаются выключенными.
- Не менять production, main.py, риски, БД или FadeHost.
- Реальные ордера остаются выключенными.
- Не выбирать модель или фильтр по одному положительному среднему; требовать устойчивости по folds, дням, символам и realistic costs.
