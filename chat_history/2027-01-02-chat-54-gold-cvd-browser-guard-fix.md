# Chat №54 — GOLD CVD browser safety regression and correction (2027-01-02)

## Scope
Continued from chat №53. Read-only inspection of Mini App CI, exact browser failure logs, and a narrow test-only correction on PR #355 branch. No production deployment or publication.

## Exact CI failure
- Workflow: Mini App clean integration validation, run #53298370809.
- Run URL: https://github.com/danil0555/gold-bot/actions/runs/53298370809
- Tested SHA: `b9e4536198b47b6e8d214f00d989cceccf468639`.
- Conclusion: FAILURE.
- Passed: frontend/Worker syntax; deterministic Worker tests; deterministic GOLD module tests.
- Failed: Chromium Mini App browser smoke, job ID `165058331629`, step 8.
- Skipped after failure: mobile WebKit, GOLD SCALPER Chromium/WebKit, static artifact assembly and upload.
- Exact log: `miniapp/browser-smoke.mjs:684` raised `GOLD module attempted an order/trade/position request`. Captured requests were all GET `/api/v1/gold/trades?limit=100`, five repeats, no Telegram initData. These are the intentionally read-only fixed-symbol GOLD public trade-tape requests, not order placement.

## Root cause and correction
- The browser safety filter allowed GET `/api/v1/trades` only, while its forbidden-path regex also matched `/api/v1/gold/trades`.
- This was a false positive in the test guard, not an observed order request or product runtime failure.
- Updated only `miniapp/browser-smoke.mjs`: allow GET requests whose pathname ends with either `/api/v1/trades` or `/api/v1/gold/trades`; all other matching order/trade/position paths remain forbidden.
- Commit: `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Updated file blob SHA: `d78b74960530aa87f1a9a4be38acaf5de045dddd`.
- Fetched the exact committed lines again and verified the allowlist change.
- No product code, Worker, API route, strategy, risk, paper engine or order behavior changed.

## Current PR and CI state
- PR #355: https://github.com/danil0555/gold-bot/pull/355
- State: open, Draft, unmerged; head is now `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Main SHA: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Compare: 317 ahead / 1 behind / diverged; merge base remains `5b93c55f103a32f4c67309015a3cfea57dbc84c0`. Mergeable=false.
- No workflow run for the new commit was visible at the time of this report; the failed run #53298370809 is for the prior SHA `b9e4536...`. Therefore the correction is committed and read-back verified, but not yet CI-verified.
- Do not claim browser tests pass. Do not force-rebase, merge, change PR base, deploy Worker, publish Pages or dispatch production workflows without separate approval.

## Safety boundary
No production publication, Worker deployment, D1 migration/write, Telegram change, secrets/credentials, FadeHost change, exchange order, or strategy/risk change.

## Next step
Check for a new Mini App integration CI run on exact SHA `c238db5d7fcd9a964b695c7ec1d307cfff19d251`. If it runs, inspect every browser step and artifact verification. Only after exact-head CI is green should PR #355's 317/1 divergence be reconciled via a reviewed, non-destructive history plan.


## CI follow-up
- A new exact-head run appeared after the initial report: **#53303489701**, URL https://github.com/danil0555/gold-bot/actions/runs/53303489701.
- Exact SHA: `c238db5d7fcd9a964b695c7ec1d307cfff19d251`; event `push`; run status `in_progress`.
- Job `validate`, ID `165074375719`: setup/checkout/Node succeeded; browser dependency installation in progress; syntax, deterministic tests, Chromium/WebKit, GOLD SCALPER browser checks and non-production artifact steps pending.
- No pass/failure conclusion yet. Wait for this run; do not dispatch a duplicate.


## Final exact-head CI and preview artifact verification
- Run #53303489701 completed **SUCCESS** on exact SHA `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Job `validate` ID `165074375719`: every step SUCCESS, including syntax, deterministic Worker tests, deterministic GOLD tests, Mini App Chromium and mobile WebKit, GOLD SCALPER Chromium and mobile WebKit, static asset/reference verification, and upload of the non-production preview artifact.
- Artifact: `miniapp-clean-integration-preview`, ID `18467868255`, size 150,789 bytes; GitHub digest and independently computed ZIP SHA-256 both `5f90c05497f237bda38ed6ff4607972d4112d04ca164bb1315816846ccb2a4f7`.
- Archive inspection: 16 files, including `index.html`, `app.js`, `styles.css`, `gold/gold.js`, `gold/market-behavior.mjs`, GOLD styles and supporting modules. GOLD UI calls fixed route `/api/v1/gold/trades?limit=100`; flow computation requires unique trade IDs, positive quote notional, ordered timestamps, BUY/SELL aggressor side and latest-trade freshness <=30 seconds. CVD is buy-taker quote notional minus sell-taker quote notional for the last-100-trade sample; it is a short rolling sample, not cumulative session flow or participant identity.
- The artifact is a **non-production CI preview only**. No GitHub Pages publish, Cloudflare Worker deploy, D1 migration/write, Telegram changes, or real order.
- PR #355 remains Draft/open/unmerged. Compared against main SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`: 317 ahead / 1 behind, merge base `5b93c55f103a32f4c67309015a3cfea57dbc84c0`, status diverged. No history rewrite or merge performed.
