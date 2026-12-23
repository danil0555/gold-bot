# GOLD SCALPER — chart usability and market-map redesign

Date: 2026-12-23 13:40 Europe/Moscow  
Branch: `feature/gold-chart-redesign`  
PR: https://github.com/danil0555/gold-bot/pull/284  
Base: `research/telegram-mini-app` at `a92a14a9cd17731f7aa86acd8847e6adc1e717f4`

## User goal
Create an attractive, understandable, mobile-friendly chart that looks like a trader's technical-analysis workspace. Show support/resistance, trendlines, market structure and a clearly hypothetical bot scenario. Keep it read-only and easy to toggle.

## Implemented in PR #284
- Native Canvas candles, volume, readable price/time axes, current-price line, OHLCV crosshair, zoom, collapse and fullscreen.
- Swing-pivot clustering for support/resistance zones, with touch counts and qualitative strength labels; the old simple range-extreme S/R is no longer the rendered level source.
- Market structure labels HH/HL/LH/LL and a BOS/CHoCH marker only on a candle that crosses the latest confirmed swing level.
- Optional trendlines from the last two confirmed swing highs/lows.
- Optional ATR-scaled LONG/SHORT scenario only when the composite technical score passes a threshold; displays reference/entry band, illustrative direction path, target and invalidation.
- Scenario summary panel, explicit caveat text, mobile-friendly controls. EMA/VWAP are optional and off by default to keep the default view uncluttered.
- Engine unit tests cover zone geometry, swing trendline geometry, scenario threshold and no uncalibrated probability/signal. Browser smoke checks market-map controls, scenario summary, trendline toggle, crosshair, zoom, collapse and fullscreen.
- Browser candle fixture now has oscillation plus drift so the smoke test exercises actual swing pivots and trendlines, not only a monotonic series.

## Validation checkpoint
- Code checkpoint SHA: `76d6b2868e4991d9b476b52ec0349108495311b4` (browser test syntax fix).
- Mini App validation run #51311864448 failed in the browser-smoke step because two literal escaped newlines caused a JavaScript syntax error in the test file; the application source was not reached. Fixed in `76d6b2868e4991d9b476b52ec0349108495311b4`. New exact-code-head run #51312141342 is IN PROGRESS; browser installation is still running.
- Earlier UX-only head `abd8678a3b2bb1254610af03af45081d090d8b35` passed run #51309961032, but that run does not validate the expanded market-map code.
- Do not merge until run #51311864448 (or a later exact-head run) completes successfully and its jobs are inspected.
- PR #284 remains Draft and not merged. No Pages publish has been initiated.

## Boundaries and caveats
- Public read-only market data only; no BingX account connection, private credentials, order endpoints or order placement.
- No production runtime, DB/schema, Strategy A/B, risk/leverage, FadeHost or real-trading changes.
- Support/resistance touch counts are descriptive, not probabilities. BOS/CHoCH is a rule-based annotation, not proof of a valid breakout.
- The projected path is an ATR-scaled research visualization, not a calibrated forecast, validated strategy, recommendation or profitability evidence. It can be absent when the composite score is weak.
- The chart uses closed candle history and swing pivots require right-side confirmation. It is not a tick-level or intrabar prediction.
- Keep Pages publication behind the existing explicit manual approval workflow. The Pages allowlist must continue to exclude Worker source and tests.

## Next
1. Inspect exact-head CI #51311864448. Fix any engine, browser, mobile or static/security failures and rerun on the resulting exact SHA.
2. Review the final PR diff and confirm no Worker source, account integration or order API changes.
3. Only after exact-head CI passes, consider merging to `research/telegram-mini-app`; do not publish Pages without the separate manual approval.
4. After the user checks it on iPhone, tune density/labels if necessary.

## External gold-strategy evidence review (2026-12-23)
- Added `research/gold-strategy-literature-review-2026-12-23.md` with peer-reviewed research and a research-only candidate matrix.
- Core finding: no universally best gold strategy. Intraday technical predictability is inconsistent and often disappears after costs and data-snooping controls. Longer-horizon commodity trend-following has broader empirical support, but does not establish intraday XAU/BingX profitability.
- Candidate families for independent replay only: regime-gated trend/channel, volatility breakout/retest, range-only zone rejection, session/liquidity features, macro-event risk filters, simple lagged-return/regression model, and feed-validated order-flow features.
- Mandatory gates: target-contract history and contract metadata; UTC/closed-candle correctness; bid/ask and realistic fees/slippage/funding; walk-forward OOS + untouched holdout; multiple-testing correction; independent trade count and cluster uncertainty; long/short and regime splits; random/always-flat/simple baselines.
- No strategy parameters or production code changed. Next research task is to formalize these candidates in a common offline benchmark harness, not to enable them in the live engine.
