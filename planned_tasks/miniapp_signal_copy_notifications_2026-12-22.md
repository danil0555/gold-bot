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
