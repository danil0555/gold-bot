# Telegram Mini App

A mobile-first, read-only Telegram Mini App shell with public BingX market data and a separate GOLD SCALPER analytical module.

## Components
- `index.html`, `styles.css`, `app.js`: main dashboard, public market UI and tab navigation.
- `trade-ws.js`: selected-symbol public BingX trade stream; no private account authentication.
- `gold/`: isolated GOLD SCALPER research UI and client-side analytics.
- `worker/`: Cloudflare Worker for fixed-route public market data and a separately gated protected-signal forwarder.
- `gold-collector/`: isolated Cloudflare Worker runtime, D1 migrations 0001–0007, forecast/paper-cycle logic, signed Telegram WebApp subscription/outbox and freshness checks. Source and tests were selectively imported from the reviewed research checkpoint. `GOLD_PAPER_ENGINE_ENABLED=false`; no Collector deploy or D1 migration was performed. GET-only live smoke confirmed the external health/forecast endpoints returned 311 forecasts; Telegram delivery is not verified. See `planned_tasks/miniapp-gold-paper-api-source-reproducibility-2026-12-30.md` for remaining provider-state work.
- `browser-smoke.mjs`: deterministic browser fixture coverage.

## Data and safety semantics
- Public ticker, candle, depth and trade data are exchange market observations, not the user's account fills.
- Forecasts, movement candidates and paper simulations are not verified trading outcomes or account PnL.
- Real exchange orders and private account endpoints are not implemented in this Mini App.
- Personal Signals client is opt-in only: `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`. Default is off; no personal API request is sent while disabled.
- When enabled, the client sends signed Telegram WebApp `initData` only in the request header. Server-side Telegram HMAC/freshness verification and recipient scoping are mandatory.
- The Worker forwards the protected request to a fixed HTTPS origin; it is not the authentication authority.
- FadeHost listener `ENABLE_SIGNAL_API` remains disabled by default. Production activation requires separate user approval and host/port/resource/rollback preflight.

## Validation
Run deterministic checks from the repository root:
```sh
node --check miniapp/app.js
node --check miniapp/trade-ws.js
node --check miniapp/worker/src/index.js
node miniapp/worker/test.mjs
node miniapp/gold/engine.test.mjs
node miniapp/gold/forecast-stream.test.mjs
node miniapp/gold/multi-market.test.mjs
node miniapp/gold/paper-performance.test.mjs
node miniapp/gold/position-monitor.test.mjs
```

Browser smoke tests require Playwright with Chromium and WebKit:
```sh
npm install --no-save playwright@1.58.2
npx playwright install chromium webkit
LIVE_PROXY=0 node miniapp/browser-smoke.mjs
BROWSER_ENGINE=webkit LIVE_PROXY=0 node miniapp/browser-smoke.mjs
node miniapp/gold/multi-market-browser-smoke.mjs
BROWSER_ENGINE=webkit node miniapp/gold/multi-market-browser-smoke.mjs
```

## Release boundary
The clean integration branch is not production. Building a static artifact does not publish it. Pages publication and Worker deployment are separate actions and require explicit approval for the specific release. Do not change FadeHost settings, Worker origin bindings, production DB, Telegram bot runtime or real trading behavior as part of ordinary Mini App development.
