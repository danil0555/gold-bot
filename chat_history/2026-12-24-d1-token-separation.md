# 2026-12-24 — Separate Cloudflare D1 migration credential

## Verified state

- The user supplied the complete visible Cloudflare API-token list. It contains `gold-bot-preview-diagnostic` (Workers / Workers Builds Configuration) and `Workers Builds - 2026-12-23 16:02` (Email Routing Rules / Workers Routes); neither is the D1 migration credential. The previously expected `CI/CD token for gold-bot-miniapp-market-proxy` was not present in the list shown. Do not ask the user to search for it again.
- Deploy workflow run [#51663532182](https://github.com/danil0555/gold-bot/actions/runs/51663532182) failed at the remote D1 migration step with Cloudflare API permission error 7500. Validation and credential-presence checks passed; deploy and health steps were skipped. No migration application or Worker/Cron deployment was confirmed.
- User previously explicitly authorized applying the two notification-only D1 migrations and deploying the isolated GOLD Collector with Cron. That authorization remains scoped to this intended deployment, but does not authorize unrelated production, Pages, paper-engine or real-trading changes.

## Change made

- Updated `.github/workflows/gold-collector-deploy.yml` on `research/telegram-mini-app` in commit `07e5d2c68c9ec5509adbaa6b62facc4f54df8946`.
- D1 migration step now uses a new, dedicated GitHub Environment secret `CLOUDFLARE_D1_API_TOKEN`.
- Worker deployment continues to use the existing `CLOUDFLARE_API_TOKEN` unchanged.
- Credential preflight now fails closed if either token is absent. Account ID and Telegram bot token checks remain.
- Re-read the committed workflow and verified: D1 uses the dedicated secret; Worker deploy uses the existing secret; preflight checks the new secret. Push-triggered deploy workflow run [#51664184794](https://github.com/danil0555/gold-bot/actions/runs/51664184794) was skipped by the explicit manual-approval gate. No deployment occurred from this code commit.
- Collector validation run [#51664184687](https://github.com/danil0555/gold-bot/actions/runs/51664184687) was still in progress at checkpoint; inspect its final result before proceeding.

## Next user action

- Create a dedicated Cloudflare API token with only `Account → D1 → Edit`, scoped to the account containing `gold-scalper-research` (Entire Account if that is the only resource scope offered). Do not add Workers permissions, Zone permissions, or broad account permissions.
- Add its value directly in GitHub → Settings → Environments → `miniapp-worker-production` → Environment secrets as `CLOUDFLARE_D1_API_TOKEN`. Never paste the token into chat or logs.
- Keep existing `CLOUDFLARE_API_TOKEN` unchanged for Worker deployment. Do not modify the two tokens shown by the user.
- Once the secret is saved, run the guarded workflow manually on branch `research/telegram-mini-app` with `confirm_gold_collector_deploy=true`. Before the retry, re-check remote migration state read-only if possible; stop if it differs from the two expected pending migrations `0003_contract_specs.sql` and `0004_telegram_alerts.sql`.

## Safety boundaries

- Optional paper-ledger migration remains outside the default migration directory and unapplied.
- `GOLD_PAPER_ENGINE_ENABLED=false`; real exchange orders remain disabled.
- No Pages publication, FadeHost/main production changes, secret disclosure, or Telegram test message was performed.
