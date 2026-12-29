# Render preview created and deployed — 2026-12-29

## Authorization and resource
- User explicitly approved creating a temporary free Render preview for Telegram iPhone verification.
- Render workspace: My Workspace (`tea-dc4n7bl6e07s73fu1u00`).
- Created static site `gold-bot-miniapp-pr353-preview`, service `srv-dcpvcpjl550s73d26iug`.
- URL: https://gold-bot-miniapp-pr353-preview.onrender.com/
- Dashboard: https://dashboard.render.com/static/srv-dcpvcpjl550s73d26iug
- Source: `danil0555/gold-bot`, branch `feature/miniapp-trade-ws-integration-v2-20261229`, root `miniapp`.
- Build command: `bash preview/render-build.sh`; publish path `dist`.
- Auto deploy is OFF (`autoDeploy=no`), PR previews OFF. This prevents unreviewed feature-branch pushes from silently changing the test page.
- Initial deploy `dep-dcpvcq3l550s73d26jk0` completed LIVE. Render events: build_ended succeeded and deploy_ended succeeded at 2026-12-29T18:05:52Z. Commit deployed: `60068b50933b2444453f1447cf23368919c9c9a1`.
- The build uses the repository's isolated preview script: public REST API endpoints and private/account data APIs are blanked/guarded, Worker and Collector code are excluded, Telegram notifications and orders absent; a preview banner states the limitations and reports whether Telegram WebApp initData context is present without reading/sending its value.
- Cost: Render's official pricing states static sites have no monthly instance/compute charge. Workspace allowances apply: Hobby includes 5 GB outbound bandwidth and 500 standard build pipeline minutes/month; overages may be billed if payment/billing settings permit. Official sources: https://render.com/hosting/static-sites and https://render.com/pricing. The reported `buildPlan=starter` is the build pipeline tier, not a paid always-on compute instance.
 
## Verification state
- Render control plane confirms build and deploy succeeded and service is live.
- External HTTP reachability could not be independently verified from the current inspection environment: web fetch could not access the host and the container's DNS lookup failed. Do not claim browser-level HTTP success yet.
- Automated Chromium/mobile WebKit tests from GitHub Actions remain passed on code SHA `54f6d335252765ae60c6c84b8271d6601dc5b455` (run #52580180960); this is not a substitute for testing the hosted page in Telegram iOS WebView.
- Existing BotFather menu URL was not changed. Production Pages URL, working Telegram bot configuration, Cloudflare Worker/Collector, FadeHost, bot runtime, DB, and trading settings were not changed. No merge or production publication.
 
## Next gate
1. User opens the preview URL in Safari and confirms it loads.
2. To test Telegram's actual WebApp context, the URL must be launched as a Mini App from a Telegram Web App button. The current bot's menu button still points at production. Do not change BotFather or the working bot's menu URL without separate explicit authorization; alternatively use a separate test bot if the user has one.
3. After the user's iPhone test, review any screenshots/issues, fix on feature branch, rerun exact-head CI. Keep PR #353 Draft/unmerged and preview auto-deploy OFF.
