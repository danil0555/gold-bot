# Planned task — finish multi-market Mini App integration (2026-12-27)

## Priority

Finish integrating existing research into the working Mini App before collecting any more market data.

## Current implementation

PR #347: https://github.com/danil0555/gold-bot/pull/347  
Branch: `feature/gold-multiasset-miniapp-ui-20261227`  
Base: `research/telegram-mini-app`  
Cloudflare Worker Production branch: `feature/gold-scalper-module`

GOLD / SOL / SUI / ETH selector is implemented. GOLD forecast, Telegram, model-bias and virtual-ledger panels remain GOLD-only. Crypto uses public candles and order-book snapshots only. Shared past-only detector shows compression, impulse, breakout and failed-breakout observations independently for LONG and SHORT. No crypto forecasts, trade authorization, hard filters or PnL claims.

## Exact-head validation

Code head `a334e37d1c13df7a15719d4099abe08dcc0010f6`:

- Browser + root Mini App + live read-only proxy smoke #52093730380: SUCCESS (Chromium + mobile WebKit).
- API/security #52093732213: SUCCESS.
- Static Pages artifact build #52093732312: SUCCESS; publish SKIPPED.
- GOLD shadow collector validation #52093732224: SUCCESS; no capture job run.
- Synthetic detector tests cover all four event families, both reversal directions, zero volume and M1 gaps.

## Remaining work

1. Reconcile the asynchronous Cloudflare Worker build check. It is not a successful deployment. Its Wrangler config has an empty `[previews]` block despite a production D1 binding; official Cloudflare docs require Preview-safe resource bindings. The actual build log is inaccessible, so the cause remains unconfirmed.
2. Do not bind a Preview to production D1. Creating a separate remote Preview database, applying migrations, or changing Cloudflare settings requires separate explicit approval.
3. Keep the existing 90-day M1 archive and two forward-capture sessions as the current evidence. Do not trigger new captures.
4. Ask for explicit approval before merging PR #347 into the research Mini App branch. Ask separately before Pages publication or any Worker/D1 deployment.

## Acceptance

- Chromium and mobile WebKit tests pass for GOLD → SOL → SUI → ETH → GOLD.
- Delayed response races cannot cross-contaminate market views.
- Crypto shows public observations only; all GOLD-specific forecast/Telegram/ledger panels are hidden.
- Event discovery remains broad, past-only and independent of LONG/SHORT; gaps are not synthesized and volume does not filter candidates.
- No production deployment or market-data collection is triggered.


## Follow-up — current status (2026-12-27)

- Current PR head `ac6988eaca5fe56e8e14796c0404d897759553f2`; PR remains Draft/open/unmerged.
- Exact-head browser, API/security, static artifact build and collector validation all SUCCESS (#52093957520, #52093957568, #52093957552, #52093957573). Browser live-proxy substep was skipped for this PR event; Pages publish was skipped.
- Cloudflare Worker Preview check failed and explicitly reports Not deployed (build `3fe3bd5c-eafc-41e7-ad56-e0d85d0f4367`). Likely root-directory mismatch: dashboard screenshot showed blank root while Wrangler config is in `miniapp/gold-collector/`. Cloudflare docs require the monorepo Worker root directory to point to the folder containing its Wrangler config. This is a strong diagnosis, not confirmed from private logs. See https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ and https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/.
- Preview D1 isolation is a separate blocker. Never use production D1 for Preview; separate database creation/migration and dashboard edits need approval.
- Merge alone does not publish Pages; publication has a separate manual confirmation gate. Do not merge, publish, or deploy without the respective approval.
- No new market capture. No production changes.


## Exact-head check and focused review — 2026-12-27 10:30 UTC

- Current head `9b589dda821d262e68227304ab320bfebbc5509d`; PR #347 remains OPEN / Draft / unmerged.
- Exact-head checks: browser #52095069452, API/security #52095069458, static artifact build #52095069459 and collector validation #52095069451 all SUCCESS.
- Static artifact #17970685333, 110,986 bytes, SHA-256 `ba64240e98c40a2d84ed0240cfb16fc3e4bc6d8ce26b3a6c8da6cb7fd6be0010`. Build/upload passed; publish job SKIPPED. No live Pages update.
- Cloudflare Worker Preview still Failed / Not deployed on this head (build `256e3d3a-ab9f-479e-8377-d122b4d980d5`). Root-directory diagnosis is still unconfirmed; Preview must never use production D1.
- Focused review found no confirmed critical issue in market allowlists, read-only crypto endpoints, GOLD/crypto UI isolation, stale-request guards or closed-M1 detector. No claim of complete defect-free status.
- Next boundary: do not merge PR #347, publish Pages, alter Cloudflare/D1 or deploy Worker without separate explicit approval. Do not start new data collection.


## User approval and merge — 2026-12-27

- User explicitly approved continuing the integration, merge and publication work.
- PR #347 squash-merged into `research/telegram-mini-app` as `f46380b7dba60825cd52ed906d78caaab5d94e2d`; production/main unchanged.
- Exact pre-merge head `be36692b92358f91f83b965b9e0acb8e0e55634e`: browser, API/security, static artifact build and collector validation all SUCCESS.
- Static Pages publication is being triggered via the approved `[publish-approved-miniapp]` push marker. Push path cannot run the Worker deploy job; it is restricted to manual workflow_dispatch.
- No Worker deployment, D1 change, secrets, Cron, Telegram, FadeHost, Paper Engine, real trading or new data capture. Do not deploy the GOLD collector Worker with its one-minute Cron as part of static publication.


## Deployment result — 2026-12-27

- PR #347 merged into `research/telegram-mini-app` as `f46380b7dba60825cd52ed906d78caaab5d94e2d`.
- Pages publication succeeded in run #52096044576; URL `https://danil0555.github.io/gold-bot/`. Static package excludes Worker and collector source.
- Post-merge browser validation #52095986206 succeeded in Chromium and mobile WebKit; live public proxy smoke returned 14 ticker symbols, 20/20 BTC depth levels and 120 BTC 15m candles.
- GOLD shadow collector deployment #52096149465 succeeded; deployed version `05918b3c-240b-45a9-a768-4c675a0dd524`; health check passed; one-minute Cron active. Remote schema and FK checks passed before deploy; no migration executed.
- Worker writes only to dedicated research D1; `GOLD_PAPER_ENGINE_ENABLED=false`; no exchange orders. Telegram secret installed for authenticated opt-in alerts only.
- Scheduled GOLD-only public data collection is active. Multi-asset forward capture remains stopped. Production/main branch, FadeHost and real trading unchanged.
- Cloudflare PR Preview settings remain unmodified; direct production Worker deployment succeeded independently.


## Collector runtime health follow-up

- Initial post-deploy HTTP 200 returned an old health payload; deployment workflow was strengthened to assert exact runtime fields with no-cache retries.
- Re-deploy #52096383869 SUCCESS; strict health contract passed. Current version 5db60f87-9dab-4c8a-93de-ca4e2824ee5b, one-minute Cron, paper engine false, Telegram configured, dedicated D1 only, no exchange orders.
- Follow-up task: audit first scheduled D1 capture rows and forecast cycle results. Health endpoint success alone does not prove that market-data collection is succeeding.


## First scheduled-cycle audit result

- Read-only D1 audit #52096552711 SUCCESS (27/27 steps).
- Since Worker version 5db60f87: 2 scheduled runs, both successful, zero failures. New provenance: 2 each for M1, M5, contract specs and quotes.
- First new forecast was OBSERVATION and resolved AMBIGUOUS (entry and barrier touched within the same candle); not counted as win/loss. No new signal or Telegram outbox rows in last 24h.
- Telegram bot token identity verified; one subscription row exists but enabled_count=0. Preserve the opt-out; do not send alerts until the user voluntarily enables subscription in Mini App.
- D1 FK check clean; depth history 63 snapshots with zero request/response-order violations. Keep the collector under observation; this sample is too small to infer strategy performance.


## Initial live data-quality audit

- Audit #52096552711 SUCCESS (27/27 read-only checks). Since Worker version 5db60f87: 2 scheduled cycles SUCCESS, 0 failures; new M1/M5/contract/quote provenance 2 captures each.
- New forecast gold-1798368000000 was OBSERVATION, outcome AMBIGUOUS (entry and barrier in one candle). No new SIGNAL or Telegram outbox row in last 24h. D1 has 1 Telegram subscription, 0 enabled; preserve opt-in state.
- Telegram token verified as @ZolotoAnalitiiikBot; Worker health mode and safety fields match source. FK integrity clean; 63 historical depth snapshots have zero request/response order violations.
- Expanded live public-proxy smoke to exercise SOL/SUI/ETH depth and 1m candles; run #52096820616 is pending.


## Live multi-market proxy verification complete

- Run #52096820616 SUCCESS: Chromium + mobile WebKit browser tests, root Mini App smoke, syntax and static/security checks passed.
- Live proxy: 14 tickers; BTC depth 20/20 and 120 candles; SOL/SUI/ETH each depth 20/20 and 50 valid 1m candles. No upstream rate-limit fallback.
- Existing deployed proxy supports the newly exposed observation markets; no Worker redeploy required.


## Follow-up — unified shell and research state (2026-12-27)

- PR #347 was merged only into research/telegram-mini-app; it did not change production main.
- The approved unified Mini App shell is under PR #348: https://github.com/danil0555/gold-bot/pull/348. Branch feature/unified-miniapp-shell-20261227, base research/telegram-mini-app, latest recorded head 9d6b4f618168cccfdd6b4f858aab74ad81ecf3de; PR remains OPEN/DRAFT/unmerged.
- Separate research PR #349: https://github.com/danil0555/gold-bot/pull/349. Branch research/gold-profitability-logic-20261227, latest recorded head 5c103497b97f7dca1d587a76de5c0db11a96a366; PR remains OPEN/DRAFT/unmerged.
- PR #349 now has a reproducible offline replay CLI using the exact shared detector and context modules, symmetric first-touch labels, M1/M5/M15/H1 point-in-time context and event-side alignment cohorts. It also replays the two existing SOL/SUI/ETH microstructure captures. No new capture was started.
- Research result: generic M15/H1 direction alignment did not show a stable cross-asset improvement; trade-flow correlations varied by session; keep context/flow as explanatory read-only annotations only. No probability, ranking filter or entry permission is justified.
- Keep PR #348 UI work and PR #349 research isolated. Do not merge either, publish Pages, deploy Worker, mutate D1, enable Telegram/Paper Engine, connect an exchange account or send orders without the separate approval gates.
- Continue integrating a coherent Mini App in the draft branch first; only publish after complete UI, data, security and mobile browser validation and explicit release approval.
