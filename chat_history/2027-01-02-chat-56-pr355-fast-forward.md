# GOLD BOT — Chat #56: fast-forward обновление PR #355

Дата: 2027-01-02

## Разрешение и цель

Пользователь явно разрешил fast-forward обновить head-ветку исходного PR #355 до уже проверенного merge-коммита `32f940878fb96236ae46968074bcd846da44506c`. Разрешение касалось только обновления ветки PR; оно не разрешало merge PR в main или production deployment.

## Предварительная проверка

- Репозиторий: `danil0555/gold-bot`.
- Целевая ветка PR #355: `integration/miniapp-clean-main-20261230`.
- До операции ветка имела ожидаемый SHA `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- PR #355 был Draft/open/unmerged, head SHA совпадал с ожидаемой старой вершиной, base `main`.
- Целевой commit: `32f940878fb96236ae46968074bcd846da44506c`.
- У целевого merge commit два родителя в ожидаемом порядке:
  1. исходный протестированный PR head `c238db5d7fcd9a964b695c7ec1d307cfff19d251`;
  2. main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Сравнение old head → target: статус `ahead`, ahead_by=2, behind_by=0. Это корректный fast-forward. (Ранее при проверке была ошибочно указана цифра 318 — она относится к сравнению ветки с main, а не с исходным head; запись скорректирована до фактического ahead_by=2.)
- Операция выполнялась с `force=false` и expected_sha=`c238db5d7fcd9a964b695c7ec1d307cfff19d251`.

## Выполненное изменение и итоговая проверка

GitHub принял update_ref с success=true.

Итоговые подтверждённые refs:
- `integration/miniapp-clean-main-20261230` → `32f940878fb96236ae46968074bcd846da44506c`.
- PR #355: https://github.com/danil0555/gold-bot/pull/355 — open, Draft, unmerged; head SHA `32f940878fb96236ae46968074bcd846da44506c`, base `main`.
- `main` остался на `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- PR #364 остаётся closed/unmerged; он был временным CI PR и не является продуктовым PR.

## Унаследованная проверка точного SHA

Целевой SHA `32f940878fb96236ae46968074bcd846da44506c` ранее прошёл все пять exact-head CI workflows:
- Mini App integration #53314857727 — SUCCESS; syntax, deterministic Worker/GOLD tests, Mini App Chromium/mobile WebKit, GOLD SCALPER Chromium/mobile WebKit, asset validation and preview upload.
- Worker safety #53314857415 — SUCCESS.
- GOLD Collector/API contract #53314857666 — SUCCESS (14 steps).
- Read-only live GET smoke #53314857370 — SUCCESS.
- Python validation #53314857726 — SUCCESS (35 required deterministic steps). Optional synthetic/online research stages were skipped, not passed.
- Preview artifact #18473495260; SHA-256 `1e07c1ddfbc5e40b4b39eeff76697d1effe0e2ed0a8afe28560db3ca5865708c`; ZIP integrity was verified.

## Ограничения и не выполнено

- PR #355 не объединён с main; main не изменён.
- Никакой Pages публикации, Worker deployment, D1 mutation, Telegram/bot runtime change, secret/credential change, strategy/risk change или exchange order не выполнялось.
- Fast-forward изменил только Git ref head-ветки PR #355.
- После обновления ветки GitHub может запустить новый pull_request CI для обновлённого PR. В рамках этой операции не ожидали завершения нового run; успешные пять workflow выше относятся к тому же точному commit SHA, но были запущены через временный PR #364. Следует проверить новые PR #355 runs, если GitHub их создал, прежде чем рассматривать merge.

## Следующий шаг

Проверить новые CI runs PR #355, если они появились после обновления head; не выполнять merge или deployment без отдельного разрешения.


## CI automatically triggered by PR #355 head update (same product commit)

GitHub automatically ran pull_request workflows after the fast-forward. These workflows checked PR #355's synthetic merge commit `62c2097f450f29fb11d0a6932113969e60045973`, which merges the product commit `32f940878fb96236ae46968074bcd846da44506c` into unchanged main `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.

- Mini App Worker safety #53315548808 — SUCCESS.
- Python validation #53315548633 — SUCCESS; 35 required steps passed. Optional synthetic/online research stages skipped.
- Mini App clean integration #53315548632 — SUCCESS; all 16 steps passed, including Mini App Chromium/mobile WebKit and GOLD SCALPER Chromium/mobile WebKit, asset validation and preview upload.
- GOLD collector integration #53315548658 — SUCCESS (14 steps).
- External dependency smoke #53315548708 — FAILURE, and only this run failed among the five triggered workflows. Job #165112170992. Log shows:
  - GET-only smoke first validated `/health` (it proceeded to the next request, so health check passed).
  - `GET /api/forecasts?limit=1&offset=0` returned HTTP 503 with body `{"error":"forecast_history_unavailable"}`; smoke expected HTTP 200.
  - The smoke script `miniapp/gold-collector-live-smoke.mjs` performs GET only, no D1 writes or Telegram changes. Thus the failure is an external live Collector forecast-history availability/dependency issue, not a syntax/browser regression. Exact root cause inside the live service/database has not been diagnosed.
- New non-production artifact from Mini App run #53315548632:
  - ID `18472547927`, name `miniapp-clean-integration-preview`, size 150,789 bytes.
  - GitHub digest `1fff5091111931f23d630d45d9c2b5ed5b2f37416a0a08213d962f3c68454d98`.
  - Artifact available; no deployment/publish performed.
- PR #355 remains Draft/open/unmerged at head `32f940878fb96236ae46968074bcd846da44506c`. Main unchanged at `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Do not weaken the smoke assertion or treat 503 as green. Do not change live Worker, D1, or production configuration without explicit approval. Next step is a bounded read-only diagnosis of why the live forecast-history GET returns `forecast_history_unavailable`, using available read-only logs/config evidence; no live writes or deployment.


## Follow-up read-only diagnosis: schema-drift hypothesis revisited

- Re-read the exact PR #355 source at `32f940878fb96236ae46968074bcd846da44506c`.
- Route `GET /api/forecasts` runs three concurrent D1 reads. Two query `gold_forecasts.outcome_status`; the paginated SELECT also reads `outcome_at`, `outcome_price`, `outcome_candle_open_time`, and `outcome_reason`. Any failure maps to the generic 503 `forecast_history_unavailable`.
- Canonical migration `0006_forecast_evaluation_lineage.sql` adds those outcome columns and the related index. Migration 0004 creates `gold_forecasts` before those columns exist; 0006 depends on provenance schema from 0005. Therefore remote journal < 0006 is a specific plausible explanation for the recurring 503. It is not confirmed without remote schema/journal evidence.
- The current source emits a bounded `console.error("gold_forecast_history_unavailable", {name,message})` diagnostic (error name + max 240-char message only); public 503 remains generic. This is source-level behavior; no evidence establishes that this diagnostic build is currently deployed, so do not assume production logs contain it.
- Read-only audit workflow `.github/workflows/gold-collector-readonly-audit.yml` requires `workflow_dispatch` on `main`, explicit boolean confirmation, GitHub Environment `miniapp-worker-readonly-audit`, `CLOUDFLARE_READONLY_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. It performs GET-only Cloudflare metadata calls and Wrangler D1 reads, including migration journal and table list. It does not currently run `PRAGMA table_info(gold_forecasts)`, so its table-list output alone cannot prove individual outcome columns exist.
- No Cloudflare credentials were accessed or created; no audit workflow was dispatched. This respects the user's earlier deferral of token/secret setup and avoids assuming permissions.
- Public direct open of the Worker URL was not available through the web reader, so no new live observation was obtained beyond CI run #53315548708.
- Diagnosis status: high-confidence candidate = remote D1 migration/schema drift (especially missing 0006); alternatives include another SQL/D1 runtime failure. Confirmation requires read-only access to the actual D1 migration journal and `PRAGMA table_info(gold_forecasts)`. Do not apply 0006 blindly; verify 0005 and full migration chain first.


## Chat #57 continuation: migration-chain correction and audit gap

- Re-inspected the exact migration chain from PR #355 source SHA `32f940878fb96236ae46968074bcd846da44506c`.
- Correction to the previous follow-up note: `gold_forecasts` is created in migration `0004_telegram_alerts.sql`, not 0001 or a separate later base migration. Migration 0001 creates only `gold_candles` and `collection_runs`; 0002 adds quotes; 0003 adds contract specs; 0004 creates forecast history and Telegram alert tables; 0005 adds capture provenance tables; 0006 adds forecast evaluation/source-lineage columns; 0007 adds order-book depth history.
- The 503-relevant columns are indeed introduced in 0006: `outcome_status`, `outcome_at`, `outcome_price`, `outcome_candle_open_time`, `outcome_reason` (plus evaluation/capture lineage fields selected by the route). The route SELECT also reads `outcome_status` and these outcome fields. Missing 0006 remains plausible, but unverified.
- Found an audit coverage gap: current `.github/workflows/gold-collector-readonly-audit.yml` reads `d1_migrations` and table names, but not `PRAGMA table_info(gold_forecasts)`. Thus it can show whether migration 0006 is recorded and that the table exists, but does not directly print the column set needed to diagnose schema drift. No workflow/source changes were made in this continuation.
- No Cloudflare credentials or direct Cloudflare connector are available; no workflow dispatched; no D1/Worker mutations; no deployment. Existing PR #355 and main refs unchanged.
