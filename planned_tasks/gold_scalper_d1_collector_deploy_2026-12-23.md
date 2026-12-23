# GOLD SCALPER — D1 collector deployment checkpoint
Date: 2026-12-23

## Confirmed
- User created a separate Cloudflare D1 database named `gold-scalper-research`.
- Database ID: `8f2c116c-6342-4e90-b34f-70d162207d00`.
- The ID is committed in `miniapp/gold-collector/wrangler.toml` on `feature/gold-scalper-module` (commit `277888a272d509d0632a97119bcc3424a6b93745`).
- Binding: `GOLD_RESEARCH_DB`; Worker: `gold-scalper-shadow-collector`; cron: every 5 minutes UTC.
- Collector validation passed (run `51202423989`).
- Mini App prototype validation passed (run `51202423987`); browser tests passed. Live proxy smoke was skipped because this feature branch is not deployed.

## Deployment gate added
- Workflow: `.github/workflows/gold-collector-deploy.yml`.
- Manual dispatch only; requires explicit boolean confirmation and only runs on `feature/gold-scalper-module`.
- Workflow runs collector tests, applies `migrations/0001_init.sql` remotely, deploys the separate Worker, then checks the health endpoint.
- It uses the existing GitHub Actions environment `miniapp-worker-production` and secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`.
- The Cloudflare API token must have both Workers Scripts edit and D1 edit permissions. If the current token has only Workers permission, the deployment will stop at the migration step; update the GitHub environment secret with a token scoped to both resources.

## Still not active
- The workflow has not yet been run; the Worker is not confirmed deployed.
- D1 migration and first scheduled writes have not yet been verified.
- Do not claim background collection until successful deployment and non-empty `collection_runs` / `gold_candles` are observed.
- Exact BingX contract symbol `NCCOGOLD2USD-USDT` remains unverified against the live account-facing GOLD(XAU)-USDT instrument. Collector fails closed and does not fall back to XAUT.
- No forecasts, paper fills, PnL, or model training are produced by this collector.
- No changes to `main`, production Strategy B, FadeHost, production DB, leverage settings, or real orders.
