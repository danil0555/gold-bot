# 2026-12-04 — Validator merge, partial-ledger importer and continuity refresh

## Verified state
- Production main is now `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` after docs-only PR #136 merged. Production main.py blob remains `f7146677f4f59ef624c396e13453cca9236af3a3`; no deployment or runtime changes.
- PR #135 merged research-only at `b223fe0e15e3614325b38ce96d3aa2f388443b30`. Exact-head CI #47208082707 passed on `7cc4685ef07e83ae943106982216319d1d043f2a`: 141 deterministic tests + 5 EVAA tests; optional BingX/live research stages skipped.
- PR #136 documentation-only merged into main at `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` after exact-head PR CI #47208808743 passed.
- Original importer PR #137 was closed unmerged because its branch diverged one commit behind the research base after PR #135 merged, causing mergeability conflict in the shared workflow file.
- Recreated importer on a fresh branch based directly on current research base; PR #138: https://github.com/danil0555/gold-bot/pull/138. It adds a read-only merger for scan-log and signal-markout JSONL artifacts. It preserves streams separately, stores source hashes/record keys, requires stable source keys, and refuses to overwrite output. No scan-to-signal join is inferred.
- PR #138 exact-head push CI #47209697798 passed on `6896dcee6e2e268df513803a1512ed3d2cc54e22`: 148 deterministic tests + 5 EVAA helper tests. PR-triggered exact-head run #47209894566 is still running; compile/import, safe defaults, deterministic tests, EVAA tests and public BingX spot-perpetual smoke have passed; 180-day spot-perpetual historical backtest is in progress.
- Documentation follow-up PR is updating canonical context/index/roadmap to the latest main SHA and PR #138 status.

## 180-day spot-perpetual backtest caveat
- Coverage was 99.93%; only 13 closed trades were recorded across 8 symbols (ADA 10, LINK 2, LTC 1; BTC/ETH/SOL/XRP/DOGE zero). All 13 net trades were positive, but the sample is too small to infer an edge; profit factor is undefined because no losses occurred.
- Assumptions: 1h basis entry 0.45%, target 0.05%, 72h max hold, $1,000 notional, spot taker fee 0.10%, swap taker fee 0.05%, synthetic slippage 0.02% per fill; historical order book unavailable. This is separate basis-arbitrage research, not core futures-scalping Strategy B.

## Research interpretation and boundaries
- The merger is a convenience bundle of two partial evidence streams, not a complete immutable decision ledger. Scan logs may be truncated and lack feature snapshots; signal markouts cover persisted signals only and are hypothetical, not confirmed fills.
- The offline validator validates supplied JSONL structure; it does not collect production events, prove source authenticity, model execution or establish strategy edge.
- Strategy B remains frozen; C/D/E/add-ons disabled. Real order placement remains disabled. No strategy promotion or production instrumentation was performed.

## Next steps
1. Wait for exact-head PR CI #47209894566 to complete; inspect the 180-day backtest stage and its limits.
2. Review and merge PR #138 only if exact-head CI succeeds and the PR remains mergeable.
3. Refresh canonical context after PR #138 merge and verify the resulting research base; current docs follow-up PR #139 is open against main and requires exact-head CI.
4. Continue multi-day microstructure captures only when manually dispatched by the user; capture #46935600634 still covers one UTC date, and three more qualifying UTC dates are needed.
5. Keep production instrumentation, schema/DB changes, risk settings and deployment behind separate explicit approval.
