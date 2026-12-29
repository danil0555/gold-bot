# Mini App derivatives-context error-state regression — 2026-12-29

## Scope

Continued targeted empty/error/stale-state coverage on the PR #351 branch:

- PR: https://github.com/danil0555/gold-bot/pull/351
- Branch: `feature/miniapp-trade-flow-20261229`
- Exact code/test SHA: `c7072c784ce46eee9beb7c7a3bd26d4fafe8de05`
- Exact-head workflow: [Mini App validation #52497891853](https://github.com/danil0555/gold-bot/actions/runs/52497891853) — **SUCCESS**.

## Change

Extended `miniapp/browser-smoke.mjs` with controlled public-derivatives-context fixtures and a full UI state transition:

1. **Complete snapshot:** funding, mark/index basis and open-interest notional render for the selected symbol.
2. **Partial snapshot:** funding remains visible while unavailable OI is explicitly `НЕТ ДАННЫХ`; panel state becomes `ЧАСТИЧНЫЕ ДАННЫЕ`.
3. **Upstream failure:** fixture returns HTTP 503; panel state becomes `КОНТЕКСТ НЕДОСТУПЕН`; funding, basis and OI are cleared rather than leaving stale values on screen.
4. **Recovery:** the next valid snapshot restores `ДАННЫЕ · BINGX` and OI display.

No application logic or production Worker was changed in this slice; the regression validates existing fail-closed behavior.

## Validation

Exact-head workflow #52497891853 SUCCESS on `c7072c784ce46eee9beb7c7a3bd26d4fafe8de05`:

- GOLD SCALPER multi-market browser smoke — Chromium: PASS.
- GOLD SCALPER multi-market browser smoke — mobile WebKit: PASS.
- Mini App isolated-fixture browser smoke — Chromium: PASS, including complete → partial → 503 failure → recovery.
- Mini App isolated-fixture browser smoke — mobile WebKit: PASS, including the same state transitions.
- Frontend and Worker JavaScript syntax: PASS.
- Live smoke of the deployed read-only market proxy: PASS (no deployment performed).
- Static assets, API contract and security boundaries: PASS.
- Isolated Render preview build and API shutdown: PASS.

An earlier attempt #52497628779 failed only because a test assertion referenced browser `document` from the Node test process. The assertion was corrected to read the DOM through Playwright `page.evaluate`; no production code change was required. The exact corrected head above passed in both engines.

## Release and safety state

- PR #351 remains OPEN / DRAFT / unmerged; latest head `c7072c784ce46eee9beb7c7a3bd26d4fafe8de05`; GitHub currently reports `mergeable=false`.
- PR #352 remains OPEN / DRAFT / unmerged. At the last compare checkpoint, its head was diverged from the PR #351 branch (73 commits ahead / 76 behind; merge base `2ac139d06c80387ad1168b262f31beea6837be89`). Reconcile deliberately before review; do not force-update or merge.
- No Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, private BingX credential, real order or live strategy configuration change was made.
- Personal signal feed remains disconnected pending a separately authenticated read-only backend/API.

## Next

1. Continue targeted empty/error/stale-state coverage for chart, depth, trade flow, market context, signals and analytics.
2. Reconcile PR #352 onto the current PR #351 tree using a reviewed rebase or clean replacement branch; inspect all overlapping files before review.
3. Keep physical Telegram iOS WebView validation distinct from simulated browser lifecycle tests.
4. No merge or production release without separate explicit user approval.
