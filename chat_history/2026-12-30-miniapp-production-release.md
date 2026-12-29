# Mini App production release — 2026-12-30

## Result
- Integrated and merged PR #354 into `research/telegram-mini-app`.
- Merge commit: `9b3ab33d0a5a5b063792371a6a0c23693a2dd553`.
- PR: https://github.com/danil0555/gold-bot/pull/354
- Production Pages URL: https://danil0555.github.io/gold-bot/
- GitHub Pages deployment: Actions run #52632494635, success. Deployment artifact was published and GitHub Pages reported success for commit `9b3ab33d0a5a5b063792371a6a0c23693a2dd553`.
- Cloudflare Worker `gold-bot-miniapp-market-proxy` deployed successfully to https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev
- Cloudflare version: `b7346c2b-eddd-4ce0-81eb-5450125d3555`.
- Worker deployment workflow: Actions run #52632494693, success. Worker syntax and unit tests passed before deployment; Wrangler confirmed upload and deployment.
- Static GOLD SCALPER preview build and live GOLD contract/M1 verification: Actions run #52632494723, success.
- Read-only API validation: Actions run #52632494692, success.
- Full browser validation on merged production commit: Actions run #52632494669; at report creation it was still running after browser installation, beginning Chromium GOLD smoke. Exact-source browser validation on pre-merge SHA `bcb8d904d833a1c943b09b31122ae7d07df2823d` passed in Actions #52619063668 and #52619099872.

## Integrated functionality
- Public read-only BingX REST recent-trades flow and selected-symbol WebSocket feed.
- GZIP frame decoding, subscription acknowledgement, Ping/Pong, strict trade validation, deduplication, bounded buffer, selected-symbol isolation, reconnect and REST fallback.
- Lifecycle gating for visibility, online/offline state, tab and symbol changes, pagehide and resume.
- UI clearly distinguishes estimated turnover from exact CVD and shows stale/unavailable states when data is not fresh.
- Worker public market proxy updated with the allowlisted trades route; no private BingX credentials or order endpoints.

## Safety boundary
- No changes to Telegram bot runtime, FadeHost application, production database, GOLD Collector, real trading or order placement.
- Existing BotFather menu URL was not changed; it continues to point to the GitHub Pages URL.
- Worker serves public read-only market data; account/signal API routes remain isolated and require their own authorization.
- PRs #351/#353 remain historical draft work; release was performed through clean PR #354 because earlier stacked branch history had diverged from the current research branch.

## Next
- Open the existing Mini App link in Telegram and confirm the screen loads. The production Pages deploy and Worker deployment have completed; a real Telegram WebView check was not repeated as a release blocker.
- Confirm the Flow tab receives fresh public trades. If upstream data is stale/rate-limited, UI should show unavailable/stale and use REST fallback where available.
