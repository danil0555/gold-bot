# Read-only market proxy (Cloudflare Worker draft)

This Worker is an optional edge proxy for public BingX futures ticker data. It is not deployed.

## Security / behavior
- Public market data only. No BingX credentials, Telegram bot token, account endpoints, or order endpoints.
- Strict single-origin CORS allowlist via `APP_ORIGIN`; requests without the exact Origin are rejected.
- Only the bot's 14-symbol watchlist is accepted.
- Normalizes symbol lists before caching; edge cache TTL is 10 seconds.
- Upstream timeout is 8 seconds; upstream failures return sanitized 502 responses.
- No arbitrary URL proxying and no user-controlled upstream host.
- This is not a user-authentication endpoint and must not be used for personal bot data or signals.

## Deployment automation
- A manual-only GitHub Actions workflow exists at `.github/workflows/miniapp-worker-deploy.yml` on `research/telegram-mini-app`.
- It requires the user to dispatch it and explicitly check `confirm_worker_deploy`; it only runs from that branch and requires GitHub repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- No secrets have been configured or verified, and the workflow has not been run.

## Deployment prerequisites
1. Choose and publish the static Mini App HTTPS origin.
2. Set `APP_ORIGIN` to the browser origin only: `https://danil0555.github.io` for this GitHub Pages site. Do not include `/gold-bot/`; CORS `Origin` headers never contain URL paths.
3. Deploy the Worker and verify the upstream BingX call from Cloudflare. GitHub Actions runner currently receives HTTP 403 from BingX, so Worker egress is not yet proven.
4. Test CORS from the actual Telegram Mini App origin.
5. Only then change the frontend API base URL to the deployed Worker URL.

Do not deploy until the static frontend origin is known and reviewed.
