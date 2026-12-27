# 2026-12-27 — Ordered barrier paths and existing microstructure captures

## Scope
This report continues the read-only research using only immutable historical artifacts already collected. No new market collection or forward capture was started. No live exchange/account access, orders, Worker/D1 write, Telegram, Paper Engine, FadeHost/main or production Pages publication.

## 1. Symmetric first-touch diagnostics
The earlier +10 bps favorable / -5 bps adverse test is intentionally asymmetric and therefore naturally gives the closer adverse barrier more opportunities to be touched first. To avoid interpreting that as directional weakness, the replay now also records symmetric +5/-5 and +10/-10 bps first-touch outcomes.

For each event, the next five closed M1 candles are traversed in order:
- favorable barrier first;
- adverse barrier first;
- both barriers lie inside the same candle high/low (ambiguous intra-candle order);
- neither barrier touched in five minutes.

First 70% of the already-inspected archive:

| Asset | Barrier | Favorable first | Adverse first | Same candle / ambiguous | Neither in 5m |
|---|---|---:|---:|---:|---:|
| GOLD | +5 / -5 bps | 28.0% | 28.9% | 3.0% | 40.2% |
| GOLD | +10 / -10 bps | 15.6% | 15.2% | 0.5% | 68.7% |
| SUI | +5 / -5 bps | 40.8% | 43.3% | 15.2% | 0.6% |
| SUI | +10 / -10 bps | 42.7% | 45.6% | 3.8% | 7.9% |
| SOL | +5 / -5 bps | 42.9% | 44.2% | 9.4% | 3.6% |
| SOL | +10 / -10 bps | 37.2% | 39.2% | 2.0% | 21.5% |
| DOGE | +5 / -5 bps | 41.1% | 45.4% | 10.1% | 3.4% |
| DOGE | +10 / -10 bps | 36.5% | 40.1% | 2.2% | 21.3% |
| ETH | +5 / -5 bps | 38.6% | 42.4% | 8.0% | 11.1% |
| ETH | +10 / -10 bps | 29.8% | 31.9% | 1.8% | 36.6% |

Interpretation:
- At symmetric barriers, outcomes are much closer to balanced than the +10/-5 result suggests. Adverse-first is modestly more common on crypto, but the differences are small and not a validated edge.
- GOLD often touches neither 10 bps barrier within five minutes (68.7%), reflecting the different short-horizon movement scale.
- SUI has especially high same-candle ambiguity at ±5 bps (15.2%). M1 OHLC cannot resolve the intra-candle order; those cases remain ambiguous.
- The +10/-5 table remains useful as a deliberately asymmetric stress diagnostic, but must not be presented as a win rate.

### First-touch by event family
At symmetric ±5 bps, GOLD range breakouts were 30.9% favorable-first / 34.0% adverse-first; failed-breakout reversals 33.8% / 32.5%; impulses 21.4% / 22.4%; compression 23.7% / 22.4%. Compression and impulse had no barrier within five minutes in about 53% of cases.
On crypto, failed-breakout reversals were often modestly favorable-first (e.g. SUI 44.3% vs 40.2%, SOL 46.0% vs 42.9%, ETH 45.4% vs 39.5%), while range breakouts and impulses more often touched the adverse barrier first. Same-candle ambiguity is material. This is partly structural overlap: the failed-breakout event is already defined by a wick rejection/reclaim and is therefore a reversal-type event. It does not establish a separately tradable reversal strategy.

## 2. Existing two-session multiasset trade-flow audit
A new offline runner re-used the two already-collected 30-minute capture artifacts:
- Session-01: 2026-12-26 23:14:04–23:44:07 UTC.
- Session-02: 2026-12-27 06:30:37–07:00:40 UTC.
- Markets: SOL-USDT, SUI-USDT, ETH-USDT.
- No new capture was initiated.

Combined capture quality:
| Asset | Trades | Best bid/ask snapshots | Depth snapshots | Closed M1 candles | 15s flow anchors |
|---|---:|---:|---:|---:|---:|
| SOL | 4,011 | 2,973 | 1,704 | 60 | 162 |
| SUI | 1,919 | 3,128 | 1,679 | 60 | 160 |
| ETH | 18,574 | 9,585 | 1,756 | 60 | 162 |
| Total | 24,504 | 15,686 | 5,139 | 180 | 484 |

Both sessions had zero duplicate trade IDs, zero out-of-order trade arrivals and zero M1 gaps. Flow anchors are sampled every 15 seconds, so the 5-minute windows overlap heavily. The pooled sample contains only 8–10 non-overlapping 5-minute anchors per asset.

### Past aggressor imbalance vs later trade-price endpoint
Pearson correlations between the preceding five-minute aggressor-imbalance feature and the next five-minute LAST_PRICE endpoint return:
| Asset | Session-01 | Session-02 | Pooled | Pooled sign agreement | Non-overlap N |
|---|---:|---:|---:|---:|---:|
| SOL | -0.497 | -0.137 | -0.113 | 40.3% | 10 |
| SUI | -0.287 | -0.163 | -0.267 | 36.8% | 8 |
| ETH | -0.328 | -0.015 | -0.054 | 50.0% | 10 |

The negative correlations do not prove a contrarian effect. They may reflect short-term exhaustion/reversion, overlap, session conditions or timestamp/market microstructure. The non-overlapping sample is far too small to support inference. SOL's non-overlapping Pearson correlation even changes sign relative to the pooled overlapping sample.

### Best-quote size imbalance and spread
The feature uses the latest public bookTicker snapshot with exchange eventTime at or before each flow anchor. Quote ages were fresh within five seconds for all sampled rows; p95 age was about 2.5 seconds SOL, 2.9 seconds SUI and 0.4 seconds ETH.
Pooled 5-minute correlations:
- Best bid-vs-ask size imbalance vs signed endpoint return: SOL -0.114, SUI -0.058, ETH +0.202.
- Spread vs absolute endpoint return: SOL -0.166, SUI -0.014, ETH +0.471.

The quote-size imbalance is weak/inconsistent. ETH spread's positive association with absolute movement is more consistent with spread reflecting the volatility/liquidity state than forecasting direction. No stable directional order-flow edge is established.

Depth snapshots were not used for time-aligned predictive features because their capture metadata lacks an authoritative exchange source-book timestamp; joining by local receive/construct time could introduce timing ambiguity. Best bid/ask snapshots do carry exchange eventTime and were used only as past-known observations.

## 3. Research conclusions
1. The price-event detector remains a broad opportunity-discovery layer. Do not remove any family or direction.
2. Symmetric first-touch diagnostics show only small favorable/adverse differences; same-candle ambiguity and no-touch outcomes are material.
3. Failed-breakout reversals have a slightly better descriptive path profile in several crypto samples, but that is partly built into their event definition. It is not proof of predictive edge.
4. The short existing trade-flow captures do not establish that aggressor imbalance or best-quote size imbalance predicts the next move. Signs vary by asset/session and the non-overlapping sample is tiny.
5. The current context layer is explanatory only. It can say that recent trade flow was buy-dominant or sell-dominant, that the best quote was imbalanced, or that spread widened; it cannot claim the true cause of price movement or infer participant intent.
6. To identify robust order-flow effects would require a longer, multi-day, untouched capture with exchange timestamps, depth sequence integrity and non-overlapping evaluation windows. The user explicitly stopped new multiasset capture, so this is not started.

## 4. Code and CI
- Added `replay-existing-multiasset-flow-captures.mjs`, which imports the checked-in endpoint analyzer and aligns only prior bookTicker snapshots.
- Added synthetic tests and CI checks; the replay workflow for the two immutable sessions completed successfully as run #52119845308, output artifact #17980521505 (SHA-256 `b0a383701626d071f0bf492ff873ce7cd0e471b500a2c1d2f5b2e924ec125201`).
- Symmetric first-touch replay workflow #52120209381 SUCCESS; artifact #17980710816 (SHA-256 `aeb26b68c1064126c3e5adf2f8e3995897811496fc6de286aaa698e96dd98229`).
- GOLD collector validation after the median helper fix: #52120523954 SUCCESS.
- Mini App/API/static-preview validations are isolated PR checks only; no production Pages release.

## Safety
No production publication, Worker/D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main changes, account connection or exchange orders. PR #349 remains OPEN/DRAFT on its isolated research branch.
