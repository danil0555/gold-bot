# Чат №47 — исправление capture workflow и проверка PR (2027-01-01)

## Цель
Продолжить аудит executable-economics: безопасно подготовить ручной read-only сбор BingX microstructure для GOLD и контрольных инструментов, не запуская сам сбор без отдельного разрешения.

## Исправление по GitHub веткам
Первая попытка PR #361 была создана от старой research-ветки, основанной на `d90b12e...`, и GitHub показал 127 commits / 44 files относительно main. Это был неверный PR scope. PR #361 немедленно закрыт без merge. Его ветка оставлена архивной; в main ничего не попало.
Корректная ветка создана заново непосредственно от main SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.

## PR #362 — текущий корректный change set
- PR: https://github.com/danil0555/gold-bot/pull/362
- Draft/open/unmerged.
- Branch: `research/fix-microstructure-capture-main-20270101`.
- Head SHA: `9325f4a7e319f94b5a8c649701ebb299fe7395b1`.
- Base main SHA: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Exact compare: ahead_by=1, behind_by=0, total_commits=1, exactly one changed file `.github/workflows/microstructure-capture.yml`, 16 additions / 6 deletions.
- Workflow blob SHA: `f0bb7a2443a1a2b9fc2eb619d7e3c93ab9280d3d`.

## Изменения
1. Checkout collector source pinned на exact reviewed commit `d90b12e03da7190d8d0a6a3332e6fbe902195bd7` вместо floating branch `research/market-walkforward-regimes`.
2. Inputs остаются в step-level env, shell expansion quoted; direct expression interpolation inside shell command отсутствует.
3. Duration проверяется на numeric, finite и range 2.5–4.5.
4. Symbols: 2–20, уникальные, uppercase normalized, regex `[A-Z0-9]{2,30}-USDT`.
5. `permissions: contents: read` сохранён.

Повторное чтение точного workflow на head SHA подтвердило перечисленные признаки.

## CI
- Python validation run #53178198445 на exact head SHA `9325f4a7e319f94b5a8c649701ebb299fe7395b1`, event `pull_request`.
- На последней проверке run был `in_progress`; job `syntax`, первые 4 шага завершены успешно, последующие шаги ещё не завершились.
- Не заявлять CI success до проверки финального conclusion и конкретных steps.
- Workflow microstructure-capture не dispatch-ился; данных не собирали. CI — Python validation, не запуск capture workflow.

## Безопасность и ограничения
- PR #361 закрыт без merge после обнаружения неправильного scope.
- PR #362 draft, не объединён.
- Никаких capture jobs, credentials, secrets, deployments, D1, Telegram, strategy, orders, Pages, Worker или production изменений.
- Нет подтверждения, что public BingX API contract metadata поддерживает `NCCOGOLD2USD-USDT`; перед будущим capture это отдельная проверка.
- Default symbols в workflow пока не включают GOLD. Перед будущим разрешённым dispatch нужно задать GOLD `NCCOGOLD2USD-USDT` плюс небольшой набор liquid controls, предварительно подтвердив API support.
- Исправления относятся только к workflow security/reproducibility; это не подтверждает исполнимую прибыльность стратегии.

## Следующий шаг
Дождаться завершения Python validation run #53178198445 и проверить exact head SHA, job conclusion и все steps. Если он зелёный, сделать ограниченную статическую проверку workflow YAML/inputs; PR оставить draft до review. Не dispatch-ить capture без отдельного явного разрешения пользователя.
