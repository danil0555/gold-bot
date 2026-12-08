# 2026-12-07 — afternoon continuation

## Exact-head CI updates

- PR #149 current head: `7b2917069af72de07648f7a0505721bd82179004`. Push CI #1240 (run `47816353421`) and PR CI #1241 (run `47816359368`) both completed successfully. The PR workflow passed Python compilation, safe-default import, deterministic strategy/research tests, EVAA helper regression tests, read-only public BingX spot–perpetual smoke and the 180-day spot–perpetual historical backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by conditions. Do not interpret this as futures-scalping edge or profitability evidence.
- The #149 code changes on the latest head address both previously identified review defects: exact integer schema-version enforcement (rejecting `2.0` and `true`) and exact-replay verification of denormalized indexed columns against the canonical event. Regression tests cover both cases. PR remains Draft; CI success is not a reason to merge before dependency reconciliation and review.
- PR #148 exact-head CI #1215 (run `47696063323`) completed successfully on `deeb61e9265b91aaf80c93a6d3120818a63b016a`; executed steps included compile, safe-default import, deterministic tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest against the final merged #144 base before merge.
- PR #144 exact-head CI #47765589106 passed on `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`. Keep Draft pending review and sequence reconciliation.
- PR #141 documentation branch exact-head CI #1238 (run `47816218005`) passed on the current docs head `ae7ed8f8d55eeb6c5ddb484f0a027a3eb8b08077`. Executed compile/import, safe-default checks and deterministic add-on/reliability/API/scan-diagnostics, signal/balance/position-sizing, atomic persistence/audit-event, Strategy B score/REST/reversal and WebSocket lifecycle regression groups all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.

## Dependency and decision

- Required sequence remains #144 → #148 → #149. #144 is the validator base; #148 carries incremental open-scan lifecycle semantics; #149 is the v2 SQLite writer stacked on #148. Do not merge out of order. After #144 merges, rebase #148 and rerun exact-head CI; after #148 merges, rebase #149 and rerun exact-head CI.
- No unresolved inline review threads were returned for #144/#148/#149 at this check. Earlier review concerns have corresponding code/tests in current #144/#149 heads, but independent review and branch-stack reconciliation remain required.
- PR #149 description previously cited old head `e1e4c6c...`; update it to current `7b291706...` and current CI results before treating the PR record as current.
- No production code, DB/schema, Strategy B, add-on activation, risk/leverage/SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. Production and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy is required.

## Microstructure research status

- Latest capture run #47768373323 (2026-12-07) and prior run #46935600634 (2026-12-02) provide two qualifying UTC dates. Coverage gate remains at four qualifying dates per symbol with at least 60 paired closed minutes/day; two additional qualifying dates are still required.
- The pooled exploratory event study remains underpowered (two independent date clusters) and all four tested directional hypotheses had negative mean net returns at the assumed 12 bps round-trip cost. This is not a validated strategy rejection, nor a reason to loosen Strategy B or activate add-ons.
- The four-hour capture workflow remains manual `workflow_dispatch`; no capture was started in this continuation.

## User instruction and continuity

- Continue to critically assess proposals rather than agree by default. News/LLM remains an optional free-first research proposal only; audit/reuse existing shadow prediction components before creating parallel models. No news/LLM signal may change Strategy B or production filters before independent, cost-aware validation and explicit approval.
- User action: none now. Do not update FadeHost. Next useful checkpoint is after a fresh qualifying capture date or after PR #144 dependency merge/rebase state changes.


## Follow-up verification — 2026-12-07 17:37 Moscow

- Documentation branch commit `45f4b95c14e9628be5445ddc2e00b3818f14a4a3` is now verified by exact-head PR workflow run `47826162595`: completed successfully. Executed syntax/compile, safe-default import, deterministic addon/reliability/API/scan-diagnostics tests, signal/balance/position-sizing tests, atomic signal/audit persistence tests, Strategy B score/REST/reversal tests, WebSocket reconnect lifecycle tests, bounded BingX historicalTrades probe tests, BCH replay utility tests and early-reversal diagnostic tests all passed. Conditional 7-day diagnostic/replay/backtest steps were skipped.
- PR #149 current head `7b2917069af72de07648f7a0505721bd82179004`: exact-head PR workflow run `47816359368` passed. Passed compile/import, deterministic strategy/research suite, EVAA helper regression suite, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. The 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and walk-forward stages were skipped. Do not treat this as futures scalping evidence.
- PR #148 head `deeb61e9265b91aaf80c93a6d3120818a63b016a`: exact-head workflow run `47696063323` passed compile/import, deterministic suite, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual backtest. It still needs rebase/retest after #144 merges.
- PR #144 head `ca7dba2aeae79ffa5811221a471c57f8dfd0d585`: exact-head workflow run `47765589106` passed the same core compile/import, deterministic, EVAA helper, public smoke and 180-day spot–perpetual backtest stages. Optional research stages skipped.
- All PRs #141/#144/#148/#149 remain open Drafts; review-thread queries returned no inline threads for #144/#148/#149. No merge was performed. Required order remains #144 -> rebase/retest #148 -> merge #148 only after its updated checks -> rebase/retest #149.
- Production/FadeHost unchanged at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no server update required.
- Capture coverage still has two qualifying UTC dates; do not lower the four-date threshold. No new capture was started.


## Independent validator audit — 2026-12-07 evening

- Code review of PR #144 validator found an input-hardening defect: malformed JSON `decision_id` values such as arrays could be recorded as invalid and then crash a set comprehension with uncaught `TypeError`, instead of returning a structured invalid report.
- Fixed on `research/decision-ledger-v2-validator`: only non-empty string decision IDs enter the set. Added regression test `test_non_string_decision_id_is_rejected_without_crashing`.
- Latest PR #144 branch head: `c01ac5012fa29c18c27f33ba73a5d7ac16835122`. This exact head has not yet had a workflow run. Workflow `.github/workflows/python-validation.yml` supports `workflow_dispatch`; user can manually run it on branch `research/decision-ledger-v2-validator` if no PR run appears.
- Confirmed PR #144 validator branch and PR #148 lifecycle branch diverged from `ea521043110e160af61033977c11e046569aee11`: #144 branch is 2 commits ahead, #148 branch is 2 commits ahead. #148's prior successful CI used old validator base and is not integration proof. Reconcile/rebase after #144 latest head is validated, then rerun #148 CI.
- PR #149 current head CI remains green but it is stacked on the current old #148 branch. Do not merge any part of the stack until dependencies are reconciled and exact-head CI is green.
- No production code, runtime DB, Strategy B, addons, risk, leverage, SL/TP, BingX orders, Telegram behavior or FadeHost deployment changed. No Redeploy required.


## Latest CI and dependency checkpoint — 2026-12-07

- PR #144 validator head `c01ac5012fa29c18c27f33ba73a5d7ac16835122`: push workflow run `47844918843` passed. Compile/import, deterministic strategy/research suite including Decision Ledger tests, and EVAA helper regression suite passed. Exact-head PR workflow run `47844926855` was still running the 180-day read-only spot–perpetual backtest at the last check; do not claim PR CI success until complete.
- The new malformed decision-ID fix and regression test are committed to the validator branch. The test proves a list-valued decision_id returns a validation failure rather than throwing TypeError.
- Updated branch comparison: validator branch (#144) is 4 commits ahead of common ancestor `ea521043110e160af61033977c11e046569aee11`; lifecycle branch (#148) is 2 commits ahead; branches are diverged. The earlier #148 CI run is not integration evidence for the latest validator commits. Rebase #148 onto #144 head only after #144 exact-head PR CI passes, then rerun #148 CI.
- PR #149 writer CI remains successful on its own prior head but is stacked on the unreconciled #148 branch; do not merge.
- Docs branch latest head from the preceding update was `46705e0aba6278bda67e6d9d24521df4f50b14b3`; no exact-head workflow was returned for that docs head. Keep PR #141 Draft.
- No production/FadeHost changes; production runtime remains verified at `3f5c599319b72bfce5c8c758a52d47ccaab59742`. No Redeploy.
