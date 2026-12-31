# Чат №43 — повторный аудит доступности Candl DXY M1 export

Дата: 2026-12-31

## Цель
Продолжить после чата №42: получить фактический DXY M1 CSV без регистрации, API-ключа, оплаты и ручных действий пользователя; если выгрузка недоступна — точно зафиксировать технический блокер.

## Полное восстановление предыдущего состояния
Прочитаны полностью отчёты:
- chat №42: `chat_history/2026-12-31-chat-42-candl-dxy-export-path.md`
- chat №41: `chat_history/2026-12-31-chat-41-dxy-export-recheck.md`
- chat №40: `chat_history/2026-12-31-chat-40-dxy-provider-recheck.md`

Подтверждено: ранее ни одного CSV не скачивали, SHA-256 не считали, DXY→GOLD lead-lag/event study не выполняли. Следовательно, нельзя считать предыдущую формулировку «DXY export path» доказательством найденного endpoint.

## Повторная проверка текущей страницы Candl
Открыта актуальная страница https://candlreplay.com/?tab=data:
- В блоке Free candle data перечислены рынки EUR/USD, GBP/USD, USD/JPY, GBP/JPY, AUD/USD, GER40 и DXY.
- Перечислены таймфреймы 1M, 3M, 5M, 15M, 30M, 1H, 4H, 1D, 1W.
- Для M1 указан лимит один месяц на файл.
- Страница содержит кнопку Download candles, но извлечённый HTML/текст не показывает href, action или CSV URL.
- FAQ на той же странице говорит: Free covers the last 12 months; Pro opens whole history since 2016.

Источники:
- https://candlreplay.com/?tab=data
- https://candlreplay.com/free-forex-data/
- https://candlreplay.com/changelog/
- https://candlreplay.com/forex-backtesting-software/

Отдельная CSV landing page перечисляет DXY и M1, утверждает, что вся история с 2016 года бесплатна, UTC candle-start OHLC, один месяц на M1-файл и no-sign-up. Changelog от 9 Dec 2026 также утверждает, что CSV всей истории с 2016 года бесплатны и содержат bid/ask. Но актуальный FAQ data tab и pricing page одновременно указывают free history = last 12 months, Pro = since 2016. Противоречие не разрешено фактической выгрузкой.

## Техническая доступность в текущем окружении
- Проверены доступные действия инструментов: в текущем контуре нет браузерного/computer-use действия с JavaScript execution и DevTools Network inspection.
- Попытка прямого HTTP-запроса к candlreplay.com из локального контейнера завершилась DNS resolution failure (Temporary failure in name resolution).
- Web extraction показывает содержимое страницы и кнопку, но не исполняет её обработчик и не раскрывает сетевой запрос.
- Поиск публичного endpoint в индексируемых источниках не дал подтверждённого URL.
- GitHub repo intradayinvestor/Candl — открытая библиотека графика CandL Charts; README прямо говорит, что библиотека data-agnostic и не содержит data feed. Это не исходный код сайта Candl Replay и не источник export endpoint.

Итог: в этой сессии технически не удалось выполнить фактический CSV export. Никакой CSV не получен; файл не валидирован; SHA-256 отсутствует.

## Исследовательское решение
1. Не продолжать одинаковые web text searches: они не раскрывают client-side handler.
2. Не угадывать URL/API endpoint и не выдавать публичный поисковый результат за скачанный архив.
3. Не просить пользователя создавать аккаунт, API key или оплачивать Pro.
4. Вернуться к Candl export только в окружении с JS-capable browser + DevTools/network inspection или при наличии прямого публичного endpoint из достоверного источника.
5. Если доступ будет найден, выгрузить месячные DXY M1 CSV, закрывающие GOLD archive window 2026-10-02 08:34 UTC — 2026-12-31 08:34 UTC; сохранить оригиналы, SHA-256, проверить schema, UTC candle-start, OHLC bounds, duplicates, gaps, session coverage и границы файлов.
6. Только после проверки фактического файла делать lead-lag analysis: DXY move strictly before GOLD impulse, лаговые окна, matched weekday/time controls. Одновременную корреляцию не называть predictive edge.
7. Не реконструировать ICE DXY из неполного FXCM набора: USD/SEK отсутствует.

## Безопасность и состояние проекта
- Не менялись стратегия, сигналы, Mini App, Worker, D1, Telegram, Pages, FadeHost, exchange, production или secrets.
- PR #360 остаётся Draft/open/unmerged; PR #359 superseded; PR #355 external GET 503 остаётся без подтверждённого D1 диагноза.
- Не запускались workflows, миграции, деплои или публикации.

## Следующий шаг
Не повторять текстовый поиск. Дождаться рабочего окружения с JavaScript-capable browser/network inspection либо достоверного публичного export endpoint. До получения исходных CSV DXY→GOLD исследование не начинать.
