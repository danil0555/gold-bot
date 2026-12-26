# Multi-asset GOLD SCALPER research screen — 2026-12-27

## Objective
Test whether the frozen GOLD opportunity-discovery detector transfers to liquid BingX USDT-M perpetuals before changing the user-facing Mini App. Keep research isolated from FadeHost and the production GOLD Worker.

## Fixed universe
- GOLD control: NCCOGOLD2USD-USDT
- BTC-USDT and ETH-USDT controls
- SOL-USDT, XRP-USDT, DOGE-USDT, SUI-USDT, AVAX-USDT candidates

## Phase 1 — completed
- Downloaded 30 days of closed M1 LAST_PRICE candles for all 8 markets (2026-11-26 22:39 UTC to 2026-12-26 22:39 UTC).
- Each market had 43,200 bars / 720 observed hours, one uninterrupted segment, 30 successful requests, no empty pages and no M1 gaps.
- Applied frozen gold-m1-movement-events-v2 thresholds without symbol-specific tuning.
- Measured LONG/SHORT episode coverage, early/ambiguous/late/missed classification, per-market movement profile, event burden/hour, family mix and candidate MFE/MAE.
- Synthetic regression tests and the PR-gated screen job passed.
- Workflow run: https://github.com/danil0555/gold-bot/actions/runs/52019379921
- Artifact: https://github.com/danil0555/gold-bot/actions/runs/52019379921/artifacts/17940345757 (ID 17940345757; expires 2027-01-25).

## Phase 1 findings
- Median 5m range: GOLD 8.16 bps; crypto 21.56–26.43 bps (about 2.6–3.2x GOLD).
- Highest median 5m range: SUI 26.43 bps; then DOGE 24.24, ETH 23.57, SOL 23.56.
- MFE >=10 bps within 5m among detector candidates: 47.0–55.2% on crypto, but MAE >=5 bps also 71.6–76.0%. These are overlapping LAST_PRICE excursion diagnostics, not trade win rates or net PnL.
- Frozen detector early episode recall on crypto is only about 14–20%, below GOLD's ~32–34%; detector transfer is incomplete.
- Initial follow-up shortlist: SUI, DOGE, SOL; ETH retained as a control. Do not add any market to live alerts based on this screen.

## Phase 2 — next research gate
1. Extend only the top 2–3 candidates to 90–180 days, with chronological blocks and frozen thresholds.
2. Obtain point-in-time executable Bid/Ask, spread, depth, taker fees, funding, conservative slippage and quote freshness. If unavailable, explicitly stop short of any profitability claim.
3. Simulate LONG Ask/Bid and SHORT Bid/Ask; use conservative intrabar ordering (SL first if both barriers hit).
4. Report net expectancy, drawdown, trade count, exposure, side/family/regime results and uncertainty. Avoid threshold tuning on the test block.
5. Reject candidates whose apparent opportunity is explained by costs, poor liquidity, unstable regimes or excessive adverse excursion.

## Phase 3 — only after independent cost-aware evidence
- Consider a read-only multi-market opportunity board in Mini App.
- Keep discovery feed broad and separate from trade permission; do not suppress candidate families by arbitrary filters.
- Preserve one active virtual trade across the shared virtual deposit; other symbol/side forecasts remain observation-only while occupied.
- Keep Telegram subscriptions, Paper Engine, Worker, D1, Pages publication and live orders unchanged unless separately approved.

## Non-goals
No changes to main.py/main, FadeHost, Strategy A/B, production Worker/Cron, D1 schema/data, Pages publication, Telegram delivery settings, secrets, Paper Engine activation, account APIs or real orders. No guaranteed-income or profitability claim.


## Phase 2 implementation update — pending execution
- The downloader now accepts bounded `MULTIASSET_DAYS` (1–180), `MULTIASSET_SYMBOLS` (unique subset of the fixed universe), and `MULTIASSET_OUT`. Defaults preserve the original 30d / 8-market screen.
- Added deterministic configuration tests.
- Added a sequential, PR-gated 90d run for SUI-USDT, DOGE-USDT, SOL-USDT and ETH-USDT, with its own artifact. It starts only after the 30d screen succeeds.
- Latest code/workflow head when this note was written: `1a980f7956ff6fe7b4aa599ead68f403f884634d`. Validation pending; do not treat as passed until Actions completes.
- Important: historical M1 LAST_PRICE does not provide point-in-time Bid/Ask, depth or fills. This follow-up can test activity and detector stability, not executable profitability. A separate valid historical execution-data source is required before net PnL claims.
