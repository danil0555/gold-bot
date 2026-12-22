# Gold Bot — продолжение 2026-12-22, сборы и безопасное Mini App обновление

## Контекст и решение
Пользователь попросил продолжить работу автономно, завершать сборы, готовить код и вливать только после проверки безопасности. Сохранены ограничения: реальные ордера отключены; Strategy B, риск, рабочая БД и runtime не меняются без отдельной проверки. Mini App статические изменения разрешены; защищённый read-only API сигналов уже разрешён и влит, но listener по умолчанию выключен.

## Подтверждённые слияния в main
- PR #252 — read-only signal API и paper-performance research; API opt-in, `ENABLE_SIGNAL_API=false` по умолчанию, без production DB writes.
- PR #253 — action pins для research workflows.
- PR #255 — repository-wide action pinning, checkout credentials off, минимальные permissions.
- PR #256 — workflow permission comments и concurrency для reconciliation.
- PR #254 закрыт как дубликат/устаревший.
- Audit run #51065231437 пока failure: zizmor обнаружил Gemini и Cloudflare secret references вне dedicated GitHub Environments; это не подтверждение утечки, но предупреждения реальны. Секреты не переносились автоматически.

## Сборы
### Завершённый 4h пилот
Run #51013211483 success, artifact #17547713031. SQLite read-only:
- BTC 14 400/14 400 секунд, ETH 14 399/14 399, SOL 9 137/14 397 (63,46%, max gap 6s).
- 720 минутных features; 729 закрытых REST candles; 0 закрытых WS candles.
- 34 BingX REST 100410 rate-limit events, преимущественно ETH.
- SQLite integrity ok, OHLCV invalid rows 0.
- Статус LIMITED, не GO для равного сравнения инструментов.
### Накопительный архив
Nightly Research Loop #51065231756 success; artifact #17550136434.
- 70 028 contract 1m rows и 70 028 mark 1m rows, 154 funding records.
- 14 инструментов × 5 002 минут; 97,6% coverage; 123 missing minutes per symbol.
- Реально около 3,56 дня истории, не 90 дней; 90 дней — retention policy.
- Это OHLCV/mark/funding, не реальные fills/queue/slippage/account funding.
### Активный сбор
Run #51061566036 — отдельный часовой BookTicker diagnostic, старт 12:49:01 UTC (15:49:01 МСК). На момент checkpoint ещё in progress. Syntax success; другие jobs skipped. Дождаться завершения и проверить артефакт, не запускать дубликат.

## Аналитика
Сделан предварительный event study на закрытых REST свечах и past-only microstructure features. Наблюдений на тип события и инструмент лишь единицы/десятки, один четырёхчасовой кластер, нет достаточной независимой выборки и подтверждённых execution costs. Не использовать для изменения Strategy B или заявлений о прибыльности.

## Mini App
Исходный PR #250 опасен для прямого merge: удаляет diagnostics panel, toggle-levels/toggle-structure и теряет в JS pivot/market-structure и visibilitychange/pageshow. PR #249 boot watchdog уже находится в базовой ветке. Оба PR закрыты соответственно как небезопасный/устаревший.
Создан PR #257 на базе `research/telegram-mini-app`:
- ветка `research/miniapp-visual-preserve-20261222-1615`;
- CSS визуального refresh добавлен слоем поверх текущего CSS;
- добавлена только статическая информационная схема;
- app.js оставлен без изменений;
- диагностика и chart toggles сохранены;
- Pages actions закреплены, public session study JSON остаётся в Pages artifact;
- Worker deploy теперь запускается только при изменениях `miniapp/worker/**`;
- browser validation actions закреплены и static checks защищают chart controls/refresh-on-return.
Последний известный PR head после workflow hardening: commit `50df88fd3d2603a9c7fbc73af60bc203a1ae347c`. Exact-head CI нужно перепроверить. До зелёного результата PR не сливать и не публиковать.

## Следующие шаги
1. Дождаться run #51061566036, скачать артефакт и провести read-only quality audit.
2. Проверить latest CI для PR #257 после обновления workflow.
3. Если все browser/worker/static/security tests green, влить PR #257 в `research/telegram-mini-app` и опубликовать только Pages через специальный commit marker. Worker deploy не должен запускаться, так как Worker source не менялся.
4. Проверить публикацию Pages и затем попросить пользователя обновить Mini App на iPhone.
5. Продолжить отдельную работу над production outcome writer только после отдельного согласования схемы/записи в production DB. API сейчас не включать.
