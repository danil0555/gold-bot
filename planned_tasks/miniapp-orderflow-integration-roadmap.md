# Mini App market-data and Order Flow roadmap — 2026-12-20

## Current state
- Publication verified on 2026-12-20: Pages workflow run #50639730059 and Worker workflow run #50639730019 both completed successfully from approved marker commit `16e18c375076469f32db51038714413173ed954e`. The current research branch's later workflow-only validation commit did not change frontend assets; its publication workflows were correctly skipped because no publication marker was present.
- Latest push smoke test run #50639861884 succeeded: live Worker returned all 14 ticker symbols, BTC depth with 20 bid/20 ask levels, and 120 BTC 15m candles with CORS/schema checks.
- User-facing URL: https://danil0555.github.io/gold-bot/ . Worker: https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev . These are the approved read-only build; ask the user to visually inspect in Telegram/iPhone because CI cannot prove WebView rendering.
- PR #208 delivered the read-only market terminal: 14 BingX perpetual symbols, 8 candle intervals, fullscreen chart, REST order-book panel.
- PR #209 fixed a race in which a symbol/timeframe change during an in-flight fetch could be silently dropped until the next periodic refresh. The latest requested chart/depth selection now gets one follow-up request; stale responses from the previous selection cannot overwrite the current panel.
- PR #209 merged only into `research/telegram-mini-app` at `91e5d74ba3b6b561e70ade44dee1c7fe6a323218`; exact-head CI runs #50639626844 and #50639626841 succeeded.
- Public Worker deployment remains read-only. No API credentials, private account routes, order endpoints, or real-trading controls are exposed.

## Existing reusable research core on main
- `scripts/event_driven_market_core.py` is already present on main, but intentionally not imported by `main.py`.
- It normalizes public BingX trade events, deduplicates trade IDs, maintains bounded rolling windows, aggregates minute bars, tracks missing/late/out-of-order events and reconnect epochs, and calculates signed taker flow from the documented maker flag `m`.
- `m=true` means buyer is maker, therefore aggressive sell; `m=false` means aggressive buy. Unknown flags are excluded and coverage is exposed. Signed trade flow is a proxy, not a complete order-book imbalance or a prediction.
- The research core is inert: no live subscriber, scanner trigger, Telegram signal, DB writer, or order execution is connected.

## Latest implementation — 2026-12-20, PR #211
- Merged to `research/telegram-mini-app` at `1ddb765fa973c4cf1b71541c34e30f0f9d6c46cf`.
- Chart headline now uses the latest public BingX ticker `last_price`, not the last OHLC candle close; the close remains available in OHLC details.
- Added a horizontal current-price line, a right-side numeric scale, a visible `LIVE · BINGX` source label, and 15-second ticker refresh (Worker ticker cache is 10 seconds).
- Refined mobile layout, chart contrast, spacing and active timeframe styling without an external chart runtime dependency.
- Exact-head validation on PR #211 succeeded: Mini App prototype validation run #50641497479 and read-only API validation run #50641498085. Worker tests and static/security assertions passed.
- PR #212 corrected freshness semantics: the visible update interval now says 15 seconds, and a failed refresh marks the retained quote as `STALE · LAST QUOTE` rather than `LIVE`. Merged at `a2cd77d4f48aaf96b240a51549ae4cf75cb000b1`; prototype validation #50641681121 and read-only API validation #50641681066 passed.
- No production bot, strategy, risk, database, credentials, or live execution changed.

## Product inspiration review
- TraderOps (`traderops.in`) is an execution/automation platform focused on strategy builder, same-logic backtest and paper modes, risk limits, kill switch, exchange-side stop protection, Telegram control, and auditability. Its broker support is India-focused; do not port its broker-specific execution model into BingX or activate live execution.
- CryptoPlus is an ambiguous product name. One identifiable Google Play app is a read-only multi-exchange portfolio viewer (Upbit, Bithumb, Binance) with consolidated valuation, allocation, returns and asset-level performance. Do not assume it is the exact Crypto Plus the user previously saw; verify the exact reference before claiming feature parity.
- Adopt reusable product patterns, not brand assets: clear market/portfolio overview, legible live chart, strategy lifecycle parity (backtest → paper → live only after authorization), risk guardrails, journal/audit trail, and source/freshness labels.

## Order of work
1. Current UI iteration: show true latest ticker price separately from the last candle close, overlay a horizontal current-price line and right-side price scale, improve typography/spacing/mobile hierarchy, and keep source labels explicit.
2. Validate frontend syntax and all existing Worker/API contract tests; then open a PR against `research/telegram-mini-app` only.
3. Design a browser-safe BingX public WebSocket client for the selected symbol only: gzip decompression, Ping/Pong text heartbeat, subscription acknowledgement, reconnect epoch, bounded buffers, stale timeout, and REST snapshot fallback. Test iOS Telegram WebView compatibility before enabling by default.
4. Add a read-only trade-flow panel: aggressive buy/sell volume, signed taker flow, taker imbalance, trade count, maker-flag coverage, and rolling CVD. Keep this separate from depth imbalance.
5. Build an honest strategy workbench: backtest and paper results side-by-side, fees/slippage/funding, drawdown, sample size, walk-forward folds, per-symbol breakdown, and a kill-switch/status concept only (no execution wiring yet).
6. Add portfolio/market overview patterns only where data exists; any account portfolio needs explicit read-only credentials and a separate secure auth design. Never ask for withdrawal/trading permissions for a display-only feature.
7. For actual order-flow imbalance (OFI), consume incremental depth only after validating snapshot/update sequencing and recovery. Do not calculate OFI from independent partial-depth snapshots.
8. Add public open interest, mark/index basis, current/settled funding and liquidation context only after verifying endpoint semantics, update cadence, history coverage and rate limits. Label each source and timestamp.
9. Calibrate per-symbol/per-horizon probabilities only from point-in-time features and chronological out-of-sample data; show `insufficient evidence` when coverage or calibration is inadequate.

## Important interpretation
- A static order-book imbalance is only displayed liquidity; it is not proof of executed buying/selling pressure. Orders can be cancelled or spoofed.
- Signed trade flow describes executed taker-side volume. It does not show all hidden liquidity or cancellations.
- OFI combines changes to best bid/ask queues from limit orders, market orders and cancellations. Research finds short-horizon price changes relate to OFI and market depth; that evidence must be re-tested on BingX contracts and our own sampled windows.
- The prior 4-hour capture (Dec 3) had only one independent 24-hour cluster and negative average net returns for the exploratory event hypotheses at 1m/5m/15m under assumed 12 bps costs. It validates the pipeline, not an edge. More independent UTC-day windows are required.

## Architecture boundary
- Telegram bot remains the alert/control channel; Mini App remains a separate read-only frontend until a small authenticated API is built.
- Future user-specific endpoints must validate raw Telegram `initData` server-side and enforce an auth-date expiry. Never trust `initDataUnsafe`, browser user IDs, or client-supplied permissions.
- Do not place an LLM or high-frequency stream processor on the 256 MB FadeHost bot process. Keep expensive research in GitHub Actions/offline workers; keep the bot's current strategy and delivery path isolated.
- No production `main.py`, strategy, risk, leverage, SL/TP, DB/schema, credentials, FadeHost or real-order changes are authorized by this roadmap.


## Trading Terminal redesign — first implementation slice, 2026-12-20
- Branch: `research/miniapp-terminal-v2`; PR #213 now contains the product blueprint plus the first functional five-workspace UI shell.
- Replaced the previous long single-page layout with five primary workspaces: Overview, Chart, Flow, Strategy, Journal. Settings moved to a secondary view.
- Overview keeps live BTC/ETH/BNB ticker cards, all 14 watchlist instruments, public market freshness and clearly stated bot mode.
- Chart preserves the existing live ticker price, 15-second quote refresh, current-price horizontal line, 8 intervals, and full-screen behavior.
- Flow preserves the REST depth panel and labels it correctly as resting liquidity; CVD/trade flow, OI/funding/basis and liquidations are explicitly marked as not yet connected/planned.
- Strategy workspace explains Strategy A as frozen control, Strategy B as current research, C/D/E disabled; displays intended validation metrics without fabricating performance values or probabilities.
- Journal workspace clearly states that personal bot signals are not connected and require a separately authenticated read-only Telegram API.
- Settings is non-operational and does not expose strategy/risk mutation controls.
- UI uses responsive card layouts, mobile bottom navigation and Telegram safe-area padding. No new runtime library or external chart dependency added.
- Validation at head `3c506b54cd69f2c35e6532181e2e06230ae63f0e`: Mini App prototype validation run #50643151995 passed; read-only API validation run #50643151996 passed. PR validation skipped the live proxy smoke step (expected for PR event); prior published Worker smoke test #50639861884 passed.
- Not yet deployed/published: this is a research PR. Do not tell the user to test the public Mini App until the approved publishing workflow completes.
- No production bot, Strategy A/B logic, risk, database/schema, credentials, FadeHost or real-order state changed.

## Next implementation slices
1. Validate mobile visual layout in Telegram iOS WebView after preview publication; address layout defects first.
2. Upgrade chart interaction and add volume/indicator panes only after chart library/license/attribution and WebView performance review.
3. Build selected-symbol-only trade WebSocket with gzip, Ping/Pong, subscribe acknowledgement, string trade IDs, maker flag side inference, bounded buffers, reconnect epochs, stale timeout and REST fallback; expose signed taker flow/CVD with coverage and data health.
4. Add OI/funding/basis only after endpoint semantics and freshness validation.
5. Design and test authenticated read-only bot-signal/journal projection; no production bot hot-path coupling.

## Publication checkpoint — 2026-12-20
- Five-tab terminal shell PR #213 merged into the isolated Mini App research branch. Merge commit: `5cc865317fdef09abeadf77ed3e0e1fa739bf597`.
- Final head validation before merge: Mini App prototype run #50643306758 passed; read-only API validation run #50643306753 passed.
- Approved to publish the static frontend and redeploy the unchanged read-only market Worker using the existing publication workflows. No private credentials or trading endpoints are included in the static site.


## REST recent-trades slice — 2026-12-29
- Draft PR #351: https://github.com/danil0555/gold-bot/pull/351, branch `feature/miniapp-trade-flow-20261229`, base `research/telegram-mini-app`.
- Added an allowlisted GET-only Worker route for BingX public `/openApi/swap/v2/quote/trades`, plus a bounded Mini App Flow panel. Current BingX fields `fillId` / `isBuyerMaker` are used; old `id` / `buyerMaker` names are not assumed. `isBuyerMaker=true` maps to aggressive SELL; false maps to aggressive BUY.
- UI polls every 15 seconds only while the Flow tab is visible; latest trade must be no more than 60 seconds old. It displays the recent returned-record window and does not claim complete CVD/history.
- Worker tests and browser smoke cover schema, aggressor mapping, invalid rows, allowlist/limit, cache reuse, GET-only behavior, and hidden-state polling.
- Exact code-head Mini App prototype validation #52413088380 SUCCESS on `6dd2d068fb43ea2fce4e5b938a28c8a9c6f90b5f`; dedicated Worker/API validation #52413050215 SUCCESS on component head `905777105ead58afc3c9a8ba52c4b5a830c8ffeb`. PR-event exact-head runs remain pending after archive commits.
- This is a REST snapshot slice, not a WebSocket feed, persistent tape, full CVD, prediction or trade signal. No Worker deployment, Pages publication, D1 mutation, secrets, private account API, Telegram activation or real orders.
- Next: verify PR #351 exact-head CI; keep Draft/unmerged. Continue with a separately validated WebSocket or OI/funding layer only after the REST flow is reviewed.


## PR #351 exact-head checks — 2026-12-29
- PR head `d6cb749aff0debf384211f0853b444bb6196636b`: Mini App prototype validation #52413694195 SUCCESS; dedicated read-only Worker/API validation #52413694180 SUCCESS.
- Static GOLD preview #52413694256 built and uploaded the artifact; publish job was SKIPPED. No Pages publication or Worker deployment.
- PR #351 remains Draft/unmerged. A subsequent archive-only commit will require a fresh exact-head run; no app/Worker code is changing in that archive update.


## Delayed symbol-switch race closed — 2026-12-29
- Browser fixture now delays the old SOL trade response and separately delays the new BTC response. The Mini App must keep the trade-flow panel empty while BTC is pending; stale SOL data must never render.
- Exact application-code head `d355e1b6d9fff47d101f2a74c7eb51dd44e7c128`: Mini App prototype validation #52414358210 SUCCESS, including Chromium and mobile WebKit race regression.
- Worker/API exact component head `259c9cc024091f9ba1263bb2872d947c0ac92cf6`: run #52414058767 SUCCESS; no Worker code changes since.
- PR #351 remains Draft/unmerged. No Worker deployment or Pages publication.


## Selected-symbol public trade WebSocket — implemented, Draft PR #352 — 2026-12-29
- Draft PR #352: https://github.com/danil0555/gold-bot/pull/352; branch `feature/miniapp-trade-ws-20261229`; stacked on Draft PR #351's REST Flow branch `feature/miniapp-trade-flow-20261229`.
- Implementation: `miniapp/trade-ws.js` provides the public GZIP-aware `@trade` client, subscription acknowledgement, Ping/Pong, exact string-ID dedupe, bounded rolling window and jittered reconnect. `miniapp/app.js` gates it to the selected symbol and visible/online Flow tab, keeps REST fallback, and stops on hide/offline/tab or symbol change.
- WS notional is estimated as `p × q` and marked approximate; REST `quoteQty` remains distinct. The UI does not claim complete CVD or complete market coverage.
- Exact tested head `5910e05bbaafab4c5f83d67a14dc0ca1ed2dafdb`: Mini App prototype validation #52420656973 SUCCESS, including Chromium and mobile WebKit, syntax, static asset, read-only proxy, API/security and isolated preview/shutdown checks.
- Live public endpoint smoke #52420657025 SUCCESS on the same exact head: actual `BTC-USDT@trade` subscription acknowledgement and one valid public trade received from the GitHub Actions runner. No credentials or orders; no server Ping observed in the short window.
- Browser reconnect coverage uses a simulated close callback after a malformed GZIP frame because the Playwright mocked route does not complete the client close handshake. Real network-drop/reconnect and live browser-origin connection inside Telegram iOS remain unverified.
- PR #351 remains the parent REST fallback and is not deployed. PR #352 remains Draft/unmerged. No Worker deployment, Pages publication, D1 mutation, secret change or production backend change.
- Next: verify PR #352 exact-head checks after the documentation checkpoint; review PR #351 before considering the child PR; only after separate approval, test the live WebSocket in Telegram iOS WebView. Next market-data research can cover OI/funding/basis, followed by the non-operational Strategy workspace and authenticated read-only Journal design.
