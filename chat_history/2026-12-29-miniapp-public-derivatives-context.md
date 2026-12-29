# Mini App public derivatives context implementation
Date: 2026-12-29

## Scope
Implemented a read-only public BingX derivatives-context endpoint and a compact selected-market panel in the unified crypto Mini App. The feature is independent from GOLD SCALPER and does not feed signal generation or execution.

## Worker route
- Added GET `/api/v1/derivatives-context?symbol=BASE-USDT`.
- Strictly accepts the existing 14-symbol allowlist; no arbitrary upstream URL, user-supplied host, credentials, or write method.
- Reads only public `premiumIndex` and `openInterest` endpoints on the fixed BingX host.
- Validates exact returned symbol, finite positive mark/index, finite funding rate, supported 1/2/4/8-hour interval, positive exchange timestamps, timestamp age (max 120 seconds), and non-negative OI notional.
- Funding and OI are validated independently. One component may be shown when the other is unavailable; both unavailable yields HTTP 502.
- OI is exposed as BingX quote-currency notional in USDT without multiplying by price or contract size.
- Per-symbol cache key and 15-second edge cache. Both upstream requests run in parallel with an 8-second abort timeout.
- Existing APP_ORIGIN exact-origin gate and GET-only route policy are unchanged.

## Mini App
- Added a market-positioning panel showing latest funding rate, mark/index basis, current OI notional, and next funding time.
- Refreshes only while the Flow tab is active and visible, once on activation/symbol change and every 60 seconds.
- Clears prior-market values on symbol change and rejects stale/in-flight responses for the old symbol.
- Labels partial/unavailable data; no value is carried forward as current.
- Explains funding payer direction and that OI alone is not directional.

## Tests added
- Valid complete snapshot and field normalization.
- Per-symbol cache reuse.
- Unknown symbol rejection.
- Partial upstream failure preserves the independently valid component.
- Malformed funding interval/rate and negative OI fail closed when no component is valid.

## Validation status
Code changes were committed to `feature/miniapp-trade-flow-20261229`. Exact-head workflow results must be checked before marking the slice validated. The previous successful Worker and browser CI runs predate this implementation and do not validate this new code.

## Safety
No production Worker deployment, Pages publication, D1 mutation, FadeHost/main bot change, secret change, Telegram activation, authenticated BingX endpoint, or real trading action. PR #351 remains Draft; PR #352 remains stacked Draft. No merge or release.

## Follow-up hardening
- Added the existing shared 30-second BingX rate-limit cooldown to this route; rate-limited upstream responses are cached as cooldown responses rather than retried on each UI refresh.
- Added a Worker regression for the 100410 cooldown.
- The panel's funding label now explicitly says "latest updated rate" rather than implying a settled historical funding record.
- WebView hidden/offline transitions now invalidate in-flight derivatives responses; resume refresh includes the selected-symbol derivatives context and recent trades.

## CI checkpoint
- Worker validation #52463690405 SUCCESS on test head `b1bcd4da289bf5b630528bcec0833f5c71e9fa8a`; this passed the initial route tests.
- The additional shared-cooldown regression was added afterward; latest Worker validation #52463889330 is queued on `f2c52fbcbee7c9b2595f6d750d983ac24307bbc8` and must pass before the final Worker test status is marked green.
- Browser validation #52463877623 is running on `3b82005b12d36716a4290b5fe32dd52ccde45586`, including the Mini App panel and WebView lifecycle changes. Await its final conclusion.
- Current branch head is later than these code-validation heads only by the additional Worker test commit and documentation; no later application code is claimed validated.

## Latest verification update
- Fixed the derivatives cache-hit path to use the shared cached-response handler, preserving HTTP 503 and Retry-After during the BingX 30-second cooldown. Regression covers first response and cached cooldown response.
- Added lower-case symbol normalization coverage and independent stale-funding/fresh-OI coverage.
- Worker validation #52464446981: SUCCESS on `63c26d63d881866cb5e6289deadbeb902c12e557`. This includes syntax checks, GOLD engine regressions, and the complete read-only Worker test suite.
- Browser validation #52464264568 is running on `d2c4a89ef03f35aa61fed67739539defff022d86`. Completed successfully so far: GOLD SCALPER Chromium and mobile WebKit, Mini App Chromium including the new derivatives panel assertions. Mini App mobile WebKit is still running; later full checks remain pending.
- Earlier failed runs were due to an intermediate syntax insertion and an incorrect cache/allowlist test expectation; both have been corrected and the latest Worker run is green. Do not treat earlier failed runs as the final state.
- Browser fixture asserts funding display, mark/index basis, OI notional normalization, and selected-symbol context. This is a controlled fixture test, not a physical iPhone Telegram WebView test.


## Final validation outcome
- Worker validation #52464446981: SUCCESS on `63c26d63d881866cb5e6289deadbeb902c12e557`.
- Full browser validation #52464264568: SUCCESS on `d2c4a89ef03f35aa61fed67739539defff022d86`. All steps passed: GOLD SCALPER Chromium and mobile WebKit, Mini App Chromium and mobile WebKit, frontend/Worker syntax, live existing read-only market proxy smoke, static/API/security checks, and isolated Render preview build/shutdown.
- Mini App browser fixture explicitly verified the derivatives panel's funding-rate display, mark/index basis, quote-notional OI, and selected-symbol context. This is a controlled browser fixture, not a physical iPhone/Telegram WebView network test and not a production deployment of the new route.
- Worker tests verified complete and partial snapshots, stale/malformed fields, exact allowlist behavior with lower-case normalization, per-symbol caching, and 30-second rate-limit cooldown including cached 503 preservation.
- The final code state is covered by the separate green Worker and browser runs; documentation-only commits followed those tested code heads. PR #351 remains OPEN/DRAFT and unmerged. PR #352 remains OPEN/DRAFT and unmerged. No Pages publication or Worker deployment.
