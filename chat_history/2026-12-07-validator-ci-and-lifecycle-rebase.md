# 2026-12-07 — validator CI completion and lifecycle rebase

## Verified exact-head CI for PR #144
- PR #144 head `c01ac5012fa29c18c27f33ba73a5d7ac16835122` completed exact-head pull_request workflow run #1250, run ID `47844926855`, conclusion `success`.
- Compile, dependency install, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and 180-day spot–perpetual backtest passed.
- Conditional EVAA historical audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped. This is not futures-scalping edge evidence.

## PR #148 lifecycle rebase
- Rebased PR #148's lifecycle changes onto the exact PR #144 head above.
- New PR #148 head: `6bf6cef817673bdda960ad287dc49e086db71f71`.
- Branch comparison is now clean: #148 is exactly one commit ahead of #144 and zero commits behind; only `scripts/decision_ledger_validate_v2.py` and its test file differ.
- The rebased validator retains the malformed non-string `decision_id` crash fix from #144. It also keeps accepted persistence reconciliation pending/incomplete in open/aborted scans, while finished scans require exactly one reconciliation.
- Added/retained three lifecycle regression tests: open accepted item pending persistence, open missing work item, and finished scan missing reconciliation.
- PR #148 remains Draft. Prior CI #1215 (`47696063323`) validated only the pre-rebase head `deeb61e...`, not the new head. No exact-head workflow run/status has appeared for `6bf6cef...`; do not merge until it is validated.

## CI trigger finding
- Inspected `.github/workflows/python-validation.yml` at PR #144 base head. Push branch filters do not include `research/decision-ledger-v2-open-scan-lifecycle`; pull_request base-branch filters include only `main` and `research/market-walkforward-regimes`, not `research/decision-ledger-v2-validator`.
- This explains why the rebased stacked PR #148 has no automatically triggered exact-head run. The old #148 CI run was on its former target/head and is not reusable.
- Next engineering task: provide a safe CI route for this stacked research PR (e.g. explicitly extend the research workflow trigger on the validator branch, or use a temporary validation PR targeting an already-enabled base). Do not merge or claim CI success until exact-head tests complete.

## Dependency and production safety
- Required research dependency order remains #144 -> #148 -> rebase/retest #149.
- PR #149 remains Draft and must be reconciled after #148 is finalized; its prior successful CI does not validate any future rebase.
- No production main.py, database/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed.
- Production/FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.

## Standing project instructions
- Challenge user proposals instead of agreeing automatically; review project-wide context.
- Preserve Strategy B and production risk/execution settings. Keep all new ledger/news/LLM work research-only until independently validated and explicitly approved.
- Keep the user’s manual actions minimal; report exact server update requirement only after a production merge.
