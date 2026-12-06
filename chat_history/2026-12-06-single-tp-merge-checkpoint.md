# Production single-TP presentation change — 2026-12-06

## Verified merge
- PR #145: https://github.com/danil0555/gold-bot/pull/145 — merged successfully on 2026-12-06.
- PR head: `7d27f2834bb1938b53f9e20fc266bc91fa29113e`.
- Exact-head PR CI #1200 / run `47650812596` completed successfully. Required syntax/import, deterministic addon/reliability/API/scan diagnostics, signal/balance/sizing, atomic persistence, Strategy B quality/REST/reversal, WebSocket reconnect, historicalTrades unit tests, BCH replay and early-reversal offline tests passed. Optional live/research jobs (7-day diagnostics, BCH replay, 7-day backtest) were skipped.
- Merge commit: `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- PR changed only `main.py` and `tests/test_signal_header.py` (23 additions, 6 deletions).

## Production code change
- Telegram signal card now displays one `TP` at the pre-existing final TP2 price (3.0R); TP1 remains internal for compatibility.
- Zone RR calculation uses the same unchanged final TP price.
- Settings now display “Единая цель TP: 3.0R”.
- LONG and SHORT regression tests prove that the intermediate TP is not displayed and the final target is displayed.
- Post-merge read of GitHub `main.py` verified the one-TP output and settings text.

## Safety and deployment
- This is a presentation-only change. No Strategy B entry/filter logic, SL, final TP calculation, RR formulas, position sizing, risk, leverage, DB/schema, exchange calls, order execution, secrets or FadeHost settings changed.
- Real order placement remains disabled in source.
- GitHub `main` contains the change, but FadeHost deployment SHA is still unverified. The assistant did not deploy or restart the service.
- User action: manually Redeploy the existing FadeHost service. No database replacement or migration is needed. After deployment, check Telegram Settings for “Единая цель TP: 3.0R”; on the next signal confirm it has one `TP` line and no `TP1`/`TP2` labels.

## Current development state and next work
- Research PRs #140–#144 remain Draft/research-only; do not merge them as part of this production UI change.
- Decision Ledger is still not a complete production event writer or self-learning loop. Existing validator, partial scan/signal adapters and isolated SQLite writer prototype are research tools; no automatic strategy promotion is allowed.
- Continue with full project review and research queue: review latest exact-head states for PRs #140–#144, keep Strategy B frozen and addons disabled, and work toward a complete research-only Decision Ledger with explicit decision-boundary snapshots and non-interference tests.
- No FadeHost SHA or live runtime state should be inferred from GitHub merge status.
