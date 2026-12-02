# 2026-12-02 — capture run and legacy quality-audit PR

## Verified capture state
- User supplied GitHub Actions run #46935600634: https://github.com/danil0555/gold-bot/actions/runs/46935600634.
- Run 8, workflow Read-only BingX microstructure capture, branch research/market-walkforward-regimes, pinned to 1afec1539267147bfb11c156f9ff225460e3cb33.
- At latest check, environment setup and input validation succeeded; the capture step remained in progress; event study and artifact uploads were pending; no artifacts were available yet.
- Run metadata does not expose workflow input values. Expected request was 4 hours and BTC/ETH/SOL, but this was not independently confirmed from the run object.
- Existing run is pinned to the old commit and is unaffected by subsequent research changes.

## Work completed in this session
- Audited the repository's open PRs and dormant research branches. Several older capture-v2 branches contain data-quality and pre-move discovery tooling, but are 92 commits behind main and modify main.py/workflows. Do not merge those branches wholesale; salvage isolated research-only code only after compatibility review.
- Opened draft PR #128: https://github.com/danil0555/gold-bot/pull/128, branch research/legacy-capture-quality-audit, base research/market-walkforward-regimes.
- PR #128 adds scripts/microstructure_data_quality.py and deterministic tests. It checks SQLite integrity/FK consistency, required schema, per-symbol closed-candle gaps, candle-feature alignment, trade/depth/derivatives coverage, collector reconnect/error events and missing/rejected WebSocket subscription acknowledgements using the requested symbol list.
- The capture workflow on the PR branch runs the audit and uploads bingx-microstructure-data-quality JSON. The validation workflow includes the new test file.
- Exact PR head after parser fix: 76a1241759be69287dfbf7b8360a22162b21cd4f. Tests are authored but no CI run has been verified. PR remains draft; do not merge until exact-head tests pass.
- The running capture #46935600634 does not include PR #128 because it checked out 1afec153... before the new branch was created. Audit its DB separately or use the audit step on a later capture.
- Confirmed main main.py uses RISK_PERCENT=10.0 and main validation asserts 10.0; an older research branch's validation asserts 2.0. Keep this branch distinction explicit; no production setting was changed.

## Safety and next actions
- No production code, Strategy B settings, DB, secrets, order execution, FadeHost or deployment changed.
- Next: wait for run #46935600634 to finish, inspect its DB and event-study artifact, then validate PR #128's exact head. Do not merge PR #128 or old divergent branches without passing tests and compatibility review.
