# GOLD M1 movement coverage audit

This report tool measures whether the research event detector notices large subsequent candle moves. It is not a fill simulator and not a profitability test.

## Method
- Input must be a continuous, chronologically ordered M1 OHLCV series.
- At each eligible closed M1 close, inspect a fixed forward horizon (default 5 minutes).
- A large-move episode begins when future LAST_PRICE high/low first crosses a configurable threshold (default 10 bps) from the anchor close.
- Overlapping same-direction episodes are merged by a configurable cooldown.
- A detector event on the same side strictly before the first threshold-crossing candle close is classified as detected before crossing. An event with the same close timestamp is classified as ambiguous because OHLC cannot reveal intrabar order. Events only after crossing are late; otherwise the episode is missed.
- LONG and SHORT are summarized separately.

## Important interpretation
- This is a retrospective coverage diagnostic: future candles define whether an episode was large. The detector itself only uses past candles and the just-closed current M1 candle.
- OHLC cannot reveal the intrabar event order or executable Bid/Ask. Threshold crossing timing is therefore candle-resolution only.
- A 10 bps threshold is a research default, not a fee-adjusted trade threshold. It must not be interpreted as net profit.
- Candidate events may be multiple per episode; event count is not trade count.
- The episode merge rule affects counts and must be fixed before comparing detector versions.
- Before claiming strategy value, repeat with multiple thresholds/horizons on untouched chronological periods and then with point-in-time Bid/Ask/depth/funding evidence. Report unknown execution separately.

## Usage
```js
import { auditMovementCoverage } from "./research/movement-coverage-audit.mjs";
const report = auditMovementCoverage(candlesM1, {
  thresholdBps: 10,
  horizonMinutes: 5,
  mergeMinutes: 5
});
console.log(JSON.stringify(report, null, 2));
```


## Historical replay CLI
Run the exact detector and audit against a BingX history artifact after extracting `history.json`:

```bash
node research/replay-movement-coverage.mjs /path/to/history.json
```

The CLI reports detector-family counts, LONG/SHORT episode coverage and five-minute forward excursion diagnostics for compression candidates. It uses LAST_PRICE OHLC only; it is not executable PnL. The Collector CI syntax-checks this CLI but does not download or replay the historical artifact.


The replay CLI also reports an optional five-minute descriptive cluster view: same-side compression events with gaps <=5m are grouped and the first event is used for forward MFE. This is only to show how raw candidate counts can duplicate one developing setup; it is not a live cooldown or alert policy.
