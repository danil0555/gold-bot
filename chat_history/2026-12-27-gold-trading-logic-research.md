# 2026-12-27 — GOLD SCALPER trading-logic research started

## User direction
After completing the unified Mini App chart review, begin work on the underlying GOLD SCALPER trading logic using the previously agreed profitability-first design. Preserve manual-only execution: the user reviews signals and decides whether to open a position in BingX. No exchange account connection, private endpoints or order operations.

## Chart review completed separately
On Mini App branch `feature/unified-miniapp-shell-20261227`, chart timestamp/freshness checks were added and exact code head `b9b037ef59d776506d2712aa7625b956c55244dd` passed:
- prototype validation #52111472090 and #52111479625;
- read-only API validation #52111479611;
- static PR preview #52111479620.
Chromium and mobile WebKit passed. A deliberate missing candle interval is disclosed in the UI. No production Pages publication occurred. Detailed report is on that branch: `chat_history/2026-12-27-miniapp-chart-and-trading-logic-audit.md`.

## Read-only incumbent audit
Current server-side incumbent remains `gold-shadow-ema-atr-v1` in `src/paper-cycle.js`:
- Direction score uses M1 EMA9/EMA21 momentum (0.55), price-vs-EMA50 trend (0.30), and a 30-bar range breakout (0.15).
- New forecast is evaluated on five-minute boundaries.
- M5 currently acts as a continuity/freshness gate, not a directional regime confirmation. H1/M15 are absent from the incumbent direction score.
- Entry band: reference ±0.10 ATR; TP: 1.25 ATR; SL: 0.80 ATR; horizon: 5/7/10/15 minutes selected from score strength.
- The initial `tradeAllowed` flag checks score, quote freshness, contract metadata, contract minimum size and a five-tick spread ceiling. It does not prove positive net expectancy after all fees, spread, entry/exit slippage and funding.
- The final pre-delivery validator rechecks market session, exchange clock, fresh quote/depth, entry zone and geometry. If a notional is supplied, the current validator deliberately fails closed because exit slippage/funding cost coverage is incomplete. With no notional, it remains a quote/depth freshness check, not a complete net-edge proof.
- The shared M1 movement detector finds compression, impulse expansion, range breakout and failed-breakout reversal, but is currently an observation layer rather than part of server forecast/Telegram signal generation.
- Browser-local `technical-bias-shadow-v2` forecasts are a separate localStorage research stream, not the server incumbent and not a calibrated trade model.

## Agreed design preserved
- Freeze the incumbent as the comparison baseline; do not change production thresholds/weights.
- Keep high-recall opportunity discovery separate from strategy setup evaluation and from final entry permission. Do not hide strong market moves behind a strict entry filter.
- Use point-in-time closed H1/M15 context for regimes: TREND_UP, TREND_DOWN, RANGE, HIGH_VOLATILITY, UNCERTAIN.
- Evaluate short-horizon families separately: TREND_PULLBACK (primary), BREAKOUT_RETEST (second), RANGE_MEAN_REVERSION (RANGE only).
- Primary evaluation horizon 15 minutes. Longer-horizon model remains a separate future system with its own outcomes/statistics.
- Target about one qualified opportunity per 10–15 minutes during active conditions as a measurement target only, never a forced quota.
- Optimize net expectancy and drawdown after realistic costs, not directional hit rate alone. Report LONG/SHORT and regimes separately.
- Manual user entry uses LONG Ask / SHORT Bid. No leverage setting in the signal; the user selects leverage at BingX.
- No training or strategy promotion until point-in-time provenance, historical fees/specs, executable-side quotes and funding coverage support valid cost-aware labels.

## Offline candidate prototype
New isolated branch: `research/gold-profitability-logic-20261227`.
Draft PR #349: https://github.com/danil0555/gold-bot/pull/349
Base: `research/telegram-mini-app`.
Latest branch head after documentation: `8a4a015f58e4e193ddb4a0291078c0c61cdb002d`.
Latest strategy implementation/test code head: `f8235a048858f0c0830ccee37cbe84f4662519ee`.

Files:
- `miniapp/gold-collector/strategy-candidates.mjs`: deterministic offline candidate evaluators for Trend Pullback, Breakout Retest and Range Mean Reversion.
- `miniapp/gold-collector/test-strategy-candidates.mjs`: synthetic regression tests for all three families in LONG and SHORT, regime routing, gap rejection, future-candle invariance and absence of execution fields.
- `miniapp/gold-collector/STRATEGY_CANDIDATES_V1_SPEC.md`: frozen initial rule hypotheses and limitations.
- `miniapp/gold-collector/PROFITABILITY_FIRST_STRATEGY_RESEARCH.md`: updated implementation checkpoint.
- `.github/workflows/gold-collector-validation.yml`: includes syntax and candidate regression test.

Candidate outputs are strictly `RESEARCH_CANDIDATE_ONLY`. They contain no entry band, TP, SL, probability, PnL or `tradeAllowed`. The module has no Worker/D1, network, Telegram, account or order dependencies. The high-recall M1 event detector remains separate.

Initial rule thresholds are research hypotheses, not optimized or proven profitable. Synthetic tests validate code invariants only, not market edge.

## Validation
- GOLD shadow collector validation #52112112743 — SUCCESS on strategy code head `f8235a048858f0c0830ccee37cbe84f4662519ee`. The complete collector suite and new candidate tests passed.
- Mini App prototype validation #52112112751 — SUCCESS on the same code head.
- Mini App read-only API validation #52112112749 — SUCCESS on the same code head.
- Additional latest-head workflows for documentation commit `8a4a015f58e4e193ddb4a0291078c0c61cdb002d` were still running at report time; code did not change after the successful strategy code checkpoint.
- PR #349 remains OPEN and DRAFT.

## Data readiness and limitations
The latest known read-only collector audit in the main project remains a very small post-deployment sample (two successful collection cycles, one ambiguous observation and no directional SIGNAL in that short window). Earlier provenance-aware history was also far below the required H1/M15 warm-up and lacked complete quote/funding coverage. Do not infer strategy profitability or tune thresholds from this sample.

The existing `gold-net-labels.mjs` can construct Bid/Ask top-of-book markout proxies only when entry/exit quote provenance, as-of contract specs/fees, complete funding coverage and symbol-aware notional evidence are supplied. These are markout proxies, not confirmed fills. Funding history is not currently persisted in the GOLD D1 schema.

## Safety and next work
- No production Worker deployment, D1 migration/write, Telegram subscription change, Paper Engine activation, Pages publication, FadeHost/main changes, exchange account connection or order operation.
- Continue with an immutable event-driven replay that compares each candidate and the frozen incumbent on identical decision timestamps, joins exact provenance and cost-aware quote labels, and reports LONG/SHORT/family/regime breakdowns.
- If the required provenance or funding/fee inputs are missing, mark observations ineligible/unresolved. Do not synthesize missing prices/costs.
- Only after a sufficient chronological sample and untouched holdout should any candidate be considered for later alert integration. Manual user decision remains final.


## Second implementation step — candidate markout replay
- Added `strategy-replay.mjs`: evaluates chronological candidate decisions, joins a complete `buildGoldNetReturnLabel()` output, and compares each candidate with the frozen incumbent side on the same decision time and outcome window.
- Uses LONG netLongBps / SHORT netShortBps from the cost-aware Bid/Ask label. Missing cost/funding/provenance coverage is kept unresolved, never converted to zero.
- Reports candidate family/direction mean and median net markout, positive-markout share and matched difference versus incumbent.
- Explicit metric type: `OVERLAPPING_FIXED_HORIZON_NET_MARKOUTS_NOT_TRADE_PNL`. It intentionally does not calculate portfolio PnL, drawdown or profit factor because overlapping markouts are not a position-level execution simulation.
- Added `test-strategy-replay.mjs` and wired it into Collector CI.
- GOLD shadow collector validation #52112545280 — SUCCESS on code head `ee6c0249609ab231aef78d70095cc9ba33ee7b1a`.
- PR static preview #52112545296 — SUCCESS on the same code head. This is a read-only PR validation artifact, not production Pages publication.
- Latest branch head after documentation: `f106ba653deb10672860b07eb4adfa8110ce985c`. No strategy code changed after the passing code checkpoint.
- PR #349 remains OPEN/DRAFT against `research/telegram-mini-app`.


## Third implementation step — non-blocking volume context
- Each strategy candidate now includes M1/M5 relative-volume diagnostics against the previous 20 positive-volume closed bars.
- Zero current volume is reported as ratio 0; unavailable baseline is null. Volume never suppresses a price-structure candidate, preserving the agreed high-recall discovery principle.
- Regression test verifies a valid TREND_PULLBACK candidate still appears when current M1/M5 volume is zero.
- GOLD shadow collector validation #52112775116 — SUCCESS on code head `369436306e5fc2e6159930feccfa08438c20c55b`.
- PR static preview #52112775062 — SUCCESS on the same code head.
- Latest branch head after docs-only commits: `8ca5d8e078324c3eb1caec7f135fb949b0052dae`.
- PR #349 remains OPEN/DRAFT. No deployment, merge or production changes.
