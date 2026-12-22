# Статус проекта Gold Bot — 22.12.2026, 16:27 МСК

## Слияния и публикация
- PR #252 (защищённый read-only Signal API) уже в `main`, merge commit `5e8d53c82d8e26a339cc4caff2b7b8edad578c79`. API остаётся opt-in: `ENABLE_SIGNAL_API=false` по умолчанию. Production DB writes и схема не менялись.
- PR #253, #255, #256 — workflow hardening: pin GitHub Actions, минимальные permissions, concurrency.
- PR #258 (read-only capture quality audit + source-isolated WS/REST microstructure event study) только что влит в `main`: `dceef8380158bd272ac2ef2ff2d40bfe4c1d3a7e`. Exact PR CI #51068852481 success; compile/import safety, isolated tests, signal API, Strategy B regressions, paper portfolio replay, capture-quality tests all green. Изменены только два research script, два test-файла и Python CI workflow; `main.py`, DB, Strategy B, риск и real-trading не затронуты.
- PR #251 закрыт без merge: включал несогласованное production изменение `main.py` (кнопка Spot–Futures arbitrage) и несвязанный большой набор файлов. Безопасная research-only часть извлечена в #258.
- PR #257 влит в ветку `research/telegram-mini-app` (не в main) и опубликован на GitHub Pages: merge commit `cdcf3047d1a7cc61a34a9190d4a51d81ebc0f023`; validation run #51069093300 success; publish run #51069093185 success; artifact #17550742413, 68 352 bytes. Включает CSS визуальный слой и статическую информационную схему. `app.js` не менялся, diagnostics, support/resistance, pivot/market-structure, visibilitychange/pageshow сохранены. Worker source не публиковался и Worker deployment не запускался.
- URL Mini App: https://danil0555.github.io/gold-bot/

## Данные
- Завершённый 4h pilot #51013211483: artifact #17547713031, SQLite integrity ok; BTC/ETH около 100% секундного BookTicker покрытия, SOL 63.46%, 34 REST 100410 errors. Статус LIMITED, не использовать для торговых выводов.
- Cumulative archive #51065231756 success: 70,028 contract OHLCV 1m + 70,028 mark-price 1m + 154 funding records; 14 symbols, about 3.56 days actual history, not 90 days; 97.6% coverage and 123 missing minutes per symbol.
- Отдельный часовой diagnostic run #51061566036 всё ещё выполняется на момент 16:27 МСК. Job #157659481734: syntax passed, capture step active, upload pending. Started at 15:49:01 МСК; do not start a duplicate or claim completion until artifact upload and audit.

## Security
- GitHub Actions security audit #51065231437 still failed on zizmor warnings: Gemini audit secrets outside a dedicated environment (2 warnings), Cloudflare Worker deploy secrets outside a dedicated environment (4 warnings), plus unnamed-job notices. This does not prove a secret leak. Do not silently relocate secrets or add environment approval gates; plan a controlled move of the six secret references to dedicated GitHub Environments, with user-side environment secret setup, then re-run audit. No secrets were printed or changed.
- Real trading remains disabled. No changes to FadeHost, production DB, Strategy B, risk or bot runtime in this work.

## Next
1. Wait for one-hour diagnostic #51061566036 and audit its artifact.
2. Check main CI after merge #258.
3. Address workflow secrets with a safe environment migration plan.
4. Only after diagnostic and tests, consider longer 7d/30d historical data capture. Do not treat 4h event study as proof of strategy profitability.

## Automation checkpoint
- Disabled a duplicate enabled daily Gold Bot work-cycle automation (`6b2a107c3dc8819197c0c4b6afcf0e7c`); the primary daily cycle remains enabled for 09:00 Europe/Moscow.
- Updated the primary cycle instructions so it may merge only tightly scoped research-only code/tests/docs/CI after full exact-head green CI and source-diff review; production runtime, DB/schema, strategies, risk, FadeHost, secrets and real trading remain excluded without separate approval.
- Created a one-time follow-up in this same chat for 2026-12-22 16:55 Europe/Moscow to inspect the active one-hour diagnostic run and its artifact. Automation ID: `6b2a7b2995908191a25964513946d277`.
- The 21:00 daily audit remains enabled.

## Дополнительные слияния и текущие CI — 16:41 МСК
- PR #259 — collector для BookTicker/сделок/глубины/производных данных — влит в main, commit `842770bd6c2b0cbebb0bc675e74e497f1058e795`; exact-head Python CI #51070165295 success. Добавлена fail-closed защита от записи в production DB и проверка границ CLI.
- PR #260 — короткие русские подписи Telegram — влит в main, commit `fef646a65d78e345dabca9697ed255f72b7a896b`; exact-head CI #51071511855 success. Изменения UI-only: внутренние side/strategy IDs и торговая логика сохранены, цвет направления вычисляется по исходному side, старый текст кнопки оставлен alias.
- PR #262 — добавлен manual-only workflow четырёхчасового BingX data pilot, влит в main; workflow не запускался, так как 4h pilot уже завершён. В workflow также закрыт heredoc через отдельный commit `0ad682a5639a69c7617ce924e7d3f0d5dca3b813`.
- PR #247/#261/#263 закрыты как устаревшие/дубликаты; PR #233 закрыт как superseded; PR #251 закрыт без merge из-за несогласованного изменения main.py.
- Security audit #51071466480 по-прежнему failure из-за zizmor предупреждений о repo-level Gemini/Cloudflare secrets вне GitHub Environments; значения секретов не раскрывались и не менялись.
- Один часовой диагностический сбор #51061566036 всё ещё выполняется; capture step активен, upload pending. Старт 15:49:01 МСК, ожидаемая граница часового сбора около 16:49 МСК; дождаться реального завершения и артефакта.
- Разовый follow-up в текущем чате запланирован на 16:55 МСК: аудит артефакта, проверка и запуск 7-дневной исторической выгрузки только если нет актуального/активного дубля.

## Дополнительные слияния и текущие CI — 16:41 МСК
- PR #259 — collector для BookTicker/сделок/глубины/производных данных — влит в main, commit `842770bd6c2b0cbebb0bc675e74e497f1058e795`; exact-head Python CI #51070165295 success. Добавлена fail-closed защита от записи в production DB и проверка границ CLI.
- PR #260 — короткие русские подписи Telegram — влит в main, commit `fef646a65d78e345dabca9697ed255f72b7a896b`; exact-head CI #51071511855 success. Изменения UI-only: внутренние side/strategy IDs и торговая логика сохранены, цвет направления вычисляется по исходному side, старый текст кнопки оставлен alias.
- PR #262 — добавлен manual-only workflow четырёхчасового BingX data pilot, влит в main; workflow не запускался, так как 4h pilot уже завершён. В workflow также закрыт heredoc через commit `0ad682a5639a69c7617ce924e7d3f0d5dca3b813`.
- PR #247/#261/#263 закрыты как устаревшие/дубликаты; PR #233 закрыт как superseded; PR #251 закрыт без merge из-за несогласованного изменения main.py.
- Security audit #51071466480 по-прежнему failure из-за zizmor предупреждений о repo-level Gemini/Cloudflare secrets вне GitHub Environments; значения секретов не раскрывались и не менялись.
- Один часовой диагностический сбор #51061566036 всё ещё выполняется; capture step активен, upload pending. Старт 15:49:01 МСК, ожидаемая граница часового сбора около 16:49 МСК; дождаться реального завершения и артефакта.
- Разовый follow-up в текущем чате запланирован на 16:55 МСК: аудит артефакта, проверка и запуск 7-дневной исторической выгрузки только если нет актуального/активного дубля.

## CI workflow pinning — 16:45 МСК
- PR #268 влит в main, commit `9d4cbe51df7165c0a6639ae0aa41a747df4c74ad`; exact-head Python CI #51072549830 success.
- В `market-data-pilot.yml` закреплены проверенные SHA: setup-python v6.1.0 `83679a892e2d95755f2dac6acb0bfd1e9ac5d548`, upload-artifact v7.0.1 `043fb46d1a93c77aae656e7c1c64a875d1fc6a0a`; добавлено имя job и глобальная concurrency, чтобы два ручных/marker-triggered capture не шли параллельно.
- Слияние PR #268 не запускает сбор: push-trigger ограничен research-веткой и commit marker; workflow_dispatch остаётся ручным.
