# 2026-12-27 — Unified Mini App shell, first implementation

## User-approved direction
The user approved the mobile-first preview at `/preview/` as the design direction and asked to continue the main Mini App work using it.

## Implemented on isolated branch
- Branch: `feature/unified-miniapp-shell-20261227`
- Draft PR: https://github.com/danil0555/gold-bot/pull/348
- Latest code HEAD at report time: `6edfca1693db47c93bc3af894a99de8e1f7cf930`
- Base: `research/telegram-mini-app`, base SHA `c71532e65d90e8576f1a0d2daffea97daf744043`
- Main navigation reduced to five items: Главная, Сигналы, График, Аналитика, Ещё.
- Research/strategy, learning, demo statistics, control and settings remain available through Ещё; their existing views and lazy loaders were retained.
- Added a global market switcher: GOLD, BTC, ETH, SOL, SUI and ВСЕ РЫНКИ. Crypto selection updates the existing active chart market; GOLD opens the existing dedicated GOLD SCALPER module; ВСЕ РЫНКИ jumps to the complete market list.
- Main shell colors and cards moved toward the approved preview's midnight navy / warm gold / rounded-card visual language.
- Existing API and market-data logic retained.

## Validation
- Mini App read-only API validation on initial implementation SHA `54c9fc3d87c94332d15306b96fe8ffce360f5346`: run #52104606085 SUCCESS.
- Static GOLD Pages artifact build on initial implementation SHA: run #52104606057 SUCCESS; publish was correctly skipped for PR.
- Full browser validation on the initial SHA was still running at checkpoint (#52104606081).
- Latest visual-style HEAD `6edfca1693db47c93bc3af894a99de8e1f7cf930` has fresh validation runs queued/in progress: #52104695315, #52104697779, #52104697785, #52104697855. These exact-HEAD checks must finish before considering the implementation ready.
- No production Pages publication has been performed for PR #348.

## Safety / unchanged systems
- Read-only public market data only. No private/account endpoints, exchange keys, orders, position management or account connection.
- No Worker deployment, D1 migration, Telegram subscription activation, Paper Engine activation, FadeHost, `main.py`, production branch or production database changes.
- Existing GOLD module remains separate for now; the global GOLD selector routes to it. A deeper shared-shell integration is a later step after this navigation increment is validated.

## Next steps
1. Wait for all checks on exact HEAD `6edfca1`; fix any regressions.
2. Add focused assertions for the five primary tabs, More-section navigation, global market switcher, and GOLD route if current browser suite does not cover them.
3. Inspect the GOLD page's header and market selector and align its return/navigation behavior with the main shell without changing forecast semantics.
4. Only after exact-head validation, request review/merge approval; keep Pages publication separate and explicitly gated.
5. Continue toward shared market-aware home/signals/chart/analytics while preserving GOLD-specific forecast and crypto observation semantics.
