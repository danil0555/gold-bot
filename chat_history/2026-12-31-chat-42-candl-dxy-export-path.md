# Чат №42 — уточнение условий Candl DXY M1

Дата: 2026-12-31

## Что проверено
Повторно открыт Candl data tab и бесплатная CSV-страница. В текущем web extraction видны только текст страницы и ссылка-кнопка «Download candles» без раскрытого href/CSV endpoint. Интерфейс client-rendered; фактический CSV через доступные инструменты в этой сессии получить не удалось.

Проверены источники:
- https://candlreplay.com/?tab=data
- https://candlreplay.com/free-forex-data/
- https://candlreplay.com/changelog/

## Уточнение по историческому покрытию
Changelog от 9 Dec 2026 заявляет: CSV downloads охватывают всю историю с 2016 года на всех таймфреймах бесплатно; каждая свеча включает bid и ask.
Free CSV page перечисляет DXY, M1, UTC candle-start timestamp, один месяц на M1-файл и утверждает, что DXY рассчитан из шести валютных пар по официальной формуле ICE.
Однако актуальный data tab FAQ всё ещё говорит, что Free covers last 12 months, Pro opens whole history since 2016. Есть противоречие между changelog/free-data page и FAQ. Практически целевой 90-дневный период должен укладываться даже в 12 месяцев, но только реальная выгрузка подтвердит доступность DXY M1 без sign-in/paywall.

## Текущий статус
- Candl — наиболее перспективный готовый DXY M1 источник.
- Наличие нужного инструмента и таймфрейма заявлено поставщиком; сам файл, точный endpoint, bid/ask schema и coverage пока не проверены.
- Никакой CSV не скачан, SHA-256 не рассчитан, никакого DXY→GOLD исследования не выполнено.
- В текущем toolset не обнаружен интерактивный browser/computer action, который исполняет JavaScript и может нажать download. Не выдавать поисковую индексацию за успешную выгрузку.

## Решение / следующий путь
1. Не продолжать повторять одинаковые web extraction попытки — они не раскрывают href кнопки.
2. Если в следующем рабочем окружении доступен browser с DevTools/network inspection, открыть data tab, выбрать DXY/M1 и экспортировать месяцы целевого периода; изучить request URL и ответ.
3. Если endpoint публичен, получать файлы напрямую и валидировать; если endpoint закрыт/ограничен — зафиксировать блокер, не просить пользователя создавать аккаунт/ключ и не платить без отдельного согласия.
4. После получения файлов проверить bid/ask, OHLC, UTC candle-start, месячные границы, gaps, duplicates и coverage до event study.

## Неизменённые ограничения
Не менялись стратегия, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production. PR #360 остаётся Draft/open/unmerged; PR #359 superseded; PR #355 external GET 503 не диагностирован по D1. Нет merge/deploy/migration/secrets changes.

## Следующий шаг
Использовать JavaScript-capable browser/network inspection для одного фактического DXY M1 export; пока такого действия нет, не тратить время на повторные текстовые поиски.
