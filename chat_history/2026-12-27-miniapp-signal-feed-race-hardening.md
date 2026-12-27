# 2026-12-27 — Mini App signal-feed race and recovery hardening

## Scope
Continued the unified Mini App review on draft PR #348:
https://github.com/danil0555/gold-bot/pull/348

Branch: `feature/unified-miniapp-shell-20261227`  
Base: `research/telegram-mini-app`  
Validated HEAD: `97a1d71b260767d34d1a959d272c97fbb8d8cb4a`

## Finding
The personal Signals page used a single busy flag for active/history requests. If the user switched sections while a request was in flight, the second request could be discarded and the first response could render after the selected section had changed. During refresh failure, old content could also remain visible without a clear empty/error state for the newly selected section.

## Changes
- Added monotonically increasing request identity and a single pending-request slot for the latest selected feed state.
- Capture the requested feed state at request start; use that captured state for endpoint selection and status text.
- Ignore responses and errors belonging to a superseded request or a section that is no longer selected.
- If the user switches active/history while a request is running, queue the latest requested section and load it after the in-flight request releases the busy guard.
- On a reset/refresh, clear the previous list and show a loading state. On failure, replace that loading state with an explicit error card; pagination failures preserve already loaded cards.
- Added a deterministic browser fixture that delays the next active-feed response by 400 ms, switches immediately to History, and verifies that the final page is the requested history view.

## Validation — exact HEAD
- Mini App prototype validation #52124757092 — SUCCESS. Includes GOLD multi-market Chromium + mobile WebKit, unified Mini App Chromium + mobile WebKit, frontend/Worker syntax checks, and static/API/security assertions. The new delayed-response feed-switch test passed in both Chromium and mobile WebKit.
- Mini App read-only API validation #52124757136 — SUCCESS (JavaScript syntax and read-only Worker tests).
- GOLD SCALPER static preview #52124757157 — SUCCESS. Build, live GOLD contract/M1 verification and artifact upload passed; `publish` was SKIPPED.
- The prototype workflow's live public proxy smoke step is skipped on pull_request events. Do not describe that step as a live proxy pass for this run.
- Earlier exact-head validation on `5d482c81a101b9afdb83ccfef6ff1f2c454b2e62`: browser, API and static preview workflows all succeeded; superseded by the newer validated HEAD above.

## Safety and release state
- PR #348 remains OPEN / DRAFT, base `research/telegram-mini-app`, unmerged.
- No production GitHub Pages publication.
- No Worker deployment, D1 migration/write, FadeHost or `main.py` change, exchange account connection, private exchange endpoint, order/position operation, Telegram subscription activation or Paper Engine activation.
- Cloudflare's separate PR Worker-preview integration reported a failed preview build / Not deployed on an earlier PR head. This was not a production deployment and is separate from the successful static Pages artifact workflow. No Cloudflare preview binding or production resource was changed.

## Next review
Continue end-to-end review of the remaining Mini App sections: market switcher and overview freshness, chart transitions, Analytics context/order-book semantics, and the More/settings/control views. Verify Telegram-authenticated personal signals only inside the Telegram WebApp context. Keep all work on the feature branch; do not merge or publish production until the integrated app is complete, fully checked and explicitly approved.
