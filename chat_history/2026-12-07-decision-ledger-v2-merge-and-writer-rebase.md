# 2026-12-07 — Decision Ledger v2 dependency merge and writer rebase

## PR #144 merged into research branch
- PR #144 exact-head CI #1250, run `47844926855`, passed on `c01ac5012fa29c18c27f33ba73a5d7ac16835122`.
- Merged PR #144 into `research/market-walkforward-regimes` only. Merge commit: `76b7734cddb6563bd6af8678f932a1a5cc7f658b`.
- This does not merge to production `main`; no FadeHost deployment.

## PR #148 lifecycle rebase and workflow routing
- PR #148 was rebased onto the merged research base. Current head: `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Branch comparison against `research/market-walkforward-regimes`: exactly 1 commit ahead, 0 behind. Diff is limited to validator lifecycle behavior, its regression tests, and CI wiring.
- The current validator retains the malformed non-string `decision_id` crash guard and exact integer schema_version validation from PR #144.
- PR #148 exact-head CI run #1267 (`47878839691`) was still in progress at archive time; push run #1266 (`47878827757`) passed compile/import, deterministic tests and EVAA helper tests, while external/backtest stages were skipped on push.
- CI workflow now includes the lifecycle branch as a PR base and a conditional writer test step that runs only for PR head `research/decision-ledger-v2-sqlite-writer`. This is intended to let the stacked writer PR receive the correct tests after lifecycle branch merges.
- Temporary validation PR #150 was closed unmerged after its exact-head CI #1259 (`47852561131`) passed.

## PR #149 SQLite writer rebase and review
- Writer-only change rebased onto current lifecycle head `92e3df9a8960e39981762d00facdcfe5d01bcc36`.
- Current writer head: `aa2882c8c1b06fab63c872fdcc511a4ad404b966`.
- Branch comparison: exactly 1 commit ahead, 0 behind. Diff contains only `scripts/decision_ledger_writer_v2.py` and `tests/test_decision_ledger_writer_v2.py`.
- Important cross-review correction: the old writer branch had a validator diff that weakened exact schema_version typing (it allowed numeric `2.0`) and removed the non-string decision_id guard. These validator changes were deliberately NOT transplanted. Current base's strict `type(value) is int` rule and malformed-ID handling are preserved.
- Exact-head push run #1268 (`47878900935`) and PR run #1269 (`47878920075`) were in progress at archive time; deterministic tests had started. Do not merge until the writer-specific test step and full PR workflow pass.
- PR #149 remains Draft.

## Production and runtime safety
- Production `main` remains unchanged at verified deployed SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No FadeHost Redeploy.
- No `main.py` instrumentation, production DB/schema access, Strategy B changes, add-on activation, risk/leverage/SL/TP changes, Telegram changes, BingX orders or auto-trading.
- All Decision Ledger v2 work remains a disconnected research-only sidecar prototype; no automatic learning or production signal influence.
- Existing microstructure evidence remains insufficient for strategy promotion: only two qualifying UTC dates so far, negative exploratory net markouts under the fixed 12 bps cost assumption, and incomplete execution/funding calibration.

## Next sequence
1. Complete exact-head CI for #148 and merge it into the research branch only after success.
2. Confirm #149 remains exactly one commit ahead of the merged lifecycle base and run exact-head CI.
3. Independently review SQLite schema preflight, durability, append/replay, corruption handling and export atomicity before considering merge.
4. Keep #149 Draft if any test, provenance, durability or API-contract concern remains.
5. No production integration until a separate instrumentation design is approved, production DB backup/integrity/FK evidence is reviewed, shadow parity is demonstrated, and a human-reviewed promotion gate is met.

## Standing user instructions
- Challenge ideas rather than agree automatically; explicitly state when a proposed feature is premature or harmful.
- Continue reviewing the whole repo and existing work, avoid duplicate modules.
- Minimize user manual actions and report precise server-update requirements only after a production change is merged.
- Maintain cross-chat continuity by updating this context archive at milestones.
