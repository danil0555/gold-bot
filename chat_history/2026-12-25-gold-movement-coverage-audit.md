# GOLD SCALPER — movement coverage audit prototype

Date: 2026-12-25
Branch: `research/gold-opportunity-discovery-20261225`

## CI state carried forward
The first detector-only PR head passed Collector Validation run #51832153960, Mini App API run #51832153970 and Mini App browser validation run #51832154020. Static Preview build #51832153989 succeeded; publish was skipped. These results apply to the earlier head before the coverage-audit additions, not automatically to the latest head.

## Added
- `research/movement-coverage-audit.mjs`: offline M1 candle coverage audit. At each eligible closed M1 anchor, it looks forward a fixed horizon for first LONG/SHORT threshold crossing, merges overlapping same-side episodes, and classifies detector events as detected by first crossing, detected after move, or missed.
- LONG and SHORT metrics reported separately; event families and raw episode records retained.
- Defaults: 10 bps threshold, 5-minute horizon and 5-minute merge window. These are frozen diagnostic defaults, not profitability parameters.
- `test-movement-coverage-audit.mjs`: synthetic rising impulse test, classification accounting, no SHORT episode in stable higher-price fixture, gap and invalid-threshold rejection.
- Collector Validation workflow now syntax-checks and runs the coverage audit test.
- `MOVEMENT_COVERAGE_AUDIT.md` documents the methodology and limitations.

## Method limitations
The audit uses LAST_PRICE M1 OHLC. It can classify only candle-resolution movement episodes; it cannot establish intrabar event order, exact first-crossing timestamp, executable Bid/Ask, slippage, market impact or fills. A 10 bps move is not necessarily a profitable trade after fees. Overlapping episodes are merged by a fixed cooldown; counts depend on this predeclared rule. This is coverage measurement, not net PnL.

## Current exact head
`ca2684c202e8b697d103203f5b9f2f7db8e4f255`. Exact-head CI result was not yet available at the time this note was written. Do not claim this new test passed until GitHub reports SUCCESS.

## Next
1. Verify exact-head CI.
2. Locate and load the immutable historical GOLD M1 replay artifact, confirm data coverage/gaps/provenance, run detector and coverage audit without changing thresholds.
3. Report early/late/missed episodes, LONG/SHORT, candidate rate per hour and event family.
4. Only then add forward executable-side quote markouts if historical point-in-time quotes support them. If not, state the limitation rather than synthesizing fills.

No production, Pages, Worker/Cron, D1, Telegram, Paper Engine, FadeHost, Strategy A or real order changes.


## Historical data run (same session)
Downloaded the actual immutable BingX historical artifact `gold-bingx-historical-history` (ID 17866185054; SHA-256 `8a67e1e05de5fa4bed9428b2e95f1aef37a508824e5076435b8b75ea0f49c63d`). It contains 10,080 closed M1 LAST_PRICE candles, exactly 7 days, 0 gaps, 0 invalid rows; no historical Bid/Ask/depth/fills.

A local implementation mirroring the research detector produced 2,403 raw candidates over 168h (14.3/hour), 1,993 unique timestamp+side pairs. Families: impulse 1,025; range breakout 794; failed-breakout reversal 584. These are overlapping research events, not trade alerts.

For 10 bps within 5 minutes (387 de-duplicated directional episodes): LONG 191, with 89 early (46.6%), 53 same-minute ambiguous (27.7%), 4 late (2.1%), 45 missed (23.6%); SHORT 196, with 84 early (42.9%), 45 ambiguous (23.0%), 2 late (1.0%), 65 missed (33.2%). Same-minute events are ambiguous, not early, because OHLC cannot establish intrabar ordering. This correction was applied to the JavaScript audit and its test.

Threshold sensitivity at 5m: 5 bps — LONG 28.5% early / 23.4% ambiguous / 40.9% missed; SHORT 22.5% / 20.8% / 50.1%. 20 bps — LONG 54.5% / 31.8% / 13.6%; SHORT 66.7% / 18.5% / 14.8%, but only 22 LONG and 27 SHORT episodes. No threshold selection/promotion.

Interpretation: this first detector is reactive and still misses 28.4% of 10 bps / 5m episodes overall; 25.3% remain ambiguous. It does not anticipate impulse onset. The next research family is pre-breakout compression/acceleration. No executable profit claim is supported by this LAST_PRICE artifact.

Latest code commit when this note was added: `e661bda9064d155392909329f85c1f558a5d53df`; Collector Validation #51832747541 was still in progress at note time. Mini App API #51832747618 succeeded. Preview build #51832747542 succeeded; publish skipped.


## Exact-head validation confirmed
The corrected audit implementation is validated on commit `be35dc20dbcdb1ab5f34d0fe706477d9976c39cf`: Collector Validation #51832549916 SUCCESS; Mini App API #51832549912 SUCCESS; Mini App prototype #51832550156 SUCCESS; static preview #51832549920 SUCCESS (publish skipped). This confirms code/test integration, not that CI recalculated the historical artifact. Historical aggregate figures remain a local mirror of the JavaScript rules. PR #342 remains Draft and unmerged.


## Pre-breakout compression family added
Detector v2 now includes PRE_BREAKOUT_COMPRESSION: five-bar true-range compression against a past-only baseline, price within 20% of a prior 15-bar channel edge, and drift toward that edge. It emits a closed-M1 WATCH candidate only; no prediction/entry claim. A synthetic LONG fixture was added. Collector source validation step passed on code commit `a176b0353db9a4f32942a9783fab7651d4cc8558`; full Collector run #51833540828 and browser run #51833540778 were still in progress at checkpoint. API run #51833540833 was cancelled by a superseding push; preview #51833540844 succeeded with publish skipped. Historical seven-day metrics still refer only to the original three families; v2 compression coverage and false-positive frequency have not yet been measured. PR #342 remains Draft/unmerged; Cloudflare preview for prior head a1bf106 failed/not deployed. No production changes.


## Pre-breakout compression replay result
Detector v2 was replayed on the immutable seven-day M1 artifact: 139 PRE_BREAKOUT_COMPRESSION watch candidates (71 LONG / 68 SHORT, 0.83/hour). At 10 bps / 5m, overall episode coverage improved modestly from 173 to 178 early detections and missed episodes fell from 110 to 108 (387 episodes). However, only 8/139 candidates (5.8%) reached a 10 bps same-direction LAST_PRICE excursion within the next five minutes; 25/139 reached 5 bps and 3/139 reached 20 bps. This is not executable PnL and not holdout validation. Keep the family research-only; no Telegram integration. Collector #51833559965 and API #51833559988 passed; static preview #51833559959 passed with publish skipped; browser #51833560040 still running at checkpoint.

Additional diagnostics: compression-candidate five-minute MFE median was 1.21 bps LONG / 2.03 bps SHORT, with 75th percentile 2.89 / 5.14 bps. Volume ratios did not reliably separate the few 10 bps hits from non-hits (n=3 LONG and n=5 SHORT). No volume filter or threshold promotion is justified.


## Final code-validation reconciliation
- Detector v2 code is unchanged from `a176b0353db9a4f32942a9783fab7651d4cc8558`; exact-code Collector #51833540828 SUCCESS and browser #51833540778 SUCCESS. Follow-up head `a25a346d4f114ed46271471d00226130bb7c9fdc` also passed Collector #51833559965, API #51833559988, browser #51833560040 and static preview #51833559959 (publish skipped).
- Later documentation-only heads triggered fresh CI. At this checkpoint, latest head `ca94d22dc2577adf61e39c1dc0ce61c29d288aad` has Collector #51833990186 queued, API #51833990287 queued, browser #51833990183 in progress, static preview #51833990171 pending. Do not claim latest docs-head suite complete until these finish; code changes themselves already passed the exact-code checks above.


## Exact JavaScript replay and reproducibility
Added `research/replay-movement-coverage.mjs` and ran it on the immutable seven-day history artifact. Exact v2 output: 2,542 events, 139 compression candidates, 387 episodes; 178 early / 95 ambiguous / 6 late / 108 missed. Five-minute MFE counts: LONG 7/71 >=5 bps, 3/71 >=10, 1/71 >=20; SHORT 18/68, 5/68, 2/68. Median MFE 1.2079 bps LONG / 2.0255 bps SHORT. These are LAST_PRICE candle excursions, not executable returns. v1 initial aggregate remains a local mirror. Fixed stale audit comment on strict timing semantics; Collector CI now syntax-checks replay CLI.

Five-minute same-side grouping diagnostic: 139 raw compression candidates collapse to 95 clusters (50 LONG / 45 SHORT) when candidates within <=5m are grouped. Using only each cluster's first candidate, 2/50 LONG and 4/45 SHORT reached 10 bps in the next five minutes. This is a reporting diagnostic, not a live alert cooldown or trade rule.


## Final replay-CLI validation checkpoint
- Replay CLI + five-minute compression cluster reporting code commit `7270b61b64a5a5c6fac194ce05711aafb1cdcb22` passed Collector Validation #51834538082, Mini App API #51834538074, Mini App prototype #51834538111 and static preview build #51834538162. The static preview publish step was skipped; the browser workflow's live market-proxy smoke step was skipped. No production deployment.
- The CLI was also executed locally against immutable history artifact #17866185054. It reports 139 raw compression candidates / 95 descriptive same-side clusters (50 LONG, 45 SHORT). Using only the first candidate in each 5m cluster, 2/50 LONG and 4/45 SHORT reached 10 bps in the next 5m. This is poor forward excursion quality and is not an entry or alert policy.
- PR #342 latest documentation head `7657da90f9cea00ca94105744352d99b8b31c743`, Draft/open/unmerged. The code head above passed CI; latest subsequent commits only updated report/plan/session/index and PR description.


## Signed three-minute momentum diagnostic (2026-12-25)
- Added `research/analyze-leading-context.mjs` and executed the exact script against immutable artifact #17866185054 (10,080 closed M1 LAST_PRICE candles). It evaluates signed 3m momentum bins against next-five-M1 maximum favorable/adverse excursions and compares chronological first 70% with final 30% (descriptive stability check, not a clean holdout).
- In the >2 bps aligned-momentum bin: LONG 1,850 windows, 10 bps MFE 14.2% (first70 14.7%, last30 13.1%), MAE >=5 bps 40.8%, median MFE 3.81 / MAE 4.09 bps. SHORT 1,879 windows, MFE10 11.8% (first70 13.1%, last30 7.9%), MAE>=5 37.5%, median MFE 3.91 / MAE 3.53 bps. Unconditional MFE10 baselines: LONG 6.85%, SHORT 6.97%.
- Interpretation: a possible ranking-context feature, not a reliable signal; most windows do not reach 10 bps, adverse excursion is frequent, and SHORT weakens in the final 30%. MFE/MAE ordering is unknown from OHLC. No alert, filter or entry logic changed.
- Collector CI syntax-checks the script; exact Node replay was run locally against the immutable artifact. No production deployment.


## 2026-12-25 — opportunity feature interaction audit
- Added `research/analyze-opportunity-interactions.mjs`; exact CLI syntax check and replay succeeded locally against immutable artifact #17866185054 (10,080 closed M1 LAST_PRICE candles; 10,054 eligible anchors per side).
- Combined signed 3m momentum >2 bps with prior-15-bar channel-edge proximity (<=20% of channel width): LONG N=524, MFE10=15.84%, MAE5=39.50%; SHORT N=585, MFE10=11.28%, MAE5=38.12%. Momentum-only groups: LONG N=1,848, MFE10=14.23%, MAE5=40.80%; SHORT N=1,871, MFE10=11.81%, MAE5=37.41%.
- Compression+momentum+edge intersection is too sparse and not consistently better: LONG N=23, MFE10=8.70%, MAE5=30.43%; SHORT N=45, MFE10=11.11%, MAE5=44.44%. SHORT edge+momentum MFE10 weakens from 13.02% in first70 (N=453) to 5.30% in last30 (N=132).
- No feature combination promoted. The modest LONG edge-context difference is exploratory and same-period; overlapping five-minute windows, LAST_PRICE-only MFE/MAE, no Bid/Ask/costs/fill data. First70/last30 is not independent OOS. No signal/filter/entry changes.
- Collector validation now syntax-checks the new CLI. Current PR #342 head checks are to be re-verified after this commit; no publish/deploy.


## BingX higher-frequency / extended-history feasibility (2026-12-25)
- Reviewed BingX-API's published USDT-M WebSocket market-data reference. It documents public no-auth streams for trades, K-lines, last price, best bid/ask and depth on `wss://open-api-swap.bingx.com/swap-market`; K-lines update while the active candle is trading, and trade stream provides individual trade records. The limited-depth channel's `ts` is only message-construction time and does not prove source-book age. Sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/SKILL.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- The same published swap-market reference lists 1m historical K-lines with up to 1,440 rows per request and a 360-day lookback. This is materially more than the previously downloaded seven days. It does NOT prove that this specific TradFi GOLD contract returns all 360 days; the exact contract must be probed and coverage/gaps measured. BingX's public TradFi material confirms commodity perpetual markets including Gold, but does not establish exact WS channel compatibility for `NCCOGOLD2USD-USDT`: https://bingx.com/en/support/articles/15673690243055/.
- Added isolated read-only probe `research/probe-bingx-extended-m1.mjs`: exact active contract check, serial 1.2s pacing, 1,440 1m rows/page, bounded 400-page ceiling, retries, closed-candle validation, duplicate/gap accounting, and LAST_PRICE-only caveats. Added workflow `.github/workflows/gold-extended-m1-history.yml`, scoped to the isolated research branch and artifact upload only; no replay, D1 write, Worker deploy, Pages publish, or Telegram action.
- This workflow is expected to run on the next branch push because it watches its own file and probe path. At documentation time, result not yet verified; do not claim 360d history was retrieved until its artifact is inspected.
- If 360d M1 is available, this yields a materially stronger chronological research set. It still cannot reconstruct historical Bid/Ask, depth, fees, funding or fills; it will not alone validate net profitability.


## Extended-history probe execution correction and WebSocket compatibility probe
- First 360d probe run #51835733457 completed successfully at the workflow level but exposed a pagination flaw: it stopped on the first empty daily page (closed session) after only 2,919 candles across 2025-12-30 to 2026-01-02. This was NOT evidence of a three-day API lookback; empty daily windows can occur during market closure.
- Fixed the M1 downloader to advance across empty pages, count them, and stop only after the requested latest window is reached or the bounded 400-page ceiling is exhausted. Second run #51835837469 is executing the corrected scan; artifact must be inspected before stating actual coverage.
- Added exact-symbol public WebSocket probe `research/probe-gold-websocket.mjs` for `NCCOGOLD2USD-USDT`: trade, active 1m kline, bookTicker and 20-level depth at 500ms; GZIP/Ping-Pong handling; separate subscription acknowledgements from actual data updates; per-channel message counts, timestamps, intervals, and unique top-of-book/depth states. 90-second read-only test, no credentials/orders/deploy/persistence. Workflow #51835907779 was pending at checkpoint.
- Current PR #342 head after probe changes: `59c92c6be94027be9aafa8a196aeaecccddc0ffd`. Collector/API/browser CI is not yet fully reconciled on this head; no production publish/deploy.


## Long-history probe hardening checkpoint
- During review of the 360d pagination loop, identified a scale bug: `Math.max(...byTime.keys())` could exceed the JavaScript argument limit once many pages had been accumulated. Replaced it with a scalar `previousNewest` cursor, preserving constant-time page-overlap checks. Also moved history artifact serialization after latest-age/reached-latest metadata is populated.
- Fix commit: `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`; exact-head history probe rerun #51836199617 queued at checkpoint. Earlier corrected-but-pre-hardening run #51835837469 still in progress; don't treat it as final evidence.
- Exact-symbol WebSocket probe #51835907779 still in progress after subscription and syntax steps passed. Its output artifact is not yet available; no conclusion on symbol support.
- Latest PR head is `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`, Draft/open/unmerged. Latest baseline validation on prior head `f72a6d3f3ff7c5866687becb39e0abe0cc76276b`: Collector, API, Chromium/mobile WebKit and static preview build passed; static publish skipped. New head-specific validations are queued.


- Failure diagnosis for #51835837469 is now confirmed from the completed job log: after 3m20s and many daily windows, Node threw `RangeError: Maximum call stack size exceeded` at `Math.max(...byTime.keys())`. This was the exact large-array spread issue, not an API lookback limit or BingX rejection. The scalar-cursor fix is committed in `a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143`; corrected run #51836199617 is now in progress. No artifact from it yet.


## Exact GOLD WebSocket compatibility result — 2026-12-25
- Workflow #51835907779 completed SUCCESS; artifact #17868725425 inspected from its immutable ZIP. Exact symbol `NCCOGOLD2USD-USDT`, public endpoint `wss://open-api-swap.bingx.com/swap-market`, duration 91.58s, clean close 1000, no socket errors.
- Actual valid payloads (not just subscription acknowledgements): `@trade` 236/236; `@kline_1m` 213/213; `@bookTicker` 158/158; `@depth20@500ms` 180/180. All four exact-symbol channels emitted real payloads.
- Client receive intervals: trade p50 400ms/p95 555ms/p99 715ms; kline p50 410ms/p95 584ms/p99 750ms; bookTicker p50 493ms/p95 1192ms/p99 1599ms; depth p50 500ms/p95 503ms/p99 510ms. These are receive intervals in one short sample, not exchange execution latency or SLA.
- Conclusion: exact GOLD symbol compatibility for trade, live 1m kline, bookTicker and 20-level depth is empirically demonstrated for this 91.58s test. It does NOT prove continuous availability, matching-engine freshness, reliable event ordering, or execution quality.
- This materially changes the feasible architecture: a separately scoped read-only stream collector is now technically plausible. Still do not deploy it yet. First design bounded resource usage, persistence/retention, reconnect/backoff, ping/pong, GZIP, gap detection, Worker limits/costs, and failover. No production Worker/D1/Pages/Telegram or trading changes made.
- Artifact: GitHub Actions run #51835907779, artifact #17868725425 (`gold-gold-websocket-probe`).


## GOLD WebSocket collector architecture and cost gate — 2026-12-25
- Exact-symbol WebSocket probe #51835907779 completed SUCCESS; artifact #17868725425 proves actual payloads for NCCOGOLD2USD-USDT on trade (236), live 1m kline (213), bookTicker (158), and depth20@500ms (180) over 91.58s. This is short-sample compatibility evidence only, not continuous uptime or execution-quality proof.
- Reviewed the incumbent Collector: wrangler.toml runs one Cron per minute; each successful collection takes REST snapshots. It is not a continuous intraminute tape and cannot recover transient quote/depth paths.
- Reviewed current Cloudflare documentation. Durable Objects can open outbound WebSockets, but outbound sockets do not hibernate. Each active outbound connection prevents eviction for at most 15 minutes; the socket can remain open after that while the object may become evictable. Cron invocation wall time is capped at 15 minutes. Workers Free has 100,000 requests/day and 10ms CPU per invocation; Durable Objects have separate plan/usage and duration charges. Workers Paid starts at $5/month, before applicable usage charges. Sources: https://developers.cloudflare.com/durable-objects/best-practices/websockets/ ; https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/workers/platform/pricing/ ; https://developers.cloudflare.com/durable-objects/platform/pricing/.
- Added miniapp/gold-collector/WEBSOCKET_COLLECTOR_DESIGN.md: read-only architecture, timestamp/provenance, dedupe/gap handling, provisional-vs-closed klines, batch persistence, independent discovery vs entry gate, staged parser/probe/persistence validation, and explicit cost/deployment approval gate.
- No production code, Worker/DO/D1/Cron/Pages deployment, migration/write, secrets, Telegram, Paper Engine, FadeHost/main, Strategy A or real-order changes. Design only; PR remains Draft/unmerged.
- Added design document in commit d532dff4c4eefb73985de6bc9064d8fb949f4958. Latest PR-head CI at previous head 811f5b6b630165a29e7998a0c17ba90ac3bc915a: Collector #51836480242 SUCCESS, API #51836480285 SUCCESS, static preview #51836480272 SUCCESS (publish job status to be checked), browser #51836480291 IN_PROGRESS.
- Extended M1 run #51836199617 is still executing its bounded serial 360-day scan (1,440 one-minute candles/request, 1.2s pacing, max 400 pages, 45m job timeout). It has not yet uploaded an artifact; do not claim coverage until artifact inspection. First run failure #51835837469 was the JS large-array spread error, corrected in a6d00cb38d7bbe7a6a1132c23cc2bf54e425c143.


## WebSocket evidence quality hardening — 2026-12-25
- Code review of the first probe found that its field named validPayloads counted any non-null data field; it did not perform full per-channel schema validation. The observed message counts and sample fields are real, but the label overstated validation depth. Corrected the counter to dataPayloads and bounded the first five raw JSON payload samples per channel (max 4,000 chars each) so parser fixtures can be built from actual GOLD messages.
- Change commit cb3a9451d421df7d75dd36178814b8424bc55ce8. Exact-symbol probe rerun #51836838850 queued; Collector validation #51836841190 queued; static preview #51836841184 queued (publication status must be checked); Mini App prototype #51836838839 queued.
- Next parser work must validate the raw trade/kline/bookTicker/depth structures explicitly, including numeric fields, timestamps, depth ordering and candle open/close semantics. Do not call messages schema-valid until that work passes.
- Corrected 360d history run #51836199617 remains in progress; no artifact yet.


## Offline GOLD WebSocket normalizer and regression tests — 2026-12-25
- Added pure module miniapp/gold-collector/research/websocket-market-normalizer.mjs and test miniapp/gold-collector/test-websocket-market-normalizer.mjs. Synthetic tests passed locally in Node.
- Normalizers cover exact symbol/channel routing, subscription acknowledgements, trade fields (trade IDs preserved as strings, not JS numbers), active 1m kline OHLCV and timestamp alignment, bookTicker bid/ask and quantities, depth20 snapshot sorting/crossed-book rejection, GZIP/plain frame decoding, bounded trade-ID deduplication, and kline finalization only after a later candle timestamp arrives. Gaps are explicitly counted; no interpolation.
- Limited-depth payload ts is retained only as message-construction time; sourceBookTime is explicitly null. This follows BingX's channel-specific timestamp caveat. Kline stream has no close boolean; previous candle becomes final only after a later T/open-time update arrives. Official reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-ws-market/api-reference.md.
- Added the new module/test and probe syntax check to Collector CI in commit 85aaef678b3dde11e2ebbef64a35bace176624b5. Exact-head PR checks: Collector #51837018928 queued/in progress; API #51837018814 queued; browser #51837018857 in progress; static preview #51837018844 pending. No result claimed yet.
- New raw-sample WebSocket probe #51836838850 is still in progress at checkpoint; artifact not yet available. The first 91.58s probe proves data-bearing frames but its earlier validPayloads label was not a full schema-validation result; use dataPayloads wording until raw sample parser validation completes.
- Extended M1 run #51836199617 remains in progress; still no artifact. No 360d coverage claim.


## Second GOLD WebSocket probe and actual-frame parser validation — 2026-12-25
- Rerun #51836838850 completed SUCCESS; artifact #17868841242 (SHA-256 d95e51af3464e13d758dc66c96c4ca4dbf8f75ad98bb924839c7ccf0e9bf4717). Exact symbol, 91.637s, no socket error, clean close 1000. Data-bearing messages: trade 238, kline 221, bookTicker 159, depth20 180. Counts are frames with non-null data, not a 100% channel-quality SLA.
- Artifact now contains bounded raw JSON samples. All 20 captured raw samples (five/channel) were run through the committed normalizer logic locally and all passed, producing 26 normalized events because some trade frames contain multiple trade rows. Tests now include exact observed payload fixtures for all four channels, not only synthetic examples.
- Important observed payload detail: trade frames contain string trade IDs and can batch multiple trades; kline T is the minute candle's open timestamp; bookTicker contains both E and T timestamp fields plus update ID u; depth20 is a full limited-depth snapshot with top-level ts and 20 bid/ask levels in this sample.
- Parser/fixture test changes are in commit 74375ac357c624c127a940554a5d987b282280fa. Exact-head CI checks have started: Collector validation #51837141392 in progress; other exact-head API/browser/preview jobs queued or in progress. No CI success claimed yet.
- Corrected 360d history run #51836199617 remains in progress with no artifact. No history coverage conclusion.


## Final parser detail and exact-head CI checkpoint — 2026-12-25
- BookTicker normalizer now preserves update ID u as a string and retains E and T as separate timestamp fields instead of collapsing their semantics. Added regression assertions from actual GOLD frame artifact #17868841242. Local synthetic + actual-frame parser tests pass.
- Latest code head before this documentation update: cf8cf12891ee0ee45ebd357a51551dc0150c267f. API validation #51837290408 SUCCESS; static preview build #51837290484 SUCCESS with publish job SKIPPED; Collector validation #51837290499 IN_PROGRESS; Mini App browser #51837290397 IN_PROGRESS. No production Pages publish.
- Corrected 360d history run #51836199617 remains IN_PROGRESS with no artifact. The run is bounded by a 45m timeout and serially requests 1,440 M1 rows/page with 1.2s pacing; actual coverage is unknown until artifact upload and inspection.
- No production Worker/DO/D1/Cron/Pages/Telegram/Paper Engine/FadeHost/main/Strategy A or real-order changes. PR #342 stays Draft/unmerged.


## CI reconciliation after parser update — 2026-12-25
- Collector validation #51837290499 completed SUCCESS on exact code head cf8cf12891ee0ee45ebd357a51551dc0150c267f, including the WebSocket normalizer tests and actual GOLD payload fixtures.
- Mini App read-only API #51837290408 SUCCESS on the same head. Static preview build #51837290484 SUCCESS; publish job SKIPPED. No Pages publish.
- Mini App browser validation #51837290397 remained IN_PROGRESS at checkpoint; a newer docs-head browser run #51837395854 also started and was IN_PROGRESS.
- Extended M1 run #51836199617 remains IN_PROGRESS with no artifact. The long scan's result and actual data coverage remain unknown.


## Research-only trade-flow feature extractor — 2026-12-25
- Added research-only miniapp/gold-collector/research/trade-flow-features.mjs and deterministic test-trade-flow-features.mjs. It calculates event-time rolling-window buy/sell aggressor quantity, signed delta, imbalance, VWAP, first/last price change, trade count, out-of-order count and duplicate IDs.
- Uses BingX trade field m: buyerIsMaker. When m=true the buyer is maker, so the aggressing/taker side is SELL; when false, aggressor is BUY. No tuned thresholds, predictions, alerts, entry rules or production integration.
- Windows are end-time bounded and exclude the start boundary; future trades are excluded. Duplicate IDs are removed, and malformed normalized trades fail closed. Local synthetic tests passed.
- Collector CI now syntax-checks and tests this feature in commit 1c9ffa7d7efd1634566d5e3ca3159bfc7f710c65. Exact-head Collector #51837555066 and browser #51837555070 queued at checkpoint.
- This is a feature calculator only, not evidence that aggressor imbalance predicts moves. It needs continuous timestamped trade history and independent chronological evaluation before any ranking use.


## Trade-flow CI result and latest queue — 2026-12-25
- Collector validation #51837555066 completed SUCCESS on feature-code head 1c9ffa7d7efd1634566d5e3ca3159bfc7f710c65; this run included syntax checks and the new trade-flow feature tests.
- Latest PR/docs head at checkpoint: 5b62a1d419aef2b1982b42d9824edff7a8900eaa. Exact-head Collector #51837594598 IN_PROGRESS; Mini App API #51837594655 QUEUED; static preview #51837594626 PENDING; browser #51837594637 IN_PROGRESS. No production publish/deploy.
- Browser runs #51837555070 (feature-code head) and #51837594637 (latest docs head) were still installing Chromium/WebKit at checkpoint.
- Extended M1 #51836199617 remains IN_PROGRESS with no artifact; actual oldest/newest coverage and gaps unknown.


## Corrected 360-day GOLD M1 history — artifact verified (2026-12-25)
- Corrected extended-history workflow #51836199617 completed SUCCESS. Immutable artifact #17868128907, name `gold-extended-m1-history`, 9,403,443 bytes, GitHub digest `sha256:77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`; downloaded ZIP SHA-256 independently matches `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`.
- Exact symbol `NCCOGOLD2USD-USDT`; 360/360 daily request pages reached; oldest candle 2025-12-30 19:26 UTC; newest 2026-12-25 19:25 UTC; latest age 0.001 day. 487,734 closed M1 LAST_PRICE candles, 0 invalid rows, sorted unique open times, 9 empty daily pages, 51 discontinuities, 30,666 missing minute intervals between first and last. Observed-minute coverage = 94.0845% of the full first-to-last minute grid; this is a 360-day lookback, NOT 360 uninterrupted days.
- 352 UTC dates contain candles: 294 full 1,440-candle days and 58 partial days; 8 dates have no candles. The 51 gaps are concentrated from the first candle through 2026-03-05 23:05 UTC; after that timestamp the returned series is continuous through 2026-12-25 19:25 UTC. Treat this as observed historical data behavior only; do not infer permanent market-hours rules from it.
- Gap-safe segmentation: 52 contiguous segments total; 50 have at least 30 candles and can be evaluated after warm-up; 2 tiny two-candle segments are ignored. Longest continuous segment is 424,581 M1 bars, 2026-03-05 23:05 UTC through 2026-12-25 19:25 UTC. Never bridge the 51 gaps or synthesize missing bars.
- Dataset limitations remain: LAST_PRICE OHLCV only, no historical Bid/Ask, depth, trades, fills, fees, slippage, funding or point-in-time quote lineage. This improves chronological movement coverage research but still cannot establish executable net expectancy.
- Added segmented replay CLI `research/replay-extended-m1-opportunity.mjs`, synthetic gap-boundary test, and isolated replay workflow. The existing detector/audit expects continuous candles, so the new CLI splits history at every gap, evaluates only valid segments, and aggregates LONG/SHORT episodes, event-family rates and compression forward excursions without crossing gaps. It downloads the immutable history artifact #51836199617 and uploads a compact replay report; no D1/Worker/Pages/Telegram/Trading writes.
- The first replay workflow file is included, but the reliable execution path is now a conditional `replay-extended-history` job in Collector validation, which can run on this PR branch with explicit `actions:read` permission. Current PR head after wiring: `6999642faad9fb258793b1b01b0944e8614e5722`; Collector #51838032597 queued/in progress. Do not claim replay results until its report artifact is inspected.


## 360-day movement-discovery replay — first full result (2026-12-25)
- Segmented replay workflow #51838276111 completed SUCCESS. Immutable summary artifact #17867779354, 2,394 bytes, SHA-256 `c011dcc0839d7ebbfb98a02ee92e413d510b74e1016287b2013a01fe689f83e8`. It downloaded and verified source artifact #17868128907 (SHA-256 `77e9edffa503933c1ae899707e97fccb403514e6bfe0285d11440673d7fafac9`). Replay CLI/test passed; no gaps were bridged.
- Processed 487,730 of 487,734 source candles (the two 2-candle fragments were ignored: 4 bars total). 50 continuous segments evaluated. Longest segment 424,581 bars.
- Detector v2 produced 109,751 raw events (13.50/hour) and 93,545 unique timestamp+side events (11.51/hour). Family counts: IMPULSE_EXPANSION 38,609; RANGE_BREAKOUT 37,316; FAILED_BREAKOUT_REVERSAL 26,679; PRE_BREAKOUT_COMPRESSION 7,147. Side totals: LONG 56,000 raw events; SHORT 53,751. These are overlapping WATCH candidates, not trade counts.
- Fixed diagnostic target 10 bps within the next 5 M1 bars, 5-minute merge rule: LONG 18,382 episodes — 5,749 early (31.28%), 3,174 same-close ambiguous (17.27%), 962 late (5.23%), 8,497 missed (46.22%). SHORT 18,398 — 5,493 early (29.86%), 3,002 ambiguous (16.32%), 915 late (4.97%), 8,988 missed (48.85%). Combined 36,780 episodes: 30.57% strictly early, 16.79% same-close ambiguous, 5.10% late, 47.54% missed; any detector event in the window 52.46%.
- Critical comparison with the prior 7-day sample (same detector v2 / 10bps / 5m diagnostic): 7d strict early coverage was 178/387 = 45.99%, missed 108/387 = 27.91%, unique candidate rate 11.86/hour. Across 360d, unique candidate rate is similar at 11.51/hour, but strict early coverage falls to 30.57% and misses rise to 47.54%. The recent week was materially easier than the full lookback; do not generalize its better result. This confirms the current detector still misses nearly half of target moves across the year despite producing many candidates.
- PRE_BREAKOUT_COMPRESSION: 3,798 LONG and 3,349 SHORT detected. With complete next-five-bar windows, MFE >=10bps occurred in 9.83% LONG (373/3,796) and 10.19% SHORT (341/3,348); MFE >=5bps in 26.08% / 27.21%; >=20bps in 2.40% / 2.03%. Five-minute clusters: 2,628 LONG / 2,347 SHORT; first-candidate MFE >=10bps in 10.62% / 11.16%. Median raw-candidate MFE 1.90bps LONG / 2.04bps SHORT. These are LAST_PRICE excursions, not executable returns; compression remains WATCH-only and low-precision.
- Interpretation: this is a useful full-year discovery-coverage baseline, not a profitable strategy. Similar candidate rate but much worse early recall means merely increasing candidate frequency or loosening entry gates is not the answer. Next research: monthly/chronological stability and family-attribution of early detections; then longer time-aligned trade-flow capture to test whether aggressor imbalance/acceleration provides earlier warning. No thresholds tuned and no entry/Telegram/production integration.


## Monthly stability audit added — 2026-12-25
- Extended replay now includes UTC monthly breakdowns. Workflow #51838537166 SUCCESS; artifact #17868918862, SHA-256 `cb517799ff06c92a8810d546820cdd4b7a93496cfc37ef3ca89444dfa42480e2`. New report: `miniapp/gold-collector/MONTHLY_MOVEMENT_COVERAGE_2026-12-25.md`.
- 2026 monthly combined strict-early recall ranges 23.9% (March) to 43.1% (October); missed share ranges 37.6% (October) to 55.9% (June). No full month has a majority of episodes strictly detected early. Unique candidate rate remains broadly 9.69–12.96 events/hour, so candidate frequency alone does not explain coverage changes.
- Weighted quarters: Q1 25.4% early / 50.1% missed; Q2 28.2% / 52.5%; Q3 35.7% / 44.3%; Q4 through Dec 25 35.4% / 41.5%. December 2026 is partial; December 2025 is a small partial fragment and not comparable.
- This confirms material regime dependence. It does not justify monthly thresholds or tuning on the same history. The recent 7-day strict early rate (45.99%) is above every full 2026 monthly rate and should not be treated as typical.
- Next: attribute each early episode to the first detected candidate family (not just family presence); then test order-flow imbalance/acceleration on a longer time-aligned GOLD trade tape. The current short WebSocket probes do not establish predictive power.


## First-candidate family attribution (full 360-day replay)
- Replay #51839030369 SUCCESS; artifact #17869248252, SHA-256 `f1f57258410d6be2a79f0a2a5adfdba55c38839030f2c2fef557f9aa8914c9da`. The replay now identifies the earliest strictly pre-crossing candidate timestamp and separates single-family first detections from co-first ties.
- LONG: 5,749 early episodes; 580 (10.1%) had multiple families at the same first timestamp. Among 5,169 episodes with one exclusive first family: FAILED_BREAKOUT_REVERSAL 2,125 (41.1%); RANGE_BREAKOUT 1,427 (27.6%); IMPULSE_EXPANSION 1,321 (25.6%); PRE_BREAKOUT_COMPRESSION 296 (5.7%).
- SHORT: 5,493 early episodes; 584 (10.6%) co-first ties. Among 4,909 exclusive first-family episodes: FAILED_BREAKOUT_REVERSAL 1,905 (38.8%); RANGE_BREAKOUT 1,453 (29.6%); IMPULSE_EXPANSION 1,279 (26.1%); PRE_BREAKOUT_COMPRESSION 272 (5.5%).
- Across both directions, failed-breakout reversal is the most frequent exclusive first family (~40%); compression contributes only ~5.6% of exclusive early detections. This does not prove that the family predicts future movement or is profitable; these are in-sample descriptive attributions under the fixed detector and episode definition.
- Synthetic fixture verifies that a pre-breakout compression watch can be attributed as the unique first family before a later 10bps crossing. Full 360d replay and fixture both pass.
- Research implication: keep all four families visible for coverage, but do not spend the next iteration simply increasing compression candidates. Prioritize testing additional leading context around failed-breakout/edge rejection and independent trade-flow acceleration. No threshold tuning or production integration.


## Time-aligned trade-flow tape analyzer and 30-minute public capture — 2026-12-25
- Added `research/analyze-trade-flow-tape.mjs` plus `test-analyze-trade-flow-tape.mjs`. It builds past-only 1m/3m/5m aggressor-flow features at 15-second anchors, then measures later 1m/5m trade-price MFE/MAE. It tracks duplicate IDs and out-of-order arrival; synthetic test passes.
- Added `research/probe-gold-websocket-flow.mjs` and isolated workflow `.github/workflows/gold-gold-ws-flow-probe.yml`. It captures 30 minutes from exact GOLD public channels: normalized trade tape, bookTicker snapshots, sampled depth snapshots, and finalized M1 candles. It produces bounded artifacts with flow features and forward trade-price markouts. No credentials, account access, orders, D1, production Worker/Pages, Telegram or Paper Engine.
- Workflow #51839405454 run 1 is IN_PROGRESS at checkpoint; validation step (syntax + analyzer test) passed; 30-minute market capture is running. Run #51839458988 (timer-cleanup revision) is queued behind the first capture due non-cancelling concurrency. Do not claim capture results until artifacts are uploaded and inspected.
- Script timer cleanup hardening is in commits `139b3fb67ed8f2961c66a9bc5b43365259d3d358` and `172dbca3d3de7db1a950c5a773d01e8b086c010c`; Collector CI includes analyzer test and probe syntax check in `d798f9f3b231899918f43d029c67ba720b723f60`.
- Analysis guardrails: 15s anchors overlap and are not independent; feature cutoff is at/before anchor; forward markouts use subsequent LAST_PRICE trades only, not executable fills. A single 30m sample cannot establish predictive power; require multiple sessions and chronological evaluation.


## Trade-flow capture queue reconciliation — 2026-12-25
- First 30-minute capture #51839405454 remains IN_PROGRESS in its 30-minute public WebSocket collection step; its validation step passed. No tape artifact yet.
- Timer-cleanup revision run #51839458988 was CANCELLED before capture. A newer run #51839628054 is PENDING after adding explicit kline gap/rejected-update counters. It will be the next bounded capture once GitHub Actions starts it.
- Latest code head at checkpoint: `1cddd9fb8afcb1270c2841cc4b06d4fda7ce1f17`. Collector validation #51839633566 IN_PROGRESS; Mini App API #51839633490 SUCCESS; static preview build #51839633463 SUCCESS with publish skipped; Mini App browser #51839628051 SUCCESS and #51839633354 IN_PROGRESS. No Pages publish.
- Kline stream accounting now includes finalized candle count, missing minute intervals, and rejected updates. Depth remains sampled every 2s and its channel timestamp is not source-book age.
- PR #342 remains Draft/open/unmerged. No production deployment, D1 write/migration, Telegram, Paper Engine, real trading or account access.


## Trade-flow code validation reconciliation — 2026-12-25
- Collector validation #51839633566 completed SUCCESS on code head `1cddd9fb8afcb1270c2841cc4b06d4fda7ce1f17`; this includes the new past-only trade-flow tape analyzer test and probe syntax check.
- Mini App read-only API #51839633490 SUCCESS. Static preview build #51839633463 SUCCESS; publish job SKIPPED. Mini App browser validation #51839633354 remained IN_PROGRESS at checkpoint.
- 30-minute capture #51839405454 remains IN_PROGRESS with no artifact; #51839628054 remains PENDING. No tape analysis claim yet.


## Two GOLD trade-flow captures inspected — 2026-12-25
- Both 30-minute public exact-symbol captures completed successfully: #51839405454 / artifact #17869419852 and #51839628054 / artifact #17872416934. Artifact hashes and detailed metrics are in `miniapp/gold-collector/TRADE_FLOW_CAPTURE_AUDIT_2026-12-25.md`.
- Each session had ~9.2k unique trades, 0 duplicate IDs, 0 out-of-order arrivals, 30 finalized M1 candles, 81 flow anchors, 360 Ping/Pong pairs and no socket errors. All four public channels returned data.
- First capture's old kline tracker rejected 144 active-candle updates. Revised capture explicitly counted kline gaps/rejections: 0 gaps, 7 rejected updates. Reduction is encouraging but root cause of remaining rejects is unproven; next capture must retain bounded metadata for rejected updates rather than silently dropping them.
- Exploratory correlation of past 5m aggressor imbalance with subsequent 5m LAST_PRICE endpoint return was +0.341 and +0.376 in the two captures; 1m/3m results were inconsistent. Each N=81 with 15s anchors and heavily overlapping forward windows, so samples are dependent and not evidence of predictive edge. Sign agreement was only 34/81 and 29/81.
- These sessions were quiet: trade-price range ~0.99bps and 3.59bps; median absolute 5m endpoint return ~0.082bps and 0.027bps. No meaningful test of large-move recall; no Bid/Ask/fills/costs.
- Decision: flow remains research-only. Add bounded diagnostics for rejected klines, capture more diverse sessions, use non-overlapping/block-aware evaluation and chronological holdout, then test incremental early recall against price-only baseline. No signal/entry/Telegram/Paper Engine/production changes.



## Rejected-kline diagnostics hardening
- Follow-up commit `cd18d9ec07d526b38a458628be6f0bf3ffe397b9` adds a bounded (max 50 records) diagnostic sample for rejected M1 kline updates, retaining only reason, receive time and previous/incoming candle OHLCV/openTime/final flag. No raw unbounded frames or secrets.
- This is instrumentation only; it does not relax validation or change which candles are accepted. A new read-only capture and CI checks are queued/in progress on this commit. Inspect its artifact before deciding whether the remaining rejections are valid exchange revisions or a parser/tracker defect.


## Kline tracker invariant tests added
- Commit `31f7c6371c01f84998aaa8c2173aaedfa4e7da4f` adds regression cases asserting that a same-minute update with a lower high, higher low, decreasing cumulative volume, or changed open is rejected as `NON_MONOTONIC_ACTIVE_CANDLE`, and that a rejected update does not mutate tracker state.
- These tests document the current integrity policy; they do not prove whether BingX's seven rejected live updates were valid revisions or stale/out-of-order frames. The new capture artifact remains necessary.


## Third exact-GOLD WebSocket flow capture — run #51846810924
- Completed successfully at 2026-12-25T21:26:26Z; artifact #17874080210, ZIP 293,585 bytes, SHA-256 `dd7b803e20443b108e682e0354fc55b83b3aed8c0b927ce37c7bae378b55dbf4`. Artifact retained through 2027-01-01 per GitHub metadata.
- Actual capture duration 1,802,161 ms (~30m); normal WebSocket close 1000, no socket error, 360 Ping/Pong pairs.
- 9,123 unique trades; zero duplicate trade IDs and zero out-of-order trade arrivals. 3,199 bookTicker frames; 849 sampled depth snapshots; 30 finalized M1 candles; zero kline gaps.
- Channels: trade 4,602 frames (receive interval p50/p95/p99 399/575/719ms); kline_1m 4,322 (406/546/630ms); bookTicker 3,199 (501/1,174/1,494ms); depth20@500ms 3,601 (500/501/504ms). These are client receive intervals, not matching-engine freshness.
- Exactly one kline rejection, `NON_MONOTONIC_ACTIVE_CANDLE`: same openTime 1798233600000, same OHLC except close moved 3646.96 -> 3646.97, while cumulative volume decreased 375.6796 -> 375.678. The bounded diagnostic preserved both snapshots. This is consistent with a corrected/revised cumulative volume or stale/inconsistent update; the evidence does not establish which. No proof of a price/OHLC corruption. The tracker correctly failed closed under its monotonic-volume invariant.
- This is fewer rejected updates than the previous capture's seven, but captures occurred at different times and market conditions; do not infer a code fix or stable rejection rate.
- Flow analysis: 81 overlapping anchors at 15s spacing, only 30m duration. This capture's trade-price range was only ~0.0274 bps; median absolute forward 5m endpoint move was ~0.0274 bps. Correlations of 1m/3m/5m aggressor imbalance with signed forward MFE-minus-MAE were approximately -0.077/-0.203/-0.143 (81 overlapping samples). The market barely moved, so this is not a meaningful opportunity-recall or predictive-edge test and cannot be compared directly to earlier sessions' correlation values.
- No thresholds changed, no feature promoted, no production/Telegram/D1/Pages deployment. LAST_PRICE only; no executable Bid/Ask/fill/cost evidence.

## Validation after third-capture documentation
- Latest PR head `e7dc2fd1d3b98a77706b5939108f412bbc141512`; all three required validation workflow runs completed successfully: #51850611862, #51850611888, #51850611899.
- PR #342 remains Draft and unmerged, base `research/telegram-mini-app`.
- No schedule was added: current probe workflow remains push-triggered only, with a fixed 30-minute capture. Automatic recurring captures are deliberately not enabled until runner-minute budget and sampling cadence are agreed from actual account limits.


## 2026-12-26 — Latest exact-head CI and recurring capture feasibility
- PR #342 head `251ee8e5a443e20c8663443d5e937b3c13402f19`: all four PR workflows SUCCESS — API #51856967415, static preview build #51856967431 (publish skipped), browser prototype #51856967411, Collector #51856967472.
- Repo visibility verified PUBLIC. GitHub Actions docs say standard hosted runners are free/unlimited for public repositories; this corrects the earlier assumption that runner-minute budget is the main blocker.
- More important constraint: GitHub `schedule` and `workflow_dispatch` triggers require the workflow file on the default branch, and scheduled runs execute from that branch. Current default is `main`; capture workflow lives only on isolated research branch. We did not modify main or deploy anything.
- Current capture workflow remains push-triggered only, fixed 30m. No recurring captures are active. A default-branch scheduler wrapper would require separate approval because main is explicitly out of scope; otherwise design an isolated dispatch route first.
- PR remains Draft/open/unmerged. No Pages publish, Worker deployment, D1 write/migration, Telegram send/subscription change, Paper Engine activation or real orders.


## 2026-12-26 — Cloudflare Worker Preview configuration audit
- Confirmed from repository files: `wrangler.toml` has production D1 binding `GOLD_RESEARCH_DB` but an empty `[previews]`; `package.json` has no Wrangler dependency/version pin. These are concrete Preview configuration gaps.
- Current Cloudflare docs require Wrangler >=4.135.0, Preview-specific bindings, and a separate test D1 database; Previews do not inherit production bindings. Reusing the existing research D1 would share data/schema and is rejected. Cloudflare also states Preview Cron Triggers do not invoke `scheduled()`.
- The exact failed Cloudflare build log is not accessible through the connected GitHub integration, so these gaps are not asserted as the proven cause of the Failed / Not deployed status.
- Audit: `miniapp/gold-collector/CLOUDFLARE_PREVIEW_AUDIT_2026-12-26.md`. No Wrangler dependency, D1 resource, migration, secret, billing, Worker, Pages, Telegram or trading change was made. Next safe path requires an isolated test D1 resource before wiring Preview; no production/research DB reuse.


## 2026-12-26 — Three-capture endpoint-return re-analysis
- Independently downloaded and re-analysed the three immutable 30-minute tapes #17869419852, #17872416934, #17874080210. Combined 27,555 unique trades and 243 anchors (81/capture). All three captures had zero duplicate/out-of-order trade IDs and zero M1 gaps; these are separate short sessions, not a continuous tape.
- Recomputed endpoint return directly from exchange-event-time-sorted trade tapes. Per-capture 5m imbalance-vs-forward-endpoint Pearson r: +0.341, +0.376, then -0.140 in capture 3. Pooled 243 anchors: 1m r=-0.077, 3m r=+0.057, 5m r=+0.226; pooled 5m Spearman only +0.091. 5m sign agreement 79/243 (32.5%); 93 endpoint returns were zero at tick precision. Among 150 nonzero pairs, sign agreement 79/150 (52.7%), with capture-specific results 52.3%, 63.0%, 41.0%.
- 15s-spaced 5m windows overlap heavily; 243 anchors are not independent. Every-20th anchor leaves only 15 five-minute-spaced samples across captures. Observed price ranges only 0.99bps, 3.59bps, and 0.0274bps. Across anchors median absolute endpoint return was ~0.0274bps; 5m p95 ~0.247bps, p99 ~0.329bps. No forward 1m/5m MFE reached 5bps.
- This endpoint-return result is a different target from the earlier MFE-minus-MAE audit (LONG r=-0.195, SHORT r=+0.195); they are not contradictory. Neither establishes predictive edge. Keep flow research-only; do not promote thresholds or connect to signals/entries/Telegram.
- Detailed report: `miniapp/gold-collector/TRADE_FLOW_THREE_CAPTURE_ENDPOINT_AUDIT_2026-12-26.md`. The previous capture report remains valid for its per-capture 5m endpoint correlations; this addendum provides the pooled analysis and clarifies the third capture reversal.


## 2026-12-26 — Family lead-time audit
- Re-downloaded the immutable 360d M1 history artifact #17868128907 (487,734 rows; SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`) and replay artifact #17869248252. Reproduced the exact v2 detector and 10bps/5m episode logic independently with a vectorized Python implementation. Counts matched stored report exactly: LONG 18,382 episodes (5,749 early / 3,174 ambiguous / 962 late / 8,497 missed); SHORT 18,398 (5,493 / 3,002 / 915 / 8,988).
- Exclusive first-family attribution (co-first ties excluded; 1,164 tied episodes): failed-breakout reversal 4,030 (40.0% of 10,078 exclusive firsts; 24.3% of all raw detector events), range breakout 2,880 (28.6%; raw share 34.0%), impulse expansion 2,600 (25.8%; raw share 35.2%), pre-breakout compression 568 (5.6%; raw share 6.5%). Failed-breakout is overrepresented as the first early event, but this is not profitability evidence.
- Exact exclusive-first lead time to the 10bps crossing: failed-breakout reversal median 3m (p25–p75 2–4) on both sides; range breakout 1m (1–3); impulse expansion 2m (1–3); compression 2m (1–4). This is closed-M1 timestamp resolution, not executable intrabar timing.
- Updated `research/replay-extended-m1-opportunity.mjs` to emit exclusive and co-first lead-time quantiles overall and by month; test extended. Added PR-scoped `gold-extended-m1-replay-validation.yml` to download immutable artifact, verify SHA-256 and run full 360d replay. Important: array-valued lead-time samples are aggregated separately from numeric family counters to avoid accidental string coercion.
- Detailed report: `miniapp/gold-collector/FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`. No detector thresholds changed, no strategy promoted, no production/Worker/D1/Pages/Telegram/Paper Engine/Strategy A/real-order changes.


## Validation follow-up — full-history lead-time replay succeeded
- PR-scoped workflow #51917211731 `GOLD extended M1 replay regression (immutable artifact)` completed SUCCESS on code head `f117c363d889e5a67adf0393c2774c56e57bd779`. It downloaded the original 360-day artifact #17868128907, verified exact `history.json` SHA-256 `982d7ff89d84ede082fcd4efe3e347434e30b94e32f8fb40466af3a579259a2a`, passed the synthetic lead-time regression test, replayed all 487,734 candles and uploaded result artifact #17899428114 (`gold-family-lead-time-replay`).
- Verified from the produced Node replay artifact: LONG/SHORT coverage counts and exclusive first-family counts match the independent vectorized Python parity replay exactly. Exclusive first-family lead-time distributions: failed-breakout reversal median 3m (p25–p75 2–4), range breakout 1m (1–3), impulse expansion 2m (1–3), compression 2m (1–4), for both sides.
- Found and fixed a lead-time aggregation bug before success: array-valued minute samples had initially been merged as numeric counters, coercing arrays into strings. The full-history regression exposed it; array samples are now appended separately. Also corrected a Collector CI path typo so it checks `research/replay-extended-m1-opportunity.mjs`.
- Collector validation #51917211680 SUCCESS; Mini App API #51917211675 SUCCESS; static preview #51917211698 SUCCESS (publish skipped); separate full-history replay #51917207982 SUCCESS. Browser validation #51917211689 was still installing Chromium/WebKit at last poll. No production Pages publish, Worker deployment, D1 write/migration, Telegram, Paper Engine, Strategy A or real-order changes.
- Final lead-time report: `miniapp/gold-collector/FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`; replay code/test/workflow are committed in the research branch.


## 2026-12-26 — Candidate-level excursion audit by discovery family
- Added `research/analyze-movement-family-excursions.mjs` and `test-analyze-movement-family-excursions.mjs`. CLI computes candidate-level next-five-closed-M1 LAST_PRICE MFE/MAE by family and side, without crossing gaps; outputs threshold counts/rates and medians. Added synthetic regression test, Collector CI checks, and full-history replay workflow artifact upload.
- Full-year exact Node replay workflow #51917444025 SUCCESS on code head `2d786a4c0b7a2bc244ee4eea377b4ed6600a8acc`; source SHA verified; artifact #17900406479 `gold-family-candidate-excursions`. Candidate outcomes: 109,690 of 109,751 events had a complete forward window; 61 tail events excluded.
- Pooled MFE10 / MAE5 rates: failed-breakout reversal 17.2% / 40.0% (N=26,653); range breakout 19.1% / 41.8% (N=37,299); impulse expansion 12.5% / 26.9% (N=38,594); pre-breakout compression 10.0% / 25.8% (N=7,144). Median MFE: 3.88, 3.42, 1.60, 1.96 bps respectively. LONG/SHORT MFE10 rates are similar (FBR 17.7/16.6%; range 19.1/19.2%; impulse 12.4/12.6%; compression 9.8/10.2%).
- Interpretation: FBR is the earliest/most common exclusive first family (median lead 3m) but range breakouts have a somewhat higher chance of 10bps MFE (19.1% vs 17.2%) and higher 5bps adverse excursion (41.8% vs 40.0%). Impulse and compression lower MFE10 rates. Keep all families in broad discovery; lead time and excursion quality are separate ranking axes. Do not promote or turn candidates into entry signals.
- Detailed report: `miniapp/gold-collector/MOVEMENT_FAMILY_EXCURSION_AUDIT_2026-12-26.md`; lead-time report cross-references it. All metrics are retrospective overlapping LAST_PRICE OHLC excursions, not executable PnL; MFE/MAE order unknown.
- No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## 2026-12-26 — Relative-volume context by detector family
- Extended `research/analyze-movement-family-excursions.mjs` to stratify candidate MFE/MAE by the detector's past-only `volumeRatio` (current closed-M1 volume / median positive volume of prior 20 M1 bars). Descriptive bins: <0.5, 0.5–1, 1–2, >=2; these are not tuned thresholds, not hard gates. Added synthetic regression coverage.
- Full 360d Node replay #51917698728 SUCCESS on code head `4d377a2904370a464e65734cf790d7ab1b4fe695`; Collector validation #51917698669 SUCCESS; immutable source SHA verified. Volume-stratified artifact #17900143137. 109,690 candidate events with complete forward windows were all assigned to a volume bin; 61 tail events excluded.
- Key strata (N / MFE10 / MAE5): FBR volume 1–2: 8,753 / 19.4% / 44.6%; FBR >=2: 12,016 / 15.3% / 36.1%. Range breakout <0.5: 2,484 / 8.9% / 21.2%; 1–2: 11,469 / 20.3% / 45.2%; >=2: 17,438 / 20.7% / 43.7%. Impulse <0.5: 4,440 / 2.5% / 6.8%; >=2: 18,172 / 15.3% / 31.6%. Compression is non-monotonic: 0.5–1 MFE10 12.2%; >=2 only 7.7%.
- This suggests relative volume can add family-specific context for a separate discovery-ranking layer, but it does not support a universal volume filter. Do not suppress low-volume candidates; preserve broad coverage and report volume context separately. MFE/MAE are overlapping same-window LAST_PRICE excursions, order unknown; not executable PnL.
- Detailed report: `miniapp/gold-collector/MOVEMENT_FAMILY_VOLUME_CONTEXT_AUDIT_2026-12-26.md`. Full history, chat, index and plan updated. No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## Monthly stability check for first-family attribution
- From the validated monthly lead-time replay artifact, failed-breakout reversal was the largest exclusive first family in 10 of 12 full/partial 2026 months; range breakout led in September and October. FBR share varied from 29.7% (Sep) to 53.7% (Jun), so the family attribution is regime-dependent rather than universal.
- FBR median lead remained 3 minutes for LONG and SHORT in 11 of the 12 months; March LONG was 2 minutes. December is partial through Dec 25. Added monthly table to `FAMILY_LEAD_TIME_AUDIT_2026-12-26.md`. This is same-history retrospective stability, not OOS validation.


## Chronological volume-stability check
- Extended `analyze-movement-family-excursions.mjs` to emit first-70% / last-30% candidate volume-ratio strata by source-candle chronology. Synthetic regression test added. This split is a same-history stability diagnostic, not independent OOS.
- Full-history PR replay #51918034437 SUCCESS on code head `dea1ded49763b26375015f5ac761a1c92b5878d4`; Collector validation #51918034477 SUCCESS; API #51918034544 SUCCESS; static preview #51918034660 SUCCESS (production publish skipped). Browser #51918034519 was still in progress at last poll. Artifact #17899434149.
- Volume association weakens in last30 for every family. Examples: FBR ratio1–2 MFE10 21.1% to16.2%; range breakout ratio>=2 22.6% to16.1%; impulse >=2 17.4% to10.8%; compression ratio0.5–1 13.3% to9.9%. This is a warning against fixed volume filters; retain all discovery candidates and report context, do not hard-gate.
- Updated `MOVEMENT_FAMILY_VOLUME_CONTEXT_AUDIT_2026-12-26.md` with chronology table and caveat. No production/Worker/D1/Pages deployment, Telegram, Paper Engine, Strategy A or real-order changes.


## 2026-12-26 — PR head reconciliation and next validation gate
- Re-read PR #342 directly: OPEN, Draft=true, merged=false; head remains `cd58043583956b07d6c32e2ffbb4389d7c1a62d3`, base `research/telegram-mini-app`. The branch has not advanced beyond the last documented head.
- Exact-head GitHub Actions reconciliation: Collector #51918155483 SUCCESS; Mini App read-only API #51918155395 SUCCESS; Mini App prototype #51918155338 SUCCESS; static preview #51918155370 SUCCESS; immutable extended-M1 replay #51918155344 SUCCESS. Static publish step is not production publication; no Worker deployment occurred.
- Validation confirms build/tests and deterministic replay, not strategy efficacy. The existing first70/last30 splits are same-history diagnostics, not untouched holdouts. The 360d archive has 51 gaps / 30,666 missing minute intervals and contains LAST_PRICE OHLC only.
- Decision: freeze detector v2 thresholds and all four event families. Do not optimize against the already-inspected 360d archive, suppress candidates by volume, or loosen downstream entry validation. Keep discovery and execution as independent layers.
- Next evidence gate: collect a genuinely new forward period with timestamped GOLD trades, bookTicker and depth, preserve raw event/receipt times and gap/reconnect diagnostics, then evaluate frozen detector/ranking candidates on non-overlapping chronological windows. Report recall of independently defined large moves, lead-time distribution, candidate burden/hour, family attribution, MFE/MAE and quote/depth coverage separately. No predictive/profit claim until a point-in-time executable-side replay with costs is possible.
- No production/Worker/D1/Pages deployment, Telegram messages/subscription changes, Paper Engine activation, Strategy A change, secrets change or real orders.


## 2026-12-26 — Forward multi-session capture protocol
- Three 30m trade-flow tapes (27,555 unique trades) were too quiet to test large-move detection: price ranges ~0.99 / 3.59 / 0.0274 bps; no forward MFE reached 5 bps. Flow correlations changed sign across windows; do not infer edge.
- Added `miniapp/gold-collector/FORWARD_MARKET_DATA_CAPTURE_PROTOCOL_2026-12-26.md`: pre-registered 30m captures over >=10 open sessions / >=5 days, past-only activity strata, quiet-window retention, frozen detector v2, non-overlapping 5m outcomes and >=3-session untouched chronological holdout. Minimum event count is 30 non-overlapping 10bps/5m episodes overall and >=10 each direction; otherwise continue capture and make no recall claim.
- Flow challenger can annotate/rank only; it cannot suppress price-only candidates. LAST_PRICE markouts are not fills. Executable edge requires Ask/Bid, verified costs and fill evidence.
- No capture launched at this Saturday checkpoint; no code/runtime/deployment/trading/Telegram/DB changes. PR #342 remains Draft/unmerged.
