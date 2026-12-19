# Gold Bot Telegram Mini App prototype

Mobile-first static prototype. Includes dashboard, chart, latest-signal examples, 14-symbol watchlist and preference controls.

**Important:** every displayed quote and signal is demo placeholder data. No live BingX connection, no authenticated API, no production database access, and no order execution. Preference switches are local UI only.

## Integration roadmap
1. Add a read-only API service.
2. Verify Telegram WebApp init data on the server before returning user-specific data.
3. Connect real market snapshots and stored signal history.
4. Add chart candles and freshness/gap indicators.
5. Connect read-only bot status and strategy diagnostics.
6. Host on HTTPS and attach the URL to the Telegram bot only after review and approval.

Do not deploy as a live trading interface until authentication, data provenance and API access are implemented.