# GOLD SCALPER — opportunity discovery must not be confused with entry filtering

Date: 2026-12-25
Branch: `research/gold-opportunity-discovery-20261225`
Base: `research/telegram-mini-app`

## User clarification
The user is concerned that stricter trade validation will reduce the number of signals while the system still misses strong GOLD price moves. The goal is not merely to reject bad entries; the bot must detect potential moves earlier and more broadly, then independently decide whether a manual entry is still executable.

## Verified source findings
- `miniapp/gold-collector/wrangler.toml`: Cron every minute.
- `src/index.js`: each successful collection performs serial public REST requests for contract specs, trading schedule, bookTicker, depth, M1 klines and M5 klines; one Bid/Ask and one depth snapshot are persisted per successful collection run. This is not a continuous intraminute tape.
- `src/paper-cycle.js`: forecast generation is restricted to five-minute boundaries, requires a continuous closed M5 bar, and derives direction from M1 EMA9/EMA21 momentum, price vs EMA50, and a 30-bar breakout score. There is no independent impulse/volatility-expansion/failed-breakout discovery family in the incumbent path.
- A forecast that fails quote/spec/size conditions becomes OBSERVATION; no directional result can produce no forecast row. The entry gate is not a market-move discovery layer.
- `src/execution-freshness.js` contains a separate read-only pre-send validation path using public market schedule, server time, funding, depth and bookTicker; the branch calls it before outbox delivery. It is not proof of deployed behavior until deployment state is separately verified.

## Implementation
- Added `research/movement-event-detector.mjs` as an isolated pure research module.
- Event families: `IMPULSE_EXPANSION`, `RANGE_BREAKOUT`, `FAILED_BREAKOUT_REVERSAL`.
- Uses past-only rolling ranges/volume; future candles cannot change prior events.
- Zero/missing volume is diagnostic only and does not suppress price-only events.
- Invalid OHLCV, off-grid timestamps and M1 gaps reject the input.
- Added deterministic tests and integrated them into `.github/workflows/gold-collector-validation.yml`.
- Added `OPPORTUNITY_DISCOVERY_DESIGN.md` defining the two-stage architecture and evaluation protocol.

## Interpretation and limitations
This is a candidate discovery prototype, not a trading strategy and not a prediction of future price. It detects a completed M1 event; it does not yet predict an impulse before it begins. The current minute REST snapshots cannot reconstruct sub-minute paths. Exact-symbol GOLD public WebSocket support is not confirmed. No forward-markout or profitability result has yet been produced.

## Next
1. Verify exact-head Collector Validation on the draft PR.
2. Evaluate candidate frequency and forward executable-side markouts on immutable GOLD history, with fees/spread/slippage and chronological holdout.
3. Audit every large move as detected early, detected late or missed.
4. Separately test exact GOLD WebSocket compatibility and capture continuity before proposing faster live monitoring.

No Worker/Cron/Pages deployment, D1 migration/write, Telegram subscription/message, Paper Engine activation, production strategy change, FadeHost/main change or real exchange order occurred.
