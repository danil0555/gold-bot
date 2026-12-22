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

## Repository audit: reuse existing research instead of duplicating it

Read-only review of `research/book-ticker-pilot-4h` found that a substantial historical research stack already exists:
- `scripts/market_research.py`: universe discovery, historical OHLCV loading, feature engineering, cross-venue and flow features, clustered uncertainty, ablations and regime breakdowns.
- `scripts/market_walkforward.py`: expanding walk-forward folds, purging, regime assignment, validation abstention, random-ranking controls and portfolio replay.
- `scripts/rule_based_benchmark.py`: pre-registered momentum, mean-reversion, breakout and BTC-regime momentum baselines.
- `scripts/portfolio_replay.py`: constrained signal replay, but not yet a complete margin/liquidation/intratrade mark-to-market simulator.
- `scripts/microstructure_event_study.py`: event study for microstructure captures.
- Existing unit tests cover market research, walk-forward folds, execution-cost model, and collector.

### Existing evidence that should guide the next work
The prior 365-day, 23-symbol walk-forward research recorded in `planned_tasks/rule_based_benchmark_2026-12-19.md` is a useful baseline, not a result to repeat blindly:
- Four-hour rule baselines were all negative at the assumed 12 bps round-trip cost: momentum -0.13262%, mean reversion -0.11289%, breakout -0.19063%, BTC-regime momentum -0.17379%.
- Their mean net results deteriorated further at 20 bps.
- 24-hour mean reversion was only +0.02565% at 12 bps and became negative at 20 bps; uncertainty was large relative to the edge. It is not a deployment candidate.
- The 23-symbol universe included a tokenized gold product, so this is not a strictly crypto-only universe.
- Existing portfolio replay lacks margin, liquidation and intratrade mark-to-market constraints. Its negative ending equity examples are diagnostic arithmetic, not feasible account P&L.

### Data-history limitation
The existing research stack primarily covers a recent 365-day window for its cross-sectional tests. It does not provide a uniform 2010-to-present futures/order-book dataset. BTC spot history can extend much further back than modern altcoin and futures histories; all comparisons must record the true per-symbol start date and source. Do not pad missing history or silently substitute another venue.

### Specific next implementation target
Before creating another backtest engine:
1. Extend the microstructure event-study loader to accept the separate `rest_minute_candles` table as an explicit selectable source, while preserving WS and REST provenance and never silently blending them.
2. Add a reusable data-quality gate for SQLite captures: integrity, per-symbol time coverage, missing-minute runs, duplicate timestamps, OHLCV validity, source-specific row counts and a machine-readable GO / LIMITED / NO-GO verdict.
3. Add a realistic portfolio execution model only after exact fee assumptions, next-bar execution, gap handling, margin, liquidation and mark-to-market are specified and tested.
4. Obtain longer historical datasets source-by-source and run a strict crypto-only universe separately from tokenized traditional assets.

### Mini App validation update
- Initial exact-head validation run #51016275066 passed Chromium fixtures, mobile WebKit fixtures, direct live-proxy Chromium and WebKit, JS syntax, Worker tests, live proxy smoke, and static/API/security assertions.
- A small diagnostics-label edge case was identified during code review: HTTP status regex escaping and error reporting when API_BASE is absent. Corrected below; this correction requires a fresh exact-head validation before publication.
- No Pages publication has been triggered yet.

## Exact-head validation and publication authorization — 2026-12-22

- Diagnostics correction commit: `10770bdc9aec789e57c3a0d6e1c5d1a3e5c40a7e`.
- Exact-head Mini App validation run [#51016547216](https://github.com/danil0555/gold-bot/actions/runs/51016547216): **SUCCESS**.
- Passed: Chromium fixture, mobile WebKit fixture, direct live-proxy Chromium, direct live-proxy mobile WebKit, frontend/Worker JS syntax, Worker unit tests, live proxy smoke, and static/API/security assertions.
- The HTTP error-category regex and no-API-base error reporting edge case were corrected before this successful run.
- User explicitly authorized changing the working Mini App. The existing Pages workflow is gated by the `[publish-approved-miniapp]` commit marker; this marker is now being used only after exact-head CI success.
- Publication contains only static Mini App assets (HTML/CSS/JS and public session study JSON). Worker source, internal docs, production bot code, credentials and database are excluded.
- No changes to Strategy B, production bot, production DB, risk settings, or real trading.
