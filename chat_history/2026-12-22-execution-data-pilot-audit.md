# 2026-12-22 — аудит свежего 7-дневного execution-data pilot

## Проверено
- Run [51076103572](https://github.com/danil0555/gold-bot/actions/runs/51076103572) на `research/execution-data-collector` завершился success; оба job успешны.
- Артефакт ID `17554574952`, SHA-256 `3ae54549718ec0438a840ef15ec2bfa451b8eaf3c2cb5ec2b86408dd6f3210a6` совпал с GitHub digest.
- Внутри 4 файла: contract OHLCV, mark-price OHLC, funding history и manifest; SQLite нет.
- Окно ровно 7 суток: 15 Dec 14:00 UTC — 22 Dec 14:00 UTC.
- Для 14 символов: 141,120 contract 1m rows и 141,120 mark 1m rows. У каждого символа по 10,080 минут, 100% покрытие, 0 пропусков/дубликатов/выходов за диапазон; timestamp keys contract/mark совпадают.
- OHLC структура прошла: 0 invalid prices/high-low relations; volume неfinite/negative = 0.
- Funding: 294 строки, 21 на символ, timestamps одинаковые для всех символов с шагом 8h, без дубликатов и внеокновых записей.
- В job logs не найдено code 100410, HTTP 418/429 или явных BingX API errors; manifest не имеет отдельного error counter, поэтому вывод ограничен наблюдаемыми логами.
- Данные остаются research-only: OHLC proxies не равны fills; spread, queue, slippage, account fees и реальные исполнения отсутствуют.

## Решение
Структурная полнота PASS. Для execution/PnL выводов LIMITED. Следующий шаг — проверить наличие точных исторических Strategy B signal timestamps и только затем делать консервативный offline replay с прозрачными cost assumptions. Если входных данных недостаточно, доходность не публиковать.

## Границы изменений
Production main.py, БД, стратегии, риск, FadeHost, секреты, деплой и реальные ордера не затрагивались.
