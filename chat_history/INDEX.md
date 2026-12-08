# Trading Bot chat history

This folder stores concise, dated project-session summaries so later chats can recover decisions and resume work. It is not a full transcript archive.

## Rules

1. At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, the latest context supplement, this index, the newest relevant session summaries, and all relevant files in `planned_tasks/`; then verify current GitHub state.
2. At the end of each substantial work chat, add a dated summary and update this index and the latest context supplement in a documentation PR.
3. Record only project-relevant decisions, permissions, verified commits/PRs/tests, unresolved risks and the next resume point. Never store API keys, tokens, passwords or private credentials.
4. Do not add a new file for every short “continue” exchange; update the current session summary until the user starts a distinct work session.
5. This protocol is followed by the assistant when working on this project. It is not a platform-level trigger and cannot force every unrelated new ChatGPT chat to read these files or recover complete old transcripts. Use `/RESTORE_BOT_CONTEXT` when project context is not obvious.

## Sessions

- [2026-12-07 — BingX microstructure capture run 9 and Decision Ledger CI](2026-12-07-capture-run-9-results.md): run #47768373323 completed; raw capture and event-study artifacts inspected; two-date pooled exploratory event study remains below four-day inference/coverage gate; PR #144 exact-head CI passed; PR #149 integrity fixes remain outstanding. Production unchanged.

- [2026-12-07 — critical feedback rule and AI news-analysis proposal](2026-12-07-critical-feedback-news-ai.md): challenge user proposals rather than agree by default; competitive bot benchmark; free-first RSS + optional quota-limited LLM architecture; shadow-only/no-hot-loop/no-live-trading guardrails. News integration not yet implemented. Production unchanged.


- [2026-12-06 — Decision Ledger v2 incremental lifecycle fix](2026-12-06-ledger-writer-validator-interface-audit.md): dependent Draft PR #148 updates open/aborted scan semantics; exact-head CI #1215 in progress, compile passed, dependency installation pending. Production unchanged.

- [2026-12-06 — clean v2 writer contract PR and docs CI](2026-12-06-ledger-writer-validator-interface-audit.md): initial mixed-scope PR #146 closed unmerged; clean design-only PR #147 contains one Markdown file. PR #141 exact-head CI #1211 passed; no production changes.

- [2026-12-06 — v2 Decision Ledger writer/storage contract](2026-12-06-ledger-writer-validator-interface-audit.md): Draft PR #146 specifies separate v2 sidecar/writer/export and identifies open-scan accepted-lifecycle semantics missing in current validator; exact-head CI #1210 started, not yet complete. Research-only; production unchanged.

- [2026-12-06 — follow-up CI and Decision Ledger compatibility audit](2026-12-06-ledger-writer-validator-interface-audit.md): PR #141 exact-head CI #1207 passed on `2f689b9`; confirmed PR #143 v1 writer and PR #144 v2 validator mismatch extends through envelope validation and export path. Current main/FadeHost SHA remains `3f5c599`; no production changes.

- [2026-12-05 — PR #141 CI and Decision Ledger writer failure-path tests](2026-12-05-decision-ledger-failure-path-review.md): PR #141 exact-head CI #47522532962 passed; PR #143 gained SQLite busy/locked, export fsync and atomic-publication failure tests at e8f4ca4..., with exact-head CI #47547833876 passing 184 deterministic tests + 5 EVAA tests. Docs archive PR #141 exact-head CI #47547970346 is running. All PRs remain Draft; production untouched.

- [2026-12-05 — isolated Decision Ledger writer prototype](2026-12-04-pr140-capture-audit-review.md): Draft PR #143 adds an SQLite append-only research sidecar, canonical hashing, atomic no-clobber JSONL export and contract validation. Initial CI failures were fixed; intermediate deterministic suite passed, but latest head `dbda8ed...` still needs exact-head CI. Production remains untouched.

- [2026-12-05 — exact-head CI and Decision Ledger storage hardening](2026-12-04-pr140-capture-audit-review.md): PR #140 latest exact-head CI #1063 passed; PR #141 exact-head CI #1072 passed on `af7ad38...`; PR #142 exact-head CI #1073 passed on merge ref `c9329a4...` (148 + 5 tests, BingX smoke, 180d basis backtest). All remain Draft/unmerged; no production changes. Decision Ledger remains design-only; next safe step is isolated research-only writer prototype.

- [2026-12-04 — PR #140 capture audit review and hardening](2026-12-04-pr140-capture-audit-review.md): audit now validates `collector_events.id`; ACK parser regex corrected; funding partial-coverage warning now reports the actual non-null count, with regression tests. PR #140 head `a79c051...`; exact-head CI #1063 pending after compile. Earlier exact-head #1060 passed 159 research tests + 5 EVAA tests, BingX smoke and 180d spot-perpetual backtest. Main risk 10% vs research-base 2%; FadeHost SHA unverified. PR remains Draft. Decision Ledger writer/storage proposal added in Draft PR #142; no production instrumentation. PR #141 CI #1069 passed 169 tests; PR #142 CI #1067 passed 148 + 5 EVAA tests, BingX smoke and 180d backtest. SQLite REPLACE-trigger bypass identified and hardened in PR #142 new head `7e35ef6...`; exact-head CI pending.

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

- [2026-12-01 — hourly candle-gap integrity and walk-forward rerun](2026-12-01-hourly-gap-walkforward.md): PR #113 merged into the research branch after exact-head run #856 passed; 180-day artifact inspected; no production changes.\n- [2026-11-30 — production logic and cross-chat continuity audit](2026-11-30-production-and-continuity-audit.md)
- [2026-12-01 — Strategy B boundary matrix completed](2026-12-01-strategy-b-boundary-matrix.md): PR #87 merged; exact-head CI passed; test-only coverage for ATR/ADX, regime precedence, SL/TP geometry and no-lookahead.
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

- [2026-12-05 — Decision Ledger writer exact-head CI and chart mockup](2026-12-04-pr140-capture-audit-review.md): PR #143 CI #1092 exposed a test expectation mismatch for strict rejection of Infinity; test-only correction in `d552467...` passed exact-head CI #1093 with 176 deterministic tests + 5 EVAA tests. Optional research/live stages skipped. PR remains Draft; no production integration. Includes an explicitly synthetic chart mockup, not real bot data.

- [2026-12-05 — PR #143 SQLite schema hardening and exact-head CI](2026-12-04-pr140-capture-audit-review.md): writer now verifies required and unexpected SQLite schema objects by normalized DDL; exact-head CI #1103 on `1318fec...` passed 180 deterministic tests + 5 EVAA tests, while conditional/live market research stages were skipped. PR remains Draft and research-only; no production integration or deployment.

- [2026-12-05 — PR #141 CI and Decision Ledger concurrency review](2026-12-04-pr140-capture-audit-review.md): PR #141 exact-head CI #1106 passed 169 deterministic tests; online diagnostics/replay/backtest skipped. PR #143 writer transaction/export paths reviewed; a concurrent two-connection sequence test was added at head `df4f0bbb...`, but no exact-head CI result is visible yet. PR remains Draft/research-only.

- [2026-12-05 — PR #143 concurrent SQLite writer test passed](2026-12-04-pr140-capture-audit-review.md): exact-head CI #1109 on `df4f0bbb7afb47b6ea604dee983cde08a1b229bc` passed 181 deterministic tests + 5 EVAA tests, including a two-connection same-sequence race test. All conditional/live market research stages skipped. PR remains Draft/research-only; production unchanged.

- [2026-12-05 — production Strategy B static audit correction](2026-12-04-pr140-capture-audit-review.md): re-inspection of main SHA `d3108b63...` confirms quality scoring is shared by candidate and live validation, and REST 1m candles remain authoritative for Strategy B while WS frames are diagnostic-only. Older warnings on these two points are superseded for this source revision; FadeHost deployed SHA remains unverified.

- [2026-12-05 — PR #141 CI #1116 passed](2026-12-04-pr140-capture-audit-review.md): exact-head production-main-based CI passed 169 deterministic tests; runtime safe-default assertions confirmed real orders OFF, add-ons OFF, risk 10%, leverage 5x. Live/history research stages skipped. PR remains Draft; no deployment. Also reviewed PR #143 concurrent writer test and export snapshot/publication path; no new defect established.

- [2026-12-05 — exact-head docs CI and Strategy B instrumentation seam](2026-12-04-pr140-capture-audit-review.md): PR #141 exact-head CI #47506860298 passed; PR #143 exact-head CI #1109 remains successful. Static review locates complete candidate instrumentation at `build_signal_b()`, not `scan_market()`; proposes progressive immutable snapshots and strict non-interference tests. No production code/DB/deployment changes.

- [2026-12-05 — Strategy B quote-stage and delivery lifecycle audit](2026-12-04-pr140-capture-audit-review.md): verified builder uses provisional synthetic spread before real quote validation; distinguishes strategy rejection, live-validation cancellation, persistence duplicate/cooldown, and post-persistence delivery. Proposed separate immutable builder/live snapshots and privacy-safe aggregate delivery events. No production changes.

- [2026-12-05 — scan completeness and asynchronous writer trade-offs](2026-12-04-pr140-capture-audit-review.md): early scan cap, preparation failures and cancellations require distinct terminal accounting; synchronous SQLite vs bounded async writer has a durability/latency trade-off. No production changes. PR #141 latest docs CI #47522455026 was in progress at checkpoint.
- [2026-12-05 — Async Decision Ledger queue prototype](2026-12-05-async-ledger-queue-prototype.md): PR #143 added bounded single-thread SQLite worker and 11 failure/queue tests; exact-head push CI #47551645239 passed 195 deterministic + 5 EVAA tests. PR #141 exact-head CI #47551143387 passed 169 tests; PR #142 design CI #47551061528 passed, including public spot-perpetual smoke and 180d backtest. PR #143 PR run #47551649977 had deterministic suite and smoke passed, 180d backtest still running at checkpoint.


- [2026-12-06 — PR #144 v2 validator CI and boundary review](2026-12-06-pr144-v2-validator-checkpoint.md): prior exact-head CI #1190/#1191 passed on `e48366d`; review fixed malformed `event_type` handling and blank abort reason, with five boundary tests added. New exact-head push/PR runs #1194/#1195 on `ea52104` were pending at checkpoint; PR #144 remains Draft. No production changes.


- [2026-12-06 — single-TP production presentation PR](2026-12-06-single-tp-production-pr.md): PR #144 v2 validator exact-head CI #1195 passed; PR #141 docs CI #1199 passed. Created Draft PR #145 against production main to show one final TP (existing TP2/3R) instead of TP1/TP2; only Telegram presentation and tests changed. Exact-head PR CI #1200 pending at checkpoint; no merge or deployment yet.


- [2026-12-06 — single-TP production change merged](2026-12-06-single-tp-merge-checkpoint.md): PR #145 passed exact-head CI #1200 (`47650812596`) and merged to production `main` at `3f5c599319b72bfce5c8c758a52d47ccaab59742`. Only Telegram presentation/settings and regression tests changed; one TP now displays at the existing final TP2/3R target. FadeHost redeploy remains a manual user action; deployed SHA is unverified. No DB/schema, strategy, risk, leverage or execution changes.


- [2026-12-06 — FadeHost deployment and live scan audit](2026-12-06-fadehost-deploy-and-scan-audit.md): user-provided runtime archive confirms deployed SHA `3f5c599` from PR #145, startup backup and 14/14 WS acknowledgements. Five completed scans checked 14 symbols each and accepted zero; dominant Strategy B rejections were multi-timeframe alignment and EMA20 extension/exhaustion. Add-ons C/D/E were disabled. Strategy B remains frozen; no production code changes.


- [2026-12-06 — Decision Ledger writer/validator interface audit](2026-12-06-ledger-writer-validator-interface-audit.md): PR #141 exact-head CI #1205 passed. Cross-review found PR #143 writer v1 cannot export PR #144 v2 scan-manifest contract; require one shared v2 contract and round-trip tests before any integration. Research-only; no production changes.


## Follow-up — Decision Ledger v2 incremental lifecycle CI — 2026-12-06 23:52 Moscow
- PR #148 exact-head CI #1215 (run 47696063323) completed successfully on deeb61e9265b91aaf80c93a6d3120818a63b016a. All 12 executed steps passed: compile, dependency installation, safe-default import, deterministic strategy/research tests, EVAA helper regressions, read-only public BingX spot-perpetual smoke and 180-day spot-perpetual historical backtest. EVAA historical source audit, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure smoke/event study and 180-day walk-forward stages were skipped by workflow conditions. No artifacts were published. This is code/pipeline validation, not evidence of futures-scalping edge.
- PR #148 remains Draft and correctly targets PR #144's validator branch. It changes open/aborted scan semantics so missing accepted persistence reconciliation is pending/incomplete; finished scans still require exactly one reconciliation. Three regression tests cover open pending lifecycle, open missing work item and strict finished lifecycle. Do not merge #148 before #144; after #144 merges, rebase/retest #148 exact head.
- PR #144 remains Draft on research base; PR #147 remains separate design-only Draft. PR #143 is still v1 writer and must not be paired with the v2 validator. Next implementation must be a separate v2 synchronous sidecar writer, validated by writer->JSONL->v2-validator round-trip, exact replay/conflict, atomic rollback, schema refusal and no-clobber export tests. Keep async adapter deferred until sync interoperability passes.
- PR #141 documentation branch exact-head CI run 47696161309 completed successfully on 8d081a65f28a049190fbdc82ff699d3a0a32b5b7: compile/import, safe-default checks and deterministic production regression groups passed. The PR remains Draft; this validates the current docs head, not a merge to main.
- Production main and FadeHost remain at 3f5c599319b72bfce5c8c758a52d47ccaab59742; no production code, DB/schema, Strategy B, add-on, risk/leverage/SL/TP, exchange behavior or deployment changed in this follow-up. User does not need to redeploy.


## Follow-up — synchronous Decision Ledger v2 writer prototype — 2026-12-07 00:34 Moscow
- Opened Draft PR #149, branch research/decision-ledger-v2-sqlite-writer, stacked on PR #148. It adds scripts/decision_ledger_writer_v2.py and tests/test_decision_ledger_writer_v2.py; existing v1 writer is unchanged. No production integration.
- Writer design: new sidecar user_version=2; preflight existing DB before WAL mode changes; exact schema object/DDL verification; append-only event and metadata triggers; canonical sorted JSON and SHA-256; BEGIN IMMEDIATE atomic append; exact committed replay is idempotent; same event ID with changed payload is rejected; full affected-scan prospective history is checked with validate_events_v2 before COMMIT; durable acknowledgment only after commit; JSONL plus companion manifest use fsynced temp files and no-clobber hard-link publication.
- Exact-head CI #1220 run 47704391192 passed on earlier head fd5cd4ef17a947f352be0a22dcef125da18813fe: compile, safe-default import, deterministic strategy/research suite 181 passed, EVAA helper suite 5 passed. After adding two reopen/empty-file tests, current head is e1e4c6c94c4e099d28e1110eb933a866c193133f and CI #1222 run 47704518896 is still in progress at this checkpoint. Do not claim current-head success until it completes.
- PR #149 remains Draft, base research/decision-ledger-v2-open-scan-lifecycle; dependency chain is PR #144 -> PR #148 -> PR #149. Do not merge out of order. Rebase and rerun exact-head CI after each base merge.
- Tests cover incremental accepted->persisted lifecycle, writer->JSONL->validator round-trip, v1 DB refusal without file mutation, unknown schema object refusal, append-only triggers, exact replay/conflict, transaction rollback, independent scan/work-item sequence namespaces, cross-scan event ID uniqueness, no-clobber export, aborted incomplete export, clean DB reopen and empty-file initialization.
- Known limits: embedded manifest remains unauthenticated; filesystem must honor SQLite/WAL/fsync semantics; this proves no strategy edge or profitability. No production code, DB, strategy, risk/leverage/SL/TP, exchange behavior or FadeHost deployment changed. No Redeploy is required.


## CI completion — Decision Ledger v2 writer current head — 2026-12-07 00:36 Moscow
- Update to the prior pending checkpoint: PR #149 current head e1e4c6c94c4e099d28e1110eb933a866c193133f passed exact-head CI #1222, run 47704518896.
- Executed deterministic strategy/research suite passed: 183 tests; EVAA helper regression suite passed: 5 tests. Python compile and safe-default import passed. Additional reopen/strict-DDL and pre-created empty-file initialization tests are included in the 183 passing tests.
- Conditional BingX spot-perpetual smoke/backtests, 7-day backtest, $100 futures portfolio, cross-sectional/BingX-only research, microstructure and 180-day walk-forward stages were skipped. No artifacts or strategy-edge result are implied.
- PR #149 remains Draft, stacked on #148; #148 remains stacked on #144. Required order #144 -> #148 -> rebase/retest #149. No merge performed.

- [2026-12-07 — overnight capture request and fresh audit](2026-12-07-overnight-capture-and-ledger-audit.md): PR #141 exact-head CI #1230 passed; #144/#148/#149 remain Draft with two writer/validator review defects still open. Four-hour microstructure capture workflow is manual workflow_dispatch; this session has no dispatch action, so no capture was started. At least three more qualifying UTC dates are needed beyond the existing 2026-12-02 capture.

- [2026-12-07 — morning continuation checkpoint](2026-12-07-morning-continuation.md): PR #141 exact-head CI #1231 passed; PR #144 strict integer schema-version fix and regression tests committed but new head CI not yet verified; PR #12 is a broad, stale, merge-conflicted shadow research PR with no CI run found. Four-hour capture remains manual and was not started because no workflow-dispatch action is exposed.


- [2026-12-07 — afternoon continuation](2026-12-07-afternoon-continuation.md): PR #149 current head `7b291706` passed exact-head push and PR CI; PR #148 exact-head CI #1215 and PR #144 exact-head CI passed; PR #141 current docs head passed CI #1238. Dependency chain #144 → #148 → #149 still requires orderly rebase/retest; production/FadeHost unchanged. Two qualifying microstructure dates remain insufficient for the four-date gate.

- [2026-12-07 — afternoon follow-up verification](2026-12-07-afternoon-continuation.md): new documentation head `45f4b95c` passed exact-head workflow run `47826162595`; #149 current head passed PR workflow `47816359368`; #148 and #144 prior exact heads also passed their recorded CI. All PRs remain Draft; dependency order and production isolation unchanged.

- [2026-12-07 — evening validator audit](2026-12-07-afternoon-continuation.md): PR #144 validator hardened against unhashable malformed decision IDs with a regression test; new head `c01ac501` awaits exact-head CI. PR #144 and #148 branches are confirmed divergent from `ea521043`; rebase/retest required before integration. Production unchanged.

- [2026-12-07 — latest CI and dependency checkpoint](2026-12-07-afternoon-continuation.md): PR #144 head `c01ac501` push CI passed; PR CI run `47844926855` was still running at last check. #144/#148 branches diverged 4 vs 2 commits from `ea521043`; rebase/retest stack before integration. No production change.


- [2026-12-07 — validator CI completion and lifecycle rebase](2026-12-07-validator-ci-and-lifecycle-rebase.md): PR #144 exact-head CI #1250 passed on `c01ac501`; PR #148 was rebased onto that exact head as `6bf6cef`. Branch comparison is now clean (1 ahead, 0 behind), but no exact-head CI has appeared for #148 because workflow filters exclude its stacked base/branch. Keep Draft; PR #149 remains dependent. No production or FadeHost change.


- [2026-12-07 — Decision Ledger v2 dependency merge and writer rebase](2026-12-07-decision-ledger-v2-merge-and-writer-rebase.md): PR #144 merged into research branch after CI; #148 rebased with lifecycle changes and CI routing; #149 writer-only rebase preserves strict validator safeguards. Current exact-head CI for #148/#149 was still running at archive time. No production changes.


- [2026-12-07 — lifecycle merge, writer stack cleanup, export safety review](2026-12-07-ledger-lifecycle-merge-writer-safety.md): #144 and #148 merged into research branch after exact-head CI; #149 rebased as a one-commit/two-file writer-only PR. Export crash-consistency limitation documented and regression added; exact-head #1275 queued. No production changes.

- 2026-12-07 20:40 Moscow: PR #149 exact-head CI #1275 passed compile/import, deterministic suite, writer regression tests (including export rollback), EVAA helpers and public BingX smoke; 180-day backtest still running. No merge/deploy yet.

- [2026-12-07 — FadeHost memory budget and writer CI completion](2026-12-07-fadehost-memory-budget-and-writer-ci.md): FadeHost screenshot shows 207/256 MB RAM; read-only audit identifies bounded caches/WS buffers and DataFrame copy/churn candidates, but no leak/root cause proven. PR #149 exact-head CI #1275 passed; still Draft/research-only. Production SHA 3f5c599 unchanged; no Redeploy.

- [2026-12-07 21:38 Moscow — CI verification follow-up](2026-12-07-fadehost-memory-budget-and-writer-ci.md): docs PR #141 exact head 1526b33 passed CI #47886003661; PR #149 writer head b929772 passed CI #47879752388 incl. 180-day spot–perpetual backtest. Optional research stages skipped. Writer still Draft/research-only. FadeHost at 207/256 MB; no memory leak proven, no production changes.

- [2026-12-07 22:04 Moscow — code-level FadeHost memory audit](2026-12-07-memory-code-level-audit.md): verified PR #149 exact-head CI #1275 success and PR #141 docs exact-head CI 47893350364 success. Read-only main.py review estimates the 70 cached 300×7 candle frames at ~1.18 MB raw numeric payload; copies and per-minute WS concat may cause transient churn but no leak/root cause is established. Next gate is a minimal admin-only VmRSS/VmHWM diagnostic, no new dependencies or strategy/DB changes. Production/FadeHost remain 3f5c599; no Redeploy.

- [2026-12-07 22:30 Moscow — admin memory diagnostics PR #151](2026-12-07-admin-memory-diagnostics-pr151.md): Draft PR adds dependency-free admin-only `/diag_mem` using `/proc/self/status` VmRSS/VmHWM, with no DB/API/strategy changes. Exact-head CI not yet available; production/FadeHost remain 3f5c599, no Redeploy.


- [2026-12-07 23:20 Moscow — memory diagnostics exact-head CI completion](2026-12-07-memory-diagnostics-ci-completion.md): PR #151 head bb25759 passed push CI #47903814330 and exact-head PR CI #47903848048; PR #141 docs head 683cc7a passed #47903891464. Reviewed /diag_mem diff and allowlist; both PRs remain Draft. No production merge, FadeHost redeploy/restart or strategy/risk changes.
- [2026-12-07 23:50 Moscow — Decision Ledger v2 validator hardening](2026-12-07-decision-ledger-v2-validator-hardening-pr152.md): PR #152 fixes standalone validator acceptance of scan lifecycle decision/work-item IDs and bool attempt=1; exact-head push/PR CI #47915735578/#47915773102 pending at archive time. No production changes.

- [2026-12-08 00:35 Moscow — validator CI and writer dependency](2026-12-08-ledger-validator-writer-compat-ci.md): PR #152 validator exact-head push CI #1298 passed; clarifies writer tests belong to separate PR #149 and must run after rebasing #149 onto the merged validator. PR #141 docs exact-head CI #1293 passed. No production/FadeHost changes.

- [2026-12-08 00:59 Moscow — Decision Ledger writer merged](2026-12-08-ledger-validator-writer-compat-ci.md): PR #149 merged into research after exact-head writer tests and 180-day spot–perpetual backtest passed; post-merge CI #1309 running. Documents remaining limitations and exact user-run microstructure capture workflow link/inputs.

- [2026-12-08 10:26 Moscow — microstructure capture #10 completed and three-day coverage audit](2026-12-08-ledger-validator-writer-compat-ci.md): run #47929786318 succeeded; SQLite integrity ok, 7 symbols × 240 paired feature minutes, 3,360 derivatives snapshots. Combined runs #46935600634/#47768373323/#47929786318 give three qualifying UTC dates (Dec 2, 7, 8), so one more qualifying Dec 9 capture is required before the strict four-day aggregation gate. Event study remains exploratory/insufficient clusters. Research CI #1309 and docs PR #141 CI #1311 passed; no production/FadeHost changes.

- [2026-12-08 — scan-cap fairness and DB backup guard audit](2026-12-08-scan-cap-and-db-guard-audit.md): verified B-only scan stops after first three persisted signals in fixed 14-symbol order; proposed offline selection-vs-load study, not a blind cap removal. Found source DB integrity_check fail-open and missing foreign_key_check in startup backup guard; requires isolated tests and actual FadeHost DB evidence before production changes. Confirmed main CI already runs atomicity and Strategy B regression tests. No runtime/deployment changes.

- [2026-12-08 — live database diagnostic and scan/backup review](2026-12-08-live-db-diagnostic-and-scan-review.md): user-provided `/diag_db` output confirms SQLite `integrity=ok` and zero FK violations; source-level audit records fail-open backup preflight and fixed-order three-signal scan cap, with no production changes.

- [2026-12-08 — production SQLite backup guard merge](2026-12-08-production-db-backup-guard-merge.md): PR #153 merged to main after exact-head PR/push CI; FadeHost still awaits controlled Redeploy.
