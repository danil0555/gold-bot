# Mini App WebView lifecycle audit — 2026-12-29

## Status

**Lifecycle slice: validated.** Exact code/test SHA `bac6731d3cd522d959e1eb367d39e3a81c319929`; Actions #52496586913 SUCCESS in Chromium and mobile WebKit.

## Completed

- Pause the one-second data-quality timer while the document is hidden.
- Invalidate live request generations on `pagehide` / hidden state; stop the selected-symbol trade WebSocket and clear pending flags.
- Force a refresh on `pageshow` / visible resume instead of letting the five-second throttle suppress the first refresh.
- Abort the read-only session research report fetch on hidden/pagehide with a 9-second timeout; reset loading state and retry when the Strategy view is active after resume.
- Add browser regression for delayed report fetch → hidden-state abort → AbortError → resume retry → full report render.
- Restore the valid session-report JSON on the stacked WebSocket branch from the PR #351 base. The stale branch copy had a literal backslash-n suffix and failed JSON parsing; no report values changed.

## Exact validation

- GOLD SCALPER multi-market smoke — Chromium and mobile WebKit: PASS.
- Mini App isolated-fixture smoke — Chromium and mobile WebKit: PASS.
- Frontend/Worker syntax, static artifact inputs, live read-only market proxy smoke, static/API/security checks, isolated preview/shutdown: PASS.
- Workflow: https://github.com/danil0555/gold-bot/actions/runs/52496586913

Browser lifecycle tests simulate events; physical Telegram iOS WebView behavior and real network transitions remain unverified.

## Next

1. Reconcile stacked PR #352 with PR #351 and inspect all branch differences/conflicts; do not merge.
2. Continue targeted empty/error/stale-state tests for chart, depth, trade flow, market context, signals and analytics.
3. Keep personal signal feed disconnected until a separately authenticated read-only backend/API is designed and approved.
4. Before release, update static cache-bust version and run final exact-head validation.
5. No merge, production publication, Worker deployment, D1 mutation, FadeHost/main bot change, Telegram activation, or real trading without separate explicit approval.


## Stacked PR warning

Current PR #352 head `03acf79e7e2517e4c945d863c2d6e3d5eed2d685` compared with current PR #351 branch head `c7072c784ce46eee9beb7c7a3bd26d4fafe8de05` is diverged: 73 commits ahead / 76 behind, merge base `2ac139d06c80387ad1168b262f31beea6837be89`. Do not force-update or merge PR #352. Before any release review, build a deliberate reconciliation plan (or a clean replacement branch) and inspect the resulting complete diff. The successful Actions run above validates the current PR #352 head's code, not compatibility with the latest PR #351 tree.
