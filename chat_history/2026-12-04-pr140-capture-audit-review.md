# 2026-12-04 — PR #140 capture audit review and schema hardening

## Verified state
- PR #140: https://github.com/danil0555/gold-bot/pull/140, open Draft, research-only branch `research/legacy-capture-quality-audit-v2`, base `research/market-walkforward-regimes` at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`.
- Latest head: `29f6847af41ec84a58f5c787b0d2e2e54dc5a4df`; preceding script correction: `74f0f9d5aa33d7b401bf126b9e431a01250f152d`.
- Audit validates SQLite integrity/FKs, required schema, candle/feature alignment and gaps, duplicate rows, trade/depth coverage, derivatives OI/funding coverage and polling gaps, WebSocket ACK current state/history, reconnects and derivatives polling errors. It runs read-only and uploads a separate JSON artifact after manual capture.
- Code review found SQL ordering depends on `collector_events.id`, but required schema did not validate it. Added `id` to required columns and a missing-id regression test. Corrected ACK parser regex escaping and verified source text.
- Earlier exact-head runs on pre-hardening head `d1d939ab7d2dc0520d3fbd06961af4e18b00857b`: #1053 push passed (158 deterministic + 5 EVAA tests; conditional market stages skipped); #1054 PR passed and additionally ran public BingX spot-perpetual smoke plus 180-day spot-perpetual backtest. Optional 7d/futures/cross-sectional/BingX-only/microstructure/walk-forward stages skipped. These do not validate the latest post-hardening head.
- Latest exact-head PR run #1060 / `47390749788` on head `29f6847...`: compile/import, safe defaults, deterministic test step, EVAA helper tests and public BingX smoke all passed; 180-day spot-perpetual backtest was still running at checkpoint. Push run #1057 was cancelled after rapid subsequent commits. Recheck #1060 terminal status and logs/counts.
- No reviews or inline threads on PR #140. Keep Draft; no merge until exact-head CI and final review.

## Important config discrepancy
- Production GitHub `main` is `d3108b63cf8e99f46282dca93288198654487f54`; `main.py` blob `f7146677f4f59ef624c396e13453cca9236af3a3` sets `RISK_PERCENT=10.0`.
- Research base `research/market-walkforward-regimes` `main.py` blob `c9583c3d9857d544e3898e8444fe061f07d3435d` sets `RISK_PERCENT=2.0`. PR #140 CI's safe-default check is against research base, not production main.
- This says nothing definitive about FadeHost; deployed SHA remains unverified. No deploy/restart/risk change made.

## Safety and next actions
- No production code/DB/schema/secrets/Strategy B/add-on/risk/leverage/SL/TP/FadeHost/deployment changes.
- No manual capture was started; workflow-dispatch action unavailable. Existing four-hour capture remains one UTC date, below four-date aggregation gate.
- Next: verify run #1060 exact-head completion; then update canonical archive. Continue Decision Ledger with a research-only writer/storage prototype; production instrumentation remains separately gated by explicit approval and backup/atomicity/rollback review.
