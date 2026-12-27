# 2026-12-27 — Mini App WebKit fixture isolation and CI follow-up

## Scope
Continued work on Draft PR #348 in `danil0555/gold-bot`, branch `feature/unified-miniapp-shell-20261227`. No merge, production Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, Paper Engine activation, account connection or exchange order was performed.

## WebKit investigation
- Diagnostic browser run #52140512800 failed in Mobile WebKit with CORS-style errors on public ticker and personal-signal requests. The captured responses were HTTP 200 and included an `Access-Control-Allow-Origin` value matching the test page origin; no OPTIONS preflight or failed-request event was captured. This did not establish a Worker allowlist defect.
- A later full browser run #52140613895 on the then-current PR head passed all browser steps, including GOLD Chromium/WebKit and Mini App Chromium/WebKit. This confirmed the failure was intermittent rather than a persistent app/Worker regression.
- Read-only API validation and static preview for code head `66906a360aae8ef3a5d16104e53f3e618967ad9c` passed as PR runs #52140928394 and #52140928378 (static build/preview only; no production publish).
- To remove unnecessary cross-origin browser-fixture behavior from isolated app UI tests, changed `miniapp/browser-smoke.mjs`: the local test server rewrites the market API base in served HTML to a same-origin local fixture route. Worker CORS policy remains independently covered by Worker tests; the plain-browser negative test still verifies personal signals are not requested without Telegram initData.
- First fixture-isolation commit `66906a360aae8ef3a5d16104e53f3e618967ad9c` failed push browser run #52140923302 at the GOLD route: only root `index.html` had its API base rewritten, while `gold/index.html` still used the external market proxy. GOLD Chromium and Mobile WebKit smoke steps themselves passed.
- Corrected the test server to rewrite the API base in every served HTML file, including `gold/index.html`. Correction commit: `aa226f4c157c60ce06d9f40036bdbad6413443dc`.

## Current exact-head validation
- At checkpoint, push prototype validation #52141089511 and PR prototype validation #52141093425 were running through browser installation; browser tests had not yet been completed on corrected commit `aa226f4c...`.
- Exact-head PR read-only API validation #52141093294 and static preview #52141093371 were queued at checkpoint. Earlier same-code API/static checks on `66906a3` were successful.
- Do not claim exact-head browser PASS until the new push and PR workflows finish. Inspect Mini App Chromium and Mobile WebKit steps, then syntax/security/isolated preview steps.
- PR #348 remains OPEN/DRAFT/unmerged. The current branch HEAD is `aa226f4c157c60ce06d9f40036bdbad6413443dc`.

## Next
1. Reconcile #52141089511 and #52141093425; inspect full job logs if either fails.
2. Reconcile exact-head API/static runs #52141093294 and #52141093371.
3. Once checks are green, continue Telegram WebView safe-area/resume/deep-link/focus/fullscreen and remaining empty/error-state audit.
4. Update this report and `chat_history/INDEX.md` with final exact-head run results.

