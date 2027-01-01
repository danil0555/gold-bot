# Чат №50 — exact-head CI verification (2027-01-02)

## Что восстановлено
- Продолжена работа по GOLD BOT / Mini App. Из сохранённых материалов прочитаны отчёты #47, #48, #49, INDEX и BOT_CONTEXT_LATEST. В репозитории эти документы являются краткими отчётами, не полными дословными транскриптами.
- PR #362: https://github.com/danil0555/gold-bot/pull/362 — открыт, Draft=true, unmerged.

## Exact SHA и CI
- Проверен exact SHA: e34bc25a5de8fc2dff1a4da0016a680eb2cf9e65.
- GitHub Actions Python validation run #53178993995: completed, conclusion SUCCESS, event pull_request.
- Единственная job syntax: SUCCESS. Обязательные шаги завершились успешно: compile Python; runtime import/safe defaults; isolated event-driven core; read-only WS/REST reconciliation and timestamp diagnostics; public collector/BookTicker; feed-health and replay; addon/API/signal/balance/position sizing; source DB backup preflight; Telegram outbox; protected Mini App auth/isolation; atomic signal persistence; Strategy B quality/candle/reversal gates; WS reconnect; historicalTrades probe unit tests; BCH replay; fixed-horizon evaluator; read-only market capture quality and microstructure event-study tests; paper portfolio and strategy matrix/regime replay; early reversal diagnostics.
- Skipped, not passed: synthetic 14-symbol event-core benchmark + artifact upload; read-only BingX 7-day early-reversal diagnostic + artifact upload; BCH timestamp-aligned Strategy B replay + artifact upload; read-only BingX historical backtest. Не выдавать skipped за выполненные тесты.
- Push-event runs не найдены; combined commit statuses пусты, но PR validation run exact SHA есть и SUCCESS.
- Compare exact SHA against main baadab9eec8a5fe34bc4999b4e5a372171ef3e8c: 4 commits ahead, 0 behind, changed file only .github/workflows/microstructure-capture.yml (102 additions, 7 deletions).

## PR update
- Обновлено описание PR #362: добавлен точный SHA, ссылка на run #53178993995, разделение passed/skipped, подтверждение, что live capture не выполнялся.
- PR оставлен Draft/open/unmerged. Не помечать ready for review, не merge.

## BingX API source check
- Проверена свежая BingX API reference. Contract endpoint GET /openApi/swap/v2/quote/contracts: data array; status integer 1 active / 0 offline; для TradFi нужно также учитывать tradingSchedule.
- Trading Schedule GET /openApi/swap/v1/quote/tradingSchedule: публичный endpoint без API key/signature, PROD only, `data` always array; marketStatus=open/close/pause. REGULAR schedule interval не доказывает текущую tradability; контрактный eligibility ограничен non-crypto instruments и неподдерживаемые символы могут возвращать 109419.
- Официальные/поставщицкие источники: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md ; https://developers.bingx.com/api-docs/?id=changelog&view=docs
- Важное уточнение: Trading Schedule endpoint предназначен только для поддерживаемых non-crypto/TradFi contracts; если GOLD symbol `NCCOGOLD2USD-USDT` окажется не поддержан, ответ может быть 109419. Workflow должен корректно fail closed, не интерпретировать это как активный/открытый рынок. Live GET в этом чате не выполнялся, поэтому GOLD всё ещё не подтверждён.

## Ограничения / безопасность
- Workflow не dispatch-ился; никаких реальных market-data captures не было.
- Нет merge, deploy, production/Pages/Worker/D1/Telegram/FadeHost changes; secrets/credentials не создавались; стратегии/risk/orders не менялись.
- CI success подтверждает тесты кода на exact SHA, но не реальную доступность GOLD API, качество live feed или фактические execution costs.

## Следующий шаг
- PR #362 оставить Draft и провести review логики `tradingSchedule`: поскольку endpoint предназначен для non-crypto TradFi contracts, сначала подтвердить, относится ли BingX GOLD perpetual к supported set. Если endpoint отвечает 109419, workflow должен иметь документированную fail-closed ветку (или корректно обходить расписание только если официальный контрактный metadata явно классифицирует инструмент как crypto; не обходить проверку по догадке).
- Для ручного multi-hour read-only market capture необходимо отдельное явное разрешение пользователя. Не dispatch-ить только на основании общего «Продолжай».

## Live API reachability attempt / remaining eligibility caveat
- Tried read-only GET to `https://open-api.bingx.com/openApi/swap/v2/quote/contracts?symbol=NCCOGOLD2USD-USDT` and `/openApi/swap/v1/quote/tradingSchedule?symbol=NCCOGOLD2USD-USDT` from the current environment. Both failed before reaching BingX due DNS resolution failure (`Temporary failure in name resolution`); no HTTP response or API data received.
- Current BingX API reference says tradingSchedule covers only eligible non-crypto/TradFi contracts; unsupported symbol may return 109419. Do not equate 109419 with market close and do not bypass the gate silently. GOLD contract eligibility for this endpoint is unresolved.
- Updated PR #362 body with exact-head CI success and this caveat. PR remains Draft/open/unmerged. Workflow not dispatched; no capture.
