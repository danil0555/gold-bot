# 2026-12-27 — Mini App More, Settings and Demo disclosures

## Scope
Completed another user-facing navigation and semantic review in draft PR #348:
https://github.com/danil0555/gold-bot/pull/348

Validated app HEAD: `0b64d1b2ca78e03e2c9d58b9c2d31958ef0b4ee4`

## Changes
- Replaced the empty Settings placeholder with a read-only configuration summary:
  - Public BingX market API only.
  - No exchange account connection in Mini App.
  - Real orders disabled.
  - Paper Engine disabled.
  - Telegram delivery subscriptions disabled.
  - Personal signal feed requires Telegram Mini App context.
- Clarified that the Demo Statistics tab describes an internal virtual Mini App ledger only. It is not BingX Demo Trading, does not connect to VST, does not read BingX demo-order history and does not represent actual demo/live PnL.
- Kept the Control panel explicit that its proposed lifecycle/model controls are not connected to live decisions.
- Added navigation assertions for Learning, Demo Statistics, Control and Settings, and checks for the simulation-only and read-only safety disclosures.

## Validation
- Mini App prototype validation #52130486937 — SUCCESS (Chromium + mobile WebKit; navigation, signal, chart, stale ticker/depth, market switch and safety disclosure checks).
- Static preview build #52130486899 — SUCCESS; production Pages publish SKIPPED.
- Read-only API validation #52130409557 — SUCCESS on the immediately preceding app code; this change only updates static Settings/Demo copy and browser assertions. The exact-HEAD API run #52130487033 is pending.
- The prototype workflow's live-proxy smoke step is skipped on pull_request events; it is not claimed as a live proxy pass.

## Safety and release state
- PR #348 remains OPEN / DRAFT and unmerged.
- No production Pages publication, Worker deployment, D1 mutation, Telegram activation, Paper Engine activation, FadeHost/main.py change, exchange account connection or order operation.
