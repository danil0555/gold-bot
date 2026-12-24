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
