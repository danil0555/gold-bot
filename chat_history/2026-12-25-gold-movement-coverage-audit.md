# GOLD SCALPER — movement coverage audit prototype

Date: 2026-12-25
Branch: `research/gold-opportunity-discovery-20261225`

## CI state carried forward
The first detector-only PR head passed Collector Validation run #51832153960, Mini App API run #51832153970 and Mini App browser validation run #51832154020. Static Preview build #51832153989 succeeded; publish was skipped. These results apply to the earlier head before the coverage-audit additions, not automatically to the latest head.

## Added
- `research/movement-coverage-audit.mjs`: offline M1 candle coverage audit. At each eligible closed M1 anchor, it looks forward a fixed horizon for first LONG/SHORT threshold crossing, merges overlapping same-side episodes, and classifies detector events as detected by first crossing, detected after move, or missed.
- LONG and SHORT metrics reported separately; event families and raw episode records retained.
- Defaults: 10 bps threshold, 5-minute horizon and 5-minute merge window. These are frozen diagnostic defaults, not profitability parameters.
- `test-movement-coverage-audit.mjs`: synthetic rising impulse test, classification accounting, no SHORT episode in stable higher-price fixture, gap and invalid-threshold rejection.
- Collector Validation workflow now syntax-checks and runs the coverage audit test.
- `MOVEMENT_COVERAGE_AUDIT.md` documents the methodology and limitations.

## Method limitations
The audit uses LAST_PRICE M1 OHLC. It can classify only candle-resolution movement episodes; it cannot establish intrabar event order, exact first-crossing timestamp, executable Bid/Ask, slippage, market impact or fills. A 10 bps move is not necessarily a profitable trade after fees. Overlapping episodes are merged by a fixed cooldown; counts depend on this predeclared rule. This is coverage measurement, not net PnL.

## Current exact head
`ca2684c202e8b697d103203f5b9f2f7db8e4f255`. Exact-head CI result was not yet available at the time this note was written. Do not claim this new test passed until GitHub reports SUCCESS.

## Next
1. Verify exact-head CI.
2. Locate and load the immutable historical GOLD M1 replay artifact, confirm data coverage/gaps/provenance, run detector and coverage audit without changing thresholds.
3. Report early/late/missed episodes, LONG/SHORT, candidate rate per hour and event family.
4. Only then add forward executable-side quote markouts if historical point-in-time quotes support them. If not, state the limitation rather than synthesizing fills.

No production, Pages, Worker/Cron, D1, Telegram, Paper Engine, FadeHost, Strategy A or real order changes.
