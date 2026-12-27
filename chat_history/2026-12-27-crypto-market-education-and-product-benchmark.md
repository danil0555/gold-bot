# 2026-12-27 — Crypto market education, market mechanics and product benchmark

## Purpose
Research free/open education and established market-analysis products to improve GOLD BOT Mini App. This is a product/research review, not a trading recommendation. Findings are used to propose read-only analytics improvements only.

## 1. Free/open learning sources

### Core market mechanics
1. Institut Louis Bachelier — Introduction to Market Microstructure (free MOOC, approx. 2 hours). Covers electronic markets, price formation, order flow and liquidity. https://mooc.institutlouisbachelier.org/en/mooc/practical-introduction-to-market-microstructure-2/
2. QuantInsti — Market Microstructure: Order Book Basics (free enrolment, 7 hours). Order book, bid/ask, spread, depth, slippage and estimating trade cost. https://quantra.quantinsti.com/course/market-microstructure-order-book-basics
3. Bookmap Education — free education streams/webinars and four-part market mechanics/order-flow course. https://bookmap.com/education/
4. University of Basel CIF — open Crypto Lectures, including Bitcoin/cryptoassets and smart contracts/DeFi; video, slides and quizzes. https://cif.unibas.ch/en/teaching/cif-open-lectures/
5. University of Nicosia — free MOOC on blockchain and digital assets; listed next start 8 Feb 2027. https://www.unic.ac.cy/iff/education-and-training/free-courses-moocs/blockchain-and-digital-assets/

### Chart and order-flow references
- TradingView Volume Footprint guide: buy/sell volume by price level, delta, POC, Value Area, imbalances, session CVD. Important caveat: depending on symbol/feed, trade side can be estimated from intrabar price direction rather than exchange-provided aggressor side. https://www.tradingview.com/support/solutions/43000726164-volume-footprint-charts-a-complete-guide/
- TradingView Volume Delta guide: delta is calculated from intrabar direction; lower intrabar intervals can be more precise but cover less history. https://www.tradingview.com/support/solutions/43000725057-volume-delta/
- TradingView Volume Profile guide: POC, VAH/VAL and price-level distribution; some calculations use up/down bar direction rather than true aggressor classification. https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/

## 2. Product benchmark

| Product | Primary strength | Useful product lesson | Caveat |
|---|---|---|---|
| Hyblock Capital | OI, CVD, average trade size, slippage, liquidation/OI heatmaps, screeners | Separate panels for positioning, liquidity and trade flow; customizable market overview | Free tier has restricted data tiers/history; paid heatmaps |
| Coinalyze | OI, funding, liquidation and long/short analytics | Derivatives context should sit beside price action, not replace it | Positioning metrics do not independently predict direction |
| TensorCharts | Order-flow heatmaps, footprint/volume profile, CVD | Visualize activity at price levels and changes in resting liquidity | Free tier has limited markets/history/update frequency |
| TradingView | Charting, volume profile, footprint, delta and multi-timeframe workspace | Keep chart central and allow contextual overlays | Footprint availability is plan/feed dependent; classifications may be estimated |
| Bookmap | Liquidity heatmap and order-flow education | Show resting liquidity through time, not only a static depth snapshot | Full functionality/data may require paid plan |
| TradingLite | Historical reference for GPU liquidity heatmap and footprint UI | Useful interaction/design inspiration only | Official site says service is no longer operating |

References:
- Hyblock features/pricing: https://hyblockcapital.com/features and https://hyblockcapital.com/pricing
- Coinalyze: https://coinalyze.net/
- TensorCharts pricing/manual: https://tensorcharts.com/pricing and https://docs.tensorcharts.com/docs/trades_heatmap/
- Bookmap: https://bookmap.com/education/
- TradingLite current status: https://tradinglite.com/

## 3. Market mechanics that the Mini App should explain

1. **Price formation:** price changes when aggressive orders consume resting liquidity and the next available price is different. Candles summarize completed trades; they do not reveal the whole queue or intent.
2. **Bid/Ask and spread:** best bid and best ask define the current top-of-book spread. Last price is not an executable quote. A public depth snapshot is not a guaranteed fill.
3. **Liquidity and slippage:** depth near mid-price, spread, volatility and order size affect expected execution cost. A large visible wall can be cancelled or spoofed; it is not guaranteed support/resistance.
4. **Trade flow:** aggressor buy/sell volume, delta and CVD describe executed flow. If aggressor side is inferred from tick rule or candle direction, label it estimated. Flow can be absorbed or exhausted; positive delta does not guarantee price rise.
5. **Perpetual futures:** mark price, index price, funding, open interest and liquidations describe a derivatives layer. OI is total outstanding contracts and does not by itself reveal whether the new exposure is net bullish or bearish. Interpret price + OI + funding + liquidations jointly, with caveats.
6. **Regime:** trend, range, transition, volatility compression/expansion and market structure are distinct dimensions. Avoid forcing every market state into LONG/SHORT.
7. **Cross-asset context:** BTC movement and market-wide volatility can influence altcoins, but correlation is time-varying. Show BTC as context, not a deterministic filter.
8. **Risk/quality:** spread, depth, stale data, missing history, contract tick/lot sizes and market schedule must be visible before a user interprets any setup.

## 4. Recommended Mini App changes — prioritized

### P0 — Make the existing signal more explainable (low complexity, high value)
Add a compact **Market Context** section on the selected market:
- Regime: TREND_UP / TREND_DOWN / RANGE / TRANSITION / UNCLEAR.
- Volatility: COMPRESSED / NORMAL / EXPANDING, normalized against that asset's own past baseline.
- Structure: range edge, breakout, retest, failed breakout, swing high/low context.
- Multi-timeframe context M1/M5/M15/H1: aligned, mixed, opposed, or insufficient history.
- Evidence for the observed move and evidence against it.
- Explicit invalidation and expiry; no numeric probability until properly calibrated on untouched chronological data.

These are descriptive annotations, not filters. Preserve all independent LONG/SHORT opportunity events.

### P1 — Read-only order-flow context
Add only when data provenance is verified:
- Aggressor buy/sell volume, delta and CVD with clear label: exchange-reported vs estimated.
- Trade count, average trade size and unusual-trade bursts, normalized to the asset's own time-of-day/volatility baseline where feasible.
- Best bid/ask, spread bps, depth within fixed bps bands and quote/depth age.
- Liquidity change through time only if depth updates have reliable sequence IDs and exchange timestamps.

Do not treat one snapshot or a visible wall as a predictive support/resistance level.

### P2 — Derivatives context
Use public market endpoints where available:
- Open interest and change in OI.
- Funding rate/current and recent history.
- Liquidation events/heatmap, only with source and timestamp metadata.
- Price/OI interpretation matrix: price up + OI up, price up + OI down, price down + OI up, price down + OI down. Describe as possible positioning mechanics, not certainty about who is long/short.

BingX public documentation lists market-data endpoints for funding, OI history/statistics, liquidation heatmaps/levels/statistics, long/short ratio, trades, depth and klines. Keep private account endpoints and all trading endpoints excluded. https://developers.bingx.com/

### P3 — Replay and learning layer
- Let the user open a past event and replay the chart with the context visible as it was at decision time.
- Show what evidence existed then, what happened next, and what invalidated the hypothesis.
- Separate event detection coverage, forecast outcomes, execution cost and hypothetical markout. Never combine them into one "accuracy" number.

## 5. What the current research says — and what it does not

- Existing GOLD replay found early movement coverage around 55% for the broad detector; this is retrospective event coverage, not forecast accuracy or profitable expectancy.
- Multi-asset generic detector recall was materially lower for crypto than GOLD. Crypto thresholds must be asset-normalized; do not transplant GOLD thresholds.
- Symmetric first-touch diagnostics were close to balanced. Higher-timeframe M15/H1 directional alignment showed small and inconsistent differences in MFE/MAE across assets. Keep regime/alignment as explanatory context, not a hard filter.
- Two existing 30-minute multiasset captures did not establish a stable order-flow edge. Do not start new multiasset capture; user explicitly stopped it.
- No probabilities, "confidence %" or performance claims should be shown until a frozen model is evaluated on chronological untouched holdout with realistic costs and provenance.

## 6. Implementation guardrails
- The Mini App is a read-only analytics terminal. User decides manually whether to act in BingX.
- No exchange account connection, private/account endpoints, trading API keys, signed requests, order placement or position management.
- Do not activate Paper Engine, Telegram notifications, cron/worker changes, or production publication without explicit separate approval.
- Keep work in isolated draft PRs. Do not merge to main or publish GitHub Pages until the integrated app is complete, validated and explicitly approved.
- Avoid heavy data pipelines on the constrained FadeHost runtime. Prefer the existing isolated Mini App / public market proxy / research Worker architecture.
