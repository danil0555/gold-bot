# Research follow-up — data quality and workflow security

Updated: 2026-12-21

This is a research-only follow-up based on inspected GitHub Actions artifacts. It does not change the production bot, strategy, risk, database, or deployment.

## Verified bookTicker pilot

- Workflow run: [50695963071](https://github.com/danil0555/gold-bot/actions/runs/50695963071), completed successfully on `49f7074d1aad53f838c15e6f331ec2ace6b03e45`.
- Artifact: `bingx-book-ticker-pilot-4h`, artifact ID `17405162185`; downloaded and opened SQLite read-only.
- 4-hour sample: 37,106 bookTicker rows (BTC 14,392; ETH 14,393; SOL 8,321).
- Minute aggregates: 720 rows, 240 per symbol; 195,004 trade events aggregated; 172,325 depth samples.
- Derivatives: 240 snapshots, 80 per symbol; OI, funding and mark price fields populated for all 240.
- No crossed/locked/invalid price or quantity rows in the saved bookTicker sample.
- Feed latency p50 was about 120 ms for each symbol; p95 was 247 ms BTC, 247 ms ETH and 264 ms SOL. SOL had lower quote/depth sample density than BTC/ETH (8,321 quote rows and 28,779 depth samples vs about 14,400 and 71,700 respectively).
- The `minute_candles` table contained only one row (SOL). The collector's kline path therefore has not demonstrated usable four-hour candle coverage. Do not silently fill this gap or treat the pilot as complete OHLCV history.
- This is public market-data capture, not signal outcome data, order execution, or actual fills.

## Verified nightly execution-data archive

- Nightly workflow run: [50706774548](https://github.com/danil0555/gold-bot/actions/runs/50706774548), success.
- Daily artifact contains 14 symbols, each with 1,440/1,440 contract-price and mark-price 1m bars (100% coverage for the requested UTC day); 3 settled funding records per symbol.
- Cumulative artifact ID `17398404126`: 41,636 contract-price bars, 41,636 mark-price bars, and 98 funding records across 14 symbols.
- Current cumulative data span is approximately 2.06 days, despite the archive's 90-day retention setting. Retention is a cap, not evidence that 90 days have been collected.
- Merge had 8,358 overlapping rows and zero changed overlap values; no missing minute bars were reported in the currently available span.
- OHLC and funding are not fill data; execution costs and slippage remain unobserved.

## Verified workflow security findings

- Security workflow run: [50707120275](https://github.com/danil0555/gold-bot/actions/runs/50707120275), failed in zizmor; actionlint step completed successfully.
- Zizmor reports multiple unpinned action references across repository workflows, credential persistence warnings, broad/default permissions, and missing concurrency limits. Findings are not evidence of exploitation, but they prevent a clean security gate.
- Next: inventory findings by workflow and severity; verify each action SHA against the upstream release/tag; reduce permissions and disable checkout credential persistence where compatible; add concurrency only where it cannot cancel required collectors/deployments. Do not suppress findings with a blanket allowlist.

## Verified markout evaluator correction

- PR [#230](https://github.com/danil0555/gold-bot/pull/230) is still draft/open and targets `research/book-ticker-capture-primitives`.
- Updated head: `ebebb2f0db4d8fe0346fccee249d494fe348756b`.
- Exact-head CI run [50780670541](https://github.com/danil0555/gold-bot/actions/runs/50780670541) succeeded: 251 deterministic tests and 5 EVAA tests; safe runtime defaults remained intact.
- Evaluator now bounds delayed exit quotes with `max_exit_delay_ms=2000`; an exit arriving too far after the target horizon is unresolved rather than scored as if timely.

## Next research tasks

1. Instrument the WebSocket collector with per-channel message counts, payload-shape counters, reconnect epochs, malformed/rejected counts, and per-symbol first/last timestamps. Diagnose why the kline table received only one row.
2. Validate kline payload semantics from captured samples before adding a bounded REST fallback; obey BingX rate limits and do not synthesize candles.
3. Quantify SOL quote/depth coverage by minute and decide whether symbol-specific minimum-coverage thresholds are needed before markout evaluation.
4. Continue the rolling execution archive until it has a genuinely measured 90-day span; report actual coverage each day.
5. Produce a separate security-hardening draft PR only after verifying immutable upstream action SHAs and workflow-specific least-privilege permissions.
6. Keep all markouts labeled hypothetical; do not infer real fills or profitability from quote data.

## Guardrails

No production `main.py`, main branch, DB/schema, FadeHost deployment, strategy/risk settings, or real orders are changed. No draft PR is merged by this research task.
