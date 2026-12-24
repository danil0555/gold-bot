# GOLD SCALPER — live Historical Trades probe

Date: 2026-12-24
Branch: `feature/gold-scalper-m1-backfill`
PR: [#337](https://github.com/danil0555/gold-bot/pull/337) — Draft, open, unmerged
Exact validated HEAD: `9e34c068237f730e9136ed0659d2713cd0c2e105`

## Live request and immutable artifact

A one-shot, public, read-only BingX request completed successfully:
- Actions run: [51630202554](https://github.com/danil0555/gold-bot/actions/runs/51630202554) — SUCCESS.
- Artifact: [gold-historical-trades-probe](https://github.com/danil0555/gold-bot/actions/runs/51630202554/artifacts/17786880769), artifact ID `17786880769`.
- Artifact digest (GitHub): `sha256:824cbe5c46044dca5cf72a90cd4d4963a6d32314b3b8937285763eb88d3be309`.
- Downloaded JSON SHA-256: `b01f04d60f5c246104e4ea0e5551b802d1f3f422329ddfe8247969c09054a3ed`.
- Capture time: `2026-12-24T17:01:33.788Z`.
- Exact symbol: `NCCOGOLD2USD-USDT`.
- Endpoint: `GET /openApi/swap/v1/market/historicalTrades`.
- Requested `limit=20`; actual response contained **1,000** rows.

## Observed response properties

- 1,000 unique trade IDs, contiguous numeric span `219916176`–`219917175`.
- Response order was not strictly monotonic: 22 adjacent ID/time inversions. Sorting this sample by ID produced nondecreasing timestamps; do not assume that ordering rule globally from one sample.
- 420 adjacent pairs shared the same millisecond timestamp.
- Timestamp range: `1798131531305`–`1798131693906` (162.601 seconds; 16:58:51.305Z–17:01:33.906Z).
- Sum of reported `quoteQty`: 2,466,914.74.
- For all rows, `price × qty` agreed with `quoteQty` to two-decimal rounding; maximum absolute difference was 0.004999.
- `isBuyerMaker=true` rows represented seller-aggressor trades; `false` represented buyer-aggressor trades. Snapshot quoteQty totals: seller aggressor 1,304,822.88; buyer aggressor 1,162,091.86. These are sample observations, not a persistent order-flow edge.

## Interpretation and limits

The observed response exceeds the requested limit by 50×. Treat this as a server behavior observed in one request, not a guarantee that every symbol or future request returns 1,000 rows. The raw response order is mixed, so downstream analysis must sort explicitly and preserve original order for audit.

This is one short public trade-print snapshot only. It does not establish archive retention, cursor direction, complete pagination, executable fills, queue priority, bid/ask spread, order-book depth, slippage, fees, funding cashflows, or strategy profitability. Trade prints alone must not be used as fills. No D1 writes/imports, migrations, Worker/Cron/Pages deployment, secret changes, paper-engine activation, production changes, or exchange orders were performed.

The artifact expires 2026-12-31 unless separately preserved. Its digest and summary are recorded here; the raw JSON was not added to the repository.

## Code hardening and exact-head validation

- One-shot, path-scoped push trigger added without making the workflow run on ordinary pushes. Trigger marker: `research/gold-scalper-historical-trades-probe-once.trigger`.
- Probe summary now records actual response count vs requested limit, min/max ID, ID span/contiguity, min/max timestamp and time span.
- Regression tests cover the server returning more rows than requested.
- Collector validation also asserts the push trigger is restricted to the feature branch and exact marker path.
- Source commit: `69b47facbbace42bdbd9042e1697b9dcaec954a2`.
- Test commit: `28e5145c5592e4f2da6a51ace5bcd850e5f14b71`.
- CI guard commit / current HEAD: `9e34c068237f730e9136ed0659d2713cd0c2e105`.
- Exact-head PR checks: Collector Validation [51630498406](https://github.com/danil0555/gold-bot/actions/runs/51630498406) SUCCESS; read-only API [51630498498](https://github.com/danil0555/gold-bot/actions/runs/51630498498) SUCCESS; Mini App prototype [51630498341](https://github.com/danil0555/gold-bot/actions/runs/51630498341) SUCCESS. Live proxy smoke remains skipped by design.

## Next bounded research gate

Test `fromId` semantics with one additional public read-only request anchored to the observed ID range. Preserve the same strict response validation and one-request bound. Do not claim history coverage until cursor behavior, overlap, gaps, and direction have been independently verified. Keep replay, fills, PnL and liquidation claims blocked.


## Cursor and pagination verification — 2026-12-24

The endpoint was tested with three different `fromId` values and a repeat of the near-tail cursor. Every response still returned 1,000 records despite `limit=20`:

| Run | Requested `fromId` | Returned ID range | Observation |
|---|---:|---:|---|
| [51631302238](https://github.com/danil0555/gold-bot/actions/runs/51631302238) | `219916176` | `219918555–219919554` | Earliest returned ID was 2,379 above the requested ID. |
| [51631471197](https://github.com/danil0555/gold-bot/actions/runs/51631471197) | `219919554` | `219918902–219919901` | The requested ID was inside the page at zero-based index 652; 652 lower IDs were included before it. |
| [51631498375](https://github.com/danil0555/gold-bot/actions/runs/51631498375) | `219919554` | `219918948–219919947` | Repeated 9 seconds later; the anchor was at index 606, again with lower IDs before it. |
| [51631577184](https://github.com/danil0555/gold-bot/actions/runs/51631577184) | `999999999999` | `219919102–219920101` | A far-future cursor was ignored; API still returned the latest-looking 1,000 trades. |

GitHub artifact IDs and SHA-256:
- Run 51631302238: artifact `17787435189`, ZIP digest `9af347ef0c52a6e7c0d2cf30093852b4454f8d275eb5ca5fc63f803d12979f5b`; extracted JSON SHA-256 `09556f4bd0f1cb7882890aac0ff56c1af689e1fa5a6a120ff119ebc998b0e38c`.
- Run 51631471197: artifact `17786977237`, ZIP digest `53a59371aaed859ce95ace4b0c63940475ac48121ad4898e4075732a7aa7d00c`; extracted JSON SHA-256 `47f8977a704555cb70a7a4b52e37a8d2de89f8690e16b50aa13ebd2d696e2753`.
- Run 51631498375: artifact `17787246045`, ZIP digest `bde95ba8acb11adcd39ad46d9351641d403f677be0a11c6bdb2d4c9e5abc7ecf`; extracted JSON SHA-256 `f5a9371b4344e33eb9828a8b437997850dbf9bb943d7fdda2ce757f0c61dce15`.
- Run 51631577184: artifact `17787096793`, ZIP digest `e4bb39622f9228f1b8359f37dea42b2eb6b7873a3490d5ffe3142e00e02e06b3`; extracted JSON SHA-256 `2d785b86913b1de7f388d99ac5f6d21918206e79723295ed197ac08bbb8c26ac`.

Conclusion scoped to the tested contract and these live observations: `fromId` is not behaving as a usable starting cursor. The endpoint appears to return a rolling latest-1,000 window, irrespective of the supplied cursor. Do not paginate this endpoint, claim complete historical trade coverage, or use it for a trade-level historical replay unless BingX confirms/fixes the behavior or an alternative endpoint is found.

Exact-head PR validations on `3c6aac7df8169ae38c6f4437321c5f023297aab1`: Collector [51631580533](https://github.com/danil0555/gold-bot/actions/runs/51631580533) SUCCESS; read-only API [51631580397](https://github.com/danil0555/gold-bot/actions/runs/51631580397) SUCCESS; Mini App prototype [51631580433](https://github.com/danil0555/gold-bot/actions/runs/51631580433) SUCCESS. Live proxy smoke remains skipped by design. PR #337 remains Draft/open/unmerged.

No D1 writes/imports/migrations, Worker/Cron/Pages deployment, secret changes, paper-engine activation, production changes, or exchange orders. Next research gate: look for an alternative authoritative trade archive or formally exclude this endpoint from historical pagination/replay; candle/Mark/quote research remains separate.


## 2026-12-24 — GOLD public WebSocket and microstructure capture verified

### Short WebSocket subscription probe

- Workflow [51632389036](https://github.com/danil0555/gold-bot/actions/runs/51632389036) SUCCESS; artifact [17787335804](https://github.com/danil0555/gold-bot/actions/runs/51632389036/artifacts/17787335804), digest `sha256:f28cbd8cadc184a9c06511e7c6ab1955c927a9431a2be86e3c4f05e4c2020b8c`.
- Public channel `NCCOGOLD2USD-USDT@trade` received a correlated successful subscription acknowledgement, 54 data frames and 90 unique trade records in 15 seconds; no duplicate IDs in this short sample.
- Trade timestamps were nondecreasing in arrival order, while trade IDs were mixed in arrival order. Do not sort WebSocket arrival by ID and assume it is chronological. Preserve both ID and exchange event time.
- Raw JSON SHA-256: `8f32086a8da228e007226bbb76e23e8d94eb084a4a044796a950ae9e80a86525`.

### Five-minute isolated microstructure capture

- Workflow [51632729986](https://github.com/danil0555/gold-bot/actions/runs/51632729986) SUCCESS; artifact [17785709988](https://github.com/danil0555/gold-bot/actions/runs/51632729986/artifacts/17785709988), digest `sha256:c0f852072e9c340bf867c9bbe28d44c61e409d152db14a7c213035dcaaa7c1cc`.
- Dedicated temporary SQLite DB only; no production bot DB or Cloudflare D1 used.
- Five complete minute-feature rows contained 1,663 unique GOLD trades: per-minute counts 246, 367, 333, 358, 359.
- 567 depth snapshots were incorporated (87, then 120 per minute for the next four minutes); two public derivatives snapshots were recorded.
- All three subscribed channels acknowledged successfully. The kline stream emitted an accepted initial update, but no closed rows reached `minute_candles` in this short capture; trade-derived minute features and depth were captured independently.
- The collector's `buy_quote_usdt` / `sell_quote_usdt` fields are price×quantity estimates. Do not interpret them as verified notional until the GOLD contract-size/quantity convention is independently checked.
- DB SHA-256: `df9841a50b28e3ba50b61bd12e319b8717c756eae280cb5d3afd7f409d117dbf`; summary JSON SHA-256: `8e58c40c3393e4b02d1150135bbd430092e7a6c6d1c6c3d65f7a90008d26a9ab`.

### Existing code and next collection

The existing main.py WebSocket path subscribes only the bot's 15 crypto scan symbols; `NCCOGOLD2USD-USDT` is not in that list, and its in-memory `ws_1m_frames` are not persistent. The separate `scripts/market_data_collector.py` is the appropriate research collector: it persists minute trade-flow aggregates, depth features, optional kline rows and derivatives snapshots to a separate SQLite file. The five-minute run validates this path for GOLD.

A first 2.5-hour GOLD + BTC-control capture has now been triggered: [workflow run 51633817290](https://github.com/danil0555/gold-bot/actions/runs/51633817290), currently in progress at the time of this note. It uses public read-only market data, an isolated temporary research database, and no fee override. Its event-study step uses a fixed 12 bps sensitivity assumption; that is exploratory, not a verified GOLD cost model.

For credible validation, collect at least four independent UTC-day clusters (the existing aggregate workflow requires four qualifying clusters and at least 60 minutes per day). A five-minute sample proves connectivity only; it is not strategy evidence. Do not claim profitability, executable fills, liquidation behavior, or complete trade history from these captures.

No D1 migrations/writes, Worker/Cron/Pages deployment, secret changes, paper-engine activation, production DB mutation, or exchange orders occurred.


## 2026-12-24 — 28-day GOLD LAST/MARK M1 backfill completed

- Workflow [51632851165](https://github.com/danil0555/gold-bot/actions/runs/51632851165) SUCCESS on code commit `c8bfe9d451487884b48647906429d645cd4a9867`.
- Artifact [17787468816](https://github.com/danil0555/gold-bot/actions/runs/51632851165/artifacts/17787468816), archive SHA-256 `64c9ce422468847df93083066becbe02a4e8e5aeba8bfd6bc9ee5c65fe852278`; extracted JSON SHA-256 `c9eaef1ef58a829a48a95c6ff1527da557a14abdfb8960f26aaed3763cb23b1f`; JSON size 29,244,638 bytes.
- Exact UTC range: 2026-11-26 09:16:00 inclusive to 2026-12-24 09:16:00 exclusive.
- 40,320 contiguous M1 bars for LAST_PRICE and 40,320 for MARK_PRICE; zero missing timestamps in either series; 270 public GET requests total (135 per series), 300-bar pages, 1.5s minimum inter-request spacing. Independent validator checked exact timestamp grids and OHLCV envelopes.
- LAST close moved from 3577.26 to 3666.72 (+2.5008% price change over this interval; not strategy PnL). Mean/median/p95 absolute 1m close return: 2.207 / 1.273 / 7.438 bps. Mean/median/p95 1m high-low range: 4.150 / 3.356 / 11.415 bps. These are descriptive historical statistics, not executable edge or net profitability.
- LAST had 3,262 flat candle bodies. MARK had 6,021 flat bodies and 4,738 zero-range candles; 6,021 consecutive-close transitions were unchanged, with the longest unchanged-close run 56 minutes. All MARK volume values were zero and are classified as unavailable, never as liquidity. Do not use MARK volume or stale/flat MARK sequences as trade-flow evidence.
- Matched LAST/MARK close absolute divergence: median 0.0002712%, p95 0.0066688%, maximum 0.0941625%. MARK remains a reference series, not an executable bid/ask fill.
- Research implication: LAST M1 history is now a contiguous 28-day price/volume baseline. MARK requires explicit flat/unchanged quality flags and cannot replace trade prints or depth. The failed REST `historicalTrades.fromId` pagination is not repaired by this candle dataset.
- No D1/production DB writes, Worker/Cron/Pages deployment, secret changes, paper-engine activation, or exchange orders.

### Current independent-day microstructure capture

The first longer independent-day capture [51633817290](https://github.com/danil0555/gold-bot/actions/runs/51633817290) is still in progress at this update. Push defaults resolve to 2.5 hours and symbols `NCCOGOLD2USD-USDT,BTC-USDT`; it captures public trades/depth/klines/derivatives in a temporary research DB. Its event-study report includes a fixed 12 bps sensitivity input, which is an exploratory assumption, not a verified fee/slippage model. Do not draw performance conclusions until the artifact is inspected and at least four independent UTC-day clusters are collected.


## 2026-12-24 — GOLD contract metadata verified from live public API

- Workflow [51634549358](https://github.com/danil0555/gold-bot/actions/runs/51634549358) SUCCESS; artifact [17788665070](https://github.com/danil0555/gold-bot/actions/runs/51634549358/artifacts/17788665070), archive SHA-256 `e8638f74fc53b6d1093f603921355e4754def83ada35179cd1f5b860054aca6e`; extracted JSON SHA-256 `3d779075905f5ac6e6180cd6de2f813219921ba643eaec55f2de6bf13c3dee1c`.
- Live response for exact API symbol `NCCOGOLD2USD-USDT`: contractId `101773`, displayName `GOLD(XAU)-USDT`, asset `NCCOGOLD2USD`, settlement `USDT`, `size=0.0001`, quantity precision 4, price precision 2, min quantity `0.0006`, min notional `2 USDT`, maker base fee `0.02%`, taker base fee `0.05%`, status 1, API open/close true. Snapshot time 2026-12-24 17:28:33Z. This is a point-in-time contract snapshot, not an account-specific fee confirmation or historical fee schedule.
- The earlier public WS sample contains quantities such as 0.0003, 0.0004, 0.0007 — multiples of 0.0001. BingX's contract docs define `tradeMinQuantity` in coin units and describe `size` as contract face value; depth quantities are in the contract's base-asset units. This supports interpreting price×quantity as quote turnover without multiplying by `size` again, but the research collector should still retain raw quantities and validate against REST trade `quoteQty`/book snapshots before making notional aggregates a hard accounting invariant. Source: BingX developer contract API docs (field definitions and quantity units).
- Base taker fee 5 bps per side implies 10 bps round-trip before spread/slippage/funding if that base rate applies. The existing 12 bps event-study input is therefore a scenario, not a verified all-in cost: account-specific fee tier and execution slippage remain unverified.

No API keys, signed/private endpoints, order placement, D1 writes, deployment or production mutation were used.


### Trade quantity / notional cross-check

- Follow-up workflow [51634960203](https://github.com/danil0555/gold-bot/actions/runs/51634960203) SUCCESS; artifact [17787694448](https://github.com/danil0555/gold-bot/actions/runs/51634960203/artifacts/17787694448), archive SHA-256 `04b9d8a96a3be0dd99b2826800b41eb2fe2ba10b8e016f6b82393defcc320d4a`; extracted JSON SHA-256 `db44f5722dfe9266635edb7b4b76209edc9aa38b6b0a3e825ed4e64ce664c96c`.
- Queried current public `quote/trades` and `depth` endpoints. For all five recent trades, `price × qty` matched exchange `quoteQty` to the expected cent rounding; maximum relative difference was 0.0921% on a $1.09 trade. This independently validates the collector's price×qty quote-turnover calculation for observed GOLD trade quantities; do not multiply quantity by `size=0.0001` again.
- The public depth response labels quantities in base-asset units in BingX API docs; top-of-book sample showed 370.3751 bid units and 535.089 ask units at the captured timestamp. These are one-time snapshots, not guaranteed executable depth or sustained liquidity.
- BingX developer docs define `size` as single-contract face value, `tradeMinQuantity` in coin units, and depth quantities in base-asset units. The API's `quoteQty` cross-check resolves the practical calculation for the observed feed. Official docs: https://developers.bingx.com/api-docs/zh-TW?id=swap-v2-quote-contracts&view=docs
