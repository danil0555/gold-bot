# GOLD SCALPER — opportunity discovery versus entry permission

Updated: 2026-12-25
Branch: research/gold-opportunity-discovery-20261225
Status: isolated research prototype; not imported by the Worker, Mini App, Telegram delivery or Paper Engine.

## User requirement

The product must not become a filter that only says NO ENTRY. It must actively discover a broad set of potentially tradable GOLD moves, including rapid impulses, range breaks and failed breaks/reversals. The user is concerned that stricter execution checks will reduce signal count while leaving major market moves undiscovered.

## Verified incumbent limitations

Source review of `miniapp/gold-collector/src/paper-cycle.js`, `src/index.js` and `wrangler.toml` on `research/telegram-mini-app` found:

- Collector Cron is once per minute.
- Each successful collection performs serial public REST requests for contract metadata, trading schedule, best Bid/Ask, depth, M1 klines and M5 klines. It persists one Bid/Ask snapshot and one depth snapshot per successful minute. This is not a continuous quote/depth tape and cannot show every intraminute jump.
- The current forecast path only creates a new forecast when a five-minute boundary is available and the latest closed M5 bar is continuous. It reads closed M1/M5 candles.
- The incumbent direction score is based on M1 EMA 9/21 momentum, price versus EMA50 and a 30-bar breakout component. It does not contain a separate volatility-expansion, failed-breakout, or impulse-onset detector.
- A directional forecast is stored as SIGNAL only when the existing quote/spec/size gate passes; otherwise it is an OBSERVATION. If no direction can be derived, the cycle stores no forecast. These execution gates are not the same thing as market-opportunity discovery.
- A separate read-only final entry validator exists in `src/execution-freshness.js` and is called before outbox delivery in the branch code. It fetches current public schedule/server-time/funding/depth/BookTicker and applies short quote/depth TTL checks. It is not a reason to suppress discovery candidates; it is a last-mile permission check. Deployment status must be verified separately before claiming the live service uses it.

## Architecture decision: two independent stages

### Stage 1 — opportunity discovery (high recall)

Evaluate every newly closed M1 candle, not only five-minute boundaries. Preserve distinct candidate families:

1. `IMPULSE_EXPANSION`: range expansion versus a past-only rolling baseline, directional body and close near the candle extreme.
2. `RANGE_BREAKOUT`: close outside a prior rolling range with a directional candle body.
3. `FAILED_BREAKOUT_REVERSAL`: price pierces a prior range boundary but closes back inside with a dominant rejection wick.
4. PRE_BREAKOUT_COMPRESSION: a five-bar true-range contraction near a prior 15-bar channel edge, with directional close-to-close drift toward that edge. This is an early WATCH candidate, not a breakout prediction. Live WS microstructure events remain future work until the exact GOLD stream is verified.

The discovery stage must log candidates even when they are not yet tradable. It must record event family, direction, detection time, baseline values, source candle IDs, volume evidence availability, and rejection/uncertainty reasons. It must not call these entries or send them as buy/sell instructions.

### Stage 2 — entry permission (precision / execution safety)

A candidate can become an actionable manual alert only after a separate current Bid/Ask and depth revalidation, expiry check, entry-band check, spread/size/contract check, and a defensible net-cost estimate. If the move already ran beyond the entry zone, show STALE / NO ENTRY. Do not widen the entry band just to preserve a signal.

**Important:** a high-recall detector is allowed to create many research candidates; the execution gate may reject some. We must measure both counts and the reasons for the difference. Never hide discovery misses behind an entry rejection metric.

## Research-only detector prototype

Added `research/movement-event-detector.mjs` and `test-movement-event-detector.mjs`. Version v2 adds PRE_BREAKOUT_COMPRESSION with frozen initial defaults: recent/typical true-range ratio <=0.65 and boundary distance <=20% of the prior channel width, plus directional drift. The family emits candidates before a confirmed close breakout; it does not claim that a breakout will occur.

- Operates only on continuous, validated, closed M1 input supplied by the caller.
- Uses only earlier candles for rolling range/volume baselines; future rows cannot alter a prior event.
- Emits separate impulse, breakout and failed-breakout candidates.
- Zero/missing volume is diagnostic only; it does not suppress price-only event detection.
- Fails on invalid OHLCV, off-grid timestamps, gaps or unsorted rows.
- Contains no network, D1, Telegram, Worker, Mini App, Paper Engine or order integration.
- Thresholds are frozen initial research defaults, not tuned or proven profitable.

## Required evaluation before any alert integration

For each candidate, replay executable-side forward markouts at 1/3/5/10/15 minutes using only data available after detection. Report LONG and SHORT separately. Measure:

- candidate count per hour and per market regime;
- fraction that moves enough to cover actual taker fees + observed spread + conservative slippage;
- time from event detection to first threshold move and to maximum favorable/adverse excursion;
- adverse excursion before favorable excursion, false-break/reversal rate and overlap/deduplication;
- how many candidates the entry gate rejects, with reasons (stale, moved outside band, spread, depth, net edge, market closed, missing data);
- missed-move audit: every large realized M1/M5 move must be classified as detected early, detected late, or missed, with a specific reason.

Use a chronological holdout and independent periods. Do not tune thresholds on the final holdout. A move is not a profitable trade unless the entry was available after detection at executable Ask for LONG / Bid for SHORT and exit at the opposite side, with costs.

## Market data requirement

The existing GOLD Worker capture is approximately one REST snapshot per minute and cannot reconstruct sub-minute path or executable fills. The prior 4-hour WS pilot was on BTC/ETH/SOL, not GOLD; its SOL event density was lower, and it is not evidence that the exact GOLD contract supports the public swap bookTicker stream. Next data task is a bounded, read-only exact-symbol WS compatibility/latency test (heartbeat, reconnect, event/receipt clocks, duplicate/reorder handling) and an independent one-minute candle/quote audit. No always-on paid socket service until support, quotas and cost are proven.

## Safety

- Research-only branch. Do not merge or deploy without explicit approval.
- Strategy A remains frozen; do not alter main.py, FadeHost or production bot.
- Do not enable Paper Engine, real orders, private exchange endpoints or account API keys.
- No D1 migration/write, Worker/Cron deployment, Pages publish, Telegram subscription change or test message.
- No profitability claim from unit tests or candidate counts.


## Pre-breakout compression prototype (2026-12-25)

- Added a fourth research family: PRE_BREAKOUT_COMPRESSION.
- It looks for a compressed five-bar true-range median relative to the prior baseline, price near the prior 15-bar high/low, and close-to-close drift toward that boundary.
- The event is timestamped only after the current M1 candle closes. It is therefore earlier than a later breakout only if the market subsequently breaks; it is not an intrabar alert and cannot forecast a guaranteed direction.
- Initial thresholds are fixed research defaults (compression ratio <=0.65; boundary distance <=20% of channel width). They are not optimized or promoted.
- Synthetic LONG fixture added. Exact-head CI is required before claiming implementation validation.
- Evaluate the family on the same untouched historical artifact and the same frozen episode audit. Report early coverage and false-positive/watch frequency separately. Do not compare raw event count as though it were trade quality.


## Exploratory signed-momentum context (2026-12-25)
A separate descriptive audit `LEADING_CONTEXT_AUDIT_2026-12-25.md` evaluated signed three-minute momentum against next-five-M1 LAST_PRICE MFE/MAE. The >2 bps aligned-momentum bin had a higher 10 bps favorable-excursion rate than the unconditional baseline (LONG 14.2% vs 6.85%; SHORT 11.8% vs 6.97%), but the rate weakened in the final 30% (especially SHORT 7.9%). The same windows also showed 5 bps adverse excursion in roughly 34–44% of cases; MFE/MAE order is unknown. This is a ranking-context research feature only, not a threshold, alert, or entry filter. Do not suppress other discovery families with it.
