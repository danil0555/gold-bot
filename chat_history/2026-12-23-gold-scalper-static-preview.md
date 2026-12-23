# GOLD SCALPER — read-only static preview integration

Date: 2026-12-23
Branch: research/telegram-mini-app



## GOLD SCALPER read-only static preview integration — 2026-12-23
- User requested a working observation-only demonstration of the currently completed GOLD SCALPER features. PR #310 was merged into `research/telegram-mini-app` as `1c66c86e4b527109740d042e6e6b4c98b7de5be0`; no changes were made to `main` or the production bot.
- The PR updated only the GOLD static UI and its tests/workflow: `miniapp/gold/index.html`, `gold.css`, `gold.js`, `miniapp/browser-smoke.mjs`, `miniapp-validation.yml`, and a dedicated `gold-scalper-static-pages.yml`. The existing root Mini App shell is unchanged and already links to `/gold/`.
- The static module uses the tested local analysis/forecast stream; the server paper-ledger API is intentionally not configured. The page labels itself `ТОЛЬКО НАБЛЮДЕНИЕ`, labels 100 USDT as a planned deposit, and explicitly shows the server ledger as not deployed.
- PR-head checks on `bc79d6f8c61d93ce8afa026e416962c0883eafc8`: Mini App browser validation [51427405610](https://github.com/danil0555/gold-bot/actions/runs/51427405610) SUCCESS (Chromium + mobile WebKit); read-only API/engine validation [51427405549](https://github.com/danil0555/gold-bot/actions/runs/51427405549) SUCCESS; static artifact build [51427406000](https://github.com/danil0555/gold-bot/actions/runs/51427406000) SUCCESS.
- Post-merge static build [51427801331](https://github.com/danil0555/gold-bot/actions/runs/51427801331) SUCCESS on merge commit. The pre-existing combined publication workflow [51427801359](https://github.com/danil0555/gold-bot/actions/runs/51427801359) also completed SUCCESS, but its `publish` and `deploy_worker` jobs were skipped because the commit did not carry `[publish-approved-miniapp]`; no Worker was deployed. The separate Mini App validation [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) was still running at journal time.
- The new static-only workflow publishes from `research/telegram-mini-app` (the established Pages deployment branch) and only on `[publish-approved-gold-preview]`. It uploads root Mini App + GOLD UI only, excludes Worker/collector/D1, and verifies live contract metadata and fresh M1 candles first.
- Next: after exact post-merge Mini App CI is green, push a dedicated approval-marker documentation commit to trigger only the static Pages publish job; then verify the public `/gold/` URL. Do not deploy the Worker or apply D1 migration 0003.

- User explicitly approved publication of this read-only observation preview. The static-only publish trigger is the commit message marker `[publish-approved-gold-preview]`; the existing Worker/D1 deployment gate remains untouched.


## Static preview deployment verified — 2026-12-23
- Dedicated static-only Pages workflow completed successfully: [run 51427962646](https://github.com/danil0555/gold-bot/actions/runs/51427962646), commit `85d84b34bb7d14fe8d261c0545f0980ca47b7639`.
- Build verified the exact live GOLD contract (`NCCOGOLD2USD-USDT`), `execution_metadata_ready`, and fresh M1 candle history; the artifact contains the existing Mini App shell and `/gold/index.html` module only.
- `actions/deploy-pages` reported `Reported success!`; evaluated Pages base URL: `https://danil0555.github.io/gold-bot/`. GOLD module path in the uploaded artifact: `https://danil0555.github.io/gold-bot/gold/`.
- Post-merge Mini App CI [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) SUCCESS on merge commit `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- The existing combined publication workflow's `publish` and `deploy_worker` jobs were skipped. Dedicated collector deployment remains skipped. No Worker deployment, D1 migration, secrets, private account API, or real trading was performed.
- Current demo is observation-only: public market data, local analysis and browser-local shadow forecasts. Persistent server ledger/virtual trade history is not yet available; planned balance is not an active balance.
- Next work: continue normalized dataset/source-count and candle/quote/contract coverage audit; real-data holdout remains gated on a separately approved D1 export/migration.


## Static preview deployment verified — 2026-12-23
- Dedicated static-only Pages workflow completed successfully: [run 51427962646](https://github.com/danil0555/gold-bot/actions/runs/51427962646), commit `85d84b34bb7d14fe8d261c0545f0980ca47b7639`.
- Build verified the exact live GOLD contract (`NCCOGOLD2USD-USDT`), `execution_metadata_ready`, and fresh M1 candle history; the artifact contains the existing Mini App shell and `/gold/index.html` module only.
- `actions/deploy-pages` reported `Reported success!`; evaluated Pages base URL: `https://danil0555.github.io/gold-bot/`. GOLD module path in the uploaded artifact: `https://danil0555.github.io/gold-bot/gold/`.
- Post-merge Mini App CI [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) SUCCESS on merge commit `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- The existing combined publication workflow's `publish` and `deploy_worker` jobs were skipped. Dedicated collector deployment remains skipped. No Worker deployment, D1 migration, secrets, private account API, or real trading was performed.
- Current demo is observation-only: public market data, local analysis and browser-local shadow forecasts. Persistent server ledger/virtual trade history is not yet available; planned balance is not an active balance.
- Next work: continue normalized dataset/source-count and candle/quote/contract coverage audit; real-data holdout remains gated on a separately approved D1 export/migration.
