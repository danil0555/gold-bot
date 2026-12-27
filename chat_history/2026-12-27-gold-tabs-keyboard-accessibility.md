# 2026-12-27 — GOLD tab keyboard accessibility regression

- Continued the integrated Mini App audit after exact-head browser validation #52133632371 and push validation #52133628405 passed.
- Found that the dynamically generated GOLD SCALPER tabs used the ARIA tab pattern (tablist/tab/tabpanel, selected state and roving tabindex) but did not implement the expected keyboard navigation.
- Updated `miniapp/gold/gold.js`: ArrowLeft / ArrowRight wrap between tabs; Home selects the first tab; End selects the last tab. The selected tab receives focus and is activated through the existing click handler, keeping panel visibility, `aria-selected`, CSS state and tabindex synchronized.
- Updated `miniapp/browser-smoke.mjs`: regression checks ArrowLeft, End and Home against the Forecasts, Statistics and Market tabs. The existing browser workflow executes the GOLD smoke in Chromium and mobile WebKit.
- Code commit: `2ea8fc702c18c08cdc8690e8e7348f7be4635aa8`.
- Test commit: `3e01b4b184ae489a30ff33db12266ec8a083285f`.
- Current PR #348 remains OPEN/DRAFT/unmerged; branch `feature/unified-miniapp-shell-20261227`, base `research/telegram-mini-app`.
- Push workflow #52134414966 is IN_PROGRESS at the Playwright browser installation step. Chromium and mobile WebKit smoke steps are pending; no result is claimed yet.
- No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real order.
- Next: reconcile workflow #52134414966; if successful, continue auditing screen navigation and data-state transitions. If it fails, inspect the exact browser log, correct the issue, and rerun.
