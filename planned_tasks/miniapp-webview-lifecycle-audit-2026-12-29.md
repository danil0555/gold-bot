# Mini App WebView lifecycle audit — follow-up plan

## Objective
Finish a focused lifecycle and stale-data audit before release review, without changing production services.

## Completed in current slice
- Invalidate all live request generations on `pagehide` and on hidden visibility transitions on the REST branch.
- Use the common invalidation helper on offline transitions, including recent-trades REST.
- Force a refresh on `pageshow` to avoid the five-second resume throttle after bfcache restoration.
- Add a WebSocket branch pagehide stop + request invalidation, with pageshow reconnect regression.

## Remaining
- Verify exact-head CI for both stacked branches after the latest code commits.
- Audit all recurring timers for unnecessary hidden-tab network work and ensure each loader has a visibility/active-tab guard.
- Audit offline UI for stale trade tape and derivatives/context indicators; clear or explicitly mark stale values where required.
- Review abort/timeout behavior and ensure request-running flags cannot remain stuck after generation invalidation.
- Keep browser tests distinct from physical Telegram iOS WebView validation.
- Do not merge, publish Pages, deploy Worker, alter D1/FadeHost/main bot, enable private signals, or enable any trading.
