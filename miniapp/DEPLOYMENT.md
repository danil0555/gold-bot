# Mini App publication (manual, public)

## Current state
- The frontend is a static prototype. Market quotes, chart, signals and settings are still demo unless a verified read-only market proxy is configured.
- The Cloudflare Worker is a separate, un-deployed draft. Its source is not included in the public Pages artifact.
- Telegram WebApp SDK is loaded and `ready()` / `expand()` are called when the app is opened inside Telegram.
- There is no `initData` verification backend yet. Do not expose personal signal history, user settings or account data until a server validates Telegram `initData`.

## What publication means
GitHub Pages is public on the internet. Publishing this build exposes only `index.html`, `styles.css`, and `app.js` from this folder. It does not expose Worker source or planned-task documents through the Pages site. The Git repository itself may already be public.

## One-time repository setting
A repository administrator must open:
https://github.com/danil0555/gold-bot/settings/pages

Under **Build and deployment → Source**, select **GitHub Actions** and save. The automatic enablement attempt from Actions was blocked with `Resource not accessible by integration`, so this one-time repository-owner setting cannot be completed by the connected GitHub integration.

On iPhone: open the link above in Safari, sign in to GitHub, tap **Configure** or **Build and deployment**, choose **GitHub Actions** as the source, then save. If GitHub asks to select a publishing source, do not choose a branch; choose **GitHub Actions**.

## Explicit publication approval
The workflow `.github/workflows/miniapp-pages.yml` is manual-only. It runs only from `research/telegram-mini-app` and only when the boolean input `confirm_publication` is checked. The default is false; a run without approval does not publish.

After the Pages source is enabled:
1. Open https://github.com/danil0555/gold-bot/actions/workflows/miniapp-pages.yml
2. Choose **Run workflow**.
3. Select branch `research/telegram-mini-app`.
4. Check `confirm_publication` only if public publication is approved.
5. Start the workflow. The successful deployment output provides the exact HTTPS URL.

Do not configure the BotFather menu button until the deployment URL has been verified. Do not publish production credentials, API secrets, private data, or real signal data in this static frontend.
