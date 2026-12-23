# GOLD SCALPER — contract-aware paper math checkpoint

Date: 2026-12-23  
Base: `research/telegram-mini-app` at `3e05b94703c93786d07cc52eda1e1ec4ce443068`  
Feature branch: `feature/gold-paper-contract-math-20261223`  
PR: https://github.com/danil0555/gold-bot/pull/282  
Last functional code commit: `8a9d36270ce2fef33dc5597284627909a47991b0` (later commits only refresh this checkpoint document).

## Release verification preceding this work

- Manual release workflow #51299400649 completed successfully.
- Worker deploy job #158470305966 succeeded. Cloudflare Worker version: `0c971305-60cf-4a2a-bb7d-982430dfd07f`.
- Its live gate confirmed active BingX contract `NCCOGOLD2USD-USDT` and 60 returned 1m candles.
- Pages publish job #158470796713 succeeded.
- This proves the configured symbol and candle route were accepted at release time; it does not prove executable size/fee metadata is complete, the quote route is currently open/fresh, or that a strategy has predictive edge.

## Implemented in this increment

- `miniapp/gold/paper-contract.js` validates exact contract metadata and fails closed if contract size, quantity/price precision, taker fee, minimum quantity or minimum notional is missing/invalid.
- Computes a quantity rounded down to exchange quantity precision from explicit notional, price and contract multiplier.
- Reports resulting notional, estimated initial margin for an explicitly supplied leverage and one-way taker fee.
- Computes funding only from explicitly supplied settlement events that occur strictly after entry and at/before exit. Positive rates charge LONG and credit SHORT; no funding schedule or rate is inferred.
- `paper-contract.test.mjs` covers metadata rejection, sizing, minimums, margin, fee arithmetic and explicit funding events.
- Mini App validation workflow includes the new test.
- Corrected the visible GOLD horizon from 5–15 to 5–10 minutes (candidate horizons 5/7/10) to match the user's explicit maximum duration.

## Safety and integration boundary

- No exchange order/API calls, credentials, Worker changes, production runtime/DB/schema, Strategy A/B, FadeHost or real-trading settings changed.
- This module is not wired into the published UI and does not create virtual trades.
- Existing five-minute directional forecasts are experimental local shadow forecasts, not validated entry signals. They must not be automatically converted into fills.
- Existing paper ledger/execution modules still require a separately audited bridge: explicit entry zone/expiry, current executable Bid/Ask, quote freshness/spread gates, contract sizing, fee/slippage assumptions, funding events and single-active-trade invariant.
- Do not enable the paper ledger with invented fees, contract multiplier, funding or slippage. Do not equate estimated margin with liquidation modeling.
- Current UI static Pages allowlist does not include paper modules; this branch is a draft PR only and is not published.

## Additional exchange-specification review

- Official BingX contract metadata documentation describes `size` as contract face value, `tradeMinQuantity` as a quantity in coin units, and exposes quantity/price precision and maker/taker fee rates: https://developers.bingx.com/api-docs/zh-TW?id=swap-v2-quote-contracts&view=docs
- BingX API FAQ explicitly warns that `quantity` and `quoteOrderQty` units can differ by endpoint and must be checked against the exact order endpoint: https://bingx.com/en/support/articles/18616973128975
- Therefore, the new sizing helper is still isolated and is not approved for UI/ledger integration. Before using it for GOLD, verify the exact `POST Place order` quantity semantics for this commodity contract and reconcile `size`, `tradeMinQuantity`, `tradeMinUSDT`, and the order endpoint's accepted units. The synthetic unit tests validate arithmetic only; they do not prove the exchange-specific mapping.

## CI

- Push and pull-request validation runs were queued/in progress at checkpoint:
  - #51300646779 (push, current head)
  - #51300683220 (pull_request, current head)
  - #51300683340 (read-only API validation, pull_request)
- Earlier intermediate push runs were triggered by the initial file commits; do not use them as final validation.
- The contract arithmetic test passed in a local Node.js run. Latest full browser validation on the code head was still running at checkpoint: push #51300848704 and PR #51300858533; read-only API validation #51300858503 was queued. Check these exact-head results and review the diff before considering merge.
