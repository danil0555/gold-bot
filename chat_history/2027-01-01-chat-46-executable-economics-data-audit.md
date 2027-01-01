# Чат №46 — аудит данных для расчёта исполнимой экономики GOLD SCALPER

Дата: 2027-01-01

## Цель

Проверить, есть ли в уже сохранённых архивах достаточно данных для оценки реального результата 5–10-минутных LONG/SHORT гипотез с учётом Bid/Ask, спреда, глубины, комиссий, funding и проскальзывания. Не менять торговую стратегию и не подключать исследование к Mini App или production.

## Проверенные артефакты

### 1. 90-дневный multi-asset архив

- GitHub Actions run: #52932330163.
- Artifact: #18318026137, `multiasset-90d-public-research`.
- ZIP SHA-256: `d2e1d3da03f5a05d38b0c8cee42098f4da4de46efd9d6064be7ab77dfbe51645`.
- Внутри только `candles.json.gz` и `summary.json`.
- Строки свечей содержат `open_time, open, high, low, close, volume`; исторических Bid/Ask, quote snapshots, order-book depth и сделок нет.
- Summary прямо ограничивает исследование LAST_PRICE M1 OHLCV и указывает, что spread, depth, funding и slippage не реконструируются.

Следствие: этот 90-дневный архив годится для воспроизводимого анализа тайминга и движения цены, но не для достоверного net PnL или исполнимых входов/выходов.

### 2. Накопительный execution archive

- Artifact: #18206395173, `gold-bot-cumulative-execution-data`.
- ZIP содержит `contract_price_1m.csv.gz`, `mark_price_1m.csv.gz`, `funding_history.csv.gz` и manifest.
- Contract и mark price — минутные OHLC, funding — исторические ставки.
- Для 14 символов в manifest указано по 15,731 contract rows и 15,731 mark rows; это примерно 11 дней, а не 90.
- Bid/Ask и order-book depth в архиве отсутствуют.

Следствие: funding и mark/contract divergence можно использовать как дополнительные признаки/контроль, но ими нельзя заменить исторические котировки и глубину. Они не дают точного спреда на момент входа/выхода.

## Обнаруженный путь к новым данным

На `main` существует manual-only workflow `.github/workflows/microstructure-capture.yml`:

- собирает публичные BingX trades, depth, candles и derivatives;
- длительность 2.5–4.5 часа;
- 2–20 USDT-M символов;
- сохраняет SQLite и event-study report как артефакты;
- workflow имеет `contents: read`, `persist-credentials: false`, без Cloudflare, D1, Telegram, account keys или order permissions;
- default universe: BTC, ETH, SOL, XRP, ADA, DOGE, LINK.

Однако workflow checkout делает по плавающему ref `research/market-walkforward-regimes`, а не по зафиксированному commit SHA. Это снижает воспроизводимость и требует проверки точного head/скриптов перед запуском. Capture не запускался. Никаких внешних действий, публикаций или изменений runtime не выполнялось.

Исторический 4-часовой пилот декабря ранее собирал BookTicker/depth для BTC/ETH/SOL, но его артефакт был ограничен по сроку хранения; текущий 90-дневный OHLCV архив не содержит этих котировок.

## Вывод

Сейчас нет достаточной исторической выборки для надёжной оценки чистой исполнимой доходности GOLD SCALPER. Нельзя подменять Bid/Ask OHLC close или объявлять MFE/MAE win rate. Также нельзя считать фиксированные 12 bps универсальной фактической стоимостью сделки: это лишь сценарное допущение, которое надо сверить с конкретным инструментом, maker/taker режимом, размером заявки и наблюдаемым spread/depth.

## Следующий исследовательский шаг

Подготовить воспроизводимый, ограниченный по времени read-only microstructure capture: зафиксировать точный research commit, подтвердить поля SQLite (BookTicker, depth, trades, funding/derivatives), затем собрать короткую выборку на GOLD perpetual и 2–3 ликвидных сравнительных USDT-M инструментах. После capture провести синхронизацию по времени и оценить:
1. распределение spread и доступной глубины;
2. adverse selection после marketable entry;
3. maker/taker cost scenarios;
4. slippage для нескольких малых размеров заявки;
5. net markout на горизонтах 1/3/5/10 минут с LONG и SHORT отдельно.

Пока не накоплена выборка, продолжать event-timing research параллельно, не меняя frozen detector thresholds. Никаких стратегических выводов о прибыльности и никаких production изменений.

## Safety / scope

- PR #360 остаётся Draft/open/unmerged; PR #359 superseded.
- Не менялись strategy, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production, secrets, migrations, workflows или deployments.
- Не запускался capture workflow и не создавались credentials.


## Дополнительная проверка точного capture workflow и безопасности

- Текущий head `research/market-walkforward-regimes`: `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`. Проверены workflow и collector именно на этом ref; collector SHA `a580bc5e78639bf859b8674ce911f47217b6ee21`; cost-profile SHA `fa26cc84f61cd8a0d30dff71a1ae92b246109d44`.
- Ветка содержит расширенный workflow с отдельным CEX spread/depth cost profile, но checkout не фиксирует commit SHA; поэтому run ref может измениться между проверкой и запуском.
- Найдена потенциальная command-injection уязвимость: workflow передаёт `inputs.symbols` и `inputs.duration_hours` прямо внутрь shell-команды через GitHub expressions. Валидация предыдущим шагом использует env, но последующий шаг повторно интерполирует исходный пользовательский input в shell. До исправления не dispatch workflow. В main workflow также имеется прямое shell-встраивание inputs в команду коллектора.
- Ветка research workflow не содержит явного `permissions: contents: read` на уровне workflow (по умолчанию GITHUB_TOKEN permissions зависят от repository settings); в main workflow ограничение присутствует. Для безопасного запуска требуется явный минимальный permission scope.
- Collector parser принимает любой символ, оканчивающийся на `-USDT`; `NCCOGOLD2USD-USDT` формально проходит parser. Официальная страница BingX подтверждает существование perpetual пары NCCOGOLD2USD/USDT: https://bingxservice.zendesk.com/hc/en-001/articles/11258308613647-Traders-List-of-Available-Trading-Pairs-for-Perpetual-Futures-Copy-Trading (список копируемых пар; не доказывает API endpoint availability). Торговая страница BingX: https://bingx.com/perpetual/NCCOGOLD2USD-USDT. Перед capture надо проверить именно публичные market-data endpoints/contract metadata, не только наличие пары на UI.
- Workflow default universe не включает GOLD; для целевого сбора надо явно добавить `NCCOGOLD2USD-USDT` плюс 2–3 контрольных инструмента. Длительность 2.5–4.5 часа даёт только короткую сессию, не статистическую оценку всех режимов.
- Event-study шаг вычитает фиксированные 12 bps из gross directional markout; это не измеренная комиссия конкретного аккаунта и не фактическая стоимость сделки. Отдельный cost-profile script корректно помечен как quote/depth proxy: он не симулирует fill/market impact. Не выдавать его результаты за net PnL.
- Ничего не исправлял и не запускал: пользовательское «Продолжай» не трактовалось как отдельное разрешение менять workflow или dispatch capture.


## Исправление предыдущего аудита и безопасная правка workflow

Повторное чтение точных файлов выявило две ошибки в предыдущем отчёте, которые исправляю явно:
- У workflow уже было `permissions: contents: read`; утверждение, что research workflow не задаёт явный минимальный permission scope, было неверным.
- `actions/checkout` без `ref` по умолчанию checkout-ит commit события (`github.sha`), то есть workflow_dispatch уже работал с конкретным SHA. Утверждение о плавающем checkout ref было неверным. В исправленной версии `ref: ${{ github.sha }}` добавлен явно для аудируемости.
- Main workflow уже передавал `symbols` и `duration_hours` через `env` и использовал quoted shell variables; утверждение, что main workflow напрямую интерполирует эти значения в shell, было неверным.

Реальная проблема была только в research branch workflow: в шаге Capture использовались прямые `${{ inputs.symbols }}` и `${{ inputs.duration_hours }}` внутри shell script. Исправление выполнено в отдельной ветке `research/fix-microstructure-capture-inputs-20270101` от base SHA `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`.
- Commit: `14d2180449daf53174d67d6deed14369f4152f32`.
- Workflow blob после правки: `671059bd89c1eca05f01272d6ed90de59f4ea8fe`.
- Inputs теперь передаются через step-level `env`; shell использует только quoted `$SYMBOLS` и `$DURATION_HOURS`.
- Validation теперь проверяет конечность и диапазон duration, 2–20 уникальных символов и строгий формат `[A-Z0-9]{2,30}-USDT`, плюс конечность/non-negative fee.
- Checkout ref явно закреплён на `${{ github.sha }}`. `permissions: contents: read` сохранён.
- Повторное чтение файла подтвердило отсутствие прямой shell-интерполяции исходных symbols/duration inputs.

Правка не запускалась в Actions; YAML/CI runtime validation пока не заявляется. Workflow не dispatch-ился, сбор данных не запускался. Main workflow не изменялся. Branch не объединён и production не затронут.
