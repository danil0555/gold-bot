# 2026-12-27 — GOLD stale-snapshot regression test correction

- The first browser run after stale GOLD fixtures were introduced failed at Node module parsing because the test file contained a literal escaped newline. Corrected in commit `2c1f9b0a12120fc1fff2e0a34d56df872e2edd62`.
- The next run reached the stale-candle case but the assertion observed the initial loading state before the stale response completed. The test now counts actual stale fixture requests, waits for the UI's explicit no-data state, and then asserts that chart and price are cleared. Stale fixture duration was extended to avoid timing sensitivity.
- A follow-up escaped-newline typo in the test was removed in commit `6f4d1a5990ccd9dbc0c16f279a0cce5a89204bf7`.
- Current exact code/test head: `6f4d1a5990ccd9dbc0c16f279a0cce5a89204bf7`.
- Current PR #348 remains OPEN/DRAFT/unmerged, base `research/telegram-mini-app`.
- Exact-head status:
  - Push prototype validation #52135141501: IN_PROGRESS (Chromium/WebKit installation).
  - PR prototype validation #52135149230: IN_PROGRESS (Chromium/WebKit installation).
  - PR read-only API validation #52135149261: SUCCESS.
  - PR static preview #52135149263: QUEUED.
- Previous failed runs #52134649862 and #52134655621 failed in the newly added browser fixture only; the log showed a literal-newline SyntaxError. Run #52134841254 reached the stale-candle assertion and exposed a test synchronization issue. Neither failure is recorded as a product-validation pass. The corrected test is now being rerun on the exact head above.
- GOLD code change remains fail-closed for stale candles and depth. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real orders.


## Final exact-head validation
- Push prototype validation #52135141501: SUCCESS on code/test HEAD `6f4d1a5990ccd9dbc0c16f279a0cce5a89204bf7`.
  - GOLD multi-market Chromium + mobile WebKit: SUCCESS.
  - Unified Mini App Chromium + mobile WebKit: SUCCESS, including stale GOLD candle/depth rejection and recovery, keyboard navigation, Signals, Settings, Demo semantics and no-order-request checks.
  - JavaScript syntax, live read-only market proxy smoke, static/API/security checks and isolated Render preview: SUCCESS.
- PR prototype validation #52135149230: SUCCESS on the same HEAD. Live proxy smoke was SKIPPED by the pull_request event condition; the push run exercised it successfully.
- PR read-only API validation #52135149261: SUCCESS.
- PR static preview #52135149263: build/artifact validation SUCCESS; Pages publish SKIPPED.
- PR #348 latest HEAD after documentation-only history updates: `4797b90052d2928d4a5d6254f935c864890c6f5a`; branch `feature/unified-miniapp-shell-20261227`, base `research/telegram-mini-app`. PR remains OPEN/DRAFT/unmerged.
- No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real orders.
- The stale-snapshot regression is now validated in both Chromium and mobile WebKit. Continue the remaining integrated screen review and actual iPhone/Telegram visual/initData gate before release approval.
