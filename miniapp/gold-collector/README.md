# GOLD SCALPER shadow collector

Изолированный Cloudflare Worker для сбора публичных рыночных данных BingX и формирования read-only forecast-записей. Это отдельный research-контур: он не подключён к private SQLite основного Telegram-бота и не отправляет биржевые ордера.

## Текущее подтверждённое состояние

- Worker: `gold-scalper-shadow-collector`.
- Режим health endpoint: `scheduled-read-only-forecast`.
- Cron: один запуск в минуту (`* * * * *`).
- D1: `gold-scalper-research`, binding `GOLD_RESEARCH_DB`.
- На удалённой D1 применены миграции `0001`–`0006`. Миграция `0006_forecast_evaluation_lineage.sql` добавила время фактической оценки, ссылки на исходные capture manifests и консервативные outcome-поля. Подтверждение: read-only audit #51789615517 сообщил `No migrations to apply`, проверил схему и выполнил запросы к outcome-полям. SQL-файл миграции — исторический артефакт; не редактировать и не применять повторно.
- Worker сохраняет M1/M5 last-price candles, top-of-book Bid/Ask snapshots, контрактные спецификации, collection-run records и provenance captures; формирует SIGNAL/OBSERVATION forecasts.
- Telegram alert delivery настроена для квалифицированных SIGNAL forecasts. Статус SENT в outbox сам по себе не доказывает фактическое получение пользователем.
- GOLD Mini App опубликован отдельно на GitHub Pages; static preview workflow не является публикацией.
- **Paper Engine выключен** (`GOLD_PAPER_ENGINE_ENABLED=false`). Наличие исследовательского кода paper-cycle не означает его активацию.
- **Реальные биржевые ордера выключены**. В Worker нет использования приватных account/order endpoints.

Состояние Worker/D1 проверялось read-only аудитом #51789615517 от 2026-12-25. Аудит подтвердил API истории и outcome-поля, чистую ссылочную целостность, 180 прогнозов и отсутствие включённых Telegram-подписок. См. `chat_history/2026-12-26-telegram-forecast-reconciliation.md`.

## D1 schema и provenance

Миграции находятся в `migrations/`. Миграция `0005_capture_provenance.sql` добавляет:

- `gold_capture_provenance` — manifest источника, endpoint, symbol, collector version и receipt time;
- `gold_candle_capture_rows` и `gold_quote_capture_rows` — связи capture с базовыми свечами/котировками;
- `gold_contract_specs_history` — append-only история контрактных спецификаций;
- `gold_endpoint_cooldowns` — устойчивое состояние BingX 100410 cooldown.

Применённая миграция `0006_forecast_evaluation_lineage.sql` добавляет к `gold_forecasts` фактическое время оценки, ID scheduler run, ссылки на точные capture manifests и поля классификации исхода. Worker сохраняет `TP_HIT`, `SL_HIT`, `NOT_TRIGGERED`, `EXPIRED`, `AMBIGUOUS`, `DATA_GAP` или `PENDING`. Старые строки не получают фиктивные capture ID.

Связи append-only; старые записи не backfill-ятся фиктивными capture ID. Для уменьшения D1 write volume candle mapping фиксирует последнюю закрытую свечу каждого интервала за цикл, а не повторно все перекрывающиеся свечи.

Исторические спецификации нужно выбирать as-of по времени прогноза/оценки. Единственную строку `contract_specs_latest` нельзя переносить назад на старые даты.

## Сбор данных и ограничения

- Один фиксированный контракт: `NCCOGOLD2USD-USDT`; контракт и торговое расписание проверяются по публичным BingX REST endpoints.
- Сбор закрытых M1/M5 K-lines, одного top-of-book snapshot и contract metadata за цикл.
- Сохранённые свечи имеют price basis `LAST_PRICE`; это не mark-price candles.
- Bid/Ask — редкие снимки, не tick stream, не очередь заявок и не доказательство исполнения.
- Нет исторического backfill: история накапливается после запуска соответствующей версии Worker.
- BingX `100410` обрабатывается endpoint-aware persistent cooldown. Пока endpoint находится в cooldown, сбор пропускает весь связный market snapshot; retry loop и повышение частоты запросов не используются.
- Прогнозы fail closed при разрывах/устаревании свечей, устаревшем Bid/Ask или непригодных contract specs.
- `gold_forecasts.created_at` хранит логическую пятиминутную границу свечи. В исследовательском коде новая колонка `evaluated_at` фиксируется непосредственно перед записью прогноза; `evaluation_run_id` связывает его с текущим scheduler run. Ссылки capture могут быть NULL для старых/непромапленных строк и никогда не синтезируются.

## Replay readiness

Read-only export реализован в `export-d1-readonly.mjs`, workflow: `.github/workflows/gold-collector-d1-export.yml`. Он использует SELECT-only запросы, проверяет форму JSON и исключает Telegram subscription/outbox tables.

Последний проверенный экспорт #51786572500:
- 2,121 M1; 454 M5; 1,704 quotes; 174 forecasts;
- latest 24h M1/M5 continuous; latest 6h quote gaps не превышают 90 секунд;
- 22 historical contract-spec snapshots; только 4/174 forecast slots попадают в доступный as-of период;
- capture mappings пока охватывают лишь малую часть исторических forecast source rows.

Поэтому полноценный historical execution replay и выводы о прибыльности пока не обоснованы. Нельзя подменять отсутствующие historical specs текущими, backdate quote observations или считать sampled quotes реальными fills. Подробный разбор и точные ограничения находятся в `chat_history/2026-12-25-replay-readiness-audit.md`.

## Paper Engine и торговая безопасность

Paper Engine остаётся выключенным. Optional paper-ledger schema/code не активируются автоматически от того, что они присутствуют в репозитории. Любое включение потребует отдельного решения и проверки модели баланса, deficit/margin/liquidation и максимального убытка.

Реальные ордера запрещены в рамках текущего режима. Не добавлять API keys/account endpoints/order endpoints и не включать live trading.

## Deployment gates

- D1 migration workflow и Worker deployment workflow раздельные и имеют отдельные ручные approval gates.
- Worker deployment не применяет миграции; сначала проверяет наличие provenance schema, forecast-lineage columns и FK integrity. Миграции `0001`–`0006` уже применены; перед любым будущим изменением схемы требуется отдельная проверка состояния и отдельное разрешение пользователя.
- Pages publication имеет отдельный approval gate.
- Не менять FadeHost/main, secrets, production bot, Cron cadence, Paper Engine или реальные торговые настройки без отдельного явного разрешения.
- Read-only audit/export не меняют D1. Не запускать миграции повторно без проверки migration state.



## Server forecast history and outcome audit (2026-12-25)

- `GET /api/forecasts` supports bounded `limit` / `offset`, returns `total`, `has_more`, `next_offset`, and separate outcome aggregates for SIGNAL and OBSERVATION.
- GOLD Mini App displays server history with explicit “ЗАГРУЗИТЬ ЕЩЁ” pagination and loaded/total counts. Fully close and reopen the Telegram Mini App after a Pages publication to refresh cached assets.
- Read-only audit #51789615517: 180 persisted forecasts (158 SIGNAL, 22 OBSERVATION). SIGNAL outcomes: 38 TP_HIT, 46 SL_HIT, 57 AMBIGUOUS, 16 EXPIRED, 1 PENDING. OBSERVATION outcomes: 8 TP_HIT, 6 SL_HIT, 7 AMBIGUOUS, 1 EXPIRED.
- The 38/(38+46) = 45.2% ratio is only the fraction of unambiguous TP/SL barrier classifications among 84 SIGNAL rows. It is not a realized win rate or net profitability; OHLC barrier touches do not prove fills and exclude ambiguous/expired cases, fees, slippage and funding.
- The same audit found one Telegram subscription row with `enabled=0`; 150 historical outbox rows were SENT. Do not silently re-enable it. The user must explicitly opt in again from the Mini App.
- Main bot multi-symbol alerts remain separate from this GOLD-only history.
