# Mini App Strategy Workspace and Journal implementation
Date: 2026-12-29
Branch: feature/miniapp-trade-flow-20261229

## Strategy B rule profile
- Added a read-only Strategy B profile to the Strategy tab, based on the production-main source file `main.py` version 10.2.2.
- Profile includes required M1/M5/M15/H1/H4 timeframes and minimum candle coverage, multi-timeframe alignment, BOS/sweep structural trigger, M15 ADX, ATR%, EMA20 extension, volume ratio, raw score, gross/net RR, quality score and market-vs-level entry logic.
- Explicitly discloses that the quality score is a rule score, not a calibrated probability.
- Explicitly labels this as a source-code profile, not runtime telemetry or proof of the current running process.
- Strategy A remains a control; C/D/E remain disclosed as disabled. No main.py strategy code or configuration changed.

## Journal
- Added a local-only research notebook inside the Journal tab with observation, hypothesis and review categories.
- Notes are stored in this browser's localStorage only; no request is sent to the bot or Worker.
- Each note is limited to 1,200 characters; the store is capped at 50 entries and refuses further additions rather than silently evicting older notes.
- Notes are rendered through textContent, not HTML, and can be deleted.
- Explicitly distinguishes notes from personal Telegram signals, GOLD shadow forecasts, trades and results.
- Browser tests cover persistence, deletion, HTML-as-text safety, and no API request during note actions.

## Personal signal feed safety finding
- Inspected production `main.py` on branch `main`: it defines SQLite `signals` and `signal_events` tables but does not expose a FastAPI/aiohttp HTTP server, the private signal endpoint, or Telegram Mini App initData verification.
- Therefore, the Worker private signal proxy is not activated or configured. The Mini App's personal signal feed remains explicitly disconnected and makes no requests.
- A SQLite schema is not an API and does not prove that the Worker can safely access the live FadeHost DB. A separately designed, authenticated read-only service is still required before personal signals can be enabled.

## Validation
- Browser run #52465332376: SUCCESS on code head `b15a936d2314a5b86d7204000aeeba694ae6bf61`. All stages passed: GOLD SCALPER Chromium/mobile WebKit, Mini App Chromium/mobile WebKit, frontend/Worker syntax, existing read-only market proxy live smoke, static/API/security checks, and isolated Render preview build/shutdown.
- Browser run #52465173124: SUCCESS on `46ff7aedc3da3515fb3cfba57b79969e91b11e17`; explicitly included Strategy B profile and disconnected personal-signal state assertions.
- Browser run #52464728673: SUCCESS on `2b84542c3fbf7a6c490fd41d9f1b9b86a9887449`; explicitly included local-note persistence/deletion/XSS-safe rendering/no-network assertions.
- Worker run #52464446981: SUCCESS on `63c26d63d881866cb5e6289deadbeb902c12e557`; public derivatives context route, cache/rate-limit handling and independent data validation.
- Browser checks use controlled fixtures. They do not prove physical iPhone Telegram WebView network interruption behavior, and no new Worker route was deployed to production.

## Safety
- PR #351 and PR #352 remain open Draft and unmerged.
- No production Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, real order, BingX credential, Telegram subscription change or live strategy configuration change.

## Session-open research artifact repair
- Found that `miniapp/session_open_event_study.json` ended with a literal backslash-n sequence (`\\n`), making the file invalid JSON and causing the Strategy tab's historical session report to fail its load/validation path.
- Removed only the invalid trailing two characters; the JSON now parses and retains the 365-day and 180-day datasets, all three sessions, data-quality metadata and the original generated timestamp.
- Added browser assertions for all three session cards, the 365/180-day period switch, and cost-sensitivity selection at 20 bps before restoring 365 days and 12 bps.
- Full browser validation #52465713118: SUCCESS on code head `e803f33f5cded61d66a426fe8ec4d1b3252b5b3a`. All GOLD and Mini App Chromium/mobile WebKit tests, syntax, existing read-only proxy smoke, static/API/security checks, and isolated Render preview/shutdown passed.
- The earlier full browser run #52465332376 also passed the strategy/journal features and the local note cap hardening before the report repair.
