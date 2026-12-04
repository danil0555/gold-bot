# 2026-12-04 — PR #140 capture audit review and hardening

## Verified state
- PR #140: https://github.com/danil0555/gold-bot/pull/140, open Draft, research-only branch `research/legacy-capture-quality-audit-v2`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`.
- Latest head after funding-warning fix: `a79c051c0693007279275e1dcdc11dc33e31f484`; source fix commit `c644db63576d829b39834a033d4afdeebc82cdeb`; test commit/latest head `a79c051...`.
- Audit validates SQLite integrity/FKs, required schema (including `collector_events.id`), candle/feature alignment and gaps, duplicate rows, trade/depth coverage, derivatives OI/funding coverage and polling gaps, WebSocket ACK current state/history, reconnects and derivatives polling errors. It runs read-only and uploads a separate JSON artifact after manual capture.
- Code review found and fixed two issues: required schema now explicitly checks the `collector_events.id` ordering key; funding partial-coverage warnings now report `funding_non_null` rather than total snapshot count. Regression tests cover missing `id` and exact funding warning counts. ACK parser regex escaping was also corrected and verified against source.
- Exact-head CI #1060 / `47390749788` passed on `29f6847...`: 159 deterministic research tests + 5 EVAA tests, public BingX spot-perpetual smoke and 180-day spot-perpetual backtest passed. Conditional EVAA historical audit, 7d backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and walk-forward were skipped. This does not establish strategy edge.
- Latest exact-head push CI #1063 / `47416986700` is running on `a79c051...`; compile passed and dependency installation was in progress at last check. Prior #1060 does not validate the funding fix.
- PR #140 has no submitted reviews or inline threads. Keep Draft; no merge until #1063 passes and final diff review is complete.

## Important config discrepancy
- Production GitHub `main` is `d3108b63cf8e99f46282dca93288198654487f54`; its `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3` sets `RISK_PERCENT=10.0`.
- Research base `research/market-walkforward-regimes` `main.py` blob `c9583c3d9857d544e3898e8444fe061f07d3435d` sets `RISK_PERCENT=2.0`. CI #1060 checks 2% on the research branch; docs PR CI #1061 checks 10% on main and passed all 169 grouped deterministic test cases.
- This is repository-code evidence only; FadeHost deployed SHA remains unverified. No deploy/restart/risk change made.

## Safety and next actions
- No production code/DB/schema/secrets/Strategy B/add-on/risk/leverage/SL/TP/FadeHost/deployment changes.
- No manual capture was started; workflow-dispatch action is unavailable in this session. Existing four-hour capture remains one UTC date, below the four-date aggregation gate.
- Next: verify #1063 against exact head `a79c051...`; refresh and validate this documentation PR; then continue Decision Ledger as research-only design/prototype. Production instrumentation remains separately gated by explicit approval and backup/atomicity/rollback review.

## Decision Ledger storage design follow-up
- Read-only review of production `main.py` confirms rejected-candidate features are not available at the `scan_market()` wrapper: `analyze_market_symbol()` exposes stage/reason only, while most indicator/filter calculations occur inside `build_signal_b()`. `B_ACCEPT` is logged after persistence; `B_NOT_SAVED` is a separate duplicate/cooldown outcome.
- Draft PR #142 adds `research/decision-ledger/WRITER_STORAGE_DESIGN.md`, a research-only proposal for an append-only SQLite sidecar, JSONL export, exact capture boundary, failure/reconciliation policy, shadow non-interference and test plan. No writer implementation or production instrumentation.
- PR #142 head `6c71734da16760eecdd0c8c7bbaa5b30ffa0f04c`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`; keep Draft pending exact-head CI/review.
- Read both current `planned_tasks/` files: WS completeness and signal-delivery outbox remain distinct unfinished work. Outbox still requires a decision on `user_settings.notifications` and verified production DB backup/integrity/FK evidence.
- No production code/DB/schema/risk/strategy/deployment changes.
