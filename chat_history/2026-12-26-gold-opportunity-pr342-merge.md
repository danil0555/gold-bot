# GOLD SCALPER — PR #342 merge and post-merge validation

Date: 2026-12-26
Repository: danil0555/gold-bot
Base branch: research/telegram-mini-app

## User authorization
The user explicitly approved merging PR #342 after reviewing the scope and checks.

## Merge result
- PR: https://github.com/danil0555/gold-bot/pull/342
- Previous head: 887964f7ed5d86dd1f88590efca6bd36f779c3d0
- Merge commit: 20e9feef348566c5bb791a0fdb8345bee5e145e6
- Method: squash
- PR is CLOSED and MERGED; base branch points to merge SHA.
- GitHub required converting the Draft PR to Ready for review before the merge API would accept it. This was done as a prerequisite to the user-authorized merge.

## Exact merge-head checks
All completed successfully on 20e9feef348566c5bb791a0fdb8345bee5e145e6:
- Mini App prototype validation #51925456462 — SUCCESS.
- GOLD shadow Collector validation #51925456430 — SUCCESS.
- Static read-only preview build #51925456369 — SUCCESS; publish job SKIPPED.
- Manual Mini App publish workflow #51925456458 — SKIPPED.
- Separate Collector deployment workflow #51925456365 — SKIPPED.
- Preview artifact #17902634859 built/uploaded, not published.

No production Pages publication, Worker deployment, D1 mutation/migration, Telegram notification or subscription change occurred.

## Research interpretation
The merged research contains the four-family M1 detector (failed-breakout reversal, range breakout, impulse expansion, pre-breakout compression), historical replay and coverage audits, family excursion/volume context reports, and a forward multi-session capture protocol.

Full-year v2 replay summary:
- 109,751 raw detector events; 109,690 with five complete forward M1 candles.
- Five-minute LAST_PRICE MFE >=10bps: FBR 17.2%, range breakout 19.1%, impulse expansion 12.5%, compression 10.0%.
- Five-minute LAST_PRICE MAE >=5bps: FBR 40.0%, range breakout 41.8%, impulse expansion 26.9%, compression 25.8%.

These are overlapping candidate windows, not independent trades. MFE and MAE order is unknown. Historical data is LAST_PRICE OHLC only; no point-in-time Ask/Bid, spread, depth, fills, fees, slippage or funding reconstruction supports executable PnL. Volume context is family-dependent and weakened in the final 30% of the same history; it must not become a universal filter. Compression remains WATCH-only.

Three 30-minute WS tapes are too quiet to assess major-move recall. The forward protocol requires pre-registered sampling across >=10 distinct sessions / >=5 days and a minimum number of non-overlapping major-move episodes before recall claims.

## Next steps
1. Keep detector v2 thresholds and all four families frozen.
2. Collect genuinely new, pre-registered GOLD sessions with raw trade, bookTicker and depth event/receive timestamps, gap and reconnect diagnostics.
3. Evaluate non-overlapping independent major-move episodes, early detection/lead time, misses, candidate burden/hour, family attribution, LONG/SHORT asymmetry and quote/depth coverage.
4. Keep discovery independent from entry permission. Do not send WATCH candidates as trade instructions and do not loosen Ask/Bid freshness, spread, depth or cost checks.
5. Only after forward evidence, propose a read-only discovery panel in Mini App. Production publication and Collector deployment remain separate approval gates.

## Safety boundaries unchanged
Strategy A frozen. Real orders disabled. Paper Engine disabled. No FadeHost/main/production edits, no secrets changes, no Worker deploy, no D1 migration/write, no Pages production publish, no Telegram message/subscription changes, no real trading.


## 2026-12-26 — forward-capture trigger investigation
- Checked BingX's official instrument guidance: GOLD(XAU) perpetuals are designated 24/7, but BingX warns of temporary suspensions due to unstable external data sources and holidays; the live trading page remains authoritative. Sources: BingX TradFi FAQ (updated 2026-04-01) and 24/7 announcement (2026-03-27).
- Inspected the existing 30-minute trade-flow capture workflow. It is read-only/artifact-only, but is triggered only by a push to the isolated research branch when selected paths change; it has no workflow_dispatch or schedule trigger.
- A workflow-file update was pushed to test whether a new capture would start. No Actions run appeared for that commit. The workflow file was restored byte-for-byte to its previous content. No capture is claimed to have started and no market data was collected in this step.
- Current limitation: the connected GitHub integration exposes workflow-run inspection and rerun, but not workflow_dispatch. GitHub App/API-created commits did not launch the push workflow in this test. Do not keep changing watched files to try to force a capture; do not add a schedule to the default/production branch. A safe next implementation is a dedicated manually dispatchable, artifact-only capture workflow on an approved research branch, with a supported trigger mechanism; alternatively user-triggered Actions UI is required. A true multi-session recorder needs an explicit approved trigger/scheduler, bounded artifacts and no Worker/D1/Pages deployment.
- Market context: official BingX material says GOLD perpetual supports 24/7 trading, subject to temporary suspensions. This means Saturday is not automatically an invalid session, but stream availability must be confirmed from actual subscription acknowledgements and live data frames. The previous probe's single 30m duration is only one window, not the required >=10 sessions / >=5 days.
- Safety unchanged: no production publication, Worker deploy, D1 mutation, Telegram, Paper Engine, Strategy A, secrets or real orders.

- Workaround found and used: an earlier successful artifact-only 30m capture job (#51846810924, job #160290149184) was rerun through the supported GitHub job-rerun action. Rerun attempt 2 was confirmed QUEUED on 2026-12-26; it is not yet a completed capture. This reuses the immutable original capture workflow/code and does not change any deployment/runtime settings. Check the run and its new artifact after it completes; this is one additional 30m window only, not the required multi-session sample.


## Full-year historical v2 recall reassessment (2026-12-26)
The user correctly challenged the decision to wait for new forward captures: discovery recall can and should be tested on the existing 360-day archive. Inspected and reused immutable history artifact #17868128907 (487,734 M1 LAST_PRICE candles, 359.999 days, 51 gaps / 30,666 missing minute intervals, 50 usable continuous segments) and exact v2 replay #51917444025 (SUCCESS; report artifact #17900013283; family excursion artifact #17900406479).
- v2 emitted 109,751 events / 93,545 unique timestamp+side events (11.51/hour): 38,609 impulse, 37,316 breakout, 26,679 failed-break reversal, 7,147 compression.
- 36,780 merged +10bps/5m directional episodes: 11,242 early (30.57%), 6,176 same-minute ambiguous (16.79%), 1,877 late (5.10%), 17,485 missed (47.54%). LONG early 31.3% / missed 46.2%; SHORT early 29.9% / missed 48.9%.
- Monthly early coverage ranged 23.9% (March 2026) to 43.1% (October); complete months missed at least 37.6%. Earlier seven-day audit (~46% early) was not representative of the year.
- Family five-minute MFE>=10bps: range breakout 19.1%, failed-break reversal 17.2%, impulse 12.5%, compression 10.0%; MAE>=5bps 41.8%, 40.0%, 26.9%, 25.8%. These are overlapping LAST_PRICE excursion diagnostics, not trade win rates. Failed-break reversal exclusive first-family early lead median 3m; breakout/impulse 1–2m; compression 2m (conditional on being detected early).
- Decision: current v2 is NOT a satisfactory high-recall discovery layer; it misses 47.5% of the historical 10bps/5m episodes. Do not promote it to alerts or loosen entry gate. Next build a candidate-independent move census and investigate precursors for missed episodes; use chronological blocks, reserve final block untouched, do not tune on full year. Forward capture remains useful only for live quote/depth realism, not a prerequisite for historical discovery recall.
- Detailed report: miniapp/gold-collector/FULL_YEAR_V2_COVERAGE_REASSESSMENT_2026-12-26.md.


## Missed-move precursor audit (2026-12-26)
An additional past-only context study was run against the same 360d archive. Exact v2 detector event count (109,751) and independently merged episode outcomes (36,780: 11,242 early / 6,176 ambiguous / 1,877 late / 17,485 missed) matched the committed replay artifact exactly. Features were measured at each episode anchor close: signed prior 3/5/15/30m returns, 5-bar vs 20-bar median true-range ratio, current range vs prior 20-bar median, close position in prior 15-bar channel, and current volume vs prior 20-bar median.
- Strong descriptive association: when prior aligned 5m momentum was countertrend <= -3bps, only 25.6% of episodes were detected early and 56.0% were missed (N=20,536). Neutral prior momentum: 37.5% early / 38.1% missed (N=9,601). Already-aligned >= +3bps: 36.5% early / 34.3% missed (N=6,569).
- LONG countertrend early/missed 26.7%/54.3%; SHORT 24.4%/57.7%. Early vs missed anchor prior 5m return medians: LONG -2.70 vs -6.59bps; SHORT +2.07 vs +6.20bps. Volume differences small; recent range ratios near 1.0 in both groups. Do not hard-filter on volume/compression.
- This points to a separate past-only countertrend transition / failed-continuation / exhaustion discovery family as a research hypothesis, not a proven prediction. It must not be a new trade signal or entry rule. Full report: miniapp/gold-collector/MISSED_MOVE_PRECURSOR_AUDIT_2026-12-26.md. Feature table is exploratory local analysis, not yet emitted by committed CI code; event/episode totals were cross-checked exactly against the committed replay artifact.


## Countertrend Transition v1 experiment — final validated run (2026-12-26)
- Added separate research-only files: `research/countertrend-transition-detector.mjs`, `research/replay-countertrend-transition.mjs`, and synthetic regression tests. Frozen v2 code was not modified. The new family is not imported by runtime/Worker/Telegram and has no trading authorization.
- Final exact 360d CI replay #51928013150 SUCCESS on commit `4dc6753a4eca8a5563edcf369cc6b925bb6642e0`; source artifact checksum verified; synthetic tests passed; output artifact #17904366310.
- 36,780 directional +10bps/5m episodes. v2 early 30.57%; true misses 17,485 (47.54%). New v1 produced 43,039 raw events (5.29/hour). Strict rescues (no v2 event anywhere in window plus v1 before crossing) 7,023 (19.10% of all episodes). v1 fired early in 9,124 episodes where v2 was not early, but 2,101 of those were v2 ambiguous/late, not strict misses. Combined early coverage 20,366/36,780 =55.37%. Remaining true misses after strict rescue 10,462/36,780 =28.44%. Combined non-early 44.63% includes ambiguous/late and must not be called true misses.
- Chronological 60/20/final20 check: combined early coverage first 60% LONG/SHORT 53.42/51.29%, middle 20% 62.90/63.15%, final 20% 58.37/61.55%. Final block: 7,080 episodes, 1,354 strict rescues (19.12%), 1,625 remaining true misses (22.95%), 5.52 raw add-on events/hour. IMPORTANT: this is not a blind holdout because the entire year was already examined in the prior precursor-distribution audit before the prototype was specified. It is chronological stability evidence only.
- Candidate quality: 32,835 first-per-five-minute same-side clusters. Cluster-first MFE>=10bps 7,574/32,835=23.07%; MAE>=5bps 16,207/32,835=49.38%. Median MFE ~5bps and median MAE ~4.9–5bps. Not trade-entry quality; requires ranking/dedup and forward validation.
- Report: miniapp/gold-collector/COUNTERTREND_TRANSITION_V1_RECALL_AUDIT_2026-12-26.md. Decision: keep v1 separate, do not activate user-facing signals or loosen entry gate. Next research task is candidate ranking/dedup that lowers burden while preserving strict rescue recall, then confirmation on genuinely unseen future sessions.


## Countertrend ranker v1 — implementation and full-history audit queued (2026-12-26)
- Added `research/countertrend-candidate-ranker.mjs`: deterministic 0–100 past-only score from five-bar countertrend drift, candle body fraction, directional close location and range quality; no future bars/episode labels used. Added same-side strongest-score-per-fixed-five-minute-bucket deduplication.
- Added synthetic tests in `test-countertrend-candidate-ranker.mjs`; first CI attempt #51929255449 exposed an incorrect expected short-side score in the test (not detector failure). Corrected the mirrored LONG/SHORT expectation and committed.
- Added `research/analyze-countertrend-ranker.mjs` to measure candidate count/hour and next-five-M1 MFE/MAE for all deduped candidates and top 75/50/25 score cohorts. Optimized historical lookup with a timestamp index to avoid O(events × candles).
- Latest ranker/audit branch head at time of note: `ed66d66956a33b2032192eb1d2c110ebf724a2d1`. Exact immutable 360d replay + ranker audit run #51929423128 was still in progress at note time; do not report ranker metrics until its artifact exists and run concludes SUCCESS.
- Transition v1 replay remains SUCCESS (#51928194294). No production Pages publish, Worker deployment, D1 mutation, Telegram change, Paper Engine activation, Strategy A change, secrets change or real orders.
- Next: retrieve run #51929423128 and inspect `gold-countertrend-ranker-audit`; compare top-score cohorts' candidate/hour, MFE10 and MAE5 against all candidates. Do not merge PR #343 without explicit user approval.


### Follow-up correction / current replay status
- Full-year ranking audit #51929423128 exposed a timestamp-field mismatch in segment construction; corrected it to use normalized `open_time`. Added synthetic test for the full audit, including nonempty candidate generation and all four score cohorts.
- Latest PR validation replay run #51929606321 is currently in progress on PR head `bd734e6838e5a357cb7441b69433d32ddb322b0f`. It must finish SUCCESS and upload `gold-countertrend-ranker-audit` before any ranker cohort metrics are accepted. Earlier failures were code/test issues and did not invalidate the already-successful transition-v1 replay.
