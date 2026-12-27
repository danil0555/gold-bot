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


## Phase 2 — completed results (2026-12-27)
- Workflow #52020451844 completed SUCCESS across validation, 30d screen and 90d extended screen: https://github.com/danil0555/gold-bot/actions/runs/52020451844
- 90d interval: 2026-09-27 22:53 UTC to 2026-12-26 22:53 UTC. SUI, DOGE, SOL, ETH each have 129,600 M1 bars, 2,160 observed hours, one segment, no missing-minute gaps, and 89 complete UTC days.
- 90d median 5m ranges: SUI 28.31 bps; DOGE 21.45; SOL 21.57; ETH 18.76. Candidate MFE>=10 bps rates: 56.2%, 46.6%, 46.7%, 40.1%; overlapping MAE>=5 bps rates: 75.9%, 71.2%, 69.1%, 64.8% respectively. These are LAST_PRICE excursions, not executable outcomes.
- Early LONG/SHORT recall: SUI 16.1/16.6%; DOGE 17.1/17.7%; SOL 21.5/21.4%; ETH 22.0/21.8%. Frozen detector transfer remains incomplete.
- Research shortlist revised: SOL + SUI for bounded forward public market-data capture; ETH control; DOGE secondary comparator. This is not a live-signal selection or profitability ranking.
- Artifact IDs: 30d #17940701681 (SHA-256 `3df6c2ea108adce3311765f554911202c80d7eb77c73cbee703115039b592605`); 90d #17940553812 (SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`). Both expire 2027-01-25.

## Next bounded research gate
1. Design a limited forward collector for SOL, SUI and ETH only (DOGE optional as a comparison), using public trades + best Bid/Ask + shallow depth. Preserve exchange timestamps, local receive timestamps, sequence/reconnect state and stale quote coverage.
2. Do not deploy a persistent Worker/Cron or alter production resources as part of this research step. Prefer an explicitly bounded artifact-only run; request user approval before introducing ongoing collection or new resource usage.
3. Join frozen detector timestamps to the forward tape and evaluate non-overlapping 5m outcomes, LONG and SHORT independently. Report spread, quote freshness, adverse selection and executable-side markouts before proposing any signal UI change.
4. No trade permission, Paper Engine, Telegram alerts, production D1/Worker/Pages, FadeHost or real orders. No claim of profitability until a separate robust net-of-cost validation exists.


## Phase 3 — forward capture protocol prepared (not started)
- Added `miniapp/gold-collector/MULTIASSET_FORWARD_CAPTURE_PROTOCOL_2026-12-27.md`.
- Frozen capture universe: SOL + SUI candidates, ETH control; DOGE secondary comparator. One public USDT-M WebSocket connection, 12 topics total: trade, kline_1m, bookTicker and depth20@500ms for each symbol.
- Sampling proposal: ten pre-registered 30-minute UTC windows across at least five calendar days, all retained including quiet windows; final three sessions held out. Minimum event count 30 independent 10 bps/5m episodes overall and 10 per direction; extend only with separate approval if not reached.
- Protocol preserves trade event IDs/timestamps, local receive times, reconnect/sequence diagnostics, book/depth coverage and timestamp semantics. LONG/SHORT executable-side markouts are evaluated separately; public quote markouts are not guaranteed fills.
- IMPORTANT: protocol only. No collector, Actions job, schedule, Worker, Cron, D1, Pages, Telegram or persistent resource was started. Ask for explicit approval before starting a forward capture window.


## Phase 4 — approved forward capture started (2026-12-27)
- User explicitly approved the bounded capture. Universe frozen: SOL-USDT, SUI-USDT, ETH-USDT control; public unauthenticated BingX market-data WebSocket only; 30 minutes per window; target 10 valid windows on distinct days, retaining quiet sessions.
- Added collector `miniapp/gold-collector/research/capture-multiasset-forward-tape.mjs` and tests `test-capture-multiasset-forward-tape.mjs`.
- Session 01 workflow run #52023269484: https://github.com/danil0555/gold-bot/actions/runs/52023269484. Validation job #160852331031 SUCCESS; capture job #160852502951 was in progress at the time of this update. No metrics/artifact yet; session is not counted until a complete artifact is verified.
- Commits: collector `4404a75d9dacbca7694e0ddf3531b04797e7f9ff`; tests `99d12b36e773b4d7d6c1733567a8bd6baa971666`; workflow `1d45dfceefd69acde9919c353a1365b6139df816`; capture gate `d8101e1ee4cbf1a8b118dda47d7f14e38f9d2e92`.
- Added commit-message gating: documentation commits will not start duplicate captures; only explicitly numbered session commits start a new window.
- Existing daily automation `6b27175ae9a881918c8785d7060e2aba` updated to inspect the latest capture and start the next session sequentially, stopping on failure. New automation creation was blocked by the plan's 3-active-task limit; reused existing Gold Bot daily automation.
- No production changes, no Worker/D1/Pages/Telegram/FadeHost, no private API and no real orders. PR #346 remains Draft/unmerged.


## Phase 5 — accelerated analysis by reusing existing archive (2026-12-27)
- Do not repeat historical 30d/90d M1 collection: the 90d artifact already exists (run #52020451844, artifact #17940553812, SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`). ZIP verified; four assets each have 129,600 M1 bars / 2,160h.
- Added fixed price-only comparison baselines: 20-bar breakout/breakdown, 1m impulse ±8 bps, 3m momentum ±10 bps; LONG/SHORT separate, same-side 5m de-overlap, three consecutive 30d blocks. No parameter tuning. See `chat_history/2026-12-27-gold-multiasset-archive-reuse-analysis.md` for full tables, SHA-256 values and caveats.
- Main interpretation: SUI has strongest raw price movement; SOL shows better frozen-v2 early episode recall than SUI; MFE10 frequently coexists with MAE5 (roughly 67–77%) and 5m directional close-positive rates mostly ~44–50%. This is not a net-cost trading edge.
- Continue using this archive for additional price-only analysis. Reserve new forward captures for missing synchronized trades / best Bid-Ask / depth / quote-freshness evidence only.
- Session-01 run #52023269484 / job #160852502951 remains reported in_progress with no artifact; job logs endpoint returned BlobNotFound. No safe cancel action is available through the current GitHub connector. Do not duplicate or count the session until terminal status and verified artifact exist.
- PR #346 remains OPEN / DRAFT / unmerged; no production deployment or trading changes.

- Reproducibility follow-up (2026-12-27): downloaded existing GitHub artifact #17940553812 again, decompressed raw candle payload and independently recalculated baseline metrics. Fixed small event-count transcription discrepancies (1–3 rows) in the detailed report; displayed rates and conclusions unchanged. Exact methodology/correction recorded in `chat_history/2026-12-27-gold-multiasset-archive-reuse-analysis.md`.


## Phase 6 — 90d detector-vs-control replay and session-01 reconciliation (2026-12-27)
- Reused the existing 90d archive #17940553812 (ZIP SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`); no market-data re-download. Replayed frozen `gold-m1-movement-events-v2` against independent non-overlapping 10bps/5m episodes and fixed 20-bar breakout, 1m impulse ±8bps, 3m momentum ±10bps controls.
- Detector early recall LONG/SHORT: SUI 16.1/16.6%, DOGE 17.1/17.7%, SOL 21.5/21.4%, ETH 22.0/21.8%. It does not dominate 1m impulse uniformly: impulse is stronger on SUI/DOGE; v2 is stronger on SOL/ETH. No tuning/promotion.
- Unique detector candidate burden 11.59–13.06 per observed hour. v2 MFE10 rates 39.6–56.6% coexist with MAE5 rates 64.3–76.1%. Later 30d blocks often show rising MFE and rising MAE together. LAST_PRICE OHLC only; not executable outcomes.
- Full results and exact hashes: `miniapp/gold-collector/MULTIASSET_90D_PRICE_ONLY_BASELINE_REPLAY_2026-12-27.md`.
- Session-01 run #52023269484 is now COMPLETED/SUCCESS (not stuck); job #160852502951 and artifact #17941899542 downloaded and verified. ZIP SHA-256 `737747e034830cad4002021ec12a778ffc9dce4a5954ad7690aca9d9dcfa1b13`; 30m03.012s, all symbols/channels, 12,089 trades, 7,884 bookTicker, 2,584 depth, 90 gap-free M1 bars. 0 trade duplicates/out-of-order; 11 rejected non-monotonic active-kline updates; depth sourceBookTime absent for all 2,584.
- Session-01 technical gate passed (1/10 windows, one UTC day). Only 10 raw non-overlapping 10bps/5m excursions (7 LONG / 3 SHORT) were observed; cross-asset dependence means effective independent count is lower. Overall minimum 30 and >=10 per direction remains unmet.
- Next: start session-02 in a different UTC time band; do not start session-03 until session-02 artifact is fully validated. Sessions 08–10 remain chronological holdout. No criteria weakened; no production/Worker/D1/Pages/Telegram/Paper Engine/FadeHost/main/Strategy A/B/secret/risk/order changes.


## Phase 7 — paired daily-block uncertainty and forward capture reconciliation (2026-12-27 09:47 Europe/Moscow)

- New independent analysis reuses existing 90d archive #17940553812; no historical candle download. ZIP SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`; candles payload SHA-256 `d61e5696ae74d46e2baa2a7952927f1986d46f8c06ea2f8c17644e2d8b51a89a`.
- Reimplemented frozen v2 detector and independent 10bps/5m episode construction; episode counts matched the prior report exactly. Added paired UTC-day 3-consecutive-day circular block bootstrap (3,000 replicates; seed 34620261227) for early-recall difference vs de-overlapped 1m impulse baseline. Full results: `miniapp/gold-collector/MULTIASSET_90D_PAIRED_BLOCK_UNCERTAINTY_2026-12-27.md`.
- Difference v2 minus impulse: SUI LONG -5.86pp (95% CI -7.15,-4.40), SHORT -5.30pp (-6.56,-3.93); DOGE LONG -1.74pp (-4.01,+0.72), SHORT -1.85pp (-3.98,+0.44); SOL LONG +1.26pp (-0.87,+3.71), SHORT +1.13pp (-1.57,+4.19); ETH LONG +4.30pp (+1.48,+7.54), SHORT +2.91pp (+0.26,+6.03). These are retrospective within-archive intervals, not untouched holdout evidence; no tuning/promotion.
- Session-01 run #52023269484 is terminal SUCCESS; job #160852502951 and artifact #17941899542 verified. ZIP SHA-256 `737747e034830cad4002021ec12a778ffc9dce4a5954ad7690aca9d9dcfa1b13`; manifest SHA-256 `90dd2016a96ee6ac52257ca33fd8e36c11f09f25c2dca94ecd63c024a8499cc0`; manifest hashes match summary and compressed tape; gzip integrity passed. Duration 30m03.012s, normal close 1000, DURATION_REACHED, 360 ping/pong pairs. All 3 symbols and 4 channels present. 12,089 trades, 7,884 bookTicker, 2,584 sampled depth, 90 finalized M1 candles. Trade duplicate/out-of-order counts zero; no invalid trade/book/depth frames; 11 active-kline non-monotonic updates rejected, finalized M1 gap count zero. Median/p95 spread: SOL 0.167/0.500 bps; SUI 1.753/1.755 bps; ETH 0.063/0.064 bps. Depth has 20x20 levels but sourceBookTime is null for all 2,584 records, so source-book age remains unknown. Technical validity 1/10 windows; only 10 raw 10bps/5m episodes (7 LONG, 3 SHORT), effective independent count lower due cross-asset co-movement. Do not discard quiet window.
- Session-02 is already running sequentially: trigger commit `117c66304474aa28d5f4fed74f051aa8c7986289`, run #52069081924, validation job #160999512649 SUCCESS, capture job #160999692400 IN_PROGRESS as of 2026-12-27 09:47 Europe/Moscow (06:47 UTC). It started 06:30:33 UTC. No duplicate launched. Wait for its own terminal state and verify artifact before session-03.
- PR #346 remains OPEN / DRAFT / unmerged. No deploy/merge, Worker, D1, Pages, Telegram, Paper Engine, production, Strategy A/B, secrets, risk, FadeHost or real orders touched.


- Forward session-01 causal quote-side join (2026-12-27 09:47 Moscow): frozen v2 produced only two candidates in its 30 finalized M1 bars (SOL LONG x1, SUI LONG x1; no ETH/SHORT). First bookTicker received after actual candle finalization used for hypothetical entry; LONG Ask entry/Bid exit. Both markouts were just the crossed spread: SOL -0.167 bps and SUI -1.751 bps at requested 1/3/5s. Actual observed quote horizons were 1.498/6.596/6.596s for SOL and 2.489/3.489/5.089s for SUI; SUI entry quote arrived 743ms after decision time. Prices did not change across these sampled exits. n=2 is diagnostic only, no statistical inference or fill claim. Full details appended to `miniapp/gold-collector/MULTIASSET_90D_PAIRED_BLOCK_UNCERTAINTY_2026-12-27.md`.
