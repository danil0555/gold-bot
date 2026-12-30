# Чат №33 — параллельная проверка GOLD / TimesFM и multi-asset исследования

Дата: 2026-12-31  
Исследовательская ветка: `research/combined-strategy-validation-20261231`  
Base: `main` на SHA `5b93c55f103a32f4c67309015a3cfea57dbc84c0`

## Цель и рабочий режим

По просьбе пользователя вести прежнее направление GOLD/TimesFM и новое направление анализа рыночных движений параллельно, с короткими общими контрольными циклами по 2–3 дня. Результаты каждого законченного теста использовать сразу; не повторять одинаковые проверки без причины. Исследования не менять действующие сигналы, Mini App, Telegram bot, Worker/D1, FadeHost, риск/стратегию или ордера.

## 1. TimesFM 2.5 — актуальный статус

Проверен GitHub Actions run [#52851665025](https://github.com/danil0555/gold-bot/actions/runs/52851665025) и PR [#356](https://github.com/danil0555/gold-bot/pull/356).

- PR #356: Draft/open/unmerged; head `fce72af346d68fda43c088073ae6561ec51998cb`; base main `5b93c55f103a32f4c67309015a3cfea57dbc84c0`; mergeable=true при проверке.
- `deterministic-tests`: completed/success.
- `model-evaluation`: всё ещё in_progress.
- Exact workflow source checkpoint: `c9ae24a1ab7d127dd11c05ce4648c54fe8794c48`.
- Шаги загрузки и SHA-256-проверки исторического GOLD архива и установки закреплённого TimesFM runtime завершены успешно.
- Шаг полного 5m/10m walk-forward inference всё ещё выполняется; загрузка результата pending; артефактов результата нет.
- Попытка получить job logs вернула BlobNotFound, поэтому нельзя диагностировать прогресс по логам или заявлять, что модель закончила расчёт.
- PR #356 остаётся Draft; никаких изменений в сигналы или Mini App не делалось.

## 2. Multi-asset detector — повторная проверка 90-дневного архива

Повторно скачан GitHub Actions artifact `gold-multiasset-opportunity-screen-90d`, artifact ID `17942160057`, архив SHA-256:

`d1d9c1917e82fd0d6bed9dfdb8596dfb74a5764dae7ca94182ef57b757174203`

Внутри `candles.json.gz` и `summary.json`. Независимая структурная проверка архива выполнена локально.

Данные:
- SUI-USDT, DOGE-USDT, SOL-USDT, ETH-USDT.
- По 129,600 M1 свечей на актив (90 суток).
- Период: 2026-09-27 23:14 UTC — 2026-12-26 23:13 UTC.
- Все четыре ряда строго возрастают по времени; пропусков минут нет; некорректных OHLCV строк не найдено.
- Сводка создана 2026-12-26 23:14 UTC.
- Detector: `gold-m1-movement-events-v2`.
- Detector source blob SHA: `df72e0a854b636110f5594cce3db8984acb52ae7`.
- Producer script SHA в ветке `research/gold-multiasset-opportunity-screen-20261227`: `119d81d2e938ac74e9087350322659892bc92a94`.
- Producer script использует один и тот же неизменённый GOLD detector, 1m LAST_PRICE OHLCV, 10 bps diagnostic threshold, 5m horizon, 5m episode merge. Параметры не настраивались отдельно для каждой монеты.

| Актив | LONG early recall | LONG any detection | SHORT early recall | SHORT any detection |
|---|---:|---:|---:|---:|
| SUI | 16.08% | 47.30% | 16.60% | 48.00% |
| DOGE | 17.14% | 48.36% | 17.65% | 47.57% |
| SOL | 21.46% | 51.14% | 21.42% | 51.89% |
| ETH | 22.01% | 49.30% | 21.80% | 49.43% |

Это не торговые результаты. «Early recall» — доля размеченных 5-минутных эпизодов движения на 10 bps, где detector сработал до достижения порога; «any detection» включает срабатывания одновременно с пересечением и после него. В зависимости от стороны число эпизодов разное.

Forward excursion по кандидатам также не является сделкой:
- SUI: MFE≥10 bps 56.2%, MAE≥5 bps 75.9%.
- DOGE: 46.6%, 71.2%.
- SOL: 46.7%, 69.1%.
- ETH: 40.1%, 64.8%.

Вывод: один фиксированный detector переносится между четырьмя активами как coverage screen, но early recall низкий (примерно 16–22%), а неблагоприятная экскурсия ≥5 bps встречается часто. Ни один результат не подтверждает положительное математическое ожидание после спреда, комиссий и проскальзывания. 10 bps нельзя считать одинаковым чистым профитом на разных активах.

## 3. Данные для расширения на остальные монеты

Проверен artifact `gold-bot-cumulative-execution-data`, ID `18206395173`:
- 14 символов: ADA, AVAX, BCH, BNB, BTC, DOGE, DOT, ETH, LINK, LTC, SOL, SUI, TRX, XRP.
- По 15,731 contract M1 и mark M1 строк на символ.
- Между первой и последней точкой 16,020 минут; 289 пропусков; покрытие 98.196%.
- Фактический диапазон — примерно 11.1 суток, а не 90 дней, несмотря на `retention_days=90`.
- 220,234 contract rows, 220,234 mark rows, 476 funding rows.
- Источник — агрегированные дневные OHLC snapshots; это не tick/trade history, не bid/ask depth, не очередь и не fills. Нельзя приравнивать contract OHLC к исполнению.

Следовательно, сейчас полноценная 90-дневная multi-asset detector-проверка имеется только по четырём активам SUI/DOGE/SOL/ETH. Остальные активы из 14-symbol архива годятся только для короткого exploratory scan, не для вывода о стабильности на 90 днях.

## 4. Исследовательский код и workflow

Проверены:
- `miniapp/gold-collector/research/movement-event-detector.mjs` — frozen v2 detector, без look-ahead в построении признаков; source SHA выше.
- `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs` в ветке `research/gold-multiasset-opportunity-screen-20261227` — producer фиксированного 30-day screen, 8 символов; source SHA выше.
- `.github/workflows/gold-multiasset-opportunity-screen.yml` — manual-only workflow, требует явного boolean `confirm_public_historical_research=true`, проверяет тесты и скачивает публичные BingX M1 свечи; workflow закреплён на research branch. Workflow не запускался в этом чате.
- В clean research branch `research/gold-multiasset-opportunity-screen-clean-20261227` версия screen script уже умеет `MULTIASSET_DAYS` 1–180 и выбор уникального подмножества из фиксированного universe из 8 активов. Но обнаруженный producer universe пока не включает все 14 активов, а доступный проверенный workflow для этой clean ветки не подтверждён. Не dispatch-ить и не считать её готовой для 14 активов без согласования workflow/source SHA.

## 5. Единый короткий цикл проверки

Предлагаемый общий цикл на 2–3 дня:
1. GOLD/TimesFM: дождаться текущего run #52851665025, забрать JSON result artifact, проверить sample count, MAE/RMSE, q10–q90 coverage и сравнить с frozen naive baselines. Если job не завершится, диагностировать её один раз по точному SHA и шагам, а не бесконечно повторять полный прогон.
2. Multi-asset: использовать 90d результаты четырёх активов как frozen reference; собрать актуальные M1 истории на фиксированный список остальных ликвидных контрактов, не смешивая 11-day capture с 90-day holdout.
3. Event context: отдельным этапом присоединять timestamped macro/news calendar, BTC/ETH market-wide returns, funding и доступные volume/order-flow/liquidity observations. Отделять факторы, известные до движения, от объяснений после факта.
4. После появления достаточной истории — walk-forward chronological holdout, volatility-normalized movement labels, отдельные LONG/SHORT метрики, precision/recall и missed-move analysis. Порог не подбирать на holdout.
5. Никаких изменений live strategy, Mini App, Worker/D1, Telegram, bot, FadeHost или orders без отдельного разрешения.

## Безопасность и границы

В этом чате:
- Не изменялись production и runtime файлы.
- Не запускались GitHub Actions workflows.
- Не было Cloudflare/D1 доступа, миграций, Worker/Pages deploy, Telegram mutation, FadeHost operation или exchange API calls.
- PR #355 и PR #356 не объединялись.
- Новая исследовательская ветка предназначена для документации/планирования; это не публикация и не изменение работающего приложения.

## Следующий шаг

Проверить окончание TimesFM run #52851665025 и параллельно подготовить воспроизводимый, ограниченный multi-asset сбор исторических M1 данных на фиксированный universe, с реальным 90-day coverage gate и отдельным отчётом по событиям LONG/SHORT.
