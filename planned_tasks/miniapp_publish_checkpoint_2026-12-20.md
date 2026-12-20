# Mini App publication checkpoint — 2026-12-20

- PR #208 merged into `research/telegram-mini-app` only; squash merge `d936e4681ad550a917485e7ede1a278799393da0`.
- Exact-head CI on `d158d2c11ec572a104209c6ea53b11d42b938b62`: Mini App read-only API validation and prototype validation both succeeded.
- Includes 14-asset selector, eight intervals (1m/5m/15m/30m/1h/4h/1d/1w), fullscreen chart, and public read-only BingX depth endpoint/UI.
- Publication approval applies only to static Mini App frontend and public market-data Worker. It does not authorize changes to production `main`, FadeHost bot, strategy/risk/DB, private credentials, or real trading.
- This commit intentionally triggers the two publication workflows. Pages publication remains subject to the `github-pages` environment protection. Verify both deployments and live endpoint responses before describing the Mini App as updated/published.
- Current design is read-only. Order-book imbalance is descriptive liquidity context, not a directional probability or trading signal.


## Post-publication verification — 2026-12-20
- Approved marker commit: `16e18c375076469f32db51038714413173ed954e`.
- GitHub Pages run #50639730059: completed / success.
- Cloudflare Worker run #50639730019: completed / success.
- Follow-up live smoke run #50639861884: completed / success; 14 ticker symbols, BTC depth 20 bids/20 asks, BTC 15m candles 120, CORS origin validated.
- Follow-up commit `950eccdcb8d84f67b39ca0cddfc5b59ba1b710a3` changed only validation workflow; both publish workflows were skipped as designed because this commit did not carry the explicit publication marker. This does not roll back or invalidate the already published app.
- User can inspect the published app now at https://danil0555.github.io/gold-bot/ . Device-level Telegram iOS WebView visual QA remains outstanding.


## Planned terminal UI iteration — 2026-12-20
- Fix chart price semantics: use latest public ticker last_price as the headline/current price; retain candle close as OHLC information, not as the current quote.
- Add a horizontal current-price marker and right-side numeric price scale to the SVG candle chart; update the marker whenever ticker data refreshes.
- Improve visual hierarchy, spacing, typography, mobile density and active timeframe styling without adding an external chart dependency in this iteration.
- Preserve read-only market-data architecture; no account keys, trading routes, strategy changes, or live execution.
- Reference patterns researched: TraderOps strategy/backtest/paper/risk/audit lifecycle; CryptoPlus-like read-only portfolio aggregation. Exact Crypto Plus product identity remains ambiguous and must be confirmed before claiming parity.


## Live-price chart UI update — 2026-12-20
- PR #211 merged to `research/telegram-mini-app`; merge SHA `1ddb765fa973c4cf1b71541c34e30f0f9d6c46cf`.
- Current chart price is sourced from BingX ticker `last_price`, distinct from candle close.
- Chart adds current-price horizontal marker and right-side price scale; ticker refreshes every 15 seconds.
- Mobile styling refined; no external runtime dependency added.
- PR validation passed: prototype run #50641497479 and read-only API run #50641498085.
- Publish the static Pages frontend only after validation; Worker source is unchanged and no Worker redeploy is technically required for this UI-only change.
- Device QA in Telegram iOS WebView remains required before considering visual work complete.


## Quote freshness correction — 2026-12-20
- PR #212 merged to `research/telegram-mini-app` at `a2cd77d4f48aaf96b240a51549ae4cf75cb000b1`.
- UI refresh note now matches the 15-second ticker polling interval.
- If a ticker refresh fails, the last quote remains visible but is explicitly labeled stale; it is no longer represented as a live quote.
- Validation passed: prototype run #50641681121 and read-only API run #50641681066.
