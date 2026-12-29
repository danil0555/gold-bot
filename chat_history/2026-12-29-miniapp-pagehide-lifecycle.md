# 2026-12-29 — Mini App pagehide lifecycle hardening

## Finding
The Mini App already invalidated stale request generations on `visibilitychange → hidden`, and the browser suite covered delayed chart responses across background/foreground transitions. The lifecycle audit found that `pagehide` had no equivalent invalidation handler. In a Telegram/iOS WebView page-cache transition, an outstanding response could otherwise still carry the current generation if `pagehide` occurred without the expected visibility event.

## Changes
- `miniapp/app.js`: extracted a shared `invalidateLiveRequests()` guard for ticker, chart, depth, recent trades, multi-timeframe context, derivatives context, execution readiness and learning data.
- The guard now runs on both `visibilitychange → hidden` and `pagehide`.
- Recent-trades requests are now invalidated together with the other live requests.
- `miniapp/browser-smoke.mjs`: added a delayed recent-trades fixture. It dispatches `pagehide` while the request is in flight and asserts that the generation increments and the stale response cannot mutate the rendered trade tape.

## Validation
- Earlier provenance disclosure passed in full browser workflow #52489755431 on code SHA `e01672b560f852c443ee1bbec0775d8045402ddc`.
- Lifecycle code commit: `c45254b63f5dedb66909608d093b36078bae6bf9`.
- Lifecycle regression test commit / exact combined code-test SHA: `2829920905d8cfef5651604e5af38bf050abf0a0`.
- Workflow #52491080689 was running at checkpoint on the exact combined SHA. Do not treat it as passed until GitHub reports `success`.
- An intermediate workflow #52491032494 ran on the preceding code-only SHA and is not sufficient to validate the new regression assertion.

## Release and safety
PR #351 remains OPEN / DRAFT / UNMERGED; GitHub reports `mergeable=false`, `mergeable_state=dirty`. PR #352 remains OPEN / DRAFT / UNMERGED and depends on #351. No merge, production Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, private API activation, Telegram subscription change, Paper Engine activation or real order.
