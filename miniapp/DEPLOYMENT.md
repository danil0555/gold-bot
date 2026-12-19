# Mini App publication and next integration steps

## Current published state
- Public GitHub Pages deployment completed successfully in Actions run #50545629628:
  https://github.com/danil0555/gold-bot/actions/runs/50545629628
- Expected project URL: https://danil0555.github.io/gold-bot/
- The deploy job succeeded for checkout, Pages configuration, static artifact assembly, artifact upload and deployment.
- The artifact is assembled from exactly three files in `research/telegram-mini-app`: `miniapp/index.html`, `miniapp/styles.css`, and `miniapp/app.js`.
- The Pages site is public. Do not treat successful Actions status as proof that a browser on every network can load the URL; verify actual reachability separately.
- The frontend is still a static prototype. Watchlist quote values, chart, sample signals and settings remain demo unless a verified read-only market proxy is configured.
- The Cloudflare Worker resource `gold-bot-miniapp-market-proxy` has now been created manually in the Cloudflare dashboard and shows `Ready`. Its current deployed version is the initial Hello World placeholder, not the repository proxy code. The repository Worker source is not included in the Pages artifact.
- Telegram WebApp SDK is loaded and `ready()` / `expand()` are called inside Telegram.
- There is no backend verifying Telegram `initData`. Do not expose personal signal history, user settings or account data until a server validates Telegram `initData`.

## Publishing workflow and scope
- Active workflow: `.github/workflows/static.yml` on `main`.
- It is manual-only and requires the boolean input `confirm_publication=true`.
- It checks out `research/telegram-mini-app` and copies only the three frontend files listed above to `_site`.
- It does not publish Worker source, planned-task documents, repository source files, credentials or database files.
- Do not use the GitHub-generated generic Jekyll or Static HTML workflow; the generic workflow may publish the wrong branch or the entire repository.
- User approved public publication of the demo-only static app on 2026-12-20.

## Hosting suitability note
- GitHub Pages is currently being used only as a public prototype/preview host. GitHub's Pages policy excludes sites primarily intended to provide commercial SaaS or facilitate commercial transactions; before turning this trading dashboard into an operational or commercial service, move the frontend to an appropriate application host rather than assuming Pages is a permanent production host. Source: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits.
- Cloudflare Workers Free currently includes 100,000 requests/day and 10 ms CPU per HTTP invocation. At one browser refresh per minute, a single active client is about 1,440 proxy requests/day before cache effects; monitor aggregate usage if multiple users are added. Source: https://developers.cloudflare.com/workers/platform/limits/.

## Read-only market proxy draft
- Worker path: `miniapp/worker/`.
- Upstream: public BingX USDⓢ-M ticker endpoint; no BingX credentials are used.
- Strict exact `APP_ORIGIN` CORS allowlist, fixed 14-symbol universe, GET-only API route, 10-second edge cache, 8-second upstream timeout, no account/order endpoints and no arbitrary upstream URL.
- CORS is a browser-origin control, not authentication. This endpoint serves only public market data; it must never be extended to personal data without authentication and authorization.
- GitHub Actions runner received HTTP 403 from BingX. Cloudflare Worker egress is not yet verified.
- Frontend API meta URL remains intentionally blank; it does not claim live prices.
- Cloudflare integration is not connected in this workspace. Do not request or paste API tokens in chat.

## Next steps
1. Verify the Pages URL in a normal browser and confirm the page renders; GitHub documents that Pages publication can take up to 10 minutes after deployment.
2. Obtain authorized Cloudflare account access through a supported connection or have the account owner configure the Worker; do not store credentials in frontend files.
3. The Worker config already sets `APP_ORIGIN` to `https://danil0555.github.io` (scheme + host only; no `/gold-bot/` path). Once both GitHub secrets are added, run the manual deployment workflow from `research/telegram-mini-app`, confirm the checkbox, then test upstream connectivity and CORS from the real site.
4. Only after Worker tests pass, configure the frontend API URL and publish a new static artifact.
5. Configure the Telegram BotFather menu button only after the public URL and market proxy have been tested.
6. A separate read-only authenticated API is still required before displaying personal bot signals, user settings or bot health.



## Manual Cloudflare Worker deployment workflow
- Added `.github/workflows/miniapp-worker-deploy.yml` on `research/telegram-mini-app`.
- It is `workflow_dispatch` only, defaults its confirmation checkbox to false, refuses to run from any other branch, validates the Worker source/tests, and deploys only `miniapp/worker/` using the official Wrangler GitHub Action.
- It requires repository Actions secrets named `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Neither value is stored in source code or printed by the workflow. Creating this new Worker requires a token with Workers Admin; after creation, access can be narrowed to the specific Worker with Workers Editor where supported.
- The user has created and saved an Account API Token scoped to `Specified Workers` → `gold-bot-miniapp-market-proxy` with the `Editor` role and a 90-day expiration. The token value must never be sent in chat or committed. GitHub repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are still awaiting confirmation; their presence cannot be inspected through the connected GitHub integration. The workflow has not been dispatched and the repository proxy code has not yet been deployed.
- Creating a new Worker generally requires Cloudflare Workers product `Admin` permission; editing/deploying an already-created Worker can use `Editor` scoped to that Worker. Use the narrowest account/Worker scope possible. See Cloudflare authorization docs.

## Safety invariants
- No FadeHost production changes, no bot runtime or DB changes, no strategy/risk changes.
- No real orders; `REAL_TRADING_ENABLED=False` remains unchanged.
- Never put Telegram bot token, BingX API secrets, private data, or DB files in the static site.
- Do not configure BotFather until the HTTPS URL is actually verified.


## Current Worker deployment update (2026-12-20)
- The user created the Worker resource `gold-bot-miniapp-market-proxy` in Cloudflare and added GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- Deployment workflow run #50553546521, attempt 2, succeeded: https://github.com/danil0555/gold-bot/actions/runs/50553546521.
- Cloudflare deployed version `e05dd88c-3a9f-424f-87f1-c1331b583e8f` at https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- `miniapp/worker/wrangler.toml` compatibility date changed to `2026-12-18` after Cloudflare rejected the prior future date.
- Frontend API meta URL was set to the deployed Worker endpoint in commit `106bb9fea01b68497f6f11bdce89c36c0dee9a1b`. The corresponding Pages publication and browser-level CORS/live-data verification are not yet confirmed.
- Do not claim live prices until the published page is loaded and the Worker returns all 14 symbols with the expected CORS header. Signals, chart, bot status and settings remain demo/static; only the market ticker/watchlist can become live.
- No FadeHost production, database, strategy, risk, or trading-order changes. Real orders remain disabled.


## Verified current state — 2026-12-20 (supersedes earlier pending notes)
- GitHub Pages was successfully published from the main workflow, which checks out the approved research/telegram-mini-app branch and copies only the three static frontend files. Successful run: #50554250523. Public URL: https://danil0555.github.io/gold-bot/.
- The deployed Cloudflare Worker is https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev.
- Live integration smoke test succeeded in Mini App validation run #50554338101: request sent with Origin: https://danil0555.github.io, HTTP response was successful, CORS header matched exactly, all 14 approved symbols were returned, and each price/change field passed numeric validation. Log reported: Live proxy OK: 14 symbols; source=BingX public USDⓢ-M ticker.
- This verifies the Worker-to-BingX public ticker path from GitHub Actions and the configured CORS response. It does not yet verify the page loaded inside the Telegram iOS WebView or that Telegram's menu button has been configured.
- Only market ticker/watchlist quotes are live-capable. Chart, sample LONG/SHORT cards, bot status and settings remain demo/static. There is no authenticated API for personal signals or bot data.
- Next user-only setup: configure the Telegram BotFather menu button to open the public URL. Do not expose personal data or add order controls.
- No FadeHost production, database, bot strategy/risk, or order changes; real orders remain disabled.
