# GOLD BOT — verified state snapshot

**Last verified:** 2026-12-30  
**Purpose:** compact facts for session recovery. Refresh after any substantial repository or deployment change.

## Repository refs

- Repository: `danil0555/gold-bot`.
- `main` HEAD at audit: `2016119cde006a1c92afed1d93270e7edcd1cc63` (2026-12-26 07:50:59 UTC; commit message: `docs(research): add monthly first-family stability`).
- Research branch: `research/telegram-mini-app`.
- Latest recorded research-branch checkpoint used in this work: `7d4c1215328b377046b564d6ec2416e337290e86`; subsequent branch compare reports 1,658 commits ahead and 289 behind main. Re-read branch HEAD before relying on this SHA.
- Compare status: `diverged`; do not merge the research branch wholesale.
- Clean integration branch created from main: `integration/miniapp-clean-main-20261230`. This branch is for a reviewed, minimal import and operating-documentation work only; it is not published.

## Main tree vs research tree

At the verified main SHA:
- `miniapp/gold/` and `miniapp/gold-collector/` already exist.
- The top-level Mini App shell (`miniapp/index.html`, `styles.css`, `app.js`, `trade-ws.js`) and `miniapp/worker/` are absent.
- Existing GOLD and Collector directories must be preserved during any integration.

At the research branch:
- Top-level static shell, selected-symbol WebSocket, GOLD module, Worker, Collector, browser smoke and publication/validation workflows exist.
- The Pages workflow assembles a specific static subset. Worker and Collector source are not included in the Pages artifact.
- Personal Signals UI is gated by `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true`; default off.
- FadeHost signal API listener remains default off (`ENABLE_SIGNAL_API=false`).
- Worker personal route is only a fixed-origin forwarder; FadeHost performs Telegram HMAC/freshness checks and recipient scoping.

## Latest protected-signals validation (research branch)

- Fix commit: `74e682a3c9c863e37e3aa68a77ab63af48143bcf`.
- Regression test commit: `dbf828e16c909bafbbdda64ebc4653535e131c38`.
- Exact-head Actions run #52639579426: SUCCESS on the regression-test SHA. GOLD Chromium/mobile WebKit, Mini App Chromium/mobile WebKit, syntax, live public market proxy, public BingX WebSocket, static/API/security checks and isolated Render preview/API shutdown all passed.
- Static artifact build #52639579459 succeeded; its publication job was skipped.
- Mini App/Worker publication #52639579225 and Collector deployment #52639579333 were skipped by safety guards.
- This validates automated tests and an isolated artifact; it does not validate production protected-signal activation or real-device Telegram WebView.

## Production and safety status

- No new Pages publication was performed during this work.
- No Cloudflare Worker deployment or `FADEHOST_API_ORIGIN` production binding change was performed.
- No FadeHost `ENABLE_SIGNAL_API` change, process restart or redeploy was performed.
- No production DB/schema, main bot runtime, trading strategy/risk or exchange order changes were performed.
- Real exchange orders remain disabled.
- GOLD paper engine remains separate from real trading; forecasts are research observations, not proof of profitability.

## Immediate next work

1. Inspect the clean integration branch against current main and import only the reviewed top-level Mini App shell + exact static dependencies, without replacing existing `miniapp/gold/` or `miniapp/gold-collector/`.
2. Port the minimal validation workflow and adapt branch/path guards for the clean integration branch; keep publication manual-only and explicitly gated.
3. Add a dedicated integration note mapping source SHAs to imported files and validate exact-head CI.
4. Review the root Mini App and GOLD module for stale docs, test coverage gaps and browser lifecycle edge cases.
5. Keep protected personal Signals off until FadeHost port/runtime compatibility and rollback are independently cleared and the user explicitly approves activation.
