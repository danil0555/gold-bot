# GOLD SCALPER read-only preview release — 2026-12-23

## User request and scope
The user explicitly asked to combine the currently implemented GOLD SCALPER UI with the existing Telegram Mini App into a usable preview so they can observe the interface and its current behaviour, while data validation continues. This authorizes publication of a static, observation-only frontend. It does not authorize Worker deployment, remote D1 migration/export, production bot changes, private exchange APIs or real orders.

## Integration
- PR [#310](https://github.com/danil0555/gold-bot/pull/310) merged into `research/telegram-mini-app`.
- Merge commit: `1c66c86e4b527109740d042e6e6b4c98b7de5be0`.
- PR head: `bc79d6f8c61d93ce8afa026e416962c0883eafc8`.
- The composed app is the existing Mini App shell plus `miniapp/gold/**` observation interface.
- UI label: `ТОЛЬКО НАБЛЮДЕНИЕ`.
- Public market data comes from the already deployed read-only market proxy. The page shows chart, market data/quality, Bid/Ask, technical research observations and browser-local five-minute forecasts.
- The server-side paper ledger remains unavailable because the dedicated GOLD Worker and D1 migration 0003 are not deployed/applied. Its panel must visibly report unavailable; browser-local forecasts are not virtual trades and do not produce PnL.
- Static artifact excludes Worker source, collector source, D1 data, tests and credentials. It does not include exchange order or account API capability.

## Validation evidence
- PR-head Mini App browser validation [51427405610](https://github.com/danil0555/gold-bot/actions/runs/51427405610): SUCCESS (Chromium and WebKit).
- PR-head read-only API validation [51427405549](https://github.com/danil0555/gold-bot/actions/runs/51427405549): SUCCESS.
- PR-head static preview build [51427406000](https://github.com/danil0555/gold-bot/actions/runs/51427406000): build SUCCESS; publish intentionally skipped until explicit publication gate.
- Merge-head dedicated static build [51427801331](https://github.com/danil0555/gold-bot/actions/runs/51427801331): SUCCESS. It verified the live contract symbol `NCCOGOLD2USD-USDT`, active status, execution metadata readiness, fresh M1 history, root Mini App link and static-only artifact contents.
- Merge-head combined Mini App validation [51427801251](https://github.com/danil0555/gold-bot/actions/runs/51427801251) was still installing browser dependencies at the time of this record; do not mark it green until complete.
- The standard release workflow [51427801359](https://github.com/danil0555/gold-bot/actions/runs/51427801359) built successfully and correctly skipped both publication and Worker deployment because its separate approval marker was absent.
- Collector deployment workflow skipped; no remote Worker or D1 operation was performed.

## Preventing stale or unintended publication
- The older `miniapp-pages.yml` contains a second GOLD preview publisher pinned to an older feature SHA. It was disabled at commit `19e7f3b21fa8efeefbe674cd7a2d63fe3435a59e` so it cannot race or overwrite the new dedicated publisher with stale UI.
- The new `gold-scalper-static-pages.yml` is the sole publisher for this preview. It builds only the current research shell and GOLD static UI.
- This release commit uses only `[publish-approved-gold-preview]`; it does not contain `[publish-approved-miniapp]`, so the separate Worker deploy gate remains closed.

## Known limitations
1. The server-side virtual balance, active trade, persistent trade history and server shadow engine are not live until a separate reviewed D1 migration and Worker deployment.
2. Browser-local five-minute directional forecasts are experimental research observations, not the server ledger and not evidence of profitable strategy performance.
3. No independent real-data chronological holdout result exists yet; remote D1 export is not authorized/performed.
4. The preview is observation-only and must not be used to trade.

## Next steps
1. Verify the dedicated Pages publication run and confirm the public URL serves the merged static preview.
2. Continue the dataset completeness and holdout audit on `feature/gold-scalper-module`, including strict normalized JSON numeric types, persistence-time coverage, source counts and statistical power.
3. Keep Worker deployment, D1 migration/export and real trading gated.
