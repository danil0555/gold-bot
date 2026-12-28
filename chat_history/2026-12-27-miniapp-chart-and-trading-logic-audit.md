# 2026-12-27 — Mini App chart timestamp and freshness validation

## Scope
Completed the chart data-integrity review on the unified Mini App feature branch.

## Findings and changes
- The browser accepted any parseable OHLCV rows with valid price geometry, but did not enforce a fresh API observation timestamp, strict chronological ordering, duplicate rejection, or interval-step consistency.
- Added a required `observed_at` timestamp check: it must parse, not be more than 5 seconds in the future, and be no older than 60 seconds.
- Added explicit interval duration mapping for all supported chart periods (1m through 1w).
- Candle rows must have safe-integer positive timestamps, valid OHLC geometry, and non-negative volume.
- Timestamps must be strictly increasing; duplicates, reverse ordering, and non-multiple interval deltas are rejected.
- The latest candle must not start after the observation time (5-second tolerance) and must be no older than two selected intervals plus 30 seconds.
- Missing intervals are counted and disclosed in chart details rather than silently concealed. The chart remains a visualization of the available rows, with gaps explicitly visible in the diagnostic text.
- The existing minimum of 50 valid rows remains. Invalid/partial responses fail closed and the chart is cleared; no demo candles are substituted.

## Validation
Exact code head: `b9b037ef59d776506d2712aa7625b956c55244dd`.
- Mini App prototype validation #52111472090 — SUCCESS.
- Mini App prototype validation #52111479625 — SUCCESS.
- Mini App read-only API validation #52111479611 — SUCCESS.
- PR static preview #52111479620 — SUCCESS.
- Prototype validation includes Chromium and mobile WebKit, GOLD multi-market smoke, root Mini App browser scenarios, syntax, live read-only market proxy smoke, and static/API/security assertions.
- Browser fixture includes one deliberate missing interval and verifies the UI reports exactly one gap.
- No production Pages publish or production Worker/D1 mutation occurred.

## Trading-logic audit started (read-only)
The currently deployed server-side incumbent in `miniapp/gold-collector/src/paper-cycle.js` remains `gold-shadow-ema-atr-v1`:
- Direction score: M1 EMA9/EMA21 momentum 0.55 + price-vs-EMA50 trend 0.30 + 30-bar range breakout 0.15.
- New forecast is evaluated on five-minute boundaries. M5 is currently a continuity/freshness gate; it is not a full direction/regime confirmation. H1/M15 are not used in the incumbent forecast score.
- Entry band is reference price ±0.10 ATR; TP distance 1.25 ATR; SL distance 0.80 ATR. Horizon is 5/7/10/15 minutes based on score magnitude.
- The initial `tradeAllowed` check verifies score, quote freshness, contract metadata, contract minimum size and a five-tick spread ceiling. It does not calculate a complete net expectancy after fees, observed spread, entry/exit slippage and funding.
- A separate final pre-delivery validator rechecks market session, exchange clock, fresh quote/depth, entry zone and geometry. If a notional is supplied, the current validator explicitly returns NO_ENTRY because exit slippage/funding cost coverage is incomplete. This is a read-only manual-alert validation, not an order endpoint.
- The independent M1 opportunity detector already identifies compression, impulse expansion, range breakout and failed-breakout reversal. It is currently displayed as an observation layer; it is not integrated into server forecast/Telegram alert generation.
- The browser-local shadow forecast is a separate `technical-bias-shadow-v2` stream stored in localStorage. It is not the server incumbent, not a calibrated model and not a trade execution record.

## Agreed design to carry into research
- Preserve the incumbent unchanged as the frozen comparison baseline.
- Keep high-recall opportunity discovery separate from entry permission. Do not suppress movement families with a strict trade filter; preserve LONG and SHORT independently.
- Regime classifier: TREND_UP, TREND_DOWN, RANGE, HIGH_VOLATILITY, UNCERTAIN using only closed, point-in-time H1/M15 data.
- Short-horizon candidate families: TREND_PULLBACK (primary), BREAKOUT_RETEST (second), RANGE_MEAN_REVERSION (only in RANGE; disabled in strong trend/high volatility).
- Primary horizon 15 minutes; separate longer-horizon strategy family and statistics.
- Target approximately one qualified opportunity every 10–15 minutes during active conditions as a measurement target, never a forced quota.
- Optimize robust net expectancy and drawdown after realistic costs, not directional hit rate alone. LONG/SHORT and regimes must be reported separately.
- Entry uses first eligible post-decision quote: LONG Ask, SHORT Bid. Exit uses opposite side. Missing provenance, contract fees/specs, funding coverage where applicable, or quote evidence must fail closed or remain unresolved.
- No model training or strategy promotion until provenance-complete point-in-time data and cost-aware labels are sufficient. Existing small samples and OHLC barrier classifications are not realized fills or net PnL.
- No change to production Worker, D1, Telegram, Paper Engine, exchange account, or order operations.

## Next
Create an isolated research branch and add deterministic offline-only candidate evaluators/tests. Keep the deployed incumbent and the Mini App feature PR unchanged.
