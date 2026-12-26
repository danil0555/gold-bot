# GOLD SCALPER — first multi-asset opportunity screen

Date: 2026-12-27
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
Base: `research/telegram-mini-app`
PR: [#346](https://github.com/danil0555/gold-bot/pull/346), OPEN / DRAFT / unmerged
PR head at audit: `c690912ca3a0a2734e59b426a7e1899bafde0946`
Workflow: [run #52019379921](https://github.com/danil0555/gold-bot/actions/runs/52019379921)
Artifact: [gold-multiasset-opportunity-screen-30d](https://github.com/danil0555/gold-bot/actions/runs/52019379921/artifacts/17940345757), ID `17940345757`, SHA-256 `ca293d7961e65a702d797a55f8819bcbc4fb2e0e960895dfb32a598087fd928d`
Status: bounded read-only historical screen completed; no production integration.

## Why this step

The frozen GOLD detector is a broad movement-discovery prototype, not a proven profitable strategy. Before adding crypto signals to the Mini App, the exact same detector was applied without symbol-specific tuning to a predeclared BingX USDT-M universe and compared with GOLD.

## Fixed universe and data

- GOLD control: `NCCOGOLD2USD-USDT`
- Crypto controls: `BTC-USDT`, `ETH-USDT`
- Candidate instruments: `SOL-USDT`, `XRP-USDT`, `DOGE-USDT`, `SUI-USDT`, `AVAX-USDT`
- Window: 2026-11-26 22:39 UTC through 2026-12-26 22:39 UTC; 30 days, closed M1 LAST_PRICE candles.
- Each of 8 markets returned 43,200 bars, 720 observed hours, one uninterrupted segment, 30 successful page requests, zero empty pages and no missing-minute gaps.
- Frozen detector: `gold-m1-movement-events-v2`; common +10 bps / 5m directional episode diagnostic; LONG and SHORT evaluated separately.

## Main movement profile

All ranges are basis points (bps); 1 bp = 0.01%.

| Market | Median absolute 1m return | p95 absolute 1m return | Median 5m range | p95 5m range | Median complete-day range |
|---|---:|---:|---:|---:|---:|
| GOLD | 1.11 | 7.24 | 8.16 | 25.28 | 192.7 |
| BTC | 4.47 | 21.94 | 22.88 | 79.48 | 533.1 |
| ETH | 4.54 | 21.17 | 23.57 | 74.46 | 513.5 |
| SOL | 4.95 | 21.90 | 23.56 | 73.73 | 528.9 |
| XRP | 4.25 | 19.63 | 21.56 | 65.76 | 431.2 |
| DOGE | 4.51 | 21.28 | 24.24 | 71.34 | 545.3 |
| SUI | 5.26 | 22.12 | 26.43 | 74.37 | 538.8 |
| AVAX | 4.89 | 19.63 | 22.32 | 66.74 | 496.4 |

Median 5m range for crypto in this sample is about 2.64–3.24 times GOLD. SUI has the highest median 5m range; DOGE is next. This measures movement only, not tradability.

## Candidate burden and excursion diagnostics

| Market | Unique candidates/hour | MFE >=10 bps within next 5m | MAE >=5 bps within next 5m | Early LONG recall | Early SHORT recall |
|---|---:|---:|---:|---:|---:|
| GOLD | 12.49 | 14.2% | 31.6% | 31.9% | 34.0% |
| BTC | 10.92 | 50.5% | 73.9% | 18.1% | 18.6% |
| ETH | 10.96 | 51.1% | 74.4% | 18.5% | 17.7% |
| SOL | 13.08 | 50.1% | 71.6% | 20.0% | 19.8% |
| XRP | 11.84 | 47.0% | 72.0% | 19.0% | 17.3% |
| DOGE | 10.60 | 52.5% | 75.4% | 14.4% | 14.4% |
| SUI | 11.65 | 55.2% | 76.0% | 15.4% | 15.3% |
| AVAX | 11.40 | 49.5% | 72.8% | 17.2% | 16.8% |

MFE is maximum favorable LAST_PRICE excursion after a detector candidate; MAE is maximum adverse excursion. These windows overlap and the ordering of MFE vs MAE within the window is not established. They are not independent trade outcomes. High MFE rates coexist with very high adverse-excursion rates. Early recall is episode coverage of the detector, not win probability.

## Interpretation and decision

1. The volatility premise is supported for this 30-day window: crypto markets moved materially more than the GOLD token.
2. The screen does not validate profitable signals. The same detector's early episode recall is lower on crypto (roughly 14–20%) than GOLD (roughly 32–34%), so direct detector transfer is incomplete.
3. SUI, DOGE, SOL and ETH are sensible candidates for a deeper test based on movement plus observed excursion profile, but none is selected for live signals. BTC is retained as a liquid control; XRP/AVAX remain useful comparators.
4. Do not select solely by volatility, do not use +10 bps as a profit target, and do not weaken execution filters to force more entries.

## Required next research gate

For only the leading 2–3 candidates (initially SUI, DOGE, SOL, with ETH as control), extend the historical sample to 90–180 days and use chronological train/validation/test blocks. Keep detector thresholds frozen for the first pass. Add point-in-time executable Bid/Ask, spread, depth, taker fees, funding, conservative slippage, quote freshness, and exact LONG Ask/Bid and SHORT Bid/Ask entry/exit simulation. Resolve TP/SL ordering conservatively (SL first if both barriers occur in the same candle). Report net expectancy, drawdown, trade count, exposure, side/family/regime breakdown and confidence intervals. If historical executable data is unavailable, state that limitation and do not label OHLC-only replay as PnL.

Only after a robust cost-aware result should a read-only multi-market opportunity board be considered in Mini App. Keep broad discovery separate from trade permission; preserve one active virtual trade across the shared virtual deposit, with other symbol/side forecasts observation-only.

## Implementation and validation

- `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs`: sequential public downloader and offline replay; validates candles, deduplicates timestamps, splits at every M1 gap, reports sides independently and computes movement/episode/excursion diagnostics.
- `miniapp/gold-collector/research/test-multiasset-opportunity-screen.mjs`: deterministic synthetic regressions.
- `.github/workflows/gold-collector-validation.yml`: PR-gated one-off artifact job restricted to this dedicated research branch, dependent on validation. The separate manual workflow was removed because a workflow_dispatch file only on a non-default research branch cannot be manually dispatched from Actions UI. The job uploaded artifacts only.
- Run #52019379921: `validate` SUCCESS; `multiasset_screen` SUCCESS. All six steps in the screen job completed successfully.
- Artifact includes `summary.json` and `candles.json.gz`; artifact retention expires 2027-01-25.
- Static preview, Mini App API and prototype/browser checks on this clean PR run also succeeded; publication/deployment steps were skipped. The collector artifact job itself is the evidence for the 30d data results.

## Safety boundary

No `main.py`, `main`, FadeHost runtime, production DB, Strategy A/B, Worker deployment, D1 access/migration/write, Pages publication, Telegram settings/messages, Paper Engine activation, secrets, account endpoints, or real orders were changed. PR #346 remains Draft and unmerged. Do not merge or publish without the user's explicit approval.


## Phase 2 preparation — 90d follow-up job (2026-12-27)

- Parameterized the read-only downloader with `MULTIASSET_DAYS`, `MULTIASSET_SYMBOLS`, and `MULTIASSET_OUT`; defaults preserve the original 30d / 8-market run. Days are bounded to 1–180 and symbols must be a unique subset of the frozen universe.
- Added deterministic tests for the 90d / SUI,DOGE,SOL,ETH configuration and invalid inputs.
- Added sequential PR-gated `multiasset_extended_screen` after the original 30d screen. It requests 90d M1 candles for SUI, DOGE, SOL and ETH, and writes a separate `gold-multiasset-opportunity-screen-90d` artifact. It is not a manual dispatch, deploy or production workflow.
- Code/config commits: `1e7da3ba95c19734ab80f9ffd94e9d9b0c5c7dd2`, `53fe22d3d38088da436b264cfe799d8dae4f38c1`, `1a980f7956ff6fe7b4aa599ead68f403f884634d`.
- At report update, validation runs were queued/in progress; 90d download had not started. Do not claim a 90d data result until its artifact is available and inspected.
- Current branch head at this update: `1a980f7956ff6fe7b4aa599ead68f403f884634d`.

### Data-access limitation discovered

The historical M1 endpoint provides LAST_PRICE OHLCV, not a 90d archive of executable historical Bid/Ask, order-book depth, or historical fills. The 90d task can validate market activity and detector stability only. A cost-aware PnL backtest still requires a separate defensible source for point-in-time quotes/depth/fees/funding; current public snapshots cannot be substituted for historical quotes. Do not infer net profitability from this extended candle screen.


## Phase 2 — 90-day multi-asset screen completed (2026-12-27)

- Workflow run #52020451844: all three jobs SUCCESS — `validate`, `multiasset_screen` (30d), and `multiasset_extended_screen` (90d). The 90d run executed only after the 30d job completed.
- Exact run URL: https://github.com/danil0555/gold-bot/actions/runs/52020451844
- 30d artifact ID #17940701681, SHA-256 `3df6c2ea108adce3311765f554911202c80d7eb77c73cbee703115039b592605`, expires 2027-01-25.
- 90d artifact ID #17940553812, SHA-256 `b243a30830c644bab849d15c44c752fbd4e94270a81df1f05edf7a16df398c26`, expires 2027-01-25. Both contain `summary.json` and compressed M1 candles.
- 90d window: 2026-09-27 22:53 UTC to 2026-12-26 22:53 UTC. Four markets (SUI, DOGE, SOL, ETH) each returned 129,600 M1 bars / 2,160 observed hours, 90 successful requests, zero empty pages, one uninterrupted segment, and 89 complete UTC days. No M1 gaps were observed.

### 90d results (frozen GOLD v2 thresholds; no per-symbol tuning)

| Market | Median 5m range | p95 5m range | Unique candidates/hour | MFE >=10 bps in 5m | MAE >=5 bps in 5m | Early LONG / SHORT recall |
|---|---:|---:|---:|---:|---:|---:|
| SUI | 28.31 bps | 76.88 bps | 12.31 | 56.2% | 75.9% | 16.1% / 16.6% |
| DOGE | 21.45 bps | 63.32 bps | 11.59 | 46.6% | 71.2% | 17.1% / 17.7% |
| SOL | 21.57 bps | 63.78 bps | 13.06 | 46.7% | 69.1% | 21.5% / 21.4% |
| ETH control | 18.76 bps | 61.44 bps | 12.28 | 40.1% | 64.8% | 22.0% / 21.8% |

- SUI remains the highest-volatility candidate, but it also has the highest adverse-excursion rate; a large movement profile is not equivalent to a favorable entry or a profitable trade.
- SOL has the highest unique candidate throughput/hour among these four and better early recall than SUI/DOGE, while its adverse excursion rate is lower than both. ETH control has the strongest early recall and lowest adverse-excursion rate, but lower movement magnitude.
- DOGE does not show a clear advantage over SOL in this 90d screen. It should remain a comparison market, not a preferred deployment candidate.
- Frozen detector early recall remains modest (~16–22%); it misses most independently defined 10 bps episodes early. This is a transfer/coverage issue, not a reason to hard-filter the opportunity stream.
- MFE/MAE are overlapping LAST_PRICE excursions after detector candidates. MFE and MAE can both occur in the same horizon. These are not trade win rates, executable fills, or net PnL.

### Updated research decision

1. Do not add any crypto market to live alerts or enable a trade engine from these results.
2. Carry SOL and SUI into a bounded forward public-market-data capture; retain ETH as control and DOGE as a secondary comparator. This is a research shortlist only, not a ranking of expected returns.
3. Capture timestamped trades, best Bid/Ask and shallow depth together, preserving exchange event time, local receipt time, sequence/reconnect state, stale-quote intervals, and funding/fee assumptions. Evaluate frozen detector events against non-overlapping future 5m outcomes; report spread and adverse selection separately for LONG and SHORT.
4. A forward capture can measure live executable-side conditions, but it cannot reconstruct past fills. Until a sufficiently long prospective sample is collected, do not claim historical net expectancy or income potential.

### Artifact integrity and safety

- 90d artifact was downloaded and inspected; archive contains `summary.json` and `candles.json.gz`. Artifact SHA-256 is the GitHub artifact digest above.
- Code/config was validated by all workflow jobs. No changes to Pages, Worker, D1, Telegram, FadeHost, Paper Engine, Strategy A/B, secrets, or real trading. PR #346 remains Draft and unmerged.
- The 90d sample is an expanded historical activity screen, not an untouched out-of-sample profitability test. It uses LAST_PRICE M1 OHLCV only; historical Bid/Ask, depth, taker fees, funding and slippage are unavailable from this archive.


## Phase 3 preparation — multi-asset forward capture protocol (2026-12-27)

- Added `miniapp/gold-collector/MULTIASSET_FORWARD_CAPTURE_PROTOCOL_2026-12-27.md` on this research branch.
- Proposed bounded universe: SOL + SUI candidates, ETH control; DOGE secondary comparator. One public USDT-M WebSocket connection with 12 topics total: `@trade`, `@kline_1m`, `@bookTicker`, and `@depth20@500ms` for each of the three symbols.
- Proposed sampling: ten pre-registered 30-minute UTC windows across at least five calendar days, including quiet windows; final three sessions reserved as chronological holdout. Minimum event count is 30 independent 10 bps / 5m episodes overall and 10 per direction. If insufficient, report the actual count and seek approval for a bounded extension rather than lowering the threshold.
- Protocol captures exchange event/update timestamps separately from local receive times, raw frames, reconnect/sequence diagnostics, trade IDs as strings, and quote/depth coverage. It explicitly treats limited-depth `ts` as message-construction time, not matching-engine source-book time.
- LONG/SHORT markouts use Ask entry/Bid exit and Bid entry/Ask exit respectively. Public quote markouts are not guaranteed fills; verified fees, funding, slippage and stale-quote rules remain required for any net expectancy claim.
- No collector, Actions job, schedule, Worker, Cron, D1, Pages, Telegram or ongoing capture was started. Explicit approval is required before a forward capture run begins.

### Official market-data reference checked

BingX's public USDT-M WebSocket documentation specifies the swap-market endpoint, unauthenticated market-data access, GZIP frames, Ping/Pong, trade, M1 kline, bookTicker, and depth20 channels. It specifies 500ms depth cadence for SOL/SUI and warns that limited-depth `ts` is assigned at message construction, not the matching engine/source book. See https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.


## Phase 4 — bounded multi-asset forward capture authorized and session 01 started (2026-12-27)

- User explicitly approved the bounded forward capture. Scope frozen to public, unauthenticated BingX market data for SOL-USDT, SUI-USDT and ETH-USDT control; 30 minutes per pre-registered window; 10 valid windows across distinct days; quiet sessions are retained.
- Added collector: `miniapp/gold-collector/research/capture-multiasset-forward-tape.mjs`.
- Added deterministic tests: `miniapp/gold-collector/research/test-capture-multiasset-forward-tape.mjs`.
- Workflow job `multiasset_forward_capture` added to `.github/workflows/gold-collector-validation.yml`, with 30m timeout margin, artifact-only upload, no D1/Worker/Pages/Telegram/production writes. Historical 30d/90d jobs are gated to PR-open event and were skipped for this session.
- Exact session-01 workflow run: #52023269484 — https://github.com/danil0555/gold-bot/actions/runs/52023269484. Validation job #160852331031 passed; forward capture job #160852502951 started and was actively collecting at report update. Capture artifact is not yet available; no session metrics are claimed.
- Initial implementation commits: collector `4404a75d9dacbca7694e0ddf3531b04797e7f9ff`; tests `99d12b36e773b4d7d6c1733567a8bd6baa971666`; workflow `1d45dfceefd69acde9919c353a1365b6139df816`.
- Added explicit commit-message gate so later documentation-only commits do not accidentally start duplicate captures; gate commit `d8101e1ee4cbf1a8b118dda47d7f14e38f9d2e92`. Future sessions start only when a numbered session commit message is pushed.
- Updated existing daily automation `Gold Bot — основной рабочий цикл` (ID `6b27175ae9a881918c8785d7060e2aba`) to verify each artifact and sequentially initiate the next numbered session, stopping on failure and disabling itself after session-10. No new automation could be created because the account already has 3 active scheduled tasks (plan limit 3); reusing the existing daily automation avoids exceeding the limit.
- Exact current research branch head after workflow gate: `d8101e1ee4cbf1a8b118dda47d7f14e38f9d2e92`. PR #346 remains Draft and unmerged.
- Session artifacts are not available yet. First session is incomplete until the job finishes with a complete 30-minute capture and artifact integrity check. Do not count it early.
