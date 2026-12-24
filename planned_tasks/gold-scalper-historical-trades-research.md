# GOLD SCALPER — historical trades research task

Updated: 2026-12-24
Repository: danil0555/gold-bot
Branch: feature/gold-scalper-m1-backfill
PR: https://github.com/danil0555/gold-bot/pull/337

## Objective
Determine whether BingX public historical trade prints can provide defensible trade-level execution evidence for isolated GOLD SCALPER replay research. This is evidence acquisition, not a production feature or permission to simulate fills.

## Documented endpoint
- `GET /openApi/swap/v1/market/historicalTrades`.
- Public/no API key or signature; requires `symbol` and current millisecond `timestamp`.
- Optional `fromId`, `recvWindow`, and `limit`; documented limit default 500, maximum 1000.
- Response fields: `id`, `price`, `qty`, `quoteQty`, `time`, `isBuyerMaker`.
- Documented rate limit: 1 request/second.
- Official reference does not specify retention/lookback, cursor direction, ID continuity, or exact paging guarantees.

## Required validation before implementation
1. Publicly probe only the exact candidate symbol `NCCOGOLD2USD-USDT` with no credentials and a small bounded request.
2. Verify API acceptance, response shape, timestamp units, ordering, ID behavior, and whether `fromId` can page backwards/forwards without overlap or gaps.
3. Record the oldest returned trade timestamp and actual coverage. Empty data is unknown/unavailable, not zero trades.
4. Test page boundaries and duplicate/overlap behavior. Fail closed if cursor semantics or coverage cannot be established.
5. Enforce >=1s between request starts; no parallel calls, no blind retries, stop on any API/rate-limit error.
6. If validated, design a separate manual-only artifact collector with exclusive output and immutable hashes. No D1 writer or Worker import.

## Interpretation constraints
- Trade prints are not executable fills and do not alone establish spread, queue position, or slippage.
- Pair with contemporaneous Bid/Ask or order-book evidence before any execution-cost calibration.
- Do not use Recent Trades as a substitute for history; the official API reference notes observed production behavior where requested limits were not reliably enforced.
- Do not update strategy thresholds or claim profitability from a single short sample.
- No changes to Mini App UI, Worker/Cron, D1, Pages, main/FadeHost, credentials, paper engine, or live trading without separate approval.

## Current status
Research only. Endpoint is documented, but no GOLD probe has been run and complete historical coverage is unverified. Next action is a bounded public read-only probe after exact contract-symbol mapping is rechecked. See `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md`, section “Public historical-trades endpoint”.
