# GOLD Telegram alerts vs Mini App forecast history — 2026-12-26

## User report
User reported many overnight Telegram notifications, but only five visible forecasts in Mini App and no right/wrong statistics. Treat as a data-integrity and observability issue, not as strategy validation.

## Read-only remote audit
Workflow: https://github.com/danil0555/gold-bot/actions/runs/51787955936 — SUCCESS.
All remote D1 commands were SELECT-only; every query reported `changed_db=false`, `rows_written=0`. No schema/data writes.

Last 24h snapshot at audit time:
- `gold_forecasts`: 177 rows; 156 `SIGNAL`, 21 `OBSERVATION`.
- `gold_telegram_outbox`: 150 rows, all status `SENT`.
- All 150 outbox rows joined to 150 unique forecast IDs; `missing_forecast_fk=0`.
- Latest 50 outbox/forecast join sample showed the alerts reference persisted forecast rows.
- 34 collection cycles since the latest provenance-deployment audit boundary succeeded, 0 failed.
- Historical earlier deployment-window failures remain 15 BingX 100410 errors; no new post-provenance failures in the latest observed window.

Interpretation:
1. GOLD Worker alerts are enqueued only after the forecast INSERT, and outbox has a FK to `gold_forecasts`; the audit confirms no GOLD Telegram-to-D1 orphan in the 24h sample.
2. The GOLD server-history UI requested only `limit=20`; the server history CSS reused a 230px scroll container, making only a few rows visible without obvious pagination. This is a credible explanation for the user's “five forecasts” observation, but not proof that the currently published Pages build already includes the research-branch UI.
3. Main bot personal signals are a separate system: `miniapp/app.js` loads `/api/v1/me/signals/active|history`; GOLD server forecasts are fetched from the Cloudflare Worker `/api/forecasts`. These datasets are not automatically merged. If the overnight notifications were from the main bot rather than GOLD Collector, they are not represented in GOLD D1.
4. Server forecast UI currently labels only `SIGNAL` or `OBSERVATION`; it does not calculate TP/SL outcomes. User's missing right/wrong statistics are a real feature gap.

## Research-branch UI/API change (not deployed)
- `GET /api/forecasts` now supports `limit` + `offset`, returns `total`, `has_more`, `next_offset`.
- GOLD UI now displays loaded/total counts, has explicit “ЗАГРУЗИТЬ ЕЩЁ” pagination, and server history is no longer hidden inside the 230px local-history scroll region.
- Added Worker route test for pagination.
- This remains research-branch code; no Worker deployment or Pages publication.

## Outcome-statistics design required next
Implement server-side, deterministic evaluation for each persisted forecast, separate from Paper Engine and real orders:
- Evaluate only fully closed M1 LAST_PRICE candles after the forecast slot.
- Track whether entry zone was reached before TP/SL.
- Suggested terminal states: `TP_HIT`, `SL_HIT`, `NOT_TRIGGERED`, `EXPIRED`, `AMBIGUOUS`, `DATA_GAP`.
- If TP and SL (or entry and exit levels) are both touched in one OHLC candle and intrabar order is unknowable, mark `AMBIGUOUS` and exclude from hit-rate denominator; never invent sequence.
- Only resolve after expiry or an observed terminal event; preserve source candle capture provenance where available.
- Show counts for resolved, pending, not triggered, ambiguous/data-gap, TP, SL and net/fee-aware results only where historical contract metadata supports calculation. No false PnL from OHLC or sampled quotes.
- Keep this independent of `GOLD_PAPER_ENGINE_ENABLED`; do not activate virtual ledger.

## Next diagnostic distinction
Need establish whether user's overnight Telegram notifications came from the GOLD Collector messages (text begins “GOLD SCALPER · LONG/SHORT”, contract NCCOGOLD2USD-USDT) or the main bot's multi-symbol signal messages. This distinction determines which backend's history must be reconciled. Ask one short clarifying question only if needed; do not make user repeat project details.

## Safety
No migration 0006/0007 applied; no D1 writes, Worker/Cron deployment, Pages publication, FadeHost/main edits, secrets changes, Paper Engine activation, real orders, or PR merge.


## Follow-up implementation — research branch only

- Server forecast API now supports `limit` / `offset`, returns total count and page metadata. UI displays loaded/total counts, explicit load-more button, and the server history is no longer constrained by the local 230px scroll panel.
- Added `forecast-outcomes.mjs`: deterministic classification using fully closed M1 LAST_PRICE OHLC candles only. It tracks entry-zone touch before TP/SL, and terminal states TP_HIT, SL_HIT, NOT_TRIGGERED, EXPIRED, AMBIGUOUS and DATA_GAP. Missing candle intervals and intrabar ambiguity fail closed.
- Added pending-outcome columns and index to draft migration 0006, plus Worker resolver `resolvePendingForecastOutcomes` called by the forecast cycle. The resolver persists terminal results and links the outcome candle to a capture manifest when available.
- API aggregate stats separate SIGNAL from OBSERVATION, so Telegram-eligible signals are not mixed with non-alert observations. UI displays TP, SL, untriggered, pending and excluded ambiguous/data-gap counts. TP_HIT is a price-barrier classification, not proof of fill or realized profit; no fee-aware PnL is claimed.
- Worker test run #51788608160 SUCCESS at code head `7958bcfbc5ed96f214305c80eb1ce7a7645dd8de`, including evaluator and persisted outcome resolution tests. Later aggregate API summary changes are being validated in #51788651231 (pending at this log update).
- Migration 0006 now includes 12 forecast columns (evaluation timestamp/run, four source capture references, six outcome fields). Remote D1 remains on 0005; migration and Worker deploy gates remain separate and unapproved. Pages publication also skipped.
- No D1 writes, migration, Worker/Cron deploy, Pages publication, FadeHost/main edits, Paper Engine activation, real orders or PR merge.


## Approved rollout — 2026-12-26

User explicitly approved migration 0006, isolated GOLD Collector Worker deployment and Mini App publication.

- Migration commit `8730e2d3f81125b8316e1c38120ced04fee41c3f`; D1 migration workflow [#51789126101](https://github.com/danil0555/gold-bot/actions/runs/51789126101) SUCCESS. The workflow validated local tests, confirmed dedicated D1 credentials, verified base provenance schema and pre-migration state, applied only migration 0006, then verified all 12 forecast lineage/outcome columns and clean foreign keys. Migration adds evaluation timestamp/run and source capture references plus conservative outcome fields. No historical contract data was fabricated.
- GOLD Collector Worker deployment [#51789218175](https://github.com/danil0555/gold-bot/actions/runs/51789218175) SUCCESS. Local collector/evaluator tests, credentials, remote schema readiness and FK integrity passed before deployment; health endpoint passed after deployment. Cron remains once per minute. Deployment contains the resolver for pending forecast outcomes.
- Market proxy + Pages publication [#51789299385](https://github.com/danil0555/gold-bot/actions/runs/51789299385) SUCCESS. Read-only market proxy deployment passed live GOLD contract and fresh M1 candle checks; static Mini App/GOLD files were assembled, uploaded and published.
- Mini App browser validation [#51789126110](https://github.com/danil0555/gold-bot/actions/runs/51789126110) SUCCESS; Collector validation [#51789218132](https://github.com/danil0555/gold-bot/actions/runs/51789218132) SUCCESS; static preview [#51789218200](https://github.com/danil0555/gold-bot/actions/runs/51789218200) SUCCESS.
- Safety: no FadeHost/main edits, no secrets changes, no Paper Engine activation, no real exchange orders, no PR merge. Paper Engine remains disabled; real orders remain disabled.
- Outcome labels are conservative closed-M1 LAST_PRICE OHLC barrier classifications, not exchange fills or realized PnL. Ambiguous intrabar sequences and data gaps are excluded. SIGNAL aggregates remain separate from OBSERVATION.
- A post-rollout read-only D1 audit has been triggered to verify outcome counts, current collection and FK integrity. Until that audit completes, do not claim a particular number of evaluated TP/SL outcomes or profitability.
- The public Mini App is now published at https://danil0555.github.io/gold-bot/gold/. Reload it fully in Telegram to fetch the new assets. The forecast list should expose pagination and outcome labels; initial summary may still show many PENDING while the one-minute collector resolves eligible forecasts.


## Post-rollout read-only audit — 2026-12-26

- Audit [#51789615517](https://github.com/danil0555/gold-bot/actions/runs/51789615517) SUCCESS. All audit SQL was SELECT-only (`changed_db=false`, `rows_written=0`); remote FK integrity check passed. Worker health and `/api/forecasts?limit=5` smoke checks passed.
- Deployed Collector Worker version: `2f96052f-543b-4269-a62b-23faad022a9e`; mode `scheduled-read-only-forecast`; Cron remains every minute; health reports `paper_engine_enabled=false` and `telegram_delivery_configured=true`.
- Outcome distribution at audit time, split by class:
  - SIGNAL: 38 `TP_HIT`, 46 `SL_HIT`, 57 `AMBIGUOUS`, 16 `EXPIRED`, 1 `PENDING` (158 total).
  - OBSERVATION: 8 `TP_HIT`, 6 `SL_HIT`, 7 `AMBIGUOUS`, 1 `EXPIRED` (22 total).
- For SIGNAL only, TP/(TP+SL) = 38/84 = 45.2% among the 84 unambiguous TP/SL barrier classifications. This is not a realized win rate: OHLC barrier touches do not prove order fills, and the 57 ambiguous + 16 expired + 1 pending are not included in that ratio. No fee/slippage/funding-adjusted PnL is claimed.
- Latest 25 forecast inspection confirms persisted terminal labels and reasons; recent examples include TP/SL barrier touches and explicit `ENTRY_AND_BARRIER_IN_SAME_CANDLE` ambiguity. API source returns `signal_outcome_summary` and `observation_outcome_summary` separately, plus pagination metadata.
- The audit found the single Telegram subscription row currently has `enabled=0` (0 enabled subscriptions). The 150 prior outbox rows remain SENT. New Telegram alerts will not be delivered until the user enables notifications again; do not silently change this setting.
- Main bot's multi-coin signal history is still a separate backend and is not included in these GOLD-only totals.


## 2026-12-25 continuation — deployed history UI audit and polling fix

- Rechecked the published Pages artifact from run #51789299385: the static publication completed successfully; its checkout commit was `28fb6ac5947595b6550f32bd231881ac121b6eb5`. Publication included the GOLD server-history UI source from the approved research branch.
- Rechecked read-only D1 audit #51789615517. D1 migrations report no pending work; forecast outcome distributions match the recorded post-rollout report; FK integrity check passed; all audit SQL had `changed_db=false` and `rows_written=0`.
- Confirmed a UI defect in `miniapp/gold/gold.js`: the 30-second `setInterval(loadServerForecasts, 30000)` called the initial-load path, resetting offset to zero and replacing the displayed list. This could discard pages the user had loaded and make history appear to shrink.
- Fixed on `research/telegram-mini-app` in commit `48d9fdf85bc76396419d3fbe42d4ea68a22bc17d`: periodic refresh now requests only one API row for fresh total/outcome aggregates and updates the summary without replacing loaded history or resetting pagination. Transient summary-refresh errors leave the visible history intact.
- Updated `miniapp/gold-collector/README.md` in commit `1cd08f61b4e9ae62fa441028570d3453b20c432f`: migration 0006 is documented as applied; the one-shot SQL migration is marked historical/immutable; audit counts, pagination and Telegram disabled-subscription state are recorded.
- Validation runs triggered by code commit: Mini App prototype validation #51791190701 and static preview #51791190735. At this checkpoint they were in progress; wait for final result before considering the UI fix validated.
- Worker deploy #51791190673 and full Pages publication #51791190706 were skipped by their approval gates. No Worker deployment, Pages publication, D1 write/migration, Telegram subscription change, FadeHost/main edit, Paper Engine activation, real order or PR merge was performed.
- Next: verify browser validation and static preview success; then review subscription timestamp and current UI state read-only. User must explicitly opt in to re-enable Telegram notifications.

- Follow-up cache safety: GOLD Mini App script URL version bumped to `gold-forecast-pagination-3` in commit `0e50f7529867f959d1a807186d50cc814462672e`, so the next approved Pages publication requests the corrected JS rather than reusing the prior Telegram WebView cache key.


## Validation complete — 2026-12-25

- Mini App prototype validation [#51791310586](https://github.com/danil0555/gold-bot/actions/runs/51791310586) SUCCESS on source commit `0e50f7529867f959d1a807186d50cc814462672e`.
- Passed Chromium browser smoke, mobile WebKit browser smoke, JavaScript syntax and deterministic Worker/frontend test suite, live market-proxy smoke, and static assets/API/security-boundary validation.
- Static preview build [#51791310537](https://github.com/danil0555/gold-bot/actions/runs/51791310537) SUCCESS; live GOLD contract and fresh M1 data checks passed; static artifact assembled and uploaded. Its publish job was SKIPPED by design.
- Full Pages publication [#51791310556](https://github.com/danil0555/gold-bot/actions/runs/51791310556) SKIPPED by approval gate. Worker deployment [#51791310516](https://github.com/danil0555/gold-bot/actions/runs/51791310516) SKIPPED by approval gate. No production deployment has occurred for the polling/cache fix.
- Source is validated and ready for an explicitly approved Pages publication. Worker redeploy is not required for this frontend-only fix.
- Telegram subscription remains disabled in D1; no changes or test messages were sent.


## Approved Pages-only publication — 2026-12-26

- User explicitly approved publication of the validated GOLD Mini App frontend.
- Before release, `.github/workflows/miniapp-pages.yml` was decoupled so push-triggered `[publish-approved-miniapp]` runs publish static Pages only. `deploy_worker` now requires a separate explicit workflow_dispatch approval; Pages no longer depends on the Worker job.
- Release commit: `be3dbf5f7bc1bbea26674b4c6f0031ae1b0ca3f8` — `release(gold): publish approved static Mini App only [publish-approved-miniapp]`.
- Pages workflow [#51791606101](https://github.com/danil0555/gold-bot/actions/runs/51791606101) SUCCESS. Jobs: `publish` SUCCESS; `deploy_worker` SKIPPED.
- Static preview #51791606073 SUCCESS. Collector deploy #51791606138 SKIPPED.
- Static artifact assembly and upload passed; deploy-pages step completed successfully.
- Published Mini App: https://danil0555.github.io/gold-bot/gold/
- No Worker deployment, D1 migration/write, Telegram subscription change, Telegram test message, FadeHost/main edit, Paper Engine activation, real exchange order, or PR merge.
- Browser validation #51791310586 and static preview #51791310537 had already passed against the cache-busted source.
- User action after release: fully close Telegram Mini App, then reopen it from the bot menu so Telegram WebView fetches the new JS asset key `gold-forecast-pagination-3`.
- Telegram subscription remains disabled (`enabled=0`) per last read-only audit; it requires explicit user opt-in from the Mini App. Do not silently enable.


### Validation follow-up — directional statistics

- Initial validation attempts exposed two incorrect expected values in the new test fixture (the side totals correctly include pending and DATA_GAP rows). The assertions were corrected; no production calculation change was needed.
- Cache keys were bumped in commit f6472c3767f9d5ece2ae4bc28731c5af1667ec6d: CSS gold-shadow-stats-8 and JS gold-directional-stats-4.
- Static preview #51792586737 (run 631) SUCCESS, publish step SKIPPED. It built the cache-busted UI; no Pages publication occurred.
- Latest validation #51792762047 (run 1936) is in progress at this checkpoint. The prior #51792586822 failure was due to fixture expected totals, now corrected in commit dfb1f17e90b3b8ede9111ca2f03d17bb7200ace1.
- Worker deployment #51792762114 SKIPPED by approval guard. No Worker, D1, Telegram subscription, Paper Engine, real-order, FadeHost/main or Pages production changes.


### Final validation — local directional statistics

- Mini App prototype validation #51793023132 (run 1938) completed SUCCESS: Chromium and mobile WebKit browser smoke tests, JavaScript syntax, live read-only market proxy smoke, static assets/API/security checks all passed.
- Static Preview #51793023162 (run 637) completed SUCCESS: live GOLD contract and fresh M1 data verified; static artifact assembled and uploaded. The publish job was SKIPPED by the production approval guard.
- Worker deployment #51793023185 (run 1325) was SKIPPED by its separate approval guard. No Worker deployment, D1 mutation/migration, Telegram subscription change, Pages production publication, Paper Engine activation, real order, FadeHost/main edit, secret change or PR merge.
- The local statistics panel retains the forecast list and shows total/closed, overall/LONG/SHORT Hit Rate, correct/incorrect/flat, TP/SL/horizon counts, neutral, pending and data-gap counts. Hit Rate excludes flat, pending, neutral and data-gap records. Same-candle TP+SL uses conservative SL-first classification; OHLC does not reveal intraminute barrier order, so this is a conservative proxy, not a fill reconstruction.
- Current branch head at this checkpoint: 4f3cca726e4bfcf390ccfde61ad2c4bd9a512656. Production Pages remains unchanged and needs explicit approval for this exact statistics build.
