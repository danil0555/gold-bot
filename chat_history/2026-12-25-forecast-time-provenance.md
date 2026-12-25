# 2026-12-25 — GOLD forecast timestamp provenance audit

## Work completed

- Read current `chat_history/INDEX.md`, the latest replay-readiness audit, GOLD collector plan and current research branch/PR/Actions state.
- Inspected the latest SELECT-only D1 export artifact from run #51734605723, artifact 17828356830.
- Downloaded and parsed the ZIP; SHA-256: `3d6ccf26c10750c78a1f0767d95d850209775c124711e9372d73080b0d09333f`.
- Audited 1,710 M1, 372 M5, 1,293 quote, 92 forecast, 2,422 collection-run and one latest contract-spec row.
- Confirmed all 92 forecast rows resolve to their exact referenced M1, M5 and quote rows. However, all 92 source quote exchange timestamps are 46.505–47.705 seconds later than stored `created_at` (median 47.305s). The forecast's directional features use closed candles, but the persisted creation time incorrectly labels the candle boundary as the evaluation time even though the Bid/Ask eligibility quote arrives later.
- Implemented an isolated correction in PR #340: `created_at=now`, stable ID remains slot-keyed, `decisionBoundaryAt=slot` is retained in payload, and expiry starts at actual evaluation time. Added regression assertions in both forecast-only and paper-cycle tests.
- First collector run on pre-test-fix SHA #51737420545 failed because the older paper-cycle test still expected `createdAt === slot`. Updated that expectation and added explicit boundary/expiry assertions.
- Latest exact-head collector validation #51737502127 passed; read-only API #51737502044 passed; static build #51737502147 passed with publish skipped. Browser validation #51737502122 was still in progress at checkpoint; no merge until it finishes green.

## Fresh data-quality results

- Post-deployment M1: 472 continuous rows, no missing minute slots (2026-12-24 21:56Z–2026-12-25 05:47Z).
- Post-deployment M5: 94 continuous rows, no missing five-minute slots (2026-12-24 21:55Z–2026-12-25 05:40Z).
- Post-deployment quotes: 457 snapshots, 15 gaps >90 seconds, maximum 120.402 seconds.
- Last 100 collection runs: 100/100 success. Last 500: 484 success, 16 `bingx_code_100410` errors.
- Full retained history still contains one 709-minute M1 gap and 123 missing M5 slots. Do not pool across this gap as a continuous sample.
- Capture-lineage datasets and historical contract-spec history remain unavailable in the export. Latest contract metadata is one snapshot only; no historical as-of replay is justified.

## Exact references

- Research base at start: `b7d57ce8b623901a40560ef048505d20b32b3342`.
- PR #340: https://github.com/danil0555/gold-bot/pull/340
- Current PR head: `0fa89fb8c6d8499bf7ab4aab8728865bf4fe1925`.
- Collector validation: https://github.com/danil0555/gold-bot/actions/runs/51737502127
- Mini App API validation: https://github.com/danil0555/gold-bot/actions/runs/51737502044
- Browser validation: https://github.com/danil0555/gold-bot/actions/runs/51737502122
- Static build: https://github.com/danil0555/gold-bot/actions/runs/51737502147
- Export run: https://github.com/danil0555/gold-bot/actions/runs/51734605723

## Next

1. Diagnose the failed Cloudflare Workers Builds check; do not merge or deploy while it is red.
2. Keep PR #340 Draft/open until the build failure is understood and any deployment side effect is explicitly authorized.
3. After separately approved deployment, verify new timestamps with a fresh SELECT-only export.
4. Keep multi-day execution replay blocked until capture provenance, historical contract specs, and stronger executable quote/fill evidence exist.

No production bot, Strategy A/B, FadeHost, D1 schema/data, Worker deployment, Pages publication, paper-engine activation, secrets or real exchange orders were changed.
