# Чат №33 — продолжение: 90-дневный сбор по 14 монетам + GOLD

Дата: 2026-12-31

## Что сделано

Создана чистая исследовательская ветка от main:
`research/multiasset-90d-universe-clean-20261231`

Открыт Draft PR #358:
https://github.com/danil0555/gold-bot/pull/358

PR head на момент отчёта:
`4b42a919b669812b46fd500b305373f685ef1ddd`

Base:
`main` / `5b93c55f103a32f4c67309015a3cfea57dbc84c0`

Изменены только четыре файла:
1. `miniapp/gold-collector/research/movement-event-detector.mjs` — frozen detector v2, research-only.
2. `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs` — загрузчик и анализ M1.
3. `miniapp/gold-collector/research/test-multiasset-opportunity-screen.mjs` — deterministic tests.
4. `.github/workflows/multiasset-90d-public-research.yml` — CI tests и manual-only публичный сбор.

## Расширенный universe

Теперь фиксированный список содержит GOLD плюс 14 криптоактивов из имеющегося cumulative archive:
GOLD, BTC, ETH, SOL, XRP, DOGE, SUI, AVAX, ADA, BCH, BNB, DOT, LINK, LTC, TRX.

Для каждого символа задан сбор 90 дней M1 свечей. Один символ собирается последовательно, без параллельного REST fan-out. Используются только публичные рыночные данные BingX.

## Важное исправление: настоящий 90-дневный coverage gate

Ранее короткая история могла попасть в анализ при наличии хотя бы 1,000 свечей, что недостаточно для заявления о 90-дневном результате.

Добавлена функция `assessHistoryCoverage`:
- не менее 80% ожидаемых минутных наблюдений;
- первая свеча должна начинаться не позже чем через 24 часа после начала окна;
- закрытие последней свечи должно достигать последних 24 часов окна;
- короткие/недостаточные ряды получают статус `INSUFFICIENT_90D_COVERAGE`;
- частичный архив сохраняется в артефакт для диагностики, но не используется как валидный 90-дневный detector sample.

В расчёте конца окна учитывается время закрытия последней M1 свечи (`open_time + 1 minute`), а не только время её открытия.

## CI и исправление ошибки

Первый run #52856312996 завершился failure в новом coverage unit test:
- тест правильно выявил ошибку: последняя свеча открывалась за минуту до end, но закрывалась ровно на end;
- исходная проверка сравнивала open_time с end и ошибочно отклоняла полное окно;
- тест не ослаблялся; исправлена логика на сравнение `lastOpenTime + MINUTE`.

После исправления:
- Multi-asset workflow run #52856405346 — SUCCESS.
- Job `research` — SUCCESS.
- `Run deterministic research tests` — SUCCESS.
- Публичный сбор был SKIPPED, как и должно быть на PR: workflow не запускает сетевой сбор при pull_request.
- PR #358 открыт, Draft, не объединён; mergeable=true при последней проверке; 4 файла, 5 коммитов.

Python validation run #52856405316 был ещё in_progress на последней проверке; он выполняет общие проверки репозитория и не является результатом multi-asset unit test. Не объявлять его успешным до завершения.

## Ошибка процесса и её исправление

Первоначальная ветка была создана от старой research branch, а не от main. Открытый из неё PR #357 показал неожиданный diff: 1,636 commits / 297 files. PR #357 сразу закрыт без merge. Никаких его изменений в main не попало.

После обнаружения ошибки создана новая ветка непосредственно от main. PR #358 имеет ограниченный diff: ровно 4 целевых файла. Перед дальнейшим PR использовать правило: проверять base ancestry и changed-files/commit count до любой публикации PR.

## Workflow и безопасность

- На pull_request workflow запускает только deterministic tests.
- Публичный 90-дневный сбор доступен через workflow_dispatch и требует boolean `confirm_public_historical_research=true`.
- Сбор пока НЕ запускался.
- Workflow uses read-only contents permission; no secrets or account credentials.
- No D1 writes/migrations, Worker/Pages deploy, Telegram, FadeHost, active signal/strategy changes, account integration or exchange orders.
- PR #358 не объединён.

## TimesFM — параллельная ветка

При последней проверке:
- PR #356: Draft/open/unmerged, head `fce72af346d68fda43c088073ae6561ec51998cb`, mergeable=true.
- Run #52851665025: deterministic-tests SUCCESS; model-evaluation всё ещё IN_PROGRESS на шаге полного 5m/10m walk-forward.
- Результирующего artifact пока нет; метрики TimesFM не заявлять.

## Следующий шаг

1. Дождаться завершения Python validation #52856405316; при этом не запускать повторные общие тесты.
2. Продолжить мониторить TimesFM run #52851665025 без дублирования.
3. После отдельного согласованного dispatch 90d public workflow собрать данные, проверить coverage per symbol и только затем сравнивать detector отдельно по LONG/SHORT.
