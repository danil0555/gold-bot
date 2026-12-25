# GOLD SCALPER shadow collector

Изолированный Cloudflare Worker для сбора публичных рыночных данных BingX и формирования read-only forecast-записей. Это отдельный research-контур: он не подключён к private SQLite основного Telegram-бота и не отправляет биржевые ордера.

## Текущее подтверждённое состояние

- Worker: `gold-scalper-shadow-collector`.
- Режим health endpoint: `scheduled-read-only-forecast`.
- Cron: один запуск в минуту (`* * * * *`).
- D1: `gold-scalper-research`, binding `GOLD_RESEARCH_DB`.
- На удалённой D1 применены миграции `0001`–`0005`, включая append-only capture provenance, historical contract specs и endpoint cooldown state. Миграция `0006_forecast_evaluation_lineage.sql` пока существует только в research-ветке и НЕ применена удалённо.
- Worker сохраняет M1/M5 last-price candles, top-of-book Bid/Ask snapshots, контрактные спецификации, collection-run records и provenance captures; формирует SIGNAL/OBSERVATION forecasts.
- Telegram alert delivery настроена для квалифицированных SIGNAL forecasts. Статус SENT в outbox сам по себе не доказывает фактическое получение пользователем.
- GOLD Mini App опубликован отдельно на GitHub Pages; static preview workflow не является публикацией.
- **Paper Engine выключен** (`GOLD_PAPER_ENGINE_ENABLED=false`). Наличие исследовательского кода paper-cycle не означает его активацию.
- **Реальные биржевые ордера выключены**. В Worker нет использования приватных account/order endpoints.

Состояние выше проверялось read-only аудитом Worker/D1 и GitHub Actions 2026-12-25. Для текущего состояния см. `chat_history/2026-12-25-replay-readiness-audit.md`.

## D1 schema и provenance

Миграции находятся в `migrations/`. Миграция `0005_capture_provenance.sql` добавляет:

- `gold_capture_provenance` — manifest источника, endpoint, symbol, collector version и receipt time;
- `gold_candle_capture_rows` и `gold_quote_capture_rows` — связи capture с базовыми свечами/котировками;
- `gold_contract_specs_history` — append-only история контрактных спецификаций;
- `gold_endpoint_cooldowns` — устойчивое состояние BingX 100410 cooldown.

Черновик миграции `0006_forecast_evaluation_lineage.sql` добавляет к `gold_forecasts` фактическое время оценки, ID scheduler run и ссылки на точные capture manifests для исходных M1/M5/quote/contract specs. Код и тесты этой функции находятся только в research-ветке. Для неё создан отдельный migration workflow с ручным подтверждением; Worker deploy preflight теперь блокирует выпуск, пока все шесть новых колонок не появятся и FK integrity не будет чистой.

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
- Worker deployment не применяет миграции; сначала проверяет наличие provenance schema, forecast-lineage columns и FK integrity. Пока миграция 0006 не применена отдельно, новый Worker-код намеренно не может пройти preflight.
- Pages publication имеет отдельный approval gate.
- Не менять FadeHost/main, secrets, production bot, Cron cadence, Paper Engine или реальные торговые настройки без отдельного явного разрешения.
- Read-only audit/export не меняют D1. Не запускать миграции повторно без проверки migration state.

