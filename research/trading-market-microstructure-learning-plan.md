# Trading, market microstructure and scalping — research track

Updated: 2026-12-28
Status: source map and study framework created; courses have NOT yet been fully completed. This document distinguishes reviewed source descriptions from conclusions that still require study and empirical validation.

## Objective

Build a technically grounded understanding of how markets form prices and how short-horizon trading behaves, then use that understanding to evaluate (not blindly add) features in GOLD BOT and GOLD SCALPER. The aim is not to collect indicator recipes or promise profitable signals.

## Free learning sources identified

1. **CME Group — Introduction to Futures** (free course, 18 lessons, about 1 h 58 min): contract specifications, tick size, notional value, mark-to-market, margin, price discovery, volume, open interest, settlement and the roles of hedgers/speculators.
   - https://www.cmegroup.com/education/courses/introduction-to-futures
   - Use for standardized futures mechanics. CME listed futures are not identical to perpetual crypto swaps; do not transfer contract-specific rules uncritically.
2. **CME Group — Things to Know Before Trading CME Group Futures** (free course, 6 lessons, about 46 min): broker/FCM workflow, order submission, order types, exchange processing, position and risk management, closing positions.
   - https://www.cmegroup.com/education/courses/things-to-know-before-trading-cme-futures
3. **CME Group — Trading and Analysis: Liquidity and Immediacy**: spread, liquidity and trading hours as market-quality considerations.
   - https://www.cmegroup.com/education/courses/trading-and-analysis/liquidity-and-immediacy
4. **IBKR Campus — Free Futures Trading Education**: free videos, webinars, podcasts and courses covering futures mechanics, basis, contango/backwardation, margin and contract handling.
   - https://www.interactivebrokers.com/campus/futures-education/
   - Secondary navigation/catalog, not a claim that every item is a standalone course: https://www.interactivebrokers.com/campus/traders-academy/futures/
5. **Fat Cats of Wall Street — Primer Course** (listed as Free): scalping concepts, trade tagging, sample size/review, DOM, delta and cumulative volume delta. Treat instructor explanations as hypotheses and cross-check definitions/data limitations independently.
   - https://fatcatsofwallstreet.com/courses/day-trading-introduction/
6. **Tim Edge — Free Order Flow Education**: free lecture series on market mechanics, auction market theory, volume profile, DOM/heatmaps, delta, CVD and footprint.
   - https://timedge.in/education
7. **Volusia Trading — Free Footprint / Volume Profile / Heatmap course**: introductory material on order flow displays, footprint, volume profile and heatmaps. Its promotional performance language is not evidence of predictive accuracy; use for terminology and platform concepts only.
   - https://www.volusiatrading.com/en/e-book-gratuito-footprint-trading-footprint-orderflow
8. **Academic foundation — Financial Market Microstructure, University of Tübingen**: market types, limit order books, order types, price formation, liquidity provision and high-frequency data / microstructure noise.
   - https://uni-tuebingen.de/en/60393
9. **Academic lecture notes — Topics in Market Microstructure Models, Peking University / Baruch College**: market mechanisms, order-book models and empirical properties of order books.
   - https://nsd.pku.edu.cn/attachments/6c6c38570cb5453aae4fd4afa8c157e2.pdf

## Study sequence and deliverables

### A. How a market actually executes
- Limit order book, bid/ask, spread, tick size, market/limit/stop orders, matching priority, maker/taker, partial fills, cancellations and queue position.
- Liquidity is not just displayed depth: distinguish displayed size, executed volume, replenishment, cancellations and effective spread.
- Deliverable: glossary + examples from exchange market data; map available BingX endpoints and identify missing fields.

### B. Price formation and market regimes
- Auction / price discovery, balance vs imbalance, trend vs range, volatility expansion/contraction, gaps/jumps, liquidity sweeps, failed auctions and breakouts.
- Separate observable facts from interpretations. A wick or large candle alone does not prove a stop hunt, absorption or manipulation.
- Deliverable: regime taxonomy with measurable definitions and falsifiable labels.

### C. Order flow and scalping
- Aggressive buyer/seller initiated trades, trade delta, CVD, footprint, volume profile, DOM and heatmaps.
- Understand data caveats: trade-side inference, exchange-specific volume, aggregation interval, spoofing/cancelled liquidity, hidden/iceberg orders, wash-trading risk and cross-venue fragmentation.
- Deliverable: determine which measurements can actually be computed from the public BingX feeds and which cannot. Do not invent CVD or footprint from OHLCV candles.

### D. Trading costs and execution
- Spread, maker/taker fees, funding, slippage, latency, market impact, partial fills and adverse selection.
- Evaluate net expectancy after all costs, not gross chart movement.
- Deliverable: cost model for each supported instrument and timeframe; block any setup whose expected move is not robustly larger than estimated round-trip cost.

### E. Risk, statistics and validation
- Position sizing, leverage, liquidation distance, risk of ruin, drawdown, expectancy, win rate vs payoff ratio, sample size, confidence intervals and serial dependence.
- Backtest hygiene: point-in-time data, closed candles, no look-ahead, no survivorship bias, train/validation/test separation, walk-forward, out-of-sample and realistic execution assumptions.
- Deliverable: repeatable strategy evaluation report; no strategy is accepted on a few examples or a high in-sample win rate.

## BingX-specific public data capability — preliminary documentation review

The current BingX swap-market API reference documents public, unauthenticated market-data routes for perpetual swaps, including:
- REST depth: `GET /openApi/swap/v2/quote/depth`.
- REST recent trades: `GET /openApi/swap/v2/quote/trades`; trade records include price, base quantity, quote turnover, timestamp and `isBuyerMaker`. In this endpoint's documented semantics, `isBuyerMaker=true` means the buyer was maker and seller was taker; `false` means buyer was taker.
- WebSocket trades: `{symbol}@trade`; each record includes trade price, quantity, trade timestamp and `m` (whether buyer is market maker).
- WebSocket depth and book ticker streams are also documented.

References:
- BingX developer portal: https://developers.bingx.com/
- BingX-API market-data reference (swap REST): https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- BingX-API swap WebSocket reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md

Important data-handling constraints found in the reference:
- Preserve trade IDs as strings; the WebSocket trade ID can exceed JavaScript's safe integer range.
- The swap WebSocket feed is GZIP-compressed and requires Ping/Pong handling.
- The limited-depth WebSocket message timestamp is a server message-construction timestamp, not proof of the underlying order book's exact source age.
- The REST depth snapshot does not provide a sequence baseline for the incremental depth stream; do not combine them as though they were a synchronized book.
- Recent-trades REST `limit` may not be reliably enforced according to the reference's reported production observation; do not assume count completeness.

This is a promising route to *measured* aggressor-side trade delta and CVD on BingX perpetuals, rather than trying to infer order flow from OHLCV alone. It is not yet implemented or empirically verified in our collector. Before using it in signals, perform a read-only live schema/latency/continuity audit, validate side semantics on captured samples, handle duplicate/reordered records and reconnect gaps, and compare trade-derived delta with price response. The public market data feed does not grant access to private account data or trading permissions.

## Initial engineering implications (hypotheses, not yet strategy changes)

- Keep high-coverage opportunity detection (impulse, range expansion, breakout, failed breakout/reversal) separate from the stricter trade-admission/risk layer. This avoids turning every new filter into another reason to miss strong moves.
- A candle-only proxy must not be labelled order flow. CVD/footprint require trade-level aggressor-side data or a clearly documented approximation.
- DOM imbalance is a snapshot, not proof of executable liquidity or future direction; test persistence/replenishment and compare with executed trades.
- Signals should be evaluated net of actual instrument fees, spread, funding where applicable, and slippage.
- Keep Strategy A unchanged as a control; compare candidate changes against it using out-of-sample data and identical cost assumptions.
- Do not enable real trading. Paper/virtual results must not be described as live fills.

## What is not yet complete

- The listed courses and lecture series have not all been watched/read end-to-end.
- No claim is made that any scalping method has a durable edge.
- No new trading filters, thresholds, or live execution settings are authorized by this research plan.
- Next: complete CME futures mechanics and liquidity lessons; then microstructure/order-book foundations; then scalping/order-flow lectures; record each module's definitions, limitations and testable implications in follow-up research notes.


## Study log — CME liquidity and immediacy (2026-12-28)

Completed a focused review of CME Group's free `Liquidity and Immediacy` lesson and its companion article `How Traders Measure Liquidity`.

Core takeaways:
- Liquidity is multi-dimensional: tight bid/ask spread, available size/depth, and the frequency/continuity of executed trades matter together. Candle volume by itself does not establish that a scalper can enter and exit at a reasonable price.
- The spread is an immediate execution cost for a taker. A wider spread increases the round-trip hurdle before fees and slippage; a thin book can add market impact even when the best spread looks narrow.
- Displayed depth is a snapshot of resting interest, not a promise that size will remain when the order arrives. For a live system, depth freshness and persistence must be measured, and depth must not be conflated with executed volume.
- CME describes liquidity formation through demand for immediacy and supply of immediacy. Under volatility stress, liquidity providers may withdraw or widen quotes; therefore, a fixed spread threshold alone is insufficient to describe execution risk.

Engineering implications for Mini App / GOLD SCALPER (research requirements only; no strategy changes):
1. Show bid, ask, absolute and relative spread, quote age, and top-of-book size separately; mark the panel stale when quote age exceeds the configured freshness budget.
2. Show book depth separately from executed trade volume. Do not label book imbalance as buyer/seller pressure without trade-side evidence.
3. For each candidate setup, estimate executable entry/exit prices using Ask-to-Bid for LONG and Bid-to-Ask for SHORT; include fees and conservative slippage before calculating net TP/SL geometry.
4. Track spread/depth deterioration around impulse events as a potential adverse-selection/liquidity-withdrawal warning, but keep this warning separate from the high-coverage opportunity detector so it does not erase the event itself.
5. Any future spread/depth admission threshold must be calibrated from instrument- and time-of-day-specific observations and evaluated out of sample; no arbitrary threshold is introduced here.

Sources:
- CME lesson: https://www.cmegroup.com/education/courses/trading-and-analysis/liquidity-and-immediacy
- CME article: https://www.cmegroup.com/education/articles-and-reports/how-traders-measure-liquidity
- CME market-maker / market-taker lesson: https://www.cmegroup.com/education/courses/trading-and-analysis/market-makers-vs-market-takers

Scope: one module reviewed, not the entire CME curriculum. No code, data collector, signal threshold, Strategy A/B logic, paper execution or live-trading setting was changed.


## BingX documentation re-check — current WebSocket trade/depth schema (2026-12-28)

Rechecked the current official-facing BingX API reference and its linked maintained API reference. The current schema clarifies several implementation-critical details:

### Trade stream
- Public USDT-M WebSocket endpoint: `wss://open-api-swap.bingx.com/swap-market`; subscribe to `{symbol}@trade`.
- A message may contain an array of trade records; process every element, not just the first.
- Current fields: `t` is the trade ID **string** (not a timestamp), `T` is trade timestamp in milliseconds, `s` symbol, `p` price string, `q` quantity string, `m` buyer-is-market-maker boolean.
- Never convert `t` to Number/parseInt; it may exceed JavaScript safe integer range. Preserve the raw string.
- Aggressor-side sign convention: `m=true` means buyer is maker, so seller is taker (sell-initiated); `m=false` means buyer is taker (buy-initiated). A candidate signed base-volume delta can therefore use `-q` for true and `+q` for false, only after empirical validation against captured samples.
- REST `/openApi/swap/v2/quote/trades` currently documents `fillId` (string), `price`, `qty`, `quoteQty`, `time`/`ts`, and `isBuyerMaker`. Do not assume REST `fillId` and WS `t` are interchangeable deduplication keys across endpoints.

### Incremental depth stream
- Current USDT-M `@incrDepth` documentation describes a stream-native initialization: after subscribe/resubscribe, wait for an actual `action=all` full snapshot on that active connection; an acknowledgement or `action=update` is not sufficient.
- Apply `action=update` in reception order; quantities are absolute replacements, and zero quantity deletes a level.
- `lastUpdateId` is expected to advance consecutively within a healthy stream. On a gap, rollback, parse/drop error or reconnect, invalidate the local book and rebuild only after a new `action=all` snapshot arrives on the new active connection.
- The docs explicitly state there is no checksum / previous-update range; consecutive IDs are useful continuity evidence but not cryptographic completeness proof.
- This stream-native recovery does **not** make a REST depth snapshot a valid sequence baseline. Do not stitch REST `/depth` snapshots to `@incrDepth` deltas.
- Limited-depth `@depthN@interval` remains a separate snapshot feed. Its top-level `ts` is message-construction time, not source-book event time or exact source age.

### Connection and operational constraints
- WebSocket frames are GZIP-compressed; decompress before UTF-8/JSON parsing.
- Respond to server Ping with Pong.
- Current documentation describes connection/topic/request limits; use a single multiplexed connection where practical, throttle subscription churn, and reconnect with backoff rather than opening a connection per symbol.
- Kline stream does not expose a boolean close flag; use advancing candle-open timestamp `T` to infer the previous candle closed, and backfill/deduplicate after reconnect. Do not treat active-candle updates as closed bars.

### References checked
- Official portal/changelog (latest page shows 2026-12-25 updates): https://developers.bingx.com/ and https://developers.bingx.com/api-docs/?id=changelog&view=docs
- Current maintained swap WebSocket reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md
- Current maintained swap REST market reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md

### Implementation gate
Before implementing Delta/CVD or local DOM in the bot, capture read-only samples and prove: valid decompression/heartbeat, stable symbol routing, string-ID preservation, no unexplained duplicate/reordered trade records, timestamp monotonicity within tolerance, correct `m` side semantics, measured reconnect gap behavior, depth snapshot/update continuity, and no use of stale/unsynchronized book state. Calculate both base-volume and quote-volume delta for research, but select neither as a signal feature until independently evaluated. No code, signal, strategy threshold, or live-trading behavior changed in this documentation review.
