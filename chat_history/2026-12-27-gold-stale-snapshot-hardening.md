# 2026-12-27 — GOLD stale-market snapshot hardening

## Findings
- The integrated audit found a data-freshness gap in the GOLD sub-app: `loadCandles()` previously accepted candle payloads without validating `observed_at`, candle chronology or the age of the latest candle.
- `loadDepth()` previously checked only that `observed_at` parsed as a date; it did not reject stale/future order-book snapshots or validate the bid/ask level values before marking the book OK.
- This could allow stale GOLD market context to remain visible as current even though the root Mini App already enforced strict freshness rules.

## Changes
- `miniapp/gold/gold.js` now requires a fresh candle snapshot (observation time no more than 60 seconds old, no more than 5 seconds in the future), valid OHLCV values, strictly increasing interval-aligned candle timestamps, a fresh latest candle and at least 50 fully closed candles.
- Invalid/stale candle snapshots fail closed: displayed price and candles are cleared, the chart shows an explicit unavailable state, and movement analysis is not calculated from the invalid payload.
- GOLD depth now requires a snapshot no more than 10 seconds old / 5 seconds future-skew, at least five valid bid and ask levels, positive finite prices/quantities and a non-crossed best bid/ask. On failure, depth-derived spread is cleared and the quality state is set to no data.
- Browser fixtures now simulate stale GOLD candles and stale GOLD depth. Smoke tests verify stale depth does not retain a spread, stale candles do not retain a displayed price/chart, and fresh snapshots restore the view.

## Validation / release state
- Code commit: `5f573e88c24078c1eab2e6d931b33289cb3d61c2`.
- Browser regression commit: `f067bbb2cf843af2894a5406684613cdac650a0b`.
- Exact-head workflows for `f067bbb2cf843af2894a5406684613cdac650a0b`:
  - Mini App prototype validation #52134655621: IN_PROGRESS.
  - Push validation #52134649862: IN_PROGRESS.
  - Read-only API validation #52134655604: QUEUED.
  - Static preview build #52134655620: QUEUED.
- No new test result is claimed until these runs complete.
- PR #348 remains OPEN/DRAFT/unmerged. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real order.
- Next: reconcile all exact-head workflows. If browser tests fail, inspect their logs and repair the actual regression before proceeding.

## Final test reconciliation (2026-12-27)
- First two attempts exposed test-harness defects, not application failures: run #52134841254 had a literal escaped newline in the test source; after that was corrected, the stale-fixture assertion could observe the UI state before the relevant request had actually completed. Both were corrected in the smoke fixture. These failures are retained in the audit trail rather than represented as passing runs.
- Final corrected commit: `6f4d1a5990ccd9dbc0c16f279a0cce5a89204bf7`.
- Push browser workflow #52135141501: SUCCESS, including Chromium and mobile WebKit GOLD multi-market smoke, Chromium and mobile WebKit isolated Mini App fixtures (including stale candle/depth rejection and recovery), JS syntax, live read-only market proxy smoke, static/API/security checks and isolated Render preview/API shutdown.
- Pull-request browser workflow #52135149230: SUCCESS; live proxy smoke was SKIPPED by the pull_request event condition (the push run above executed it and passed).
- Pull-request read-only API validation #52135149261: SUCCESS.
- Static preview workflow #52135149263: SUCCESS for build/artifact validation; Pages publish job SKIPPED.
- Current branch head after chat-history documentation commits: `4797b90052d2928d4a5d6254f935c864890c6f5a`. The app/test code under test is the unchanged `6f4d1a5990ccd9dbc0c16f279a0cce5a89204bf7` plus documentation-only commits.
- PR #348 remains OPEN, Draft, unmerged; base `research/telegram-mini-app`. No production Pages publish, Worker deployment, D1 mutation, FadeHost/main bot/database change, Paper Engine activation, Telegram subscription change or real order.

## Follow-on integrated-shell / private API route audit
- Confirmed the main Mini App passes Telegram `initData` only in the `X-Telegram-Init-Data` header for personal signal endpoints; no client-supplied Telegram user ID is used.
- Confirmed `miniapp/worker/src/index.js` has a strict private signal route allowlist (`active`, `history`, numeric signal detail/events), forwards only to configured HTTPS `FADEHOST_API_ORIGIN`, forwards the Telegram auth header, disables caching, and blocks redirects. This is separate from the public market-data proxy routes.
- Confirmed the root shell has five primary nav controls; CSS has older historical grid overrides but the final unified-shell rule restores a five-column layout. GOLD tabs have the keyboard handling added in the earlier checkpoint.
- Latest observed PR #348 branch head before this note: `0d7f3f42a5d6cc1965724a777e36110da276b2ef` (documentation-only commits after the code/test commit validated by Actions). PR remains Draft/Open/Unmerged.
- Cloudflare bot's separate preview build failure for `gold-scalper-shadow-collector` is still not diagnosed from its private dashboard build logs; the status says Not deployed. It is not part of the Mini App worker or the passing browser/market-proxy validation. Do not retry or deploy the collector merely to clear the preview status.
