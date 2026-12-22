# Session checkpoint — 2026-12-22 (continued)

## User direction
- User explicitly authorized autonomous work to reduce their involvement and approved changes to the working Mini App.
- Keep a durable session record in `planned_tasks/` so future chats can resume without reconstructing decisions.
- Scope remains: Mini App UI and read-only public market diagnostics may be changed; production bot trading logic, Strategy B, risk settings, production DB, FadeHost and real orders remain untouched. Real orders stay disabled.

## Existing project facts verified in GitHub
- Mini App branch: `research/telegram-mini-app`; Pages publication workflow is explicitly gated by commit marker `[publish-approved-miniapp]` or manual approval.
- Current UI has live public ticker, OHLCV chart, volume histogram, REST depth, research tabs, and a visible SIM/read-only mode.
- It does not have a real Strategy B signal API. UI must continue to label the signal feed as not connected; no synthetic signals.
- Existing code had no `visibilitychange` or `pageshow` recovery handler, so returning to Telegram/iOS WebView could leave panels stale until their normal timers fired.
- Existing diagnostics bar summarized proxy/quote/depth state, but did not show independent ticker, candle and depth endpoint health or concise failure categories.

## Implemented in this iteration (research branch only)
- Added a collapsible diagnostics panel with independent proxy, ticker, candles, depth and bot-signal statuses.
- Statuses are populated from actual API success/failure events; failure labels are restricted to safe categories (timeout, HTTP status, network/CORS, invalid response).
- Signal feed is explicitly shown as `НЕ ПОДКЛЮЧЁН · SIM`; no implication that Strategy B signals are live.
- Added throttled foreground recovery on `visibilitychange` and `pageshow`, refreshing the market and whichever data panels are active.
- Updated CSS/JS cache keys to prevent stale browser assets.
- No new network dependencies, no new credentials, no trading endpoints, no Worker auth changes.

## Validation / publication
- Validation must run on this exact branch head before publication.
- Do not add `[publish-approved-miniapp]` until validation is green. The Pages workflow deploys directly from this research branch when that marker is present.
- User has authorized working Mini App changes; publication is still held until exact-head browser validation succeeds.
- Four-hour public BingX capture run #51013211483 was still in progress at the last poll: syntax job passed; collector job active; no artifact available yet. Do not start a duplicate capture.

## Next steps
1. Validate HTML IDs, JS syntax, Chromium and mobile WebKit fixture/live-proxy browser tests.
2. Fix only exact failures.
3. If validation passes, publish this Mini App revision using the existing approved Pages workflow and verify deployment success.
4. Separately continue the four-hour capture, then audit SQLite coverage and REST/WS reconciliation.
5. Next research phase: historical strategy benchmark with realistic costs, walk-forward splits, market-regime segmentation and bias controls. Keep all strategy candidates shadow-only until independently validated.
