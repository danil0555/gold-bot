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
