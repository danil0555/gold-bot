# 2026-12-03 — PR #132 merge and decision-ledger design

## Continuity checkpoint
- Re-read the canonical restore protocol, latest context supplement, session index, roadmap and current source adapters.
- PR #132 passed exact-head syntax check #46986695512 on `36c59e200f0435b1a77ebfe78fb8598f103bd95d`, then merged documentation-only into `main` at `2f73d56a750ced6cf744b6db7f9871a4528b353c`.
- Updated the canonical restore protocol so every distinct bot-work chat refreshes `BOT_CONTEXT_LATEST.md`; substantial milestones also receive a dated summary and index entry. Short continuation exchanges should not create duplicate summaries.

## Production persistence audit
- Current production `main.py` blob: `f7146677f4f59ef624c396e13453cca9236af3a3`.
- `scan_market()` writes only compact `B_REJECT`, `B_ACCEPT`, `B_NOT_SAVED` and operational log records. The rejection record lacks the decision-time feature vector and the accepted record carries only side, quality and net RR.
- `save_signal()` persists accepted, non-cancelled signals but returns without persistence for duplicate setup keys or cooldown suppression.
- Existing read-only scan-log journal is explicitly partial; existing signal markout adapter covers persisted signals only and uses hypothetical reference entries. Neither can reconstruct every decision or prove fills.
- Conclusion: no complete immutable decision ledger or verified self-learning loop currently exists. Do not infer missing features from later market data.

## Research-only design work
- Opened PR #133: https://github.com/danil0555/gold-bot/pull/133
- Branch `research/decision-ledger-contract`; head `ba495361a96a0ff917722f49b302329b0e7d5f89`; base `research/market-walkforward-regimes` at `126301e92eabbd3db4591b0c4b692b1ac854562e`.
- Adds only `research/decision-ledger/README.md`: immutable event contract, scan/decision IDs, point-in-time feature/candle provenance, accepted/rejected/skipped/error/cancelled states, atomicity trade-offs, no-lookahead labels, integrity/coverage gates and staged implementation.
- Exact-head workflow #46989948525 was in progress at checkpoint time. It must complete on the exact head before merge. The PR is documentation only; it does not change `main.py`, production DB/schema, strategy, risk, leverage, SL/TP, credentials, private exchange endpoints, FadeHost or deployment.

## Capture status
- Four-hour capture #46935600634 and artifacts were inspected. It covers one UTC date only.
- Existing multi-capture minimum requires four common qualifying UTC dates per symbol. At least three more qualifying dates are needed; use the same seven symbols with different UTC windows.
- Capture workflow dispatch remains manual in this session. No scheduled/automatic capture was started.

## Next
1. Inspect PR #133 exact-head workflow #46989948525 and review the contract for correctness.
2. After exact-head validation, merge only into the research branch; then update the main-branch continuity archive with the validated result.
3. Continue multi-day capture collection; only then run pooled coverage, cost and event-study analysis.
4. Implement fixture-level ledger contract tests and an offline importer before seeking separate approval for production instrumentation/storage.

## Safety
No production code, database/schema, Strategy B, C/D/E activation, risk, leverage, SL/TP, secrets, private order endpoints, FadeHost or deployment changed.


## CI / merge outcome — 2026-12-03
- PR #133 exact-head CI #46989948525 passed. Compile/import, safe defaults, deterministic tests, EVAA helper tests, public BingX spot/perpetual smoke and 180d spot-perpetual historical backtest stage succeeded. Optional EVAA source audit, 7d/futures portfolio/cross-sectional/BingX-only/microstructure/walk-forward stages were skipped. This is not a profitability conclusion.
- PR #133 merged into research branch at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`; the merge contains only the research decision-ledger design document.
- PR #134 exact-head CI #46990066628 passed the compile/import/safe-default and deterministic regression stages, including signal/balance/position sizing, persistence, Strategy B, WebSocket, historicalTrades and offline BCH/early-reversal tests. Optional live/replay/backtest steps were skipped. PR #134 remains open until its updated exact head passes.
