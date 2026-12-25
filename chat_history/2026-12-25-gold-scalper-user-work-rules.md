# GOLD SCALPER — рабочее уточнение и продолжение

Дата фиксации: 2026-12-25
Репозиторий: danil0555/gold-bot
Базовая ветка: research/telegram-mini-app
Документационная ветка: docs/gold-scalper-user-work-rules-20261225

## Уточнение от пользователя
Пользователь хочет зарабатывать с помощью GOLD SCALPER, торгуя вручную по сигналам на BingX USDT-M Futures, и не считает себя специалистом по разработке. Ассистент должен самостоятельно разбираться в проекте, критически проверять идеи, не соглашаться автоматически и искать реалистичный результат. Если доказательств торгового преимущества нет, прямо говорить об этом. Не подменять цель пользователя бесконечной инфраструктурной работой, количеством сигналов, красивым интерфейсом или сложностью ML.

## Принципы работы
- Основной критерий стратегии: устойчивое положительное математическое ожидание после комиссий, спреда, проскальзывания и funding, с приемлемой просадкой и достаточной независимой выборкой.
- Hit rate, число сигналов и отдельный удачный тест — диагностические показатели, не критерии допуска.
- Не ограничивать поиск стратегиями A–H или набором EMA/RSI/MACD. Проверять небольшое заранее определённое число различных семейств, например trend pullback, breakout-retest и range mean reversion; не подгонять параметры под holdout.
- LONG и SHORT анализировать отдельно. Долгосрочную модель вести отдельно от скальпинга, с собственными горизонтами, затратами и статистикой.
- Частота 1 квалифицированная возможность за 10–15 минут — только ориентир в активном рынке, не квота и не причина создавать слабые сигналы.
- Пользовательские объяснения — по-русски, коротко и простыми словами. Не просить пользователя выполнять CLI/терминальные команды, вручную править код, присылать скриншоты или повторять уже известный контекст. Если его действие действительно необходимо, дать один конкретный шаг.
- После существенной сессии обновлять chat_history/ и chat_history/INDEX.md, а также этот план. Отмечать подтверждённое, неподтверждённое и требующее отдельного разрешения.

## Границы безопасности
- Реальные биржевые ордера отключены; не включать.
- Paper Engine остаётся выключенным; не включать без отдельного явного разрешения.
- Strategy A заморожена; проверять неизменность через verify_strategy_a_unchanged().
- Не менять FadeHost/main/production, секреты, подписки, production Pages, D1 schema/data/migrations, Worker/Cron deployment без отдельного однозначного разрешения.
- Не публиковать Mini App/Telegram изменения, не сливать PR без явного согласия.
- Не считать shadow forecast, barrier touch или Telegram API acceptance реальным исполнением или PnL.

## Текущее подтверждённое состояние на момент восстановления
- Основная рабочая линия последних исследований: research/telegram-mini-app.
- PR #340 fix(gold): record forecast evaluation time separately from candle boundary — Draft/open/unmerged; head 0fa89fb8c6d8499bf7ab4aab8728865bf4fe1925; base research/telegram-mini-app at b7d57ce8b623901a40560ef048505d20b32b3342. Исправление отделяет фактическое время оценки прогноза от пятиминутной границы слота. В описании PR приведён D1 export из run 51734605723: 92 прогноза, у всех source quote timestamp позже stored created_at на 46.505–47.705s (median 47.305s). Это provenance/timestamp fix, не доказательство улучшения стратегии.
- PR #338 — отдельная документационная ветка, Draft/open/unmerged; описывает границу между browser-local прогнозами, независимым Telegram bot и opt-in read-only API. Не считать интеграцию или доставку активной без runtime evidence.
- PR #337 — большой изолированный M1 historical backfill candidate, Draft/open/unmerged; head на момент проверки 0332aec0b7f2135a1e8fa300406b2ef1d9d3c194. Не смешивать его старую ветку feature/gold-scalper-m1-backfill с актуальной рабочей линией. Его данные и тесты не означают, что есть полная история Bid/Ask/fills.
- PROFITABILITY_FIRST_STRATEGY_RESEARCH.md (blob 10b37f9d0150abb2946b2330ccee0c246addf810) содержит актуальное направление: regime-conditioned challenger families, execution-cost protocol, walk-forward OOS, separate long-horizon model.
- EXECUTION_FRESHNESS_DESIGN.md (blob 0dd3e6b15dfafda606e7c0c267042ff3cf561ba6) описывает существенный разрыв: минутный Cron/5m forecast, quote до 90s на этапе forecast, статическая цена в Telegram и отсутствие финальной Bid/Ask revalidation перед отправкой. Это design checkpoint; не считать реализацию или deployment выполненными.
- В истории chat_history/INDEX.md зафиксированы поздние аудиты по глубине и свежести: последний экспорт, который там описан, имел только один depth snapshot; более новый экспорт/непрерывность не подтверждены. Поэтому ликвидность и executable fills нельзя выводить из текущих неполных snapshots.
- План до этого обновления указывал устаревшую ветку feature/gold-scalper-integrated / PR #291. Этот header не отражал фактическую рабочую линию; настоящий раздел исправляет ориентир, не удаляя исторические записи ниже.

## Следующие приоритеты
1. Сверить точный HEAD research/telegram-mini-app, последние CI и текущий D1 read-only export; не использовать старые PR #337 результаты как текущую картину.
2. Установить фактическую полноту и частоту сохранения Bid/Ask/depth/trades: количество, диапазон времени, пропуски, event time vs receipt time, долю дубликатов и длительность разрывов. Пока этого нет — не заявлять достоверный исторический execution replay.
3. Проверить исправление времени оценки в PR #340 и его exact-head CI; отдельно проверить downstream consumers, которые читают created_at, expiry и decisionBoundaryAt. PR не сливать без согласия.
4. Продолжить offline-only profitability research на доступных валидных данных. При неполных execution inputs явно разделять gross signal replay и scenario-based cost estimates; не выдавать их за net executable PnL.
5. Сделать финальную ручную entry revalidation контрактом будущего actionable сигнала: свежая Ask для LONG / Bid для SHORT, TTL, entry band, spread, fee, slippage, funding, contract minimums и expiry. Не внедрять в production без отдельного разрешения.
6. После работы обновить этот план, chat_history и индекс; запускать точные проверки и записывать только фактический статус.

## Запреты на выводы
- Нельзя заключать, что пользователь заработал бы или потерял за 180 дней: имеющиеся M1/M5/M15/H1 окна имеют разные покрытия, а исторические Bid/Ask/fills не представлены полноценной временной серией.
- Нельзя объявлять стратегию прибыльной по gross replay, следующему M1 open, одному режимному сегменту или малой выборке.
- Нельзя трактовать отсутствие исторического funding/MMR/depth как нулевую стоимость или нулевой риск.

## Дополнительная проверка PR #340

Проверен diff PR #340: изменения ограничены `src/paper-cycle.js`, `test-forecast-only-cycle.mjs` и `test-paper-cycle.mjs`. Прогноз теперь сохраняет `createdAt=now` (фактическое время оценки), `expiresAt=now+horizon`, а исходную границу закрытой свечи отдельно в `payload.decisionBoundaryAt=slot`; стабильный ID остаётся привязан к slot. Тесты проверяют фактическое время, границу решения и expiry. Это корректное исправление временной атрибуции; оно не улучшает само качество прогноза и не доказывает доходность.

Exact-head Actions для `0fa89fb8c6d8499bf7ab4aab8728865bf4fe1925`: Collector Validation run 51737502127 SUCCESS; Mini App read-only API run 51737502044 SUCCESS; Mini App prototype run 51737502122 SUCCESS (встроенный live smoke test deployed market proxy был SKIPPED); static preview run 51737502147 SUCCESS на этапе build, publish job SKIPPED. Таким образом, кодовые проверки PR #340 зелёные; публикации Pages и Worker не было. PR #340 остаётся Draft/open/unmerged.

Combined commit status endpoint не вернул отдельные status entries; вывод о CI основан на прямом списке Actions runs и их job conclusions.
