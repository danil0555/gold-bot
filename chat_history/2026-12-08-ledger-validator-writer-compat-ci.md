# 2026-12-08 00:35 Moscow — Decision Ledger validator CI and writer dependency

## PR #152 validator hardening
- PR: https://github.com/danil0555/gold-bot/pull/152
- Branch: `research/decision-ledger-v2-validator-envelope`
- Base: `research/market-walkforward-regimes`
- Current head: `8be40a2e701b4d409dba2be99de47f2405b7fb80`
- Fixes: reject `decision_id` and `work_item_id` on all scan lifecycle events; require `candidate_evaluated.attempt` to be a positive integer excluding bool.
- Exact-head push CI #1298 / run `47923874303` passed: compile, runtime safe-default import, deterministic strategy/research suite (177 passed), and EVAA helper regression suite. Optional live/research jobs were skipped. PR #152 remains Draft and research-only.
- Earlier PR CI #1291 / run `47915773102` passed validator tests and 180-day read-only spot–perpetual backtest; optional futures/microstructure/walk-forward stages were skipped. This is not futures scalping edge evidence.

## CI test-boundary correction
- PR #152 does not contain `scripts/decision_ledger_writer_v2.py` or `tests/test_decision_ledger_writer_v2.py`; those belong to separate PR #149. An attempted condition to run writer tests on #152 therefore failed with “file or directory not found”. This was an incorrect workflow condition, not a validator or writer defect.
- The temporary condition was reverted. Current workflow keeps writer-specific regression tests scoped to the writer PR branch. Exact-head #1298 passed after correction.
- Correct integration order: merge #152 into `research/market-walkforward-regimes` only after review; then rebase PR #149 on the updated research base and rerun its writer-specific suite against the tightened validator. Do not merge #149 against the old validator base.

## PR #149 writer review
- PR: https://github.com/danil0555/gold-bot/pull/149
- Current head: `b9297722e78ce368b83c0871c73a40754ed0c297`, base SHA `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`.
- Exact-head PR CI #1275 / run `47879752388` passed writer tests and 180-day spot–perpetual backtest against the prior validator. This does not validate the post-#152 combination.
- The two previously reviewed writer gaps are fixed in current source: schema_version requires exact integer 2; exact replay checks indexed columns against canonical payload/hash. Regression tests cover `2.0`, `true`, and corrupted indexed-column replay.
- PR #149 remains Draft. Append-only triggers/hashes are application-level protections, not forensic tamper-proof storage; two-file export is not crash-atomic as a pair.

## Documentation CI
- PR #141 docs branch current head: `3d7062574f0edcb0305969541117d21412023188`.
- Exact-head PR CI #1293 / run `47915946519` passed compile, safe-default import and deterministic production regression groups. Optional online diagnostic/replay/backtest steps were skipped. PR #141 remains Draft/open.
- The previous docs push run #1292 was cancelled on an earlier docs commit; it is superseded by passing exact-head PR run #1293.

## Production boundary and next steps
- GitHub production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No production code, live DB, Strategy B, signal filters, risk/leverage/TP, add-ons, BingX/Telegram behavior or FadeHost deployment changed. Real orders remain disabled; add-ons remain disabled. No Redeploy/Restart.
- PR #151 admin-only /diag_mem remains Draft; do not deploy without a separate approved window given FadeHost Free 256 MB limit and previous 207/256 MB dashboard reading.
- Microstructure evidence still has only two qualifying UTC date clusters; retain four-date gate. No production model or strategy is approved.
- User action: none. Continue research-only PR review and rebase #149 only after #152 is merged into the research base.


## Follow-up verification — 2026-12-08 00:35 Moscow
- PR #152 exact-head PR CI #1299/run `47923890835` passed on `8be40a2e701b4d409dba2be99de47f2405b7fb80`. It passed deterministic validator/research tests, EVAA helper tests, public BingX spot–perpetual smoke and 180-day spot–perpetual historical backtest. Writer-specific tests were correctly skipped because writer source/tests are separate PR #149.
- PR #152 exact-head push CI #1298/run `47923874303` also passed on the same head. PR remains Draft/research-only.
- PR #141 docs branch head `ba883963c20c0097ffbe71035cb5b2c3c3cfb81c` passed exact-head PR CI #1301/run `47924259147`. All executed deterministic production regression groups passed; optional online diagnostics/replay/backtest stages were skipped. PR remains Draft/open.
- Current PR #149 still targets old research base `eb8bdacf0b49ef50da182ce86b80cc66cbea3c39`; rebase only after #152 is merged into the research branch, then rerun the writer suite.
- No production merge/deployment. FadeHost remains at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy.


## Research merge and writer rebase — 2026-12-08
- PR #152 was marked ready and squash-merged only into `research/market-walkforward-regimes` as `4d3c68aac36e22a27d165eea06fa1cfc6f1507aa`, after exact-head push CI #1298 and PR CI #1299 passed. Production main was not touched.
- PR #149 writer branch was rebased onto that validator merge. New head `18e53dde73955149eaff6f9c215c919dfbe74d51`; comparison is exactly 2 commits ahead, 0 behind, with only writer source and writer tests added.
- Exact-head push CI #1305/run `47924795735` passed. Exact-head PR CI #1306/run `47924808335` has passed compile/import/safe-default checks, deterministic strategy/research suite, **Decision Ledger v2 writer regression suite**, EVAA helper suite and public BingX spot–perpetual smoke. The 180-day spot–perpetual backtest is still running at this checkpoint; do not mark the full PR workflow passed until it finishes.
- PR #149 remains Draft. Do not merge until #1306 completes successfully and final diff/status are rechecked.
- PR #141 docs branch head `aae39dc7f32e1756453d76e78d01c56b66e2cf64` passed exact-head PR CI #1303/run `47924657228`. PR remains Draft/open.
- No production merge/deployment. FadeHost remains at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no Redeploy.


## Writer PR merged into research — 2026-12-08 00:59 Moscow
- PR #149 was marked ready after its independent review findings were fixed, exact-head push CI #1305 passed, and exact-head PR CI #1306/run `47924808335` completed successfully. The PR CI included the Decision Ledger v2 writer regression suite and 180-day read-only spot–perpetual backtest.
- PR #149 was squash-merged only into `research/market-walkforward-regimes` as `9026829e5d38cd0de5b65ded5ecceff73e6f997a`. Research branch now contains validator hardening and writer implementation; latest verified writer source on that branch has blob SHA `c0080779b210dac26d7a2df37782be346c10c7be`.
- Merge commit push workflow #1309/run `47929073238` is running; this is post-merge branch CI and should be checked before declaring the branch checkpoint fully green.
- PR #149 is merged research-only; no production main/runtime code/DB or FadeHost deployment. No Redeploy. Real orders remain disabled and add-ons remain disabled.
- PR #141 docs branch remains Draft/open. Last exact-head PR CI #1303/run `47924657228` passed before this new archive update; new documentation commits require their own exact-head CI.
- Data collection is still required for the microstructure study: only two qualifying UTC-day clusters are currently verified (Dec 2 and Dec 7). A 4.5-hour user-dispatched capture started around 00:59 Moscow Dec 8 can contribute Dec 8 as a third qualifying UTC date if it produces at least 60 paired closed minutes per symbol with required coverage. It will not satisfy the four-date threshold alone; a separate qualifying Dec 9 capture will still be needed. Correct workflow UI link: `https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml`. Inputs: duration_hours=4.5; default symbols unchanged. Public read-only data only; no effect on FadeHost bot runtime.


## Capture #10 completed — 2026-12-08 10:26 Moscow
- User manually dispatched [run #47929786318](https://github.com/danil0555/gold-bot/actions/runs/47929786318) from `main`, head SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`. All capture, event-study and artifact-upload steps succeeded.
- Downloaded artifacts: raw capture artifact `16126696009` (383,158 bytes; SHA-256 from artifact API `98ad05223db778c80adabe65ee92f9caef2444edefcf9cd0c97098afb99aaf1e`) and event-study artifact `16126815748` (1,436 bytes; artifact digest `3b4a70bf92a80d38ba2c5849e5e4db33f35d55f2cc51523191f40a23e1dbbea3`). Raw SQLite `integrity_check=ok`.
- Coverage: 7 symbols; 1,687 closed candles (241/symbol), 1,680 paired minute-feature rows (240/symbol), 3,360 derivatives snapshots, 29 collector events. Each symbol has 117 paired closed minutes on UTC Dec 7 and 123 on UTC Dec 8; contiguous feature coverage across 240 minutes. Actual recorded coverage is about 4h, not 4.5h (candle span 2026-12-07 22:02 to 2026-12-08 02:02 UTC). User screenshot showed duration input `4`; don't describe as 4.5h.
- Downloaded and rechecked older capture DBs: run #46935600634 contributes 240 paired minutes per symbol on Dec 2; run #47768373323 contributes 240 paired minutes per symbol on Dec 7. Combined known sample therefore has 3 qualifying UTC dates per symbol: Dec 2, Dec 7, Dec 8. Dec 7 coverage is 357 paired minutes per symbol across two non-overlapping captures; Dec 8 has 123. Fourth qualifying date is still required.
- Current capture's standalone event study still reports only 2 24h clusters (Dec 7/8), and all four hypotheses are exploratory. At fixed 12 bps round-trip cost, mean net bps for 1m/5m/15m: sell absorption LONG −12.443/−14.216/−24.247; buy absorption SHORT −10.044/−10.204/−0.619; bid support LONG −15.221/−18.882/−34.601; OI expansion sell pressure SHORT −11.085/−13.347/+2.741. The OI 15m positive result has only 23 observations and two clusters, with inference_status=insufficient_independent_clusters; not a strategy signal.
- The workflow's aggregator `.github/workflows/microstructure-multicapture-aggregate.yml` requires >=4 UTC days with >=60 paired closed minutes/day/symbol; it refuses lower thresholds. GitHub connector cannot dispatch workflows. User must manually launch another capture on Dec 9 UTC (e.g. Dec 9 03:00 Moscow) for >=60 minutes, preferably 2.5h or default 4h, then provide run URL. Do not weaken the four-day gate.
- Post-merge research CI #1309/run `47929073238` completed success; deterministic suite, EVAA helpers, read-only microstructure smoke/event study and 180-day walk-forward passed; writer-specific tests were skipped in base push job but had passed exact-head PR CI #1306. Docs PR #141 exact-head CI #1311/run `47929180785` passed. PR #141 remains Draft/open. PR #151 remains Draft/open; no deployment.
- Production main and last verified FadeHost deployed SHA remain `3f5c599319b72bfce5c8c758a52d47ccaab59742`; no production code/DB/runtime changes, no Redeploy. Real orders disabled; add-ons disabled.
