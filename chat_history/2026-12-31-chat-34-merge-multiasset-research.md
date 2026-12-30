# Чат №34 — merge 90-day multi-asset research PR

Дата: 2026-12-31

## Разрешение пользователя
Пользователь явно разрешил объединить только PR #358 ради запуска 90-дневного исследования. Разрешение не распространяется на PR #355/#356, публикацию Mini App, изменения стратегии/сигналов или production.

## PR #358 — merged
- PR: https://github.com/danil0555/gold-bot/pull/358
- Draft переведён в Ready for review после проверки exact-head CI.
- Head SHA: `dce04b8f2de93dbaf97c308427153650865496a4`.
- Merge method: squash.
- Merge commit: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- GitHub подтвердил merged=true, state=closed.
- Изменения: 6 файлов, 732 additions, zero deletions на момент merge.
- PR base main SHA до merge: `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.

## Проверки перед merge
- Multi-asset workflow #52857144295 — SUCCESS на exact PR head; deterministic research tests SUCCESS.
- Python validation #52857144276 — SUCCESS на exact PR head; syntax job завершён SUCCESS.
- Предыдущий multiasset run #52856405346 также SUCCESS на кодовом checkpoint `4b42a919...`.
- PR mergeable=true перед merge.
- После merge Pages workflow #52857534119 был SKIPPED; Mini App не публиковалась.
- GitHub Actions security audit #52857534104 queued при последней проверке; не объявлять завершённым.

## 90-day workflow availability
Проверено, что после merge файл доступен в main:
`.github/workflows/multiasset-90d-public-research.yml`
Blob SHA: `8ab8b199f481a1915b1b856a25a64e3841cb79f4`.

Workflow:
- workflow_dispatch manual-only для сетевого сбора;
- требует boolean `confirm_public_historical_research=true`;
- фиксирует 90 дней M1 и 15 символов (GOLD + 14 crypto);
- contents: read;
- использует публичные BingX market data;
- artifact upload только в GitHub Actions.
- На pull_request сетевой сбор пропускается; только deterministic tests.
- На push merge событие этот workflow не запускает сбор.

## Ограничение запуска
В доступном GitHub connector наборе нет операции workflow_dispatch/trigger workflow. Поэтому PR успешно объединён, workflow в main проверен, но 90-дневный сетевой сбор ещё НЕ запущен. Не обходить ручной gate путём изменения workflow на push trigger или прямого push в main.

Точная ручная команда для пользователя:
GitHub → Actions → “Multi-asset 90-day public market research” → Run workflow → branch `main` → включить `confirm_public_historical_research` → Run workflow.

Workflow URL:
`https://github.com/danil0555/gold-bot/actions/workflows/multiasset-90d-public-research.yml`

Это только сбор публичных исторических свечей; Cloudflare, токены, Telegram, D1, Worker, Pages, FadeHost и exchange account не нужны.

## TimesFM
На последней проверке run #52851665025:
- deterministic-tests SUCCESS;
- model-evaluation всё ещё IN_PROGRESS на полном 5m/10m walk-forward.
- Результирующего artifact нет; метрики не заявлять.

## Не изменено
- PR #355 Mini App остаётся отдельным и не объединённым.
- PR #356 TimesFM остаётся отдельным и не объединённым.
- Не изменялись active signals/strategy/risk, account, orders, Telegram subscriptions, D1, Worker, Pages, FadeHost.
- Никаких exchange orders.
