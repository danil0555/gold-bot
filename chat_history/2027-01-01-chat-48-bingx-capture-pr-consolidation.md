# Чат №48 — консолидация безопасного BingX capture workflow (2027-01-01)

## Почему номер №48
В документационной ветке уже существовал завершённый отчёт чата №47 с PR #361/#362. Не перезаписывал его и продолжил нумерацию с №48.

## Что сделано
- Проверены существующие PR #361/#362 и ветки. PR #361 закрыт без merge из-за неверной базы (127 commits / 44 files относительно main). PR #362 корректен: base main SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`, branch `research/fix-microstructure-capture-main-20270101`.
- Ошибочно созданный в этом чате дублирующий PR #363 закрыт без merge. Его ветка не объединялась.
- Полезное дополнение перенесено в PR #362: default symbols теперь GOLD `NCCOGOLD2USD-USDT`, BTC, ETH, SOL; перед будущим capture добавлен fail-closed read-only preflight к BingX public `GET /openApi/swap/v2/quote/contracts`. Он проверит присутствие символов и `status == 1`.
- PR #362 body обновлён, остаётся Draft/open/unmerged.
- Exact PR #362 head после обновления: `83c5ebf7a7e2802e548d1c3461ca16fe254c215a`; workflow blob `0bb8af59b866aeca089dc9c954ff46983443f007`.
- Compare с main: 2 commits ahead, 0 behind, ровно один файл изменён — `.github/workflows/microstructure-capture.yml` (57 additions / 7 deletions).
- Проверка точного workflow blob подтвердила GOLD default, BingX contract metadata preflight, pin на collector SHA `d90b12e03da7190d8d0a6a3332e6fbe902195bd7`, env/quoted shell args и отсутствие прямой input interpolation в capture command.

## BingX API evidence
- Официальная API документация подтверждает публичный `GET /openApi/swap/v2/quote/contracts`, без API key/signature; endpoint возвращает спецификации доступных perpetual contracts. См. BingX API docs: https://developers.bingx.com/ и endpoint reference https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md.
- Документация также указывает, что этот endpoint используется для проверки существования/поддержки пары. Однако фактический live response для `NCCOGOLD2USD-USDT` пока не получен: прямое открытие endpoint в текущем инструменте недоступно.
- Поэтому GOLD не объявлен API-подтверждённым. Это подтвердит только будущий workflow preflight при отдельном разрешённом запуске.

## CI / безопасность
- Python validation run #53178562298 запущен на точном PR #362 head SHA `83c5ebf7a7e2802e548d1c3461ca16fe254c215a`; на момент отчёта job `syntax` queued. Успех не заявляется.
- Другая Python validation run #53178490341 была для закрытого дублирующего PR #363 head `bf922f8f44181577e4cb1aa044ff24d24806731a`; не использовать её для утверждений о PR #362.
- YAML/CI пока не завершились. Capture workflow не dispatch-ился; ни одной market-data capture job не запускали.
- Никаких API credentials, secrets, production Worker/Pages, D1, Telegram, strategy, orders, deployment, migrations или main merge не было.

## Следующий шаг
Дождаться завершения Python validation run #53178562298 и проверить exact SHA, conclusion и все steps. Если он успешен — выполнить статическую проверку workflow. Не запускать microstructure-capture без отдельного явного разрешения.


## Дополнение: проверка расписания GOLD
- После чтения актуальной BingX API reference уточнено: для TradFi/non-crypto status=1 в contract metadata недостаточно — нужно отдельно проверять tradingSchedule.marketStatus; состояние REGULAR само по себе тоже не гарантирует открытый рынок.
- В PR #362 добавлена вторая fail-closed проверка: GET /openApi/swap/v1/quote/tradingSchedule?symbol=NCCOGOLD2USD-USDT; capture допускается только при точном символе и marketStatus=open.
- Новый exact head PR #362: 83a7b0a255da5adcd0da4f1ecfa7daef56fd08d9; workflow blob 8f23f074c510eef5a8adbbbf04fafd6b616ba372. Compare с main: 3 commits ahead, 0 behind, один workflow file (90 additions / 7 deletions).
- Python validation run #53178674302 привязан к этому exact SHA; на момент обновления job syntax in_progress, итог не известен.
- BingX docs подтверждают semantics endpoint и marketStatus; live endpoint всё ещё не вызван. Capture workflow не dispatch-ился.
