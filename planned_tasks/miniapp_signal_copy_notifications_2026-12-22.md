# Mini App: signal desk copy controls and foreground notifications

Date: 2026-12-22

## Implemented on research branch

PR #274 merged into `research/telegram-mini-app`:
- Renamed the navigation item from Journal to Signals.
- Signal cards show Entry, Stop Loss, and Take Profit as separate exact-value rows.
- Each numeric level has its own copy control; missing or non-numeric values are not copied.
- Added a one-click copy-all block with symbol, direction, signal ID, levels, strategy, status, delivery time, and RR when present.
- Desktop layout uses a two-column signal-card grid; mobile remains responsive.
- While the Mini App is visible and the Signals tab is active, poll the existing protected personal signal API every 15 seconds.
- First successful response seeds known IDs without announcing old signals. Later unseen numeric signal IDs trigger an in-app toast and unread counter. Repeated IDs are deduplicated.

## Verified source contract

`scripts/signal_api.py` returns the signal database `id`, `symbol`, `side`, `entry`, `sl`, `tp`, `rr`, `net_rr`, `status`, `strategy_version`, `created_at`, and recipient-specific `delivered_at`. Numeric signal IDs are used for notification deduplication.

The browser uses `textContent` for signal values and toast content. Copy operations use the Clipboard API on secure contexts with a textarea fallback. No raw signal content is inserted as HTML.

## Boundaries

- Foreground in-app notifications only. No push permission, service worker push, or notification while the Mini App is closed.
- Telegram remains the primary notification channel.
- API remains authenticated, recipient-scoped, GET-only, and read-only.
- No BingX credentials, private exchange endpoints, orders, DB writes, strategy/risk changes, or production runtime changes.
- Outcomes remain `NOT_TRACKED`; this work does not claim paper or real-trading performance.

## Review and publication

- PR: https://github.com/danil0555/gold-bot/pull/274
- Merged to `research/telegram-mini-app` only; not merged to production `main`.
- Merge commit: `44f2feaada386efaf698d0d3585b21a3e59388f6`.
- Static Pages publication remains manual approval only. After confirming the research-branch CI is green, manually run:
  https://github.com/danil0555/gold-bot/actions/workflows/miniapp-pages.yml
- Cloudflare Worker and FadeHost API are unchanged.


## Follow-up: explicit futures direction

- User reported that a newly delivered signal appeared in Mini App without a clear LONG/SHORT side.
- The API returns the raw `signals.side` database field. The UI previously recognized only values containing `LONG` or `SHORT`; values such as `BUY` / `SELL` were rendered as direction unavailable or not normalized.
- Mini App now normalizes `LONG` / `BUY` / `ПОКУПКА` to `LONG`, and `SHORT` / `SELL` / `ПРОДАЖА` to `SHORT`.
- Signal cards show explicit `LONG · ПОКУПКА` or `SHORT · ПРОДАЖА` badges with distinct colors; toast and copy-all use the normalized direction.
- Unknown/missing values remain explicitly unavailable; no direction is guessed.
- Leverage is intentionally not set or calculated in Mini App. User chooses leverage manually on BingX. The product remains futures-oriented, read-only and manual-execution only.
- Changes are on `research/telegram-mini-app`; Pages publication is still a separate manual workflow and this fix is not live until that workflow succeeds.


## Аудит Mini App: диагностика сигнального API — 2026-12-22

Обнаружена устаревшая диагностика: UI всегда показывал «РАБОЧИЙ БОТ НЕ ПОДКЛЮЧЁН · SIM ОТДЕЛЬНО», хотя персональная лента уже использует защищённый GET API и отображает реальные доставленные сигналы. Исправлено: успешный/неуспешный ответ active/history фиксируется в локальной диагностике, статус показывает фактическое состояние последнего запроса и устаревает через 90 секунд. В текстах обзора и лаборатории уточнено, что сигнальная лента подключена отдельно и не меняет правила Strategy B. API, Worker, production DB, Strategy B и ордера не менялись.


## Аудит UX сигналов: фоновое уведомление и режим входа — 2026-12-22

Обнаружены два продуктовых пробела, исправленные только в статическом Mini App:
1. Новые сигналы проверялись только когда пользователь находился на вкладке «Сигналы». Теперь при открытом Mini App и видимой вкладке браузера выполняется лёгкий защищённый GET опрос active-сигналов раз в 15 секунд и при возвращении приложения на передний план. Первый ответ только формирует baseline известных ID; новые ID создают toast/unread. При открытой вкладке «Сигналы» используется её штатная загрузка, чтобы не дублировать запросы.
2. Карточка сигнала теперь явно показывает режим входа MARKET/LEVEL. Для LEVEL отображается confirmation_rule, и эти сведения попадают в «Скопировать весь сигнал». Это снижает риск преждевременного ручного входа до 5m подтверждения, которое требует Strategy B.

Опрос выполняется только при visibilityState=visible, не добавляет пуш-разрешений и не работает при закрытом Mini App. Изменены только miniapp/app.js и planned_tasks; production API, Worker, DB, Strategy B, параметры риска и ордера не менялись.


## Аудит навигации и статусов — 2026-12-22

- Клик по toast нового сигнала теперь открывает вкладку «Сигналы» после сброса unread-счётчика; ранее toast только скрывался, не переводя пользователя к карточке.
- Глобальный бейдж уточнён как «РЫНОЧНЫЕ ИССЛЕДОВАНИЯ · SIM», чтобы не смешивать исследовательские панели с реальной персональной лентой Telegram-сигналов.
- Карточка обзора переименована из «Состояние бота» в «Рабочая конфигурация». Она больше не имитирует зелёный live-health статус: прямо указано, что heartbeat/время последнего сканирования пока не подключены. Данные Strategy B не изменялись.


## Follow-up: pagination and CI status — 2026-12-22

- Added a «Загрузить ещё» control to the personal signal feed. The Mini App now requests the next page using the API's `before_id` cursor and appends cards without replacing already displayed entries. Refresh and switching between Active/History reset the cursor safely. This uses the existing read-only API pagination; no backend or database changes.
- Commits on `research/telegram-mini-app`: app pagination `c47b3d5`; HTML control `9365616`.
- Exact-head push validation for `9365616` succeeded: JavaScript syntax, live read-only market proxy smoke test, static asset/API/security assertions. Run: https://github.com/danil0555/gold-bot/actions/runs/51150159258. Chromium/WebKit steps are skipped on push by workflow design; they are not yet verified for the toast relocation.
- PR #277 remains open against `research/telegram-mini-app`. Its latest head was `402ae87` at last check and has no Actions run for that SHA. The old failing browser run tests an earlier SHA and is not evidence about the fixed toast. Do not merge until a fresh pull-request browser run tests the current source.
- Pages publication is not performed. The user must run the manual publication workflow after review. No production `main`, Strategy B, DB, FadeHost, Worker deployment, risk settings, or order behavior changed.


## Browser regression execution path — 2026-12-22

The PR synchronize event did not produce a new Actions run for the corrected PR head, so the old failing browser run could not be reused. To avoid waiting on that event, the deterministic browser regression suite was copied into the research branch and the existing Mini App validation workflow was adjusted to run Chromium and mobile WebKit fixtures on pushes to `research/telegram-mini-app`. This is test/CI infrastructure only; Pages publication remains separately gated and the workflow does not deploy the Worker.

- Browser fixture suite includes foreground toast visibility/navigation, LONG/SHORT + LEVEL details, exact levels, no trading endpoint requests, and two-page signal-history pagination.
- Research branch workflow update: `0c4265d`.
- Browser regression run: https://github.com/danil0555/gold-bot/actions/runs/51150518612 — completed successfully (run #295, commit `0c4265da42ace4c9c85d651f50817319e8f8d195`). Both `Run Mini App in Chromium with isolated fixtures` and `Run Mini App in mobile WebKit with isolated fixtures` passed. The same run passed JavaScript/Worker syntax, live read-only market-proxy smoke test, and static assets/API/security-boundary assertions.
- The browser fixtures exercised the toast while outside Signals, visible toast click/navigation, LONG/SHORT labels, LEVEL confirmation rule and exact numeric levels, two-page history append/load-more completion, and absence of order/trade/position requests.
- This confirms browser behavior on the research branch source at the tested commit. It does not publish GitHub Pages or validate a real authenticated Telegram session against the protected API. Pages publication remains manual.
- The initial static push run after app-only pagination commit failed because the HTML control had not yet been committed; the subsequent exact HTML+JS commit run `51150159258` passed static/API/security and live read-only proxy checks.


## Закрытие дублирующего PR #277 — 2026-12-22

PR #277 закрыт без слияния: его браузерный тест `miniapp/browser-smoke.mjs` уже идентичен файлу в `research/telegram-mini-app` (одинаковый blob SHA `a3091cfd661cd2e605263987ee8266e93e8ed323`), а HTML в основной исследовательской ветке содержит актуальный глобальный toast и кнопку пагинации. PR head HTML был более старым и не содержал пагинацию, поэтому слияние могло бы внести устаревшую разметку. Никаких изменений в `main` или production не сделано.


## Корректность отображения Risk / Reward — 2026-12-22

При просмотре рендеринга карточек найден небольшой, но важный дефект: JavaScript преобразует `null` и пустую строку в число `0`, из-за чего отсутствующий RR мог отображаться как `0`, а не как неизвестное значение. Исправлен formatter `signalNumber`: `null`, `undefined` и пустая строка теперь отображаются как `—`; реальные числовые значения форматируются без изменения. В browser fixture для SHORT добавлен `rr:null` и проверка, что карточка показывает `Risk / Reward: —`.

- Код Mini App: commit `e1f9756228bf9b63c0cd179f38d6ff022cf53b60`.
- Регрессионный тест: commit `8712f202ce9ab6f8749abca15ae57f245bc72603`.
- Проверка точного нового app commit запущена: https://github.com/danil0555/gold-bot/actions/runs/51164939971. На момент записи устанавливаются Chromium/WebKit; не считать тест завершённым до PASS обоих браузеров и остальных шагов.
- Публикация Pages ранее успешно завершилась на commit `f70289ea308be5e7d5d71cd58fa595209962ddff` (run `51157552857`). Это означает, что предыдущая версия была опубликована, но новый RR fix и тест в неё ещё не входят.
- Изменение только статического Mini App и browser fixture. `main`, Strategy B, production DB, FadeHost, Worker и реальные ордера не менялись.
