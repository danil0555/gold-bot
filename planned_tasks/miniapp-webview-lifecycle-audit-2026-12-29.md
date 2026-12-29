# Mini App WebView lifecycle audit — follow-up plan

## Objective
Finish a focused lifecycle and stale-data audit before release review, without changing production services.

## Completed in current slice
- Invalidate all live request generations on `pagehide` and on hidden visibility transitions on the REST branch.
- Use the common invalidation helper on offline transitions, including recent-trades REST.
- Force a refresh on `pageshow` to avoid the five-second resume throttle after bfcache restoration.
- Validate derivatives-context complete, partial, HTTP 503 unavailable, and recovery states; exact-head Chromium/mobile WebKit run #52497891853 passed on `c7072c784ce46eee9beb7c7a3bd26d4fafe8de05`.
- Add a WebSocket branch pagehide stop + request invalidation, with pageshow reconnect regression.

## Remaining
- Verify exact-head CI for both stacked branches after the latest code commits.
- Reconcile PR #352 with current PR #351 tree: at last compare checkpoint, PR #352 was 73 commits ahead / 76 behind with merge base `2ac139d06c80387ad1168b262f31beea6837be89`; do not force-update or merge.
- Audit all recurring timers for unnecessary hidden-tab network work and ensure each loader has a visibility/active-tab guard.
- Audit offline UI for stale trade tape and derivatives/context indicators; clear or explicitly mark stale values where required.
- Review abort/timeout behavior and ensure request-running flags cannot remain stuck after generation invalidation.
- Keep browser tests distinct from physical Telegram iOS WebView validation.
- Do not merge, publish Pages, deploy Worker, alter D1/FadeHost/main bot, enable private signals, or enable any trading.
