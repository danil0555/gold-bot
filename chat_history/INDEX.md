# Trading Bot chat history

This folder stores concise, dated project-session summaries so later chats can recover decisions and resume work. It is not a full transcript archive.

## Rules

1. At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, the latest context supplement, this index, the newest relevant session summaries, and all relevant files in `planned_tasks/`; then verify current GitHub state.
2. At the end of each substantial work chat, add a dated summary and update this index and the latest context supplement in a documentation PR.
3. Record only project-relevant decisions, permissions, verified commits/PRs/tests, unresolved risks and the next resume point. Never store API keys, tokens, passwords or private credentials.
4. Do not add a new file for every short “continue” exchange; update the current session summary until the user starts a distinct work session.
5. This protocol is followed by the assistant when working on this project. It is not a platform-level trigger and cannot force every unrelated new ChatGPT chat to read these files or recover complete old transcripts. Use `/RESTORE_BOT_CONTEXT` when project context is not obvious.

## Sessions

- [2026-12-23 — GOLD SCALPER continuation and continuity checkpoint](2026-12-23-gold-scalper-autonomous-development.md): PR #300 is open at `12dd539db0d9af51374b4619388dc3a6c80d94fb`; two validation checks passed, one remained in progress at last query, Cloudflare Workers Builds failed (build `69744681-eef7-4d76-92b8-e40794d1b0a7`). Latest Mini App LONG/SHORT shadow unlock is recorded in the same session summary: commits `35037ee9`, `7a6015ef`, `0567b20c`; exact-head validation #51430971896 queued at last check; no Pages publication yet. Manual deploy run #51388398269 still fails D1 with 7403; migrations 0001/0002 applied, 0003 not confirmed. Workers Builds already connected; do not reconnect or rerun unchanged deployment. Next: finish PR #300 check, inspect existing Cloudflare build logs/config and prepare one safe deployment path. No production, main, FadeHost, remote D1, secrets, Pages or real-trading changes.

- [2026-12-23 — GOLD continuous trade-cycle and single-position ledger](2026-12-23-gold-continuous-cycle.md): PR #284 merged to `research/telegram-mini-app` (`e497ad2b…`); PR #285 merged to the same research branch as `b3dd2f8d499ef3b2d4d3bd41398a7d91c973f53c` after exact-head Mini App run #51317481144 passed Chromium/mobile WebKit and static/security checks; read-only API run #51317481177 passed (live proxy smoke skipped). Sequential virtual ledger and first closed 1m TP/SL timestamp logic are merged. Forecast generator remains 5m, foreground/localStorage-only; no 1m/5m/10m model selector or durable server ledger yet. No Pages publication or production trading changes.

- [2026-12-23 — GOLD live position monitor](2026-12-23-gold-position-monitor.md): advisory engine merged as `7335141e81ea07219661cbac620e05ba1c4268ce`; PR #287 UI merged at `e5ff3ffea65de9eaa83e59b19ff7a40adf0338a8`. Exact-head prototype CI #51323534929 and read-only API CI #51323534951 passed; second prototype run #51323527743 passed including live proxy smoke. Local manual position panel, independent closed-1m monitor, Bid/Ask valuation, estimated risk/PnL and user-confirmed close journal are in the research branch only. Foreground/localStorage-only; no Pages publication, private API or real orders.


- [2026-12-23 — GOLD market-map chart redesign](2026-12-23-gold-performance-and-chart.md): PR #284 expanded with swing-cluster support/resistance, HH/HL/LH/LL structure, BOS/CHoCH, optional trendlines and an ATR-scaled hypothetical scenario overlay. Code checkpoint `76d6b2868e4991d9b476b52ec0349108495311b4`; run #51311864448 caught and led to a browser-test syntax fix; exact-code-head run #51312141342 is in progress. PR remains Draft and unpublished; production, account and order boundaries unchanged.


- [2026-12-22 — recipient-scoped delivered-signal export safety audit](2026-12-22-delivered-signal-export-safety.md): confirmed API is opt-in/off by default, HMAC-authenticated and read-only; delivery cohort requires sent + sent_at. No approved historical export exists while API remains off; no production DB access or PnL claims.

- [2026-12-22 — fresh 7-day BingX execution-data pilot audit](2026-12-22-execution-data-pilot-audit.md): run #51076103572 succeeded; independently verified 141,120 contract and 141,120 mark-price 1m rows across 14 symbols, exact 100% minute coverage, no missing/duplicate/out-of-range timestamps, 294 funding settlements; archive SHA-256 matches GitHub. Research-only OHLC/funding proxies, not fills or account PnL. No production changes.

- [2026-12-22 — protected Mini App feed and hypothetical signal-performance pipeline](2026-12-22-signal-api-paper-performance.md): PR #252 merged read-only Telegram-initData-protected signal API and conservative paper performance tools (listener OFF by default); PRs #253/#255/#256 hardened CI actions, permissions and concurrency. Exact CI passed. No production DB writes/outcome writer/strategy changes or intentional deployment. GitHub Actions audit now has no unpinned action or persisted checkout-credential findings; six remaining warnings concern repository secrets outside GitHub Environments. Four-hour market capture #51013211483 quality LIMITED (SOL BookTicker 63.45%, REST candles complete, no WS candles persisted).

- [2026-12-15 — per-symbol feed-health diagnostics merged](2026-12-15-feed-health.md): PR #190 passed full CI and added diagnostic-only freshness/epoch/gap/backlog/coverage classification; no production integration. Next: replayable WS/REST fixtures and shadow-only observer design.

- [2026-12-15 — read-only WS/REST candle reconciliation merged](2026-12-15-ws-rest-reconciliation.md): PR #188 passed full CI and added a closed-candle comparator with 2s grace, OHLCV divergence and coverage reporting; no source blending or production integration. Next: per-symbol feed health and replayable fixtures.

- [2026-12-15 — synthetic 14-symbol event-core benchmark passed](2026-12-15-event-core-benchmark.md): 21,000 synthetic events, p50/p95/p99 latency, bounded coalescing and memory measured on GitHub runner; PR #186 merged after full CI. Results are not FadeHost estimates; next work is feed-health and WS/REST reconciliation.

- [2026-12-15 — event-driven core and single-flight scheduler merged](2026-12-15-event-driven-core-merged.md): PRs #182 and #183 passed exact-head full CI and merged as research-only modules; signed BingX aggressor-flow semantics confirmed from official docs. Next step is synthetic 14-symbol latency/memory benchmark; next matrix replay after 11:00 Moscow Dec 16.

- [2026-12-15 — event-driven core PR #182 and single-flight/taker-flow PR #183](2026-12-15-event-driven-core-phase1.md): PR #182 merged after full CI; isolated bounded event normalizer/features on main but not imported by runtime. PR #183 adds single-flight scheduling and signed aggressor flow, pending exact-head CI #49641265443. Includes official BingX `m` semantics and next replay timing.

- [2026-12-15 late — matrix replay #49635180999 and event-driven continuation](2026-12-15-matrix-49635180999-event-driven.md): verified contiguous non-overlapping 12h matrix window, all four strategy outputs and fixed-horizon caveats; documented next replay time and Phase 0/1 shadow-only engineering slice.

- [2026-12-15 — AI/event-driven platform architecture and continuity refresh](2026-12-15-ai-event-driven-platform.md): audited current `main` and runtime boundary; documented a staged plan for event-driven market evaluation, independent multi-horizon strategies, asynchronous AI news and a separately hosted read-only Telegram Mini App. Documentation only; no production code or FadeHost deployment changes. Reminder for next non-overlapping 12h replay set for 22:45 Moscow.

- [2026-12-10 — Strategy B replay #48602712544](2026-12-10-strategy-b-replay-48602712544.md): successful non-overlapping 12h window (Dec 10 04:00–16:00 UTC), 14/14 symbols and 10,080 evaluations; 38 accepted rows collapse to 6 unique SHORT setups (LINK 3, SOL 2, DOGE 1), clustered in the final 90 minutes. No TP/SL barrier touched before window end; paths are right-censored. No filter changes or FadeHost redeploy.

- [2026-12-10 — Strategy B replay #48391902255](2026-12-10-strategy-b-replay-48391902255.md): successful 12h replay, 14/14 symbols, 10,080 evaluations; 18 accepted rows collapse to 3 unique SHORT setups (2 DOT, 1 SUI). First DOT/SUI setups share timestamp and both hit SL first in same later minute; DOT second setup unaudited. Actual window 04:00–16:00 UTC overlaps prior 00:00–12:00 replay by 8h; do not pool as independent. PR #159 docs archive merged to main at `79ef1a5`; no FadeHost redeploy.
- [2026-12-09 — Strategy B replay #48300442648](2026-12-09-strategy-b-replay-48300442648.md): 12h replay on main SHA `2833fba`; 14/14 symbols and 10,080 evaluations complete; 28 accepted rows collapse to 6 unique SHORT setups across ADA/DOT/LINK/SUI. Limited candle barrier audit is mixed/incomplete; no profitability inference or production gate changes. PR #158 docs-only merged to main at `26814bd`; no FadeHost redeploy.
- [2026-12-09 — Strategy B replay continuation](2026-12-09-replay-continuation.md): PR #157 passed exact-head CI #1335 and merged to main at `2833fba540d819a5a854a1dd65b3f8213b4cefb1`; replay report now separates accepted scan rows from unique setups. Prior 12h replay contained one unique BNB SHORT setup, not five. No production/FadeHost changes. Next: manually dispatch a fresh 12h replay on main after 15:00 Moscow and send the run URL.

- [2026-12-04 — validator merge, partial-ledger importer and continuity refresh](2026-12-04-validator-importer-continuity.md): PR #135 merged research-only at `b223fe0e15e3614325b38ce96d3aa2f388443b30`; exact-head CI #47208082707 passed. PR #136 docs-only merged into main at `0bf8ad8e1cb62af5e750fa1eff7239d22c74e49d` after CI #47208808743 passed. PR #138 importer merged research-only at `6446ed9c1ab4e4df9ecc6e9fba38cbb6c7b2ee48`; exact-head CI #47209697798 and #47209894566 passed (148 deterministic tests + 5 EVAA tests, BingX smoke, 180d spot-perpetual backtest stage). The 180d basis backtest had only 13 closed trades, too few for edge inference. Docs follow-up PR #139 is open. Production unchanged.

- [2026-12-04 — Decision Ledger validator hardening and partial importer](2026-12-04-ledger-validator-and-partial-importer.md): PR #135 merged research-only at `b223fe0e15e3614325b38ce96d3aa2f388443b30` after exact-head CI #47208082707 passed (141 deterministic tests, 5 EVAA tests). New partial-ledger bundle merger is in a separate research branch, pending refreshed-base CI. PR #136 docs update remains open. Production unchanged.

- [2026-12-03 — PR #134 merge and decision-ledger validator](2026-12-03-decision-ledger-validator.md): PR #134 documentation-only update passed exact-head CI #47105367049 and merged into main at `8661e736591b9841bb30df762d665afc359db4e4`. PR #133 decision-ledger contract merged to research at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. PR #135 adds an offline JSONL validator and fixture tests; exact-head CI #47105830052 is in progress. Production unchanged.

- [2026-12-03 — continuity PR #132 and decision-ledger design](2026-12-03-pr132-decision-ledger-design.md): PR #132 docs-only merged to main at `2f73d56a750ced6cf744b6db7f9871a4528b353c` after exact-head syntax check #46986695512 passed. Audited production persistence/log adapters and opened research-only PR #133 for an immutable decision-ledger contract; exact-head workflow #46989948525 passed and PR #133 merged to the research branch at `5f474ab301ba06183b11ea0a5e8b89521855a4fc`. PR #134 passed exact-head CI #47105367049 and merged into main at `8661e736591b9841bb30df762d665afc359db4e4`. PR #135 now proposes an offline validator and fixture suite; exact-head CI #47105830052 is running. Production unchanged.

- [2026-12-03 — four-hour microstructure capture results](2026-12-03-microstructure-capture-results.md): run #46935600634 completed; read-only CEX profile and event study inspected; PR #129 merged research-only; PR #131 docs-only archive merged after exact-head CI #46983312389 passed. Production unchanged.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): exact-head PR #129 CI passed on 1c187f96; 111 deterministic tests + 5 EVAA tests, public BingX smoke and 180d spot-perpetual backtest stage passed. PR #129 remains draft pending 4h capture artifact review.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): continuation through 2026-12-03; PR #127 merged docs-only; PR #129 has three research-only adapters, latest exact-head tests passed but long backtest remains in progress.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): third adapter adds CEX spread/depth cost profile and capture-workflow artifact; PR #129 exact-head deterministic tests passed, longer 180d backtest still running at 00:38 Moscow.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): second read-only scan-log journal adapter added to draft PR #129; parses per-symbol accept/reject/skip/error events without guessing timestamps; latest exact-head CI pending.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): continued through 2026-12-03 00:25 Moscow. PR #129 adapter now uses complete future 1m bars with actual elapsed time, validates SQL schema/OHLC and pins production baseline divergence; latest exact-head CI pending.

- [2026-12-02 — Trader Skills adaptation and audit](2026-12-02-trader-skills-adaptation.md): upstream skill repositories audited and pinned; draft PR #129 adds a crypto-futures research protocol and a read-only hypothetical signal-markout exporter; exact-head CI #46967658840 is running. PR #128 exact-head validation passed; capture #46935600634 still running without artifacts. Production untouched.

- [2026-12-02 — capture audit follow-up](2026-12-02-capture-quality-audit-followup.md): capture #46935600634 still running; PR #128 reviewed and hardened for partial depth/trade coverage and reverse candle-feature alignment, but exact-head CI remains unavailable; PR #127 exact head has no checks. Production untouched.
- [2026-12-02 — capture run, legacy quality audit and decision-ledger review](2026-12-02-capture-quality-audit.md): read-only capture #46935600634 is running; draft PR #128 adds legacy-schema quality audit and awaits exact-head validation; read-only main.py review found accepted-only signal persistence, non-durable rejection reasons and no verified outcome writer. Older capture-v2 branches are divergent and must not be merged wholesale.

- [2026-12-02 — EVAA outlier source audit](2026-12-02-evaa-outlier-source-audit.md): corrected PR #117 exact-head run #874 passed; all 40 run #867 EVAA anchors match BingX last-price returns exactly, mark-price corroborates the extreme moves; PR #117 merged into research branch only. PR #118 is the docs-only archive pending main CI.

- [2026-12-01 — full-window label integrity and 180-day walk-forward audit](2026-12-01-full-window-label-integrity-walkforward.md): PR #115 merged only into research branch after exact-head run #867 passed; artifact inspected, no model approved for production.

- [2026-12-01 — hourly candle-gap integrity and walk-forward rerun](2026-12-01-hourly-gap-walkforward.md): PR #113 merged into the research branch after exact-head run #856 passed; 180-day artifact inspected; no production changes.\n- [2026-11-30 — production logic and cross-chat continuity audit](2026-11-30-production-and-continuity-audit.md)- [2026-12-01 — Strategy B boundary matrix completed](2026-12-01-strategy-b-boundary-matrix.md): PR #87 merged; exact-head CI passed; test-only coverage for ATR/ADX, regime precedence, SL/TP geometry and no-lookahead.
- [2026-12-01 — scan lifecycle audit](2026-12-01-scan-lifecycle-audit.md): PR #89 merged; exact-head CI passed; tests for early signal-cap finalization and cancellation while waiting for scan lock.
- [2026-12-01 — WebSocket handshake and delivery audit](2026-12-01-ws-handshake-and-delivery-audit.md): PR #90 archive and PR #91 handshake trade-buffer fix merged; exact-head CI passed.
- [2026-12-01 — signal delivery outbox design](2026-12-01-signal-delivery-outbox-design.md): PR #93 merged; exact-head CI passed; design-only specification, no production schema or code changes.
- [2026-12-01 — bounded historicalTrades cursor probe](2026-12-01-historicaltrades-cursor-probe.md): PR #106 merged; manual run `46620755687` completed; exact artifact confirms 59/59 WS/REST ID overlap, mixed REST ordering, WS cursor returned in one `fromId` response, first REST cursor absent from the next response. No backfill approved.
- [2026-12-01 — research collector late-minute integrity](2026-12-01-research-late-minute-integrity.md): PR #110 docs checkpoint merged to main; PR #111 fixes late WS events overwriting finalized research minute aggregates on the research branch; exact validation run #849 passed. Production main.py unchanged.
- [2026-12-01 — WebSocket provider coverage audit](2026-12-01-ws-provider-coverage-audit.md): PR #99 archive merged; reviewed trade IDs, event timestamps, missing sequence guarantees, reconnect backfill and REST reconciliation.
- PR #100 merged: same-minute diagnostic WS OHLC open/close now use exchange event timestamps; exact-head CI passed.
- PR #101 merged: documentation archive for PR #100/provider coverage audit; exact-head CI passed.
- PR #102 merged: WS duplicate, same-minute reordering and late-trade counters shown in system status; exact-head CI run `46599649686` passed all 15 required steps; merge SHA `90746707338c4a85d701aa2736505d372e1cb903`.
- PR #103 merged: docs archive and context sync after PR #102; exact-head CI `46600024780` passed; merge SHA `0ad5a77ac4887b46f434191a2e632f4c19d484f3`.
- PR #104 merged: read-only WS/REST 1m OHLCV reconciliation helper and offline tests; exact-head CI `46600330748` passed all 15 required steps; merge SHA `50b936b378da6d1c1d648c2ffd408632fbef0f88`.

## Latest state
- Latest verified `main` before this documentation PR: `072c5117bb410c7e3a5a173f23816c348c440e5f` (PR #114 docs archive; exact-head CI run #? passed); PR #115 research-only merge is `16bf637b49895d92e5e00d8ae88d52bf141fbe39`, not on main. Main runtime file was not changed by PR #114/#115.
- PR #100 exact-head CI run `46539629194` passed all 15 required steps on `425cebd51f215ee8bca9590bbb2558d3f076f425`; merge SHA `6a67e52361d04d95e317b7b832f0381e8275293d`. PR #99 exact-head CI run `46539516450` passed all 15 required steps; merge SHA `fc7a622e7ffb03e7a1b835b99e4a27dfe5f81e15`. PR #98 exact-head CI run `46537422440` passed all 15 required steps on `2856c0fa429bfaa6ddfe750396af2cb677aa4c09`; merge SHA `f48768e691a7df4b59f26f78a8bcd1ef85ba8f3d`. PR #93 exact-head CI run `46530532636` passed on `364b1eaa07b48db74e9404d740f73545ae57d82f`; merge SHA `43ccabf5312126684929e7e7fcf40fed4b43130a`. PR #92 run `46528741618` and PR #91 run `46528409814` also passed on their exact heads.
- PR #106 exact-head Python validation run `46615919662` passed on `2867f356d9d3b0642218416e50a80064eb7208d2`; merge SHA `7f4f9547d583ff8f48ea944ffcbee9a44ef77f12`. PR #105 docs archive exact-head CI run `46600743985` passed; merge SHA `fd70e76b1eefe76f776212dd8eccfcc620913915`.
- PR #104 exact-head CI run `46600330748` passed all 15 required steps on `88b74622dbf1527c40749e14ac117466f5fc60aa`; merge SHA `50b936b378da6d1c1d648c2ffd408632fbef0f88`. PR #103 exact-head CI run `46600024780` passed all 15 required steps; merge SHA `0ad5a77ac4887b46f434191a2e632f4c19d484f3`. PR #102 exact-head CI run `46599649686` passed all 15 required steps on `0ac5cf1102ac31c74f01291eb083944d31914d80`; merge SHA `90746707338c4a85d701aa2736505d372e1cb903`. PR #101 exact-head CI run `46539871137` passed; merge SHA `21a916a5737beff18599c9059de169961c0515f`.
- Latest known FadeHost deployed SHA remains `f07741335840ff4b22499eec4c5201290adf663b`; current main deployment is unverified and no redeploy was performed.
- Next work: optionally repeat the bounded historicalTrades cursor probe in another time window/symbol, then use the PR #104 helper in a bounded read-only REST-vs-WS closed-1m sample and compare @kline_1m to REST if capture is available. PR #104 helper is not wired into live scan. WS remains diagnostic-only. Keep WS diagnostic-only and Strategy B REST-authoritative. Separately resolve `user_settings.notifications` semantics before outbox implementation; require production DB backup/integrity/FK evidence and migration review.

- PR #109 merged: archived the completed bounded historicalTrades probe result and corrected the earlier cursor-list misread; documentation-only, exact-head Python validation run `46630869248` passed.
- PR #110 merged: documentation-only archive checkpoint; exact-head Python validation run `46642714143` passed; merge SHA `896acce31e043e22794453e61113ae2610efa409`.
- PR #111 merged only into `research/market-walkforward-regimes`: prevents late WS trade/depth events from overwriting finalized research minute aggregates; exact push validation run `46650355005` passed; research branch merge SHA `d049007f9f729b154a5ed677f894bc9dc8ab91f8`. This does not change `main` or production.


- PR #112 merged to `main`: documentation archive checkpoint for PR #110 and research minute-integrity; exact-head CI run #851 passed; merge SHA `e028f50cabe80d062e35035b6129ffa2ba0d4795`.
- PR #113 merged only into `research/market-walkforward-regimes`: hourly grid regularization/no-fill feature integrity, missing-candle label guard, data-quality diagnostics and robust walk-forward metrics. Exact-head run #856 (`46677622427`) passed; research merge SHA `aec4d46becb9ffc4cc6ee50535a4aa176c6fbd0e`. The 180-day rerun found one 49-hour gap in NCSINASDAQ1002USD-USDT; 4h logistic remains a candidate only with high uncertainty; no model is approved for production.


- PR #115 merged only into `research/market-walkforward-regimes`: full-window hourly coverage, outlier rows, and full future-window candle validation; exact-head run #867 (`46716759790`) passed, artifact `15525326921` inspected; research merge SHA `16bf637b49895d92e5e00d8ae88d52bf141fbe39`. No model approved; production unchanged.


- Current main before this documentation checkpoint: `b001e633b016a3a24d97938ebb9352f874090cda` (PR #116 docs archive). Current PR #117 head: `1229549813d407d64c124bdf20f94a70c615fea9`, base `research/market-walkforward-regimes`; exact-head CI is pending. Previous run #872 succeeded only on `7369480600f0bf48d7265fff908366282ae33dcf` and must not be treated as validation of the corrected head.
- EVAA source evidence from corrected artifact #15543386986: 480 consecutive hourly rows each for BingX last and mark price; 40/40 run #867 EVAA outlier returns match last-price OHLC exactly; mark-price outcomes agree within 0.88 percentage points. Binance archive unavailable. No outliers dropped; no production strategy/model approved. PR #117 merged research-only as `b443382d3675a198e2b669a45a094e920beb4a18` after exact-head run #874 passed.


- PR #117 merged only into `research/market-walkforward-regimes` after exact-head run #874 (`46753865352`) passed; corrected 40-anchor artifact `15543386986` inspected. Research merge SHA: `b443382d3675a198e2b669a45a094e920beb4a18`.
- PR #118: documentation-only archive of the final EVAA audit, base `main`; exact-head CI is pending. Main remains `b001e633b016a3a24d97938ebb9352f874090cda` until this archive PR is validated and merged.


## Authoritative current repository state — 2026-12-02
- GitHub `main` is `4a239e81c95135fdd34ab83378d0ccd532fbc910`. PR #119 docs-only archive merged after exact-head CI #879 passed (run #878 on same SHA also passed). PR #118 was closed unmerged as a duplicate; it is not pending.
- PR #117 EVAA source audit merged only into `research/market-walkforward-regimes` as `b443382d3675a198e2b669a45a094e920beb4a18` after exact-head run #874 and corrected artifact #15543386986 verification.
- EVAA: 40/40 last-price 24h returns exactly match run #867; mark-price corroborates (max delta 0.879680 pp); 480 consecutive hourly rows in each BingX series; Binance archive unavailable. Root cause unresolved, preserve outliers, no production model approved.
- No runtime/main.py, Strategy B, DB, risk, leverage, order-execution or deployment changes. Latest known FadeHost SHA remains `f07741335840ff4b22499eec4c5201290adf663b`, not reverified.
- Resume from 4h read-only BTC/ETH/SOL microstructure capture and second-symbol historicalTrades cursor probe; use current canonical and latest context files first.

- [2026-12-02 — directional microstructure scoring correction](2026-12-02-directional-microstructure-scoring-correction.md): PR #121 merged research-only; event evaluator now scores SHORT hypotheses with inverted returns, adds a four-independent-24h-cluster gate. Single 4h capture is exploratory only; multi-capture provenance/holdout workflow is now the next blocker.

- [2026-12-02 — provenance-safe microstructure multi-capture aggregation](2026-12-02-multicapture-aggregation.md): PR #123 merged research-only; provenance-preserving SQLite merger, four-UTC-date coverage gate, gap-reset event windows and purged chronological holdout added; exact-head CI #46889841218 passed (92 + 5 tests); post-merge CI #46890032085 pending.

- [2026-12-02 — post-merge multi-capture research checkpoint](2026-12-02-postmerge-research-checkpoint.md): PR #124 docs-only archive merged to main at `ac41310734f15a31940ff4206672527fa06a8027`; exact-head CI #46890496408 passed. PR #123 post-merge workflow #46890032085 passed; smoke/event study completed but had zero events and insufficient clusters. Inspected 180d report: 28 symbols, all model families fail or produce no signals; best 24h HGB PF 0.8732 with mean net -0.16013% at 12 bps. No production model approved. Next: manually start one 4h read-only BTC/ETH/SOL capture.

- [2026-12-02 — PR #125 archive merge and validation](2026-12-02-pr125-merge-checkpoint.md): PR #125 docs-only merged to main at `890efc1e519bcf2da5e64d6c24663fc536bca1bd`; exact-head CI #46906747859 passed compile/import, safe defaults, deterministic production regression suites, WS reconnect, historicalTrades unit tests and offline replay/diagnostics. Optional online stages skipped. Next: manually start 4h read-only BTC/ETH/SOL capture.


- [2026-12-02 — PR #126 archive merge and validation](2026-12-02-pr126-merge-checkpoint.md): PR #126 docs-only merged to main at `e19e4bf7063606f36aae1a697b43a65e2a3481c2`; exact-head CI #46914373716 passed all required deterministic/offline tests. Optional online research stages skipped. Main production runtime and deployment unchanged. Next: manual 4h read-only BTC/ETH/SOL microstructure capture.


- [2026-12-02 — critical development mandate and self-improvement roadmap](2026-12-02-critical-development-mandate.md): user requires independent project-wide reasoning, strategy research beyond B, a research-only self-improvement loop, more GitHub Actions/artifact automation, and Moscow-time handoffs. Current bot does not yet demonstrably learn from its own signal outcomes or self-modify production.

- PR #127 is open: critical project-wide reasoning mandate, full strategy-space research, research-only self-improvement and automation roadmap, Moscow-time continuation format. Exact head 0fc1f2557d1a12425b79116e2d1b71d45cd776ce; no exact-head CI/status checks visible at latest verification.

- [2026-12-11 — Strategy B replay #48681275839 and fixed-horizon outcomes](2026-12-11-strategy-b-replay-48681275839.md): 14 unique SHORT setups across 10,080 evaluations; 1–5 bar positive impulse reverses on average by 15–240 bars; no TP1-first outcomes. Overlapping replay windows are not independent. Filters unchanged; next non-overlapping 12h replay after 15:00 Moscow.

- [2026-12-11 — Strategy B replay #48805453318 and fixed-horizon outcomes](2026-12-11-strategy-b-replay-48805453318.md): 18 unique SHORT setups over a non-overlapping 12h window; 1–5 bar positive impulse, negative average at 60/240 bars; no production threshold change.

- [2026-12-15 — matrix replay #49502425961 and event-driven market-core audit](../research/multi-strategy-matrix-replay/2026-12-15-run-49502425961.md): 12h replay on 14 symbols; B=22, C=35, D=4, E=18 unique setups. B had 9 TP-first / 2 SL-first among 13 complete 240-bar labels. Volume-gate bypass exposed 45 counterfactual SHORT setups with 28 TP-first / 3 SL-first among 33 complete labels; replication required, no gate changes. Read-only WebSocket/scan audit is in `research/event-driven-market-core/read-only-audit-2026-12-15.md` and PR #180.


- [2026-12-16 — offline feed-health replay harness](2026-12-16-feed-health-replay.md): PR #192 merged to main at `7baf81b0e83b82da149d2e771962e8c6f068bfb2`; exact-head CI #49645553181 passed replay tests and production-isolation guard. Bounded offline JSONL diagnostic harness; no real WS/REST candle fixtures yet, next task is evidence-backed fixture acquisition and reconciliation tests.


- [2026-12-16 — WS/REST artifact reconciliation replay](2026-12-16-ws-rest-artifact-replay.md): PR #193 merged as `4468b3605da12e6fe0417bd441bf1ded13eea21c`; exact-head CI #49647410262 passed. Added bounded read-only adapter and manual workflow for genuine captured WS candles vs public REST V3. First capture artifact ID `16053276961`; run report before interpreting results.

- [2026-12-22 — Сборы и безопасное Mini App обновление](2026-12-22-market-capture-and-miniapp-release.md) — результаты 4h пилота, накопительного архива, безопасность и PR #257.

- [2026-12-22 16:27 — Слияния, публикация Mini App и аудит сборов](2026-12-22-merge-and-capture-status.md) — PR #258 в main, Mini App опубликован, часовой диагностический сбор ещё выполняется.
- [2026-12-22 16:41 — Русский Telegram UI и новый сборщик рынка](2026-12-22-merge-and-capture-status.md) — PR #259/#260 в main, PR #262 добавил manual-only workflow; часовая диагностика ещё выполняется.

- [2026-12-22 16:45 — Закрепление GitHub Actions для market-data pilot](2026-12-22-merge-and-capture-status.md) — PR #268 в main, exact-head CI зелёный; сбор не запускался.

- [2026-12-22 16:58 — часовая диагностика и новый 7-дневный пилот](2026-12-22-market-data-diagnostic-1658.md): run #51061566036 success, artifact #17552998789 read-only SQLite audit; BTC/ETH BookTicker ~99.97%, SOL 62.14%, REST 100410 throttling, WS/REST OHLCV mismatches documented. One new marker-triggered 7-day 14-symbol execution-data pilot started as run #51076103572; no duplicate. PR #268 merged and action pins/concurrency/marker gate checked. Production untouched.

- [2026-12-22 17:00 — проверка активного 7-дневного коллектора](2026-12-22-market-data-diagnostic-1658.md): run #51076103572 syntax passed, collector running, upload pending; no artifact yet. Existing one-time check rescheduled in this chat for 17:20 МСК. PR #268 exact-head CI #51072549830 success; action pins, global concurrency and marker gate verified.

- [2026-12-22 17:16 — повторная проверка 7-дневного коллектора](2026-12-22-market-data-diagnostic-1658.md): run #51076103572 всё ещё in_progress; syntax job успешен, collector job активен, загрузка артефакта ожидает. Не отменяли и не дублировали; аудит 14 символов ждёт артефакт.

- [2026-12-23 13:08 МСК — GOLD SCALPER: локальная оценка и редизайн графика](2026-12-23-gold-performance-and-chart.md): PR #283 merged в research/telegram-mini-app (merge SHA a92a14a9cd17731f7aa86acd8847e6adc1e717f4); локальная оценка hypothetical PnL добавлена без аккаунта BingX. PR #284 содержит новый график: чистые свечи/объём, оси цены/времени, текущая цена, crosshair OHLCV, zoom/reset, compact/fullscreen. Exact-head browser validation #51305593279 passed на c3c5e3ec08991ef82d1d82890883e6c42b3cab1b: Chromium, mobile WebKit, live read-only proxy smoke, static/security checks. PR #284 остаётся Draft; публикации Pages не было. Следующий шаг: проверить UX на реальном iPhone после отдельного ручного выпуска и затем добавить безопасные ручные уровни Entry/SL/TP только после подтверждения live GOLD data.


- [2026-12-23 — обзор внешних исследований GOLD](../research/gold-strategy-literature-review-2026-12-23.md): собраны peer-reviewed исследования по intraday technical rules (Batten 2018; Jin 2022), 4,000+ market-timing rules (Baur et al. 2020), 20-летний daily ML/technical study (Cohen 2022), 48-летнее multi-commodity trend-following исследование (Szakmary et al. 2010), внутридневная сезонность/ликвидность и макрофакторы. Вывод: единой «лучшей» стратегии нет; intraday edge нестабилен после costs/data-snooping; trend-following, regime-aware mean reversion/breakout, session/liquidity и macro risk filters — только research-кандидаты. Составлен протокол walk-forward/OOS, multiple-testing correction, costs и независимого holdout. Production/Strategy A/B/real trading не менялись.


- [2026-12-23 — GOLD market-data integrity collector](2026-12-23-gold-market-data-integrity.md): PR #289 merged into `research/telegram-mini-app` at `daee01286a9b3e0996016a552b81293021dd147c`. Adds 1-minute public Bid/Ask snapshots, `gold_quotes` D1 migration and strict closed/aligned candle continuity checks. Exact-head collector #51327153456, read-only API #51327153464 and Mini App prototype #51327139058 passed (Chromium, mobile WebKit, live proxy smoke, static/security). No deploy or Pages publish. D1 authorization code 10000 remains unresolved; deploy workflow still targets the unsynchronized `feature/gold-scalper-module` branch. Next: prepare a clean deployment branch, verify D1 authorization, then deploy and confirm first real D1 rows.


- [2026-12-23 — GOLD market-data integrity collector and deployment checkpoint](2026-12-23-gold-market-data-integrity.md): PR #289 merged at `daee01286a9b3e0996016a552b81293021dd147c`; one-minute Bid/Ask snapshots, D1 quote migration and closed-candle continuity validation. Exact-head collector/API/Mini App CI passed. Deployment-branch collector CI #51327814930 passed. Guarded main workflow #51328152430 confirmed active token but D1 list failed with Cloudflare error 10000; migration and Worker deploy were skipped. Need D1 Read or D1 Write scope on the token stored in GitHub Environment, for the same account as the D1 database. No Pages publish or production trading changes.

- Deployment follow-up: feature branch collector #51327814930 and Mini App validation #51327814907 passed. Main control workflow #51328152430 stopped at D1 list API error 10000 after token-active verification; migration/deploy skipped. Main workflow lint fixes are in `3910fbf` and `587af18`; security audit #51328537712 pending Zizmor at latest poll. No Pages publish or active collection.

- Follow-up direct D1 read probe #51328836011 also failed with Cloudflare 10000 after token-active verification; migration/deploy skipped. Need replace/update `CLOUDFLARE_API_TOKEN` in `miniapp-worker-production` with a token scoped for D1 Read or D1 Write on the same account. Pages publish #51328835900 skipped. GOLD deploy workflow actionlint clean; Zizmor now flags only pre-existing warnings in other workflows.


- [2026-12-23 — GOLD SCALPER integration and server-cycle checkpoint](2026-12-23-gold-scalper-autonomous-development.md): PR #291 on `feature/gold-scalper-integrated` is based on current `research/telegram-mini-app`; server-side five-minute paper cycle, D1 ledger, `/api/paper/state`, Mini App server-ledger panel and tests are implemented in code. Exact-head CI is pending. Remote migration 0003 and Worker deployment remain unapproved; no Pages or `main` changes.


- [2026-12-23 — GOLD SCALPER post-merge verification](2026-12-23-gold-scalper-autonomous-development.md): PR #291 merged into `research/telegram-mini-app` at `b0753574410019756300d67dad4b54c47a12fe92`. Exact PR-head collector, read-only API and Mini App CI all passed. Cloudflare preview build for `67bedb0` failed and was not deployed; investigate logs. Remote D1 migration 0003 and Worker deployment remain unapproved/unconfirmed; no `main` or Pages changes.


- [2026-12-23 — GOLD SCALPER autonomous continuation: PR #293/#295](2026-12-23-gold-scalper-autonomous-development.md): PR #293 merged research-only at `f1f461bd99537c3dddcc870e101aa84044758fa8`; Wrangler `[previews]` block added, but Cloudflare Preview still failed / Not deployed. PR #294 closed as stale duplicate. PR #295 merged research-only at `96b9ec8de14dd1ef7565a5b2f957ce9e07771a20`; exact-head Collector #51371675460, read-only API #51371675197 and Mini App #51371675384 all passed, including Chromium and mobile WebKit. PR #295 advances the paper lifecycle after collection errors while retaining stale-quote guards. Cloudflare Preview for PR #295 also failed / Not deployed; cause unknown pending logs. No remote D1 migration 0003, Worker deployment, Pages publication or `main` changes.


- [2026-12-23 — GOLD SCALPER PR #296: post-entry candle alignment](2026-12-23-gold-scalper-autonomous-development.md): PR #296 merged by squash into `research/telegram-mini-app` at `6d400147fc5b6d737f17bbf780d2ea6db70b4920`; exact-head Collector #51373872849, read-only API #51373872944 and Mini App #51373873047 all passed. Chromium and mobile WebKit passed; live proxy smoke skipped. Fix excludes the M1 candle containing an intra-minute entry from TP/SL evaluation. No Worker/D1 deployment, migration 0003, Pages publish or main changes.


- [2026-12-23 — GOLD SCALPER PR #297: deterministic historical snapshot replay](2026-12-23-gold-scalper-autonomous-development.md): PR #297 merged by squash into research/telegram-mini-app at 95e1d5ea53a269413b65001a23964408ef1f7d05; exact-head Collector #51378512027, read-only API #51378511832 and Mini App #51378511706 all passed (Chromium + mobile WebKit). Adds offline replay harness, strict as-of/time/data validation, net accounting, pending/unresolved states, one-active-trade guard and documented limitations for sparse minute Bid/Ask snapshots. No D1 migration 0003, Worker deploy, Pages publish or main changes.


- [2026-12-23 — GOLD SCALPER PR #298: replay chronology and accounting guards](2026-12-23-gold-scalper-autonomous-development.md): PR #298 merged by squash into `research/telegram-mini-app` at `d925521438dfe871881599ca9480c9cda5222740`; exact-head Collector #51379514621, read-only API #51379514677 and Mini App #51379514678 all passed, including Chromium and mobile WebKit. Replay exchange timestamps are validated chronologically; invalid close sides are rejected and SHORT accounting is tested. Cloudflare Preview build `84263740-14da-4141-b83b-7ee6f31cabc2` failed / not deployed. No remote D1 migration 0003, Worker deploy, Pages publish or main changes.


- [2026-12-23 — GOLD SCALPER PR #300/#301 continuation](2026-12-23-gold-scalper-autonomous-development.md): PR #300 scheduler failure-path tests merged research-only at `e8188edd092c0391fecac8e0496339cfc596b835` after all three `validate` checks passed; Cloudflare Builds failed and no deployment is claimed. PR #301 session-history/index documentation merged at `906c4db248c5606c79d7aab1e094a9e8bf48f719`; Cloudflare Builds also failed. Both merges target only `research/telegram-mini-app`. Remote D1 migration 0003 and Worker deployment remain blocked/unapproved; no Pages, `main`, FadeHost, production DB or real trading changes.


- [2026-12-23 — GOLD SCALPER PR #302 and Cloudflare Builds diagnosis](2026-12-23-gold-scalper-autonomous-development.md): PR #302 adds LONG/SHORT accounting coverage across TP/SL/TIME_EXIT/DATA_GAP and fixes two stale validation guards. At checkpoint, read-only API and collector validation passed; Mini App browser validation was still running. Cloudflare docs confirm Builds settings are separate from Wrangler config, legacy previews use production settings, and Builds API requires a user-owned (not account-owned) API token. No Cloudflare settings, remote D1 migration 0003, Worker deploy, Pages or production changes.


- [2026-12-23 — GOLD SCALPER MVP scope reduction and PR #302 merge](2026-12-23-gold-scalper-autonomous-development.md): PR #302 merged into `research/telegram-mini-app` at `5141cbbc1e0ca5ef511273b0fc022787e2aa9aac`. Exact-head GitHub validations passed (read-only API, collector, Mini App browser); Cloudflare Preview build `b360a89c-3217-4bdb-8f47-e468ff2b1d99` failed / not deployed. MVP retains public collector, 5-minute forecast, one-active-trade virtual ledger, execution-cost accounting, safety checks and basic Mini App; advanced analytics/OOS study deferred. Remote D1 migration 0003 and Worker deployment still not performed; Cloudflare 7403 / Preview failure remain launch blockers.


- [2026-12-23 — GOLD SCALPER full-scope decision](2026-12-23-gold-scalper-autonomous-development.md): User explicitly retained the complete original project scope; the earlier MVP reduction proposal is superseded. No features or validations are to be removed/deferred. Accelerate through sequencing, reuse of passed CI, parallel independent work and Cloudflare critical-path resolution. PR #302 merged at `5141cbbc1e0ca5ef511273b0fc022787e2aa9aac`; Cloudflare Preview and D1 7403 remain blockers. No remote migration or deployment authorized.


- [2026-12-23 — GOLD SCALPER CI trigger and fill-time integrity](2026-12-23-gold-scalper-autonomous-development.md): PR #303 merged at `e465a7b93a66bc2abe6914a8410d605902fa17bf`; collector validation #51398460222 passed. PR #304 corrects a delayed-cycle edge case where a candle could include pre-fill movement in TP/SL evaluation; replay fixture was updated after the first CI run exposed its stale timing assumption. Corrected exact-head CI still needs verification. No deployment or remote D1 migration.

  - PR #304 subsequently merged at `2b16c3856e9eb4b95720084e5bcda227117c55dd`; all three exact-head CI workflows passed, including Chromium and mobile WebKit. Deployed-proxy live smoke test was skipped by workflow configuration.


- [2026-12-23 — GOLD SCALPER PR #306 CI stall and paper-account policy](2026-12-23-gold-scalper-autonomous-development.md): PR #306 exact-head API and collector checks passed; Mini App browser validation run #51400017309 is still stuck at Playwright Chromium/WebKit installation (run last updated 17:54:54Z), Cloudflare Preview failed / not deployed. Accounting review found potential D1 rollback if a close makes balance negative. The 100 USDT account / 10 USDT notional spec does not define margin or collateral; no accounting semantics changed pending user decision. No deploy/migration/Pages/production changes.


- [2026-12-23 — GOLD SCALPER read-only preview integration and release](2026-12-23-gold-scalper-preview-release.md): PR #310 merged to `research/telegram-mini-app` at `1c66c86e4b527109740d042e6e6b4c98b7de5be0`; exact PR-head browser validation, read-only API validation and static artifact build passed. Dedicated Pages build verified the active GOLD contract and fresh M1 data; static publication is being initiated with the explicit `[publish-approved-gold-preview]` gate. Legacy pinned GOLD publisher disabled to prevent a competing stale deployment. No Worker deployment, D1 migration or real trading.

- `chat_history/2026-12-23-gold-scalper-static-preview.md` — records the read-only GOLD SCALPER Pages deployment, exact build/CI evidence, and remaining D1/ledger limitations.

- [2026-12-23 — Mini App validation failure isolated and assertion corrected](2026-12-23-gold-scalper-autonomous-development.md): run #51430971896 failed only on a stale static-validation assertion; browser, JS syntax and live read-only proxy checks passed. Assertion corrected in `ad64d5c`; exact-head CI rerun pending. No publication or deployment.

  - Follow-up: validation rerun #51431600733 is installing browsers; static-only preview build #51431600813 is queued. Full Mini App/Worker publish and collector deploy were skipped by their manual approval gates. Latest checkpoint recorded in the same session summary.


- [2026-12-23 — GOLD SCALPER LONG/SHORT shadow validation passed](2026-12-23-gold-scalper-autonomous-development.md): exact-head Mini App validation #51431600733 and static preview build #51431600813 both passed on code SHA `ad64d5c0ab1214e5199e735f456e6f584206303d`. Chromium, mobile WebKit, JS syntax, live read-only market proxy and static/security checks all green. Dedicated static-only Pages publication is now being triggered; Worker deploy, D1 migration, main/FadeHost and real orders remain untouched. [publish-approved-gold-preview]


- [2026-12-23 — GOLD SCALPER static Pages publication completed](2026-12-23-gold-scalper-autonomous-development.md): static-only Pages workflow #51433979407 passed build and publish, including live GOLD contract and fresh M1 checks. Extra build #51433960203 passed with publish skipped. Combined Worker/Mini App publisher #51433978936 and shadow collector deploy #51433979001 both skipped deployment jobs. Expected URL `https://danil0555.github.io/gold-bot/gold/`; external HTTP verification remains outstanding because the agent environment could not resolve/open GitHub Pages. No Worker, D1, main/FadeHost or exchange-order changes.


- [2026-12-23 — published shadow-stream runtime boundary](2026-12-23-gold-scalper-autonomous-development.md): source audit confirms LONG/SHORT shadow forecasts run in the browser refresh loop only while the page is open and persist in localStorage; no Telegram push or background scheduler exists yet. The public Worker remains read-only. Next: implement durable server-side shadow collection and Telegram delivery in research/test scope, with real exchange execution disabled and no Worker/D1 deployment absent separate approval.

- [2026-12-24 — GOLD SCALPER chart stability and 4H timeframe](2026-12-23-gold-scalper-autonomous-development.md): hardened timeframe switching against out-of-order candle responses, retained the last good chart on transient fetch errors, added a 4H UI selector and Worker source allowlist, and extended browser smoke coverage for 15m → 5m → 4h → 1m. Commits: `e1e606f`, `4934e3e`, `61abbb5`, `1280f80`; session journal update `55baae2`. Validation pending. Worker source is not deployed, so 4H remains inactive on the live page until explicit Worker deployment approval; no Pages publication, D1 migration, main/FadeHost change, or real trading.

- [2026-12-24 — GOLD SCALPER chart stability, 4H Worker deployment and Pages release checkpoint](2026-12-24-gold-scalper-chart-4h-release.md): Worker deployment #51443911511 SUCCESS on `research/telegram-mini-app` SHA `a2d9d74c841a8431defd83700c33ab56f9481b90`; Worker source tests and credential checks passed. Mini App validation #51441362957 SUCCESS (Chromium, mobile WebKit, syntax, live proxy smoke, static/security checks). Static Pages build #51441414867 passed GOLD contract/M1 verification and artifact upload, but `publish` was SKIPPED because commit marker `[publish-approved-gold-preview]` was absent. Worker source allows GOLD `4h`; external endpoint verification is still outstanding. No D1 migration, main/FadeHost changes or real orders.
