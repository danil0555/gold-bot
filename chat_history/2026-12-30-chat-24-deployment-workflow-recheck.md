# 2026-12-30 — Chat №24: повторная проверка GOLD Collector deployment workflow

## Проверенный Git state
- Repository: `danil0555/gold-bot`.
- Integration branch: `integration/miniapp-clean-main-20261230`.
- Last verified branch commit: `613c1992ba8eef6bd4fd4479fbdcb8de93dbbf45` (`docs: index chat 23 audit correction`).
- PR #355 remains open and Draft; not merged.
- PR URL: https://github.com/danil0555/gold-bot/pull/355.

## Exact source review
Fetched complete files from the integration branch:
- `.github/workflows/gold-collector-deploy.yml` (blob `68f5549ab422baed4afaab0108a3d5015e6bbdad`).
- `miniapp/gold-collector/wrangler.toml` (blob `536c6c6e4fd7ce74527355c4db076dccda648f9c`).
- `miniapp/gold-collector/README.md` (blob `0cf59381142f5faf860a8eb951ee8701feec8976`).
- `planned_tasks/gold-collector-deployment-workflow-reconciliation-2026-12-30.md` (blob `e7a403318048aebe477f572893e1a04301cd814c`).
- Fetched the complete deployment workflow again from `main`; it matches the unsafe workflow in the integration branch.

## Confirmed deployment blocker
The workflow checks out `feature/gold-scalper-module`, then validates that branch, applies its D1 migrations remotely, deploys its Worker and checks only `/health`. It does not deploy the reviewed clean integration source.

The current Collector config in the integration branch declares:
- Worker `gold-scalper-shadow-collector`.
- D1 binding `GOLD_RESEARCH_DB`.
- Database `gold-scalper-research`, UUID `8f2c116c-6342-4e90-b34f-70d162207d00`.
- Cron every minute.
- Per-user limiter 1/10 seconds and per-location limiter 3/10 seconds.
- Paper Engine default false.

The current integration migration chain is 0001–0007 and differs semantically from the old feature branch's 0001–0005 chain. The current Mini App requires `/api/forecasts`, `/api/entry-check`, `/api/telegram/subscribe`, and `/api/telegram/unsubscribe`; the old feature source does not implement these routes.

## Decision
- Do not dispatch the existing workflow.
- Do not apply D1 migrations or deploy a Worker.
- Do not infer remote D1 state from Wrangler config or README history.
- The next safe technical step is to design a replacement deployment path that pins the reviewed source SHA and performs a read-only remote migration-journal/schema preflight before any write-capable operation. Migration and Worker deployment must be independently gated; a generic `/health` check is insufficient.
- Cloudflare read-only account audit remains subject to separate explicit user authorization. No Cloudflare credentials or account operations were used in this chat.

## Production boundary
No production Pages publication, Worker deployment, D1 migration/write, secret mutation, Telegram subscription change, FadeHost activation, bot DB/runtime change, strategy/risk change or exchange order occurred.
