# Аудит рыночных сборов и качества данных — 2026-12-22

Дата проверки: 2026-12-22, 16:14 МСК.  
Статус: первый четырёхчасовой пилот завершён; архив проверен локально в режиме SQLite read-only. Один отдельный часовой диагностический сбор ещё выполняется.

## 1. Четырёхчасовой BookTicker-пилот

- GitHub Actions run: [51013211483](https://github.com/danil0555/gold-bot/actions/runs/51013211483) — success.
- Ветка: `research/book-ticker-pilot-4h`; SHA: `c0322a91bde80582a6288437addc5108ae61c9dc`.
- Artifact: `bingx-book-ticker-pilot-4h`, ID `17547713031`, SHA-256 `88667984e53a09d194929123289c1c4aff1cd8b90d6006be2b173b5128aa0853`.
- Захват: 4 часа; 08:42:11–12:42:10 UTC, 22 декабря.
- SQLite integrity: `ok`; некорректных OHLCV строк: 0; закрытые WS-свечи: 0.

### Покрытие по инструментам

| Инструмент | BookTicker | Доля секунд | Максимальный разрыв | REST закрытые свечи | Минутные признаки |
|---|---:|---:|---:|---:|---:|
| BTC-USDT | 14 400 | 100% | 1 с | 243 | 240 |
| ETH-USDT | 14 399 | 100% | 1 с | 243 | 240 |
| SOL-USDT | 9 137 | 63,46% | 6 с | 243 | 240 |

Задержка получения BookTicker:
- BTC: медиана 105 мс, p95 221 мс, p99 285 мс, максимум 528 мс.
- ETH: медиана 104 мс, p95 224 мс, p99 289 мс, максимум 455 мс.
- SOL: медиана 104 мс, p95 231 мс, p99 297 мс, максимум 469 мс.

События ограничения REST BingX `100410`: 34 всего — ETH 28, BTC 4, SOL 2. Поэтому архив имеет статус LIMITED для сравнительного анализа: SOL BookTicker неполон, а REST периодически ограничивался. REST-свечи сохранены отдельно от WS; не смешивать источники молча.

## 2. Предварительный событийный анализ

Для проверки plumbing использованы только закрытые REST-свечи, минутные признаки и доступные derivatives snapshots. Пороговые квантили считались только по прошлым данным; разрывы минут не заполнялись.

Получены единичные десятки событий на инструмент и тип события (например, 4–18 наблюдений в отдельных группах). Это один четырёхчасовой временной кластер, без достаточного независимого числа рыночных режимов и без подтверждённых издержек исполнения. Результаты не являются торговым сигналом, не доказывают edge и не должны менять Strategy B.

## 3. Накопительный архив котировок и исполнения

- Nightly Research Loop: [run 51065231756](https://github.com/danil0555/gold-bot/actions/runs/51065231756) — success.
- Artifact `gold-bot-cumulative-execution-data`, ID `17550136434`.
- Manifest: 70 028 contract OHLCV 1m строк, 70 028 mark-price 1m строк, 154 funding записи.
- По каждому из 14 инструментов: 5 002 минутные строки; 97,6% покрытия между первой и последней меткой; 123 пропущенные минуты.
- Текущий 24-часовой фрагмент: 20 160 строк на каждый из двух ценовых наборов (14 инструментов × 1 440 минут).
- Фактически накопленная история пока примерно 3,56 дня (18 декабря 23:46 UTC — 22 декабря 13:10 UTC), а не 90 дней. 90 дней — политика хранения, не уже собранная история.
- Пересекающиеся строки в текущем обновлении не изменили ранее сохранённые значения.
- Архив не содержит реальных fills, очереди исполнения, bid/ask истории или аккаунтных funding payments. OHLCV/mark price не являются журналом исполнения.

## 4. Активный диагностический сбор

- Run [51061566036](https://github.com/danil0555/gold-bot/actions/runs/51061566036), ветка `research/book-ticker-pilot-4h`.
- Job `collect-book-ticker-diagnostic` ещё выполняется; это отдельный часовой BookTicker/candle diagnostic BTC/ETH/SOL.
- Синтаксис прошёл; execution-data и 4h pilot jobs в этом run пропущены.
- После завершения скачать артефакт и проверить покрытие тем же read-only способом. Не запускать второй параллельный сбор.

## 5. Защита и ограничения

- PR #252 уже влит в `main`: read-only Mini App signal API и консервативный расчёт paper-performance. `ENABLE_SIGNAL_API` по умолчанию false; нет production DB writes, schema migration, signal/outcome writer, стратегии/риска и real trading.
- PR #253, #255, #256 влиты: закрепление GitHub Actions, минимальные права и concurrency.
- Security audit [run 51065231437](https://github.com/danil0555/gold-bot/actions/runs/51065231437) завершился ошибкой из-за оставшихся zizmor предупреждений о Gemini/Cloudflare secrets вне GitHub Environments; также есть notices о неназванных job. Секреты не переносились и не менялись автоматически.
- PR #254 закрыт как заменённый #255/#256.
- PR #249 закрыт: boot watchdog уже присутствует в базовой Mini App ветке.
- PR #250 закрыт: его нельзя вливать целиком — он удалял диагностику и переключатели рыночной структуры, а его JS не содержал текущих pivot и refresh-on-return функций.

## 6. Безопасное обновление Mini App в работе

- Новый PR #257: [Mini App visual refresh without regressing chart controls](https://github.com/danil0555/gold-bot/pull/257).
- Ветка: `research/miniapp-visual-preserve-20261222-1615`; базовая ветка: `research/telegram-mini-app`.
- Добавлен визуальный CSS слой и статическая схема «данные → анализ → решение → проверка».
- `miniapp/app.js` оставлен без изменений: сохраняются pivot/market-structure, диагностика, обновление после возврата из фона.
- HTML диагностики и переключателей сохранён; только добавлена схема.
- Pages actions закреплены на commit SHA; публичный JSON исследования сохраняется при сборке Pages.
- Worker deploy ограничен изменениями `miniapp/worker/**`, чтобы публикация только статического UI не вызывала лишний deploy Worker.
- Browser validation actions закреплены; статические проверки дополнены защитой от удаления chart controls и refresh-on-return.
- Точный CI после последнего изменения workflow ожидается; PR не вливать и не публиковать до зелёного exact-head CI.

## 7. Запреты

Не менять `main.py`, рабочую БД, Strategy B, Strategy A, настройки риска, FadeHost и real-trading флаги без отдельной точечной проверки и разрешения. Реальные ордера остаются выключенными. Не использовать неполный пилот как основание для торговых изменений.


## 8. Часовая диагностика BookTicker/WS/REST — run 51061566036

- Run [51061566036](https://github.com/danil0555/gold-bot/actions/runs/51061566036) завершён success 2026-12-22 13:50:21 UTC (16:50:21 МСК); capture job и upload успешны. Artifact bingx-book-ticker-diagnostic-1h, ID 17552998789, SHA-256 7c0c861fbbc8c3e3acfaaef8bcae083cf896adea4cee1fa5215c98f737ddc6db.
- Архив исследован SQLite в режиме mode=ro; PRAGMA integrity_check=ok, foreign_key_check пуст. Размер БД 1,675,264 байта. Таблицы: 9,435 BookTicker секундных bucket rows, 180 WS minute candles, 189 REST minute candles, 180 minute features, 60 derivatives snapshots, 219 collector events.

### BookTicker coverage and latency

| Symbol | Stored 1s buckets | Approx. coverage of 3,600s | Gaps >1.5s | Max gap | Feed latency p50 / p95 / p99 / max |
|---|---:|---:|---:|---:|---:|
| BTC-USDT | 3,599 | 99.97% | 0 | 1 s | 127 / 249 / 316 / 495 ms |
| ETH-USDT | 3,599 | 99.97% | 0 | 1 s | 127 / 253 / 313 / 429 ms |
| SOL-USDT | 2,237 | 62.14% | 846 | 6 s | 127 / 261 / 312 / 488 ms |

Capture bucket interval: 12:50:18–13:50:16 UTC. Invalid/crossed/negative-size quotes: 0. Event summaries report raw WS messages 7,864 BTC / 7,703 ETH / 2,805 SOL; SQLite stores at most one row per symbol-second bucket, so raw message counts are not row counts. SOL remains materially incomplete.

### WS candles, REST candles and OHLCV

- WS minute_candles: 60 per symbol, all marked closed, 12:50–13:49 UTC; WS kline accepted/rejected counters: 8,547/0 BTC, 8,407/0 ETH, 3,904/0 SOL. Exchange close timestamps were minute-aligned; 61 minute-boundary changes were observed per symbol.
- REST rest_minute_candles: 63 per symbol, all marked closed, 12:46–13:48 UTC. Tables remain separate; no source blending.
- Structural OHLCV validation: zero non-positive OHLC prices, zero malformed high/low relationships, zero negative or zero volumes in either table.
- In the 59 overlapping minute keys, exact OHLCV equality: 49/59 BTC, 55/59 ETH, 58/59 SOL. Mismatches require focused source/timestamp reconciliation; do not silently merge or average.
- All 60 WS rows are closed according to the collector flag; final boundary and exchange timestamp semantics should remain in follow-up fixture tests.

### REST throttling, derivatives and provenance

- REST kline polling: BTC 59 polls / 295 returned rows / 236 saved / 59 active / 1 error; ETH 58 / 290 / 232 / 58 / 1; SOL 53 / 265 / 212 / 53 / 5. Seven REST error/rate-limit events report BingX code 100410 (“Too many requests”); collector applied shared cooldown and continued later polling.
- Derivatives snapshots: 20 per symbol (BTC/ETH/SOL), each with mark price and funding rate present, approximately 180-second spacing, covering 12:50:17–13:47:17 UTC. These are sparse snapshots, not 1m mark-price history or a complete funding-settlement ledger.
- Source separation: book_ticker_quotes and WS minute_candles came from WebSocket; rest_minute_candles and REST polling errors came from REST; derivatives_snapshots were collected on the collector derivatives polling path. No account-specific funding payments, fills, queue position or slippage captured.

### Decision

Status: LIMITED / useful for diagnostics, not trading conclusions. BTC/ETH BookTicker continuity is strong for this one hour; SOL continuity is not. REST throttling and non-identical overlapping WS/REST OHLCV require reconciliation. No profitability estimate, Strategy B adjustment, execution-cost assumption or production change is justified.

## 9. Fresh 7-day execution-data pilot — launched once

- Previous successful 7-day 14-symbol run [50543008064](https://github.com/danil0555/gold-bot/actions/runs/50543008064) predates the latest cumulative archive [51065231756](https://github.com/danil0555/gold-bot/actions/runs/51065231756); it is not a post-archive refresh.
- Checked all 45 Actions runs on research/execution-data-collector: no active execution-data pilot; latest branch runs were docs/CI only. Existing marker-gated job invokes scripts.collect_execution_data --days 7 for the exact 14-symbol USDT-M universe and uploads bingx-execution-data-pilot-7d-14-symbols.
- Created exactly one documentation-only commit 543a7af17d52933b8fb64625c0c7ffec8c027cd4 with commit marker [run-execution-pilot]; triggered run [51076103572](https://github.com/danil0555/gold-bot/actions/runs/51076103572). At the time of this note it is in progress; do not start a duplicate. Audit artifact after completion and fail closed on missing minute keys, timestamps or symbols.


### Follow-up checkpoint — 17:00 МСК

- Run 51076103572: syntax job passed; collect-execution-data job remains in progress at the collector step; upload pending and no artifact is available yet. No duplicate started.
- The existing one-time check task was rescheduled in the same chat for 17:20 МСК to inspect this exact run and audit its artifact if available.
- PR #268 exact-head Python CI #51072549830 verified success on SHA ddd4937328d0ba9ce5f2a9e227034dbad98328f4. PR #268 is merged; setup-python v6.1.0 and upload-artifact v7.0.1 pins, global concurrency group, and marker-gated push condition are present in the merged market-data-pilot workflow. PR #260 is also merged; no duplicate PRs created.


### Follow-up checkpoint — 17:16 МСК

- Rechecked run [51076103572](https://github.com/danil0555/gold-bot/actions/runs/51076103572) on `research/execution-data-collector`, head `543a7af17d52933b8fb64625c0c7ffec8c027cd4`: still `in_progress`.
- `syntax` job 157708873190 completed successfully; `collect-execution-data` job 157709376624 remains in the 7-day public BingX collection step. Artifact upload step is pending; no artifact is available yet.
- No cancellation, rerun, or duplicate collection was initiated. Full manifest/SQLite/14-symbol timestamp audit is blocked until the collector finishes and uploads `bingx-execution-data-pilot-7d-14-symbols`.
- Existing same-chat one-time follow-up remains scheduled for 17:20 МСК to recheck this exact run. No new automation was created from this scheduled execution.
