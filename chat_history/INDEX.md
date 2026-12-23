# GOLD SCALPER project history

## Active implementation plan
- planned_tasks/gold-scalper-autonomous-plan.md — product invariants, server engine rules, historical replay backlog, CI state and deployment gates.

## Session history
- chat_history/2026-12-23-gold-scalper-autonomous-development.md — collector data integrity, D1 paper ledger, shadow engine, read-only API, Mini App panel, timestamped contract metadata, conservative SL-first replay, stale-data execution guards, CI evidence and deployment guardrails.\n- chat_history/2026-12-23-gold-scalper-bingx-backoff.md — official BingX 100410 cooldown research, bounded retry implementation, regression coverage and exact-head CI checkpoint.
- chat_history/2026-12-23-gold-scalper-replay-quote-guards.md — replay quote-integrity finding, invalid snapshot rejection, chronological development/holdout runner, CLI JSON export tests and exact-head collector CI evidence.
- chat_history/2026-12-23-gold-scalper-holdout-warmup.md — continuous/fresh candle warm-up and contract-metadata validation for chronological holdout reports, with regression tests and CI checkpoints. — replay quote-integrity finding, invalid snapshot rejection, chronological development/holdout runner, CLI JSON export tests and exact-head collector CI evidence.

## Scope
All GOLD SCALPER work stays isolated on feature/gold-scalper-module, dedicated Worker/D1 and miniapp/gold/**. Do not modify the production bot, main.py, FadeHost runtime, production DB, Strategy A/B, live risk, private BingX account APIs or real trading.
