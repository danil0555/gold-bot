# GOLD SCALPER paper-ledger margin and insolvency policy

Status: **RESEARCH DECISION REQUIRED — no runtime or schema change authorized by this document**

## Why the current ledger blocks an adverse close

The current account schema requires `paper_accounts.balance_usdt >= 0`. The close transaction first marks a trade CLOSED, then applies `balance_usdt = balance_usdt + net_pnl_usdt` and clears the active-trade pointer in the same D1 batch. If the realized loss would make the balance negative, SQLite/D1 rejects the account update and the batch rolls back. The trade therefore remains OPEN and continues to occupy the single active slot. This is transactionally safe, but it is not a complete risk model.

The current `position_notional_usdt = 10` is an exposure cap. It is not, by itself, a documented margin allocation or a guaranteed maximum-loss amount. The current schema and close accounting do not store leverage, initial margin, maintenance-margin tier, mark-price liquidation trigger, liquidation fee, or liquidation event.

## Exchange mechanics that matter

BingX documentation describes initial margin as position value divided by leverage and maintenance margin as a notional-based amount that depends on the applicable tier. Its forced-liquidation documentation describes liquidation when remaining position collateral is no longer sufficient for maintenance margin plus closing fees; it also distinguishes mark-price / risk calculations from a simple last-traded-price stop. See:

- [BingX — Perpetual Futures Margin Trading Terms](https://bingx.com/en/support/articles/360045900114-perpetualfuturesbingxmargintradingterms)
- [BingX — Forced Liquidation Rules](https://bingx.com/en/support/articles/16934295548441)
- [BingX — Leverage & Margin](https://bingx.com/en/support/articles/11263342608015)

These general descriptions do not establish the current maintenance-margin tier, maintenance amount, leverage limit, mark-price feed, or liquidation fee for the exact `NCCOGOLD2USD-USDT` contract. Those values must be obtained from current contract-specific public exchange data / trade rules and timestamped. Do not copy a generic BTC/ETH tier into the GOLD contract.

## Options considered

### A. Keep the current non-negative balance constraint and reject any close that would go below zero

- Preserves the database invariant and atomicity.
- Incorrect operational outcome: a real loss cannot be recorded, so the trade remains OPEN indefinitely.
- Not acceptable as the final ledger policy.

### B. Allow a negative account balance

- Allows every realized result to be recorded and makes close accounting straightforward.
- Does not model isolated-margin liquidation, bankruptcy price, insurance-fund handling, or exchange loss limits.
- A negative paper balance could misrepresent what a fully collateralized isolated-margin simulation is supposed to mean.
- Not recommended without explicitly choosing an uncollateralized accounting model.

### C. Model isolated margin and liquidation (recommended research direction)

- Define a fixed leverage / initial-margin rule explicitly; do not infer leverage from the 10 USDT notional.
- Reserve initial margin and opening fees at fill. Track available balance, reserved margin, unrealized PnL, and realized balance separately.
- Persist the contract-specific maintenance-margin tier/rate and maintenance amount, plus the applicable closing/liquidation fee rate, all with source and collection timestamp.
- Evaluate liquidation using the exchange's documented risk/mark-price mechanics, not only M1 last-price OHLC. If a valid mark-price history is unavailable, classify the liquidation result as unresolved rather than inventing a trigger.
- Add an idempotent `LIQUIDATED` lifecycle event and a deterministic liquidation settlement rule (bankruptcy price / residual margin treatment) that has been independently reviewed.
- Release remaining reserved margin and apply realized PnL / fees exactly once in one atomic transaction.
- If contract-specific margin data or mark-price evidence is missing/stale, fail closed: do not open a virtual position.

This is the best direction if the goal is to simulate BingX USDT-M behavior rather than a generic unleveraged CFD-like ledger. It is not yet implementation-ready because the exact GOLD contract's tier and required market-data evidence have not been verified.

## Required decisions / evidence before migration 0004

1. Confirm the exact contract category and contract-specific margin schedule for `NCCOGOLD2USD-USDT`.
2. Select the simulated leverage and initial margin rule. The previous project target of 10 USDT notional remains an exposure cap, not an implicit leverage setting.
3. Identify an authoritative public mark-price source and collection cadence, with gap/staleness policy.
4. Confirm maintenance-margin rate, maintenance amount, closing fee, liquidation fee, and bankruptcy-price semantics for this contract.
5. Define whether liquidation consumes only reserved position margin and how residual/insurance-fund shortfall is represented in a paper-only ledger.
6. Specify schema fields, event types, idempotency keys, account invariants and replay semantics.
7. Add tests for long and short liquidation, gap-through, stale mark price, fee rounding, concurrent close/liquidation, replay, and atomic rollback before any D1 migration.

## Safe interim behavior

- Keep remote D1 migration 0003 unapplied and do not create migration 0004.
- Keep collector Worker deployment and Cron cycle disabled.
- Keep real exchange orders disabled.
- Preserve the current atomic close rollback as a safety stop; surface it as an operational blocker, not as a successful close.
- Do not clamp PnL to zero, silently cap losses at notional, or mutate the account balance to force a close.
- Continue offline replay and data-quality work; reports must disclose sampled Bid/Ask proxy fills and provisional one-tick-per-side slippage.

## Acceptance criteria

The margin model is ready for implementation only when the exact contract inputs and source timestamps are available, the leverage/margin rule is explicit, all lifecycle transitions are idempotent and batch-atomic, and adverse LONG/SHORT paths settle without violating the selected account invariant. Passing unit tests alone does not authorize remote migration or deployment.

## Verified public market-data path for future liquidation research

The BingX public Swap Market API reference documents two usable mark-price sources:

- Current mark price: `GET /openApi/swap/v2/quote/premiumIndex`, which returns `markPrice`, `indexPrice`, and `updateTime`.
- Historical mark-price candles: `GET /openApi/swap/v1/market/markPriceKlines`, with 1-minute intervals documented and OHLC mark-price fields (`open`, `high`, `low`, `close`) plus `openTime` / `closeTime`.

The existing collector does not call either endpoint and does not persist mark-price candles. It currently stores last-price M1/M5 OHLCV and sampled Bid/Ask book-ticker snapshots only. Therefore it cannot presently reproduce the exchange's mark-price liquidation trigger. The public API reference also documents `maxLongLeverage` and `maxShortLeverage` in contract metadata, but the listed contract-info and trading-rules fields do not provide the maintenance-margin tier/rate and maintenance amount needed for the liquidation calculation.

API reference reviewed 2026-12-24: [BingX-API official swap-market API reference](https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md) (sections 1, 4, 11, 13). The reference describes public market endpoints without API-key authentication; trading rules require a current millisecond timestamp but no signature. Do not treat current mark-price snapshots as a historical series.

Implication: a future offline data-collection design can add 1m mark-price OHLC alongside last-price M1 candles, but that still yields candle-level trigger evidence, not the exact intraminute sequence of mark and last prices. The replay must report that limitation and conservatively classify ambiguous/gapped cases. Contract-specific maintenance-margin inputs remain a separate unresolved source requirement.

## Additional finding: maintenance-margin ratio endpoint is private

The current BingX API reference / endpoint catalogue lists `GET /openApi/swap/v1/maintMarginRatio` as a **private** swap endpoint (CCXT maps it to `swapV1PrivateGetMaintMarginRatio`). It is not part of the public, unauthenticated market-data API. Public contract metadata and public trading-rules data therefore do not, on the evidence reviewed, supply the maintenance-margin tier/rate needed to calculate liquidation.

This changes the implementation boundary:
- Do not add a private endpoint call to the read-only public collector.
- Do not ask the user to paste API secrets or add exchange credentials to the collector.
- Do not infer maintenance margin from `maxLongLeverage`, order limits, or generic BTC/ETH examples.
- A paper model may proceed only if BingX publishes an authoritative public contract-specific margin schedule, or the project explicitly chooses a clearly labelled approximation with disclosed assumptions and no claim of exchange-equivalent liquidation.
- For a conservative exact-exchange model, remain blocked pending an approved and secure source for contract-specific MMR / maintenance amount. User private account data is not required for the current research and must not be collected.

Additional reference: [CCXT BingX implicit API endpoint catalogue](https://docs.ccxt.com/docs/exchanges/bingx/implicit-api), which identifies `swapV1PrivateGetMaintMarginRatio` as private. BingX's official public API index lists market-data endpoints separately: [BingX API docs](https://developers.bingx.com/).

## Newly announced liquidation analytics API is not an exact liquidation engine

BingX announced public-facing liquidation analytics endpoints in late 2026:
- `/openApi/swap/v2/quote/liquidationMap`
- `/openApi/swap/v2/quote/liquidationHeatmap`
- `/openApi/swap/v2/quote/liquidationStats`
- `/openApi/swap/v2/quote/marketOpenInterest`
- `/openApi/swap/v2/quote/topTraderLongShortRatio`

The official announcement says these endpoints require signature verification and return only the latest snapshot; historical queries are not supported. The associated liquidation map/heatmap are estimated potential liquidation volumes based on positions and leverage, not confirmed individual liquidation prices or a deterministic maintenance-margin schedule. These feeds therefore cannot substitute for the private `maintMarginRatio` endpoint or provide a historical mark-price liquidation trigger for replay.

Do not add these signed endpoints to the unauthenticated read-only collector. Do not treat liquidation map bands as the user's simulated position liquidation price. If a separate signed integration is ever considered, it needs a separate explicit security/product decision and must remain analytics-only unless the data contract proves otherwise.

Sources: [BingX announcement — Liquidation Map and Trading Data API](https://bingxservice.zendesk.com/hc/en-001/articles/18417651640079-BingX-Launches-Liquidation-Map-and-Trading-Data-with-Full-Support-on-App-Web-and-API); [BingX guide and limitations](https://bingx.com/en/learn/article/what-is-bingx-liquidation-map-and-trading-data-how-to-use).

## Contract-specific BingX notice located for GOLD

BingX published a notice specifically for `NCCOGOLD2USDUSDT` titled “Update the Maintenance Margin Rate Rules” dated 2026-01-13. It confirms:
- the GOLD contract has its own maintenance-margin rate rules and these can be adjusted over time;
- existing positions retain their prior rate while the latest rate applies to new positions;
- maintenance margin for USDⓢ-M is calculated as `position notional × maintenance-margin rate − maintenance amount`;
- liquidation is triggered when remaining margin is less than or equal to maintenance margin plus closing trading fees.

The notice does **not** expose the actual tier table or numeric maintenance amounts in its text; its link opens a generic/old BTC-USDT maintenance information page, not a verifiable current GOLD tier table. Since the notice is dated January 2026 and BingX can change rules, it is not sufficient to hardcode a current rate or maintenance amount for a December 2026 replay.

This narrows the blocker: contract-specific maintenance rules definitely exist and were changed for this exact GOLD contract, but the current numeric tier schedule still needs an authoritative, timestamped source. Do not treat the article's existence or the generic BTC example as the missing values.

Source: [BingX official GOLD maintenance-margin update notice, 2026-01-13](https://bingxservice.zendesk.com/hc/fa/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13).
