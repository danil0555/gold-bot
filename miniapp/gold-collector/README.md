# GOLD SCALPER shadow collector

Изолированный Cloudflare Worker для сбора публичных рыночных данных BingX и формирования read-only forecast-записей. Это research-контур: он не подключён к private SQLite основного Telegram-бота и не отправляет биржевые ордера.

## Текущее подтверждённое состояние

Последний CI checkpoint: branch head `3b6ff9f314dd6ccb6fdb8b4381df0f91d92822fb`; Mini App Validation #51824199831 — SUCCESS (Chromium + mobile WebKit, syntax, live read-only proxy smoke test, static/API/security checks), GOLD Collector Validation #51824199742 — SUCCESS, Static Preview #51824199743 — SUCCESS (build and artifact upload). Pages publish and Collector deploy were skipped by safety gates. Artifact #17863163206 (`github-pages`), 104,122 bytes; publish job SKIPPED. Это не production Pages publication и не новый D1 export.


- Worker: `gold-scalper-shadow-collector`.
- Режим: `scheduled-read-only-forecast`; Cron — один запуск в минуту (`* * * * *`).
- D1: `gold-scalper-research`, binding `GOLD_RESEARCH_DB`.
- На удалённой D1 применены миграции `0001`–`0007`. Миграция `0007_order_book_depth_history.sql` добавила append-only таблицу `gold_depth_snapshots`; применение и FK integrity подтверждены migration workflow #51820942565 и read-only audit #51821158583.
- Worker сохраняет закрытые M1/M5 last-price candles, top-of-book Bid/Ask, contract metadata, depth snapshots, collection-run records и capture provenance.
- Telegram alert delivery не считать включённой для пользователя без актуальной проверки подписки и фактического подтверждения доставки. В read-only audit #51821158583 последняя проверенная подписка имела `enabled=0`; повторно не включать автоматически.
- Mini App production Pages publication не выполнялась в рамках последней серии работ. Static preview workflow создаёт проверочный Pages artifact, но его publish job пропускается без специального approval marker.
- **Paper Engine выключен** (`GOLD_PAPER_ENGINE_ENABLED=false`).
- **Реальные биржевые ордера выключены**. Worker не использует приватные account/order endpoints.

## D1 schema и provenance

Миграции находятся в `migrations/`. Миграция `0005_capture_provenance.sql` добавляет:

- `gold_capture_provenance` — manifest источника, endpoint, symbol, collector version и receipt time;
- `gold_candle_capture_rows` и `gold_quote_capture_rows` — связи capture с базовыми свечами/котировками;
- `gold_contract_specs_history` — append-only история контрактных спецификаций;
- `gold_endpoint_cooldowns` — устойчивое состояние BingX 100410 cooldown.

Миграция `0006_forecast_evaluation_lineage.sql` добавляет фактическое время оценки, ID scheduler run, ссылки на точные capture manifests и консервативные outcome-поля. Старые строки не получают фиктивные capture ID.

Миграция `0007_order_book_depth_history.sql` добавляет `gold_depth_snapshots`: один снимок top-20 bid/ask на успешный collection cycle, с request/response timestamps, exchange event time, raw levels, SHA-256 и collector version. Таблица append-only; исторического backfill нет.

Candle provenance mapping намеренно фиксирует только последнюю закрытую свечу каждого интервала за цикл. Перекрывающиеся свечи повторно не связываются, чтобы не расходовать D1 write allowance. Поэтому наличие старых candle rows не означает наличие доказанной point-in-time capture lineage.

Исторические спецификации выбираются as-of по времени прогноза/оценки. Текущую строку `contract_specs_latest` нельзя переносить назад на старые даты.

## Сбор данных и ограничения

- Один фиксированный контракт: `NCCOGOLD2USD-USDT`; контракт и торговое расписание проверяются по публичным BingX REST endpoints.
- Сбор закрытых M1/M5 K-lines, одного top-of-book snapshot, одного depth snapshot и contract metadata за цикл.
- Сохранённые свечи имеют price basis `LAST_PRICE`; это не mark-price candles.
- Bid/Ask и depth — редкие снимки, не tick stream, не очередь заявок и не доказательство исполнения.
- Нет исторического backfill: lineage и depth history накапливаются после запуска соответствующей версии Worker.
- BingX `100410` обрабатывается endpoint-aware persistent cooldown. Пока endpoint находится в cooldown, сбор пропускает весь связный market snapshot; retry loop и повышение частоты запросов не используются.
- Прогнозы fail closed при разрывах/устаревании свечей, устаревшем Bid/Ask или непригодных contract specs.
- `gold_forecasts.created_at` хранит логическую пятиминутную границу свечи; `evaluated_at` и `evaluation_run_id` связывают оценку с scheduler run. Ссылки capture могут быть NULL для старых/непромапленных строк и никогда не синтезируются.

## Последний read-only экспорт и replay readiness

Экспорт реализован в `export-d1-readonly.mjs`, workflow: `.github/workflows/gold-collector-d1-export.yml`. Он использует SELECT-only запросы, проверяет форму JSON и исключает Telegram subscription/outbox tables.

Последний разобранный экспорт: workflow #51822232465, artifact #17862857836, branch head на момент экспорта `5665ee73`. Timestamp экспорта: `2026-12-25T17:31:05.479Z`; SHA-256 архива: `c71712484e7cae4021467678ca14971ef8f497151d982eec06c2f566681998b9`.

Инвентаризация:
- 2,412 M1 candles; 513 M5 candles; 1,995 quotes; 3,124 collection runs (1,995 success, 1,129 error).
- 233 forecasts: 203 SIGNAL, 30 OBSERVATION. Outcomes: 71 SL_HIT, 57 TP_HIT, 77 AMBIGUOUS, 27 EXPIRED, 1 PENDING. Это OHLC barrier classifications, не реальные fills и не PnL.
- 313 candle mappings и 313 historical contract snapshots; всего 1,252 capture provenance rows.
- 10 valid depth snapshots, каждый до 20 уровней на сторону, примерно с минутным интервалом в коротком сегменте около 9 минут. Этого недостаточно для распределений проскальзывания, квантилей или сегментации по волатильности/размеру.
- Статический VWAP расчёт на этих 10 снимках показал исполнение до 100,000 USDT внутри лучшего уровня для протестированных размеров, но это не оценка будущего исполнения и не основание для допуска входа. На 500,000 USDT в отдельных снимках начиналось потребление следующих уровней.
- Из 2,412 M1 rows только 313 имеют проверенную post-close capture provenance. Строгий resampler получил 4 H1 и 20 M15 bars; для readiness требуется непрерывная история 220 H1 и 120 M15. Regime остаётся `UNCERTAIN`, `eligibleForResearch=false`, `tradingEligible=false`.
- В 1,129 historical error runs основная группа — 670 старых D1 schema errors до устранения отсутствующего `contract_specs_seen`; последние 20 collection runs в экспортируемой выборке были успешными. Также встречались BingX rate limits/cooldowns и invalid/stale bookTicker.

Следовательно, полноценный historical execution replay и выводы о прибыльности пока не обоснованы. Нельзя подменять отсутствующие historical specs текущими, backdate quote observations, считать sampled quotes fills или применять произвольный slippage multiplier. Требуется длинная непрерывная point-in-time выборка и отдельный walk-forward анализ exit VWAP/slippage.

## Paper Engine и торговая безопасность

Paper Engine остаётся выключенным. Optional paper-ledger schema/code не активируются автоматически от того, что они присутствуют в репозитории. Реальные ордера запрещены в рамках текущего режима. Не добавлять API keys/account endpoints/order endpoints и не включать live trading.

Ручной вход должен оставаться `НЕ ВХОДИТЬ`, пока не реализованы и не доказаны свежая проверка цены при открытии Mini App, полное покрытие entry/exit fees, exit slippage, funding и сетевой задержки. Pre-send validation Telegram не гарантирует, что цена останется актуальной к моменту получения уведомления.

## Deployment gates

- D1 migration workflow и Worker deployment workflow раздельные и имеют отдельные approval gates.
- Worker deployment не применяет миграции; перед будущим deploy проверяются schema и FK integrity.
- Pages publication имеет отдельный approval gate. Static preview #51822560455 успешно собрал и загрузил артефакт, но publish job был `skipped`; production Pages не обновлялся.
- Не менять FadeHost/main, secrets, production bot, Cron cadence, Paper Engine или реальные торговые настройки без отдельного явного разрешения.
- Read-only audit/export не меняют D1. Не запускать миграции повторно без проверки migration state.

## Историческая заметка: forecast history audit (2026-12-25)

Ранний audit #51789615517 видел 180 прогнозов (158 SIGNAL, 22 OBSERVATION). Его статистика устарела и не должна использоваться вместо более позднего экспорта выше. Отношение TP_HIT к сумме TP_HIT+SL_HIT в любом случае не является реализованным win rate или net profitability: OHLC barrier touches не доказывают fills и исключают ambiguous/expired cases, fees, slippage и funding.

Main bot multi-symbol alerts остаются отдельными от GOLD-only forecast history.

<!-- Cloudflare branch-control verification checkpoint: 2026-12-28 -->
