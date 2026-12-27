# 2026-12-27 — Context strata, adverse excursion and chronological drift

## Data and method
Re-analysed the downloaded output of the source-equivalent replay workflow #52118615001 (artifact #17979114350, SHA-256 `4e0498c1ec29a32df330d035795c9c34aed1b1be3be20f24d1f4be979cc73ae1`). The output contains 234,747 event rows across GOLD, SUI, SOL, ETH and DOGE. Every context was calculated at the exact event candle close; the following five M1 candles were used only for the outcome label.

The archive is already historically inspected and is not a blind out-of-sample test. FIRST_70/LAST_30 below are chronological descriptive blocks only. Event windows overlap, events can occur on the same candle, and MFE/MAE are LAST_PRICE excursions, not executable fills or net returns.

## 1. MFE and MAE frequently happen together
First 70% of the archive, all families pooled:

| Asset | MFE >=10 bps | MAE >=5 bps | Both in same 5m window |
|---|---:|---:|---:|
| GOLD | 18.0% | 38.3% | 6.7% |
| SUI | 56.0% | 75.4% | 34.8% |
| SOL | 44.6% | 68.3% | 22.8% |
| ETH | 36.3% | 62.0% | 17.6% |
| DOGE | 44.1% | 69.3% | 23.1% |

The high crypto MFE rates cannot be read as a high success rate: in a large share of the same event windows price also moved at least 5 bps against the event direction. OHLC does not reveal which excursion happened first, and these labels ignore spread, fees, funding, slippage and fills.

By family, first-70 MFE10 / MAE5 / both:
- GOLD: failed breakout 18.1% / 40.8% / 5.7%; range breakout 21.6% / 45.1% / 9.2%; impulse 14.2% / 29.5% / 5.9%; compression 11.1% / 26.7% / 3.0%.
- SUI: failed breakout 60.3% / 72.8% / 35.6%; range breakout 54.9% / 76.8% / 34.6%; impulse 56.6% / 76.0% / 35.3%; compression 47.2% / 67.9% / 23.2%.
- SOL: failed breakout 47.5% / 65.4% / 22.4%; range breakout 45.1% / 69.1% / 23.3%; impulse 43.8% / 68.7% / 22.3%; compression 37.1% / 55.1% / 11.8%.
- ETH: failed breakout 40.0% / 59.0% / 17.8%; range breakout 35.7% / 62.8% / 17.5%; impulse 34.1% / 61.3% / 17.4%; compression 24.1% / 48.0% / 8.5%.
- DOGE: failed breakout 48.7% / 67.5% / 24.9%; range breakout 44.6% / 71.0% / 23.7%; impulse 42.6% / 69.5% / 22.1%; compression 33.6% / 61.8% / 11.8%.

Compression events have lower short-horizon excursions than the other families in most samples, which supports keeping them as watch/context events rather than treating them as immediate directional opportunities. This is descriptive only; do not suppress them.

## 2. Current one-bit regime label is not useful
The 30-candle efficiency-ratio heuristic assigned RANGE to approximately 94.9–96.4% of events in the first chronological block. That label does not mean the market was literally trading inside a well-defined horizontal range. It means only that net displacement was small relative to summed true-range path travel over the short lookback. The current label overstates certainty and collapses mixed/choppy/rotational conditions into a conventional technical term.

Recommendation: do not use the current `RANGE/TREND_UP/TREND_DOWN` label for gating, ranking or scenario selection. Preserve the underlying continuous path-efficiency value and describe it as a short-window path descriptor. A future regime layer needs multiple horizons and explicit trend/range/transition/volatility states, with chronological validation before it can be trusted.

## 3. Momentum alignment is not an independent cross-asset rule
Within event families, signed 3-minute momentum alignment varies by asset and family:
- In SUI/SOL/ETH/DOGE, some counter-momentum cohorts have higher MFE10 than aligned cohorts, especially in failed-breakout and impulse events, but MAE5 remains high.
- GOLD results differ and the counter-momentum sample is thin for some families.
- This is consistent with family definitions: a failed-breakout reversal is often counter to the pressure that preceded the failed move. The pooled difference is therefore not independent evidence that fading momentum works.

No universal momentum-alignment filter or reversal strategy is justified.

## 4. Expansion is not a simple “more is better” signal
Comparing low/medium/high current-range expansion within each family and asset gives mixed results:
- GOLD range-breakout MFE10 in the first block was 20.4% (low), 24.7% (medium), 19.0% (high); adverse MAE5 was 43.9%, 52.1%, 38.7%.
- SUI range-breakout MFE10 was 52.7%, 54.5%, 56.6%, while MAE5 rose from 73.2% to 79.6%.
- SOL range-breakout MFE10 was 41.0%, 44.3%, 47.9%, with MAE5 64.2%, 68.3%, 72.2%.
- ETH range-breakout MFE10 was 25.5%, 35.9%, 40.1%, with MAE5 54.5%, 62.7%, 66.6%.
- DOGE range-breakout MFE10 was 43.1%, 44.3%, 45.6%, with MAE5 67.6%, 70.0%, 73.3%.

On several crypto assets, stronger expansion coincides with both more favorable and more adverse excursion. It may mean more movement in either direction, not better directional quality. This supports using expansion as a volatility/context annotation, not an entry trigger.

## 5. Chronological instability is material
Comparing later 30% with earlier 70% (not a blind holdout):
- GOLD range-breakout MFE10 declined from 20–25% to 12–19% across expansion buckets; MAE5 also changed.
- SOL/SUI/DOGE/ETH later blocks often show larger MFE10 and larger MAE5 simultaneously. For example, SOL high-expansion range-breakout moved from 47.9% MFE10 / 72.2% MAE5 to 52.2% / 77.1%; ETH high-expansion range-breakout moved from 40.1% / 66.6% to 54.7% / 81.9%.
- These shifts indicate volatility/sample-regime drift, not a stronger strategy. Thresholds learned on one interval would likely be unstable.

Do not tune on the later block and then call it out-of-sample. A fresh untouched forward period would be required for genuine calibration; the user has explicitly paused new multi-asset collection, so no such collection is started.

## 6. Design consequences for the Mini App
Keep the interpretation layer descriptive and explain the event, not pretend to know its cause:
- **Event family:** impulse, range breakout, failed-breakout reversal, pre-breakout compression.
- **Price location:** near prior channel low/middle/high, not "support will hold".
- **Pressure:** aligned/opposed/flat relative to the event side, not buyer/seller intent.
- **Volatility:** compressed/normal/expanded relative to its own past baseline.
- **Contradictions:** e.g. new upward pressure against a lower recent swing structure.
- **Participation:** volume only when available; OHLC volume is not order-flow direction.

Do not produce probabilities, "confidence", expected PnL, entry permission, TP/SL or tradeAllowed from these features. Do not remove any opportunity event or hide LONG/SHORT events. User manually decides whether to act in BingX; Mini App remains read-only.

## 7. Next research stage
1. Keep the current regime output explicitly non-authoritative; revise the descriptive schema to avoid implying a validated RANGE/TREND classification.
2. Build a multi-horizon context description (e.g. M5/M15 path efficiency, channel location, volatility state and transitions) from already available immutable M1 bars. Aggregation must be strictly past-only and align only completed candles.
3. Re-evaluate the description on the same archives without tuning thresholds; compare chronological stability and missingness, not strategy profitability.
4. Historical trade prints, Bid/Ask and depth are needed to say more about participation/liquidity dynamics. The existing short capture (9,123 trades, 3,199 bid/ask snapshots and 849 depth snapshots) is insufficient to calibrate a cross-day model. No new capture is initiated.

No production, Worker/D1, Telegram, Paper Engine, FadeHost/main, account or exchange-order changes were made.
