# Gold Bot Telegram Mini App

Mobile-first, read-only Telegram Mini App. The frontend is served from GitHub Pages; public market data comes through a narrowly scoped Cloudflare Worker.

## Connected in the current research branch

- Main dashboard: public BingX USDⓢ-M ticker, OHLCV candles and order-book snapshots for the fixed 14-symbol watchlist. The deployed market proxy is smoke-tested from GitHub Actions.
- GOLD SCALPER module: fixed public contract `NCCOGOLD2USD-USDT`, live contract verification, M1/M5 and chart candles, fresh Bid/Ask, depth, and server-side research forecasts from the isolated `gold-scalper-research` D1 database.
- GOLD collection: isolated Cloudflare Worker with a one-minute Cron. Recent read-only audits confirmed successful one-minute collection after deployment; the latest recorded post-deploy sample was 3/3 successful runs with no failures.
- GOLD Telegram alerts: bot token is configured server-side. The user has confirmed Telegram alerts are now working. Opt-in is explicit; subscriptions are authenticated with raw Telegram WebApp `initData`. Only qualified `SIGNAL` forecasts enter the Telegram outbox; `OBSERVATION` rows remain research-visible and do not notify.

## Not connected / deliberately disabled

- Personal signals from the main FadeHost bot and live main-bot process status are not connected. The frontend has a protected API client, but a separately reviewed authenticated data relay/API is still required. Do not expose the FadeHost SQLite database or user-specific data through the public market proxy.
- Virtual GOLD trading ledger and paper engine are deliberately disabled. No virtual balance, PnL or trades are being calculated.
- Real exchange orders, account endpoints, leverage controls and trade-management actions are not present in the Mini App.

## Publication status

- Existing public site: https://danil0555.github.io/gold-bot/
- GOLD static artifact and browser/security checks have passed in the research branch.
- The GOLD module has been published to the existing GitHub Pages site. Newer source changes remain subject to the explicit Pages publication gate; do not bypass it.
- Public market data is not personal data. CORS is not authentication; any future personal endpoint must validate Telegram identity server-side and enforce an allowlist.

## Safety

- No Telegram token, BingX private API credential, SQLite file or personal user table is included in the static artifact.
- `GOLD_PAPER_ENGINE_ENABLED=false`; real exchange orders remain disabled.
- Treat forecasts as uncalibrated research observations, not trading recommendations or evidence of profitability.
