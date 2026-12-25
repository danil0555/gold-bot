# GOLD SCALPER — manual-entry validation hardening

Date: 2026-12-26
Branch: research/telegram-mini-app

## Scope

Continue the existing GOLD SCALPER manual-entry validation flow. No new project, second bot, or parallel UI was created.

## Audit finding and changes

- The API response converted a missing D1 taker_fee_rate value (null) to numeric 0 through JavaScript Number(null). That could misleadingly display a 0.000% public fee. The response now preserves missing fee data as null.
- Invalid requested notional (outside 2–5,000 USDT) is rejected before making public BingX requests.
- Notional sizing now requires explicit contract size, quantity precision, minimum quantity and minimum notional metadata. Missing required fields fail closed with CONTRACT_SPECS_INCOMPLETE; missing price precision is also rejected.
- The Mini App maps incomplete contract metadata to a direct Russian НЕ ВХОДИТЬ explanation.
- Regression tests cover invalid notional/no network calls, sizing and VWAP while keeping the result NO_ENTRY, missing fee metadata, missing contract fields, missing price precision and insufficient depth.

## Commits

- f15ee66fd8ae0fa1762d00de0ef5c578dcfd6449 — backend hardening.
- 03af1d6f0dae9792ef317c943ed776b5d4551c44 — first sizing regression tests.
- 8a0d68e80e253dd8e0d045d79a1721ccb8576e3a — deterministic insufficient-depth fixture.
- 800f0c381931b4cb5eae2301b44626d1240343fc — Mini App explanation.

## Verification

The Collector Validation workflow includes test-execution-freshness.mjs; the latest code pushes should trigger it. Do not mark the new changes green until the exact-head run reports success. Mini App Validation should also be checked for the UI reason-map update.

## Safety / remaining work

- All user-side sizing checks with a notional remain NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED. This patch does not authorize an entry.
- Exit-side slippage, verified account fee treatment, current funding/premiumIndex coverage, net-edge policy integration, and realistic delivery/replay latency tests remain incomplete.
- No Worker deployment, Pages publication, D1 migration, Telegram subscription changes or test messages, secrets changes, FadeHost/main changes, Paper Engine activation, real exchange orders or PR merge were performed.

## Follow-up refinement and CI

- Missing price precision is now classified as CONTRACT_SPECS_INCOMPLETE; a missing D1 spec row is classified as CONTRACT_SPECS_UNAVAILABLE, separate from stale timestamps.
- Collector Validation run 51818450109 passed for commit 8a0d68e80e253dd8e0d045d79a1721ccb8576e3a, including the expanded execution-freshness regression script.
- The final classification refinement is at commit 91a315ac6f53aa3d7048a2a3f77560deb724122d. Exact-head Collector Validation #51818650310, Mini App Validation #51818650293 and static preview #51818650290 were still in progress at the last status check. Do not attribute the earlier pass to the final refinement.
