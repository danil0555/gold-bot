# Gold Bot Trading Terminal — product blueprint
Date: 2026-12-20
Branch: research/miniapp-terminal-v2
Status: product architecture and phased implementation plan; no production changes.

## Product objective
Turn the Telegram Mini App from a single-page market demo into a mobile-first, read-only trading terminal that combines verified BingX market context, transparent bot signals, strategy validation, performance analytics, and an auditable event journal. The goal is better decision quality and measurable research—not more indicators for their own sake.

## Navigation / information architecture
Use a persistent five-item bottom navigation, with compact header and symbol context preserved across tabs:
1. **Обзор** — market pulse, selected symbol, watchlist, bot health, latest signal summary, data-quality/freshness.
2. **График** — full-screen-capable professional chart, symbol and interval selector, price/volume, overlays, indicator toggles, crosshair/zoom/drawing only where mobile performance permits.
3. **Поток** — executed trade flow (aggressive buy/sell, signed taker volume, rolling CVD, trade count, coverage), separate order-book depth/imbalance, OI/funding/basis and liquidation context when validated.
4. **Стратегия** — Strategy A/B and future research candidates, backtest vs paper results, walk-forward folds, sample sizes, costs, slippage/funding, drawdown, per-symbol/per-regime breakdown. No live execution.
5. **Журнал** — signal feed, reasons accepted/rejected, event timeline, research notes, data health, audit history, performance attribution.

Settings should be reached from a compact gear/menu in the header or a secondary settings sheet rather than consuming a primary bottom-nav slot. Keep existing public read-only status prominent. Preserve Telegram safe-area and native back behavior.

## Overview screen layout
- Header: Gold Bot identity, market-data connection status, last successful update.
- Market pulse strip: BTC/ETH and selected market, 24h change, spread/volatility only when source verified.
- Watchlist: 14 supported perpetual symbols; search/filter and favorite pinning can be later.
- Selected market card: current ticker price, 24h change, session range, volume and candle timeframe.
- Market regime card: trend/volatility classification only after defined and tested methodology; show contributing features and timestamp.
- Bot health: Strategy B active, signal-only, 14 instruments, last scan timestamp, accepted/rejected counts only if backed by real bot API.
- Latest signal: direction, instrument, entry/SL/TP as actually emitted, timestamp, expiry/state, concise reason and invalidation. Do not invent signals.
- Data health footer: source, observed_at, age, coverage, stale/degraded state.

## Market intelligence data model
Every metric must carry: symbol, source, observed_at, interval/window, value, units, freshness state, and quality/coverage where relevant.
- Public ticker: last price, 24h change, high/low, quote volume if supplied.
- Candles: OHLCV across 1m/5m/15m/30m/1h/4h/1d/1w.
- Executed trades: taker buy/sell volume, signed flow, CVD, trade count, unknown-side coverage.
- Order book: bid/ask depth at defined bands, spread and static depth imbalance; clearly label as resting liquidity, not executed flow.
- Open interest: level and change over selected windows after endpoint semantics validated.
- Funding: current and historical settled rates with next funding time only if verified.
- Basis: mark vs index and premium/discount.
- Liquidations: aggregated liquidation events only if a reliable source and coverage are available.
- Technical context: EMA, ATR, ADX/DI, RSI, VWAP or other indicators only with explicit formula, timeframe and data lineage.
- Macro/news: optional later research-only panel; show source/time and never feed a trade signal until point-in-time availability and effect are validated.

## Signal quality and explainability
- Distinguish market observations, bot signals, research hypotheses and backtest outputs visually.
- A signal card should show the exact rule/strategy version, direction, timestamp, entry reference, stop/target, expected holding horizon, estimated costs, and the factors that passed/failed.
- Use a transparent evidence/quality checklist rather than an uncalibrated probability score.
- Only display probabilities after chronological out-of-sample calibration per symbol and horizon; include sample size, calibration quality and confidence interval. Otherwise show "Недостаточно данных".
- Never convert a static order-book imbalance or one indicator into a standalone entry signal.

## Strategy Lab and performance
- Keep Strategy A unchanged as a control; Strategy B remains the current active signal strategy. Candidate C/D/E remain disabled unless separately approved.
- Show backtest, walk-forward and paper results side by side, all with same rules and explicitly modelled fees, spread, slippage and funding.
- Report net return, profit factor, max drawdown, expectancy, win rate, trade count, independent time clusters, fold consistency, turnover and exposure.
- Provide per-symbol, direction, timeframe and market-regime slices; highlight concentration and fragile folds.
- No parameter optimization on the same holdout used for evaluation. Freeze candidate versions and record experiment IDs.
- Paper trading is a research simulation only; no real orders, exchange credentials, leverage controls or live execution in this Mini App.

## Portfolio and account data
- Public market watchlist can ship without credentials.
- Personal account balances, positions, realized/unrealized PnL and allocations are a separate future feature. It requires an explicitly authorized read-only BingX key, server-side secret storage, no withdrawal/trade scopes, Telegram initData HMAC validation, authorization, expiry, rate limits and data minimization.
- Never store exchange secrets in browser code, GitHub Pages, Worker public variables or local storage. Do not request trading/withdrawal permissions for portfolio display.

## Visual system
- Premium dark terminal aesthetic with restrained gold brand accent, green/red semantic colors, high-contrast typography and consistent spacing.
- Use compact data cards, clear hierarchy, charts with readable axes, contextual tooltips, skeleton/loading/empty/error states and stale-data warnings.
- Responsive mobile-first grid; no one-screen wall of text. Use tab-specific layouts and collapsible detail panels.
- Avoid decorative gauges, fake PnL, placeholder percentages and redundant cards. Show units and time windows.
- Consider TradingView Lightweight Charts for chart interaction after bundle size, license/attribution, Telegram iOS WebView compatibility and offline fallback are verified. No dependency added at blueprint stage.

## Architecture and safety boundaries
- Current topology: GitHub Pages static Mini App -> Cloudflare Worker -> public BingX market endpoints. Telegram bot remains on FadeHost, production branch main.
- Keep high-frequency market processing out of the 256 MB bot process. Prefer browser selected-symbol WebSocket for visual trade flow with robust gzip, ping/pong, subscription ack, reconnect epochs, bounded buffers, stale timeout and REST fallback; use offline Actions for expensive research.
- Do not infer a reliable incremental-book sequence from lastUpdateId alone; invalidate/rebuild local book after disconnect, parse loss or untrusted state. No OFI until snapshot/update correctness and recovery are demonstrated.
- Any user-specific API must validate raw Telegram initData server-side; never trust initDataUnsafe or browser user IDs.
- Public market Worker stays read-only and exposes no private account or order endpoints.
- Do not modify production main.py, active strategy logic, risk, leverage, SL/TP, database/schema, FadeHost deployment, credentials or real-order state as part of this Mini App project.

## Delivery phases and acceptance gates
### Phase 0 — Product shell and navigation
- Replace the long single-page layout with five real tabs and a consistent app shell.
- Build Overview, Chart, Flow, Strategy, Journal empty/loading/error states using truthful existing data only.
- Acceptance: mobile layout in Telegram iOS WebView, safe-area/navigation, keyboard-free core navigation, no horizontal overflow, existing public API tests pass, accessibility labels for controls.

### Phase 1 — Professional chart
- Evaluate Lightweight Charts vs current SVG; implement only after license/attribution and WebView checks.
- Add volume pane, crosshair, pan/zoom, timeframe selector, live-price line and stale-state display.
- Acceptance: correct timestamps/price scale, no false LIVE state, 14-symbol switching race tests, acceptable memory/performance on iPhone.

### Phase 2 — Trade flow
- Selected-symbol-only public WebSocket; validate compressed frame handling, ping/pong, subscribe acknowledgement, trade IDs as strings, documented maker flag semantics, reconnect epochs and bounded memory.
- Calculate rolling aggressive buy/sell volume, signed taker flow and CVD; expose unknown-side coverage and stream freshness.
- Keep static depth imbalance visually separate.
- Acceptance: deterministic fixture tests, reconnect/recovery tests, no unbounded buffers, REST fallback, iOS WebView compatibility test before default enablement.

### Phase 3 — Derivatives context
- Add OI, funding, mark/index basis and liquidation context only after endpoint meaning, update cadence, history coverage and rate limits are documented.
- Acceptance: source/time/units displayed; stale and missing values handled; no fabricated liquidation data.

### Phase 4 — Bot integration and journal
- Build a small authenticated read-only API for actual bot signals, scan status, rejection reasons and event journal.
- Validate Telegram initData HMAC, auth_date expiry, user authorization, rate limits and minimal data exposure.
- Acceptance: unauthorized requests denied; no secrets in frontend; no extra load on bot hot path; signal records match bot output.

### Phase 5 — Strategy and performance lab
- Present immutable experiment snapshots, walk-forward metrics and paper results with realistic costs.
- Acceptance: no look-ahead leakage, chronological splits, reproducible runs, independent clusters, clear "insufficient evidence" state.

### Phase 6 — Optional personal portfolio
- Only after explicit user approval and separate secure read-only credential design.
- Acceptance: no trading/withdrawal scopes, secrets server-side, revocation path and clear source/freshness.

## Immediate implementation order
1. Build the new five-tab app shell and responsive visual system while preserving current public market APIs.
2. Replace chart renderer only after a short compatibility/license check.
3. Implement WebSocket trade-flow panel behind a feature flag; do not make it affect trading signals yet.
4. Add OI/funding/basis cards.
5. Design authenticated bot-data API separately; no production bot edits in the first UI PR.

## Research references
- TraderOps strategy builder and same-engine backtest/paper pattern: https://www.traderops.in/features/strategy-builder and https://www.traderops.in/features/backtest-paper
- TraderOps risk limits, kill switch and audit-oriented control patterns: https://www.traderops.in/features/kill-switch and https://www.traderops.in/features
- TradingView charting product reference: https://www.tradingview.com/ and official Lightweight Charts docs: https://tradingview.github.io/lightweight-charts/
- CryptoPlus reference remains ambiguous; confirm exact product before asserting parity. Generic portfolio aggregation concepts are captured above, but account data remains a later secure feature.

## Change log
- 2026-12-20: created as the product-level source of truth for Mini App terminal redesign. No production service, strategy, risk, DB, credentials or execution behavior changed.
