# GOLD SCALPER development log — 2026-12-23

## Scope and guardrails
Work is restricted to feature/gold-scalper-module, miniapp/gold-collector/**, and isolated GOLD research files. No changes to the main bot, main.py, FadeHost runtime, production database, Strategy A/B, live risk, private BingX account API, real orders, leverage, secrets or Pages publication.

## Verified market-data integrity
- User ran M1 continuity SQL: no rows returned.
- User ran M5 continuity SQL: no rows returned.
- User ran duplicate candle-key SQL: no rows returned.
- User compared complete M5 candles to their five constituent M1 candles: 7 complete windows, 0 mismatches.
- Latest quote-gap analysis found three ~120-second intervals. Each interval contained two Worker runs and one recorded bingx_code_100410. This indicates API errors during scheduled collection, not absence of Cron invocations. Sparse one-minute book snapshots cannot reconstruct intraminute fills or stop/target path.

## Code changes in this checkpoint
- Added miniapp/gold-collector/migrations/0003_paper_ledger.sql.
  - Seeds one paper account at 100 USDT, fixed notional 10 USDT.
  - Adds forecast, trade and event tables with constraints and indexes.
  - Adds a partial unique index that enforces at most one globally active virtual trade (PENDING_ENTRY or OPEN).
  - Adds a unique event key for idempotent writes.
- Added miniapp/gold-collector/test-paper-schema.py.
  - Applies migrations 0001–0003 in an in-memory SQLite database.
  - Verifies account defaults, active-trade uniqueness, event-key idempotency and SQLite integrity.
- Added miniapp/gold-collector/src/paper-store.js with D1 batch-based forecast creation, fill, NOT_FILLED, close and snapshot methods. Execution sides and quantity are derived by the server; insufficient balance is rejected; duplicate closes cannot apply P&L twice.
- Extended migration 0003 with contract_specs and immutable contract-rule snapshots on each paper trade. The collector parses and persists public BingX contract size, quantity/price precision, minimum quantity/notional and maker/taker fee rates when complete. It continues market-data collection if optional contract metadata is incomplete; the repository blocks paper trade creation without required sizing and taker-fee specs.
- Paper fill quantity is calculated server-side from 10 USDT notional, contract size and quantity precision, rounded down, and checked against the trade's immutable min quantity/notional snapshot. The fill stores a separate default 15-minute timeout from actual fill time.
- Added atomic expiry for pending entry windows. It marks the pending trade NOT_FILLED, clears the active-trade pointer and records an idempotent event without changing balance. Added Promise.all regression coverage to verify only one competing forecast creates a pending trade.
- Added miniapp/gold-collector/test-paper-store.mjs, an integration suite using Node 22 node:sqlite to test real SQLite transaction behavior for the D1 repository.
- Updated validation workflow and manual deploy preflight to syntax-check the repository and run both schema and repository tests.
- Added implementation plan at planned_tasks/gold-scalper-autonomous-plan.md.

## Safety / deployment
- Added a collector guard that checks whether contract_specs exists before writing the optional metadata row. This protects the already-running public candle/quote collector until the remote D1 migration is explicitly applied.
- No remote D1 migration was applied.
- The protected deployment workflow was skipped by its approval gate; no deliberate manual deployment was triggered. Cloudflare Builds may still auto-build the configured branch, but the new repository module is not imported by the live collector yet.
- No Pages publication or production changes.
- The new migration will be applied only by the separately approval-gated D1 migration workflow, not by the code commit itself.

## CI evidence
- Run #79: https://github.com/danil0555/gold-bot/actions/runs/51353677211 — success; repository integration tests and schema checks passed.
- Run #80: https://github.com/danil0555/gold-bot/actions/runs/51353695623 — success at SHA eaec8912cf43e0f7ae48d643b1202c947342676b.
- Run #82: https://github.com/danil0555/gold-bot/actions/runs/51353955036 — success at SHA 1f9bfedb6ae60413c0d8db1156bed84ae2ccb06a; added SHORT Bid/Ask integration coverage.
- Run #86: https://github.com/danil0555/gold-bot/actions/runs/51354287237 — success at SHA 79d7c7599eeee39553e788e3362cd2dd45432ece; contract metadata parser and schema tests passed.
- Run #94: https://github.com/danil0555/gold-bot/actions/runs/51354674087 — success at SHA 870f6b3024b3284b237a8bb09b0e0ef3fe87ed03; full schema and D1 repository tests passed after adding contract snapshots, quantity rounding and separate trade timeout.
- Run #97: https://github.com/danil0555/gold-bot/actions/runs/51354842385 — success at SHA 5aecd2b53cdc0202591a119112c2a22922a3775a; pending-entry expiry and concurrent forecast test passed.
- Run #99: https://github.com/danil0555/gold-bot/actions/runs/51354987050 — success at SHA 4a0fe4ed66862d24489db9f6b995ce39b283dac0; minimum-quantity rejection against immutable trade contract snapshot passed.
- Run #98: failed only in a newly added min-quantity test because the fixture changed the live contract_specs row after the trade had already snapshotted its rules. The fixture was corrected to mutate the trade snapshot itself; run #99 was queued at the checkpoint.
- Run #80's deploy workflow was skipped by the explicit manual-approval gate.

## Next
Snapshot contract specs into each virtual trade and derive rounded quantity from contract size/precision. Then implement the scheduled five-minute shadow engine and read-only state/history API. The new D1 migration remains unapplied remotely.


## Follow-up checkpoint — 2026-12-23 17:25 local
- Re-read the current feature-branch plan, session log, collector, D1 repository and PR history before continuing. PR #279 is merged into research/telegram-mini-app, not production main. The active feature branch remains feature/gold-scalper-module.
- Latest verified branch commit before this log update: a1e6ece2032981f6661938565e526018074aa039 (documentation-only). Latest earlier exact-head collector validation run 51355197022 passed on d99b2310082fc4e14ada12e930100715ddd03fa5; Mini App prototype run 51355197349 passed on the same SHA.
- Corrected an implementation mismatch against the user's agreed short holding horizon: src/paper-store.js previously defaulted to 15 minutes and allowed a maximum of 60 minutes. It now defaults to 10 minutes and clamps caller-supplied maxHoldingMs to 10 minutes (commit 0aee00e8cf1746e96ca9c845e6f8bbfd8599b2cc). The regression test now expects timeout_at = filledAt + 600000 (commit 5ba2c6798b4f017ffbab54eebff6369d76ce4162).
- Exact-head collector validation for 5ba2c67 was queued at the time of this log; collector and Mini App workflows for parent commit 0aee00e were still running. No pass is claimed yet.
- Important deployment distinction: workflow runs named "Deploy GOLD shadow collector (manual approval only)" ended skipped, as intended by their safety gate. No migration 0003 was applied remotely and no deliberate deployment or Pages publication was performed.
- Next: verify CI for 5ba2c67; then implement the scheduled server-side engine. Keep its forecast logic separate and historically testable; enforce stale-data rejection, Ask/Bid execution sides, contract-derived sizing/fees, SL-first ambiguity handling, and a hard 10-minute timeout. Public endpoints must remain read-only.

- CI follow-up: run 51355626955 failed at the paper-store regression assertion because the test still expected 901100 (15 minutes), while the corrected code returned 601100 (10 minutes). Updated test commit 5ba2c6798b4f017ffbab54eebff6369d76ce4162; exact-head collector validation run 51355640015 then passed. This is a fixed test expectation, not a remaining code failure.
- Mini App prototype validation run 51355627070 was still in progress at the time of this note; its result must be checked separately.
- Documentation refresh commits: plan 262b8e0df388c734f0ccdebc699cf8ef93590298, session log 5032d4b3a8c3b4e848b92177cb845a6c7656a030, index cfb47fd1a2605d35d64c7d1eb3af8197c698c5d4. These docs commits do not change runtime code.
