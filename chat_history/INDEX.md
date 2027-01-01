- [2027-01-01 — чат №45: GOLD event-family temporal stability](2027-01-01-chat-45-gold-event-family-temporal-stability.md): frozen-v2 replay 32,203 raw GOLD events с точным совпадением family counts; IMPULSE_EXPANSION остаётся наиболее сильным описательным классом, но его signed close edge исчезает в последних 30 днях, adverse excursion почти столь же част; ни одно семейство не подтверждает устойчивый entry edge. Пороги и стратегия не менялись.

- [2026-12-31 — чат №44: GOLD session stratification на 90d M1](2026-12-31-chat-44-gold-session-stratification.md): повторный frozen-v2 replay 26,963 GOLD timestamp+side кандидатов, разрез Asia/Europe/US/Late UTC. Ни одна сессия не даёт убедительного directional close edge; weighted close-positive 48.8% LONG и 48.7% SHORT, при этом adverse ≥1 ATR почти так же часто, как favourable. Session gating не обоснован; стратегия не менялась.

- [2026-12-31 — чат №43: аудит доступности Candl DXY M1 export](2026-12-31-chat-43-candl-export-access-audit.md): DXY/M1 и месячный CSV подтверждены на странице, но FAQ ограничивает Free последними 12 месяцами, тогда как CSV page/changelog заявляют всю историю с 2016; JS export endpoint не раскрывается, локальная сеть упирается в DNS, CSV не скачан. Повторять текстовые поиски бессмысленно; нужен JS-capable browser/network inspection.

- [2026-12-31 — чат №42: уточнение условий Candl DXY M1](2026-12-31-chat-42-candl-dxy-export-path.md): changelog 9 Dec claims all-history CSV free incl. bid/ask, while current data-tab FAQ still says free last 12 months; DXY M1 заявлен, но JS download href/endpoint не раскрывается и CSV не получен. Не повторять текстовый поиск; нужен JS-capable browser/network inspection.

- [2026-12-31 — чат №41: повторная проверка DXY M1 и валютных архивов](2026-12-31-chat-41-dxy-export-recheck.md): Candl подтверждает наличие DXY M1 UTC CSV и заявляет расчёт по ICE formula, но фактический export пока недоступен для проверки; обнаружено противоречие между «вся история бесплатно» и FAQ «free last 12 months». FXCM не включает USDSEK, поэтому не подходит для полной реконструкции. Файлы не скачаны; анализа DXY→GOLD нет.

- [2026-12-31 — чат №40: повторная проверка DXY M1 источников](2026-12-31-chat-40-dxy-provider-recheck.md): Candl остаётся единственным no-sign-up кандидатом, но CSV-экспорт из клиентского интерфейса не получен; Dukascopy M1 по-прежнему явно Not published; FirstRateData — платный архив, sample URL недоступен в текущей среде. Не было анализа DXY→GOLD и production изменений.

- [2026-12-31 — чат №39: проверка бесплатного DXY M1 архива Candl Replay](2026-12-31-chat-39-dxy-source-audit.md): найден кандидат без регистрации; 90 дней потенциально покрываются тремя месячными файлами, но прямой CSV URL и фактическая выгрузка не подтверждены. Не считать данные полученными; следующий шаг — экспорт DXY M1 через интерфейс и проверка целостности.

# Trading Bot chat history

This folder stores concise, dated project-session summaries so later chats can recover decisions and resume work. It is not a full transcript archive.

## Rules

1. At the start of every recognizable Trading Bot chat, read `BOT_CONTEXT.md`, the latest context supplement, this index, the newest relevant session summaries, and all relevant files in `planned_tasks/`; then verify current GitHub state.
2. At the end of each substantial work chat, add a dated summary and update this index and the latest context supplement in a documentation PR.
3. Record only project-relevant decisions, permissions, verified commits/PRs/tests, unresolved risks and the next resume point. Never store API keys, tokens, passwords or private credentials.
4. Do not add a new file for every short “continue” exchange; update the current session summary until the user starts a distinct work session.
5. This protocol is followed by the assistant when working on this project. It is not a platform-level trigger and cannot force every unrelated new ChatGPT chat to read these files or recover complete old transcripts. Use `/RESTORE_BOT_CONTEXT` when project context is not obvious.

## Sessions

- [2026-12-31 — чат №38: replay verification and macro data sources](2026-12-31-chat-38-replay-verification-and-macro-data-sources.md): Python CI #52960601417 and research #52960601423 SUCCESS on PR #360 exact SHA; independent replay matched detector event/family totals for 15/15 symbols and confirmed normalized metrics; audited no-key DXY history and intraday US10Y source limits. No production changes.

- [2026-12-31 — чат №37: corrected volatility-normalized multi-asset outcomes](2026-12-31-chat-37-normalized-multiasset-outcomes.md): исправлена привязка `detectedAt` к первой свече после сигнала и проверены ровно пять post-signal M1 баров; exact-head research tests #52960601423 SUCCESS. Повторно рассчитаны 15 инструментов на архиве #18318026137; направленного edge не подтверждено, PR #360 остаётся Draft/не объединён.

- [2026-12-31 — чат №36: volatility-normalized event outcomes](2026-12-31-chat-36-volatility-normalized-research.md): создан past-only median-true-range ATR proxy outcome evaluator, 5m forward window, LONG/SHORT и family metrics; Draft PR #360, CI queued at checkpoint. FRED reviewed: DGS10 is daily context, not an intraday predictor.

- [2026-12-31 — чат №35: первичный macro/cross-asset event study](2026-12-31-chat-35-macro-cross-asset-event-study.md): шесть BLS releases совпали с GOLD 5m range в 99.94–99.99 percentile; Dec 9 FOMC statement — 99.95 percentile и синхронное падение всех 14 crypto; Nov 14 weekend liquidation case. Это event association, не доказанная причинность; следующий шаг — matched controls и pre-event predictors.

- [2026-12-31 — чат №35: аудит 90-дневного multi-asset архива и исправление окна MFE/MAE](2026-12-31-chat-35-multiasset-audit-correction.md): проверены 15 инструментов, три 24-часовых разрыва; обнаружен off-by-one в окне будущих экскурсий, старые MFE/MAE summary superseded. Исправление в Draft PR #359, точечный research CI SUCCESS; не объединён.

- [2026-12-31 — чат №35: результат TimesFM 2.5 и параллельный сбор multi-asset](2026-12-31-chat-35-timesfm-and-multiasset-checkpoint.md): полный offline walk-forward завершён; TimesFM немного уступил zero-return baseline на 5m/10m, поэтому не интегрировать. Пользователь запустил 90d multi-asset сбор; run #52932330163 выполняется, артефакт ожидается. PR #355 live GET-only smoke всё ещё 503; security lint main остановился на ShellCheck SC2034 в cloudflare-preview-build.yml. Production без изменений.

- [2026-12-23 — GOLD shadow collector deployment continuation](2026-12-23-gold-shadow-collector-deployment.md): explicit user authorization to deploy isolated public-data collector; source validation #51327814930 passed; guarded deploy #51328836011 blocked by Cloudflare D1 error 10000 before migrations/deploy. Alternate Workers Builds + D1 Console route documented; no deployment or data collection confirmed.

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
- [2026-12-31 — чат №33: расширение multi-asset исследования на 14 монет и GOLD](2026-12-31-chat-33-multiasset-90d-expansion.md): PR #358 содержит 90-дневный M1 collector, 15-symbol universe, coverage gate ≥80% и edge checks; deterministic workflow run #52856405346 SUCCESS. PR #357 закрыт без merge из-за ошибочно широкой базы. TimesFM #52851665025 ещё выполняется.

- [2027-01-01 — чат №46: аудит данных для расчёта исполнимой экономики](2027-01-01-chat-46-executable-economics-data-audit.md): проверены 90-дневный OHLCV и 11-дневный contract/mark/funding архивы; исторических Bid/Ask/depth нет. Research-branch workflow имел прямую shell-интерполяцию inputs; исправлен в отдельной ветке research/fix-microstructure-capture-inputs-20270101 (commit 14d2180), параметры передаются через env. Предыдущие замечания про отсутствие contents:read, плавающий checkout SHA и аналогичную уязвимость main признаны ошибочными: main уже был безопасен, permissions уже ограничены, checkout по умолчанию использует github.sha. GOLD symbol NCCOGOLD2USD-USDT проходит parser, но API metadata ещё надо проверить. Никаких запусков/production изменений.

- **Чат №47 (2027-01-01):** `2027-01-01-chat-47-capture-workflow-hardening.md` — PR #362 hardens microstructure capture workflow; PR #361 closed due wrong base/scope; Python validation still in progress at report time.

- [2027-01-01 — чат №48: консолидация безопасного BingX capture workflow](2027-01-01-chat-48-bingx-capture-pr-consolidation.md): PR #362 добавил GOLD+BTC/ETH/SOL, contract metadata и TradFi schedule preflight. CI #53178674302 SUCCESS на предшествующем SHA `83a7b0a...`; в `e34bc25...` закрыты fail-open случаи (пустые symbol entries, отсутствующий status). YAML и embedded Python локально синтаксически проверены; новый SHA пока без CI. PR Draft/open/unmerged; capture не запускался.

- [2027-01-01 — чат №49: hardening BingX microstructure preflight](2027-01-01-chat-49-microstructure-preflight-hardening.md): fail-open при пустых symbol tokens и отсутствующем contract status исправлен в e34bc25a...; YAML/AST локально проверены. CI #53178993995 SUCCESS уже на exact SHA e34bc25...; PR #362 Draft/open/unmerged. Live BingX GET из среды не прошёл из-за DNS, GOLD tradingSchedule eligibility остаётся неизвестной.

- [2027-01-02 — чат №50: проверка CI точного SHA microstructure workflow](2027-01-02-chat-50-exact-head-ci-verification.md): Python validation #53178993995 SUCCESS на exact SHA e34bc25a...; обязательные deterministic tests прошли, optional live/research jobs skipped. PR #362 обновлён, остаётся Draft/open/unmerged. Live BingX GET не достиг API из-за DNS; GOLD tradingSchedule eligibility не подтверждена; capture не запускался.

- [2027-01-02 — чат №52: позиционирование участников и собственные order-flow индикаторы](2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md): public tape/depth/OI не раскрывают личности; исторические OI/L-S/liquidation analytics требуют signed Read-only API. Дополнительный source audit обнаружил неверное имя SQLite OI-поля (фактически quote notional), top-5/20 depth вместо bps bands и ограничение минутной агрегации для fill simulation. Run #53207653597 всё ещё in_progress, артефактов нет; повторно не запускать. В этом чате пользователь отдельно потребовал строгую межчатовую непрерывность: каждый отчёт + INDEX + BOT_CONTEXT сохранять и повторно читать/проверять; текущий чат №52, следующий новый №53. Добавлена карта исследований манипуляций/ликвидности/новостей как отдельный параллельный трек без внедрения непроверенных сигналов. В подробный отчёт добавлена Research Map v1: 11 механизмов, наблюдаемые данные, кандидаты детекторов, ограничения, шкала доказательности Level 0–4 и единый протокол тестирования.


- [2027-01-02 — чат №52: market-behavior detector specifications](2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md): addendum с первичными материалами CFTC/FCA/BIS и проверяемыми спецификациями Liquidity Sweep, Absorption Candidate и Spoofing/Layering Candidate. Установлено, что snapshot-only depth не доказывает spoofing; текущий BingX capture годится для sweep/absorption proxy после проверки качества, но не для юридической атрибуции участников. Forex фрагментирован и не имеет единого публичного стакана. Run #53207653597 при последней проверке оставался in_progress, артефактов нет; повторный запуск запрещён без нового разрешения.

- Chat №52 code-level addendum: read-only audit of pinned BingX collector and event-study script. Confirms @depth20@500ms/@trade/@kline_1m capture, per-minute CVD/depth features, sequential 30s OI polling with quote-notional stored under misleading open_interest_base name, backward OI merge tolerance 120s, four exploratory hypotheses only, 1/5/15m horizons and fixed 12bps scenario cost. No explicit liquidity-sweep detector; no order-level data to prove spoofing. Full details in chat_history/2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md. Run #53207653597 remains in_progress with capture active and no artifacts; do not restart.

- Chat №52 — перевод части market-behavior research в Mini App: в Draft PR #355 добавлена read-only панель дисбаланса top-5/top-20 стакана, microprice offset, spread и upper/lower liquidity-sweep candidates по закрытым M1. Новый модуль fail-closed на stale/incomplete/unsorted depth и gap/stale candles; не подключён к сигналам/риску/ордерам. Exact head `c8d4dda2829d4bb940ba149132697142a8dfb652`; CI #53212181974 в процессе на момент фиксации (syntax, Worker tests, GOLD deterministic tests и Chromium smoke прошли; WebKit и GOLD browser smoke ещё не завершены). Отдельный external GET smoke #53211905147 упал на известном 503 `forecast_history_unavailable`. Capture #53207653597 ещё in_progress, без артефактов. Подробности в `2027-01-02-chat-52-positioning-and-orderflow-indicator-research.md`.

- Chat №52 validation update: Mini App clean integration run #53212181974 SUCCESS on exact head `c8d4dda2829d4bb940ba149132697142a8dfb652`; all syntax, deterministic tests, Chromium/WebKit smoke, GOLD SCALPER browser smoke and non-production static artifact checks passed. PR #355 remains Draft/unmerged/not mergeable pending base reconciliation. External GET-only Collector smoke #53211905147 separately failed with HTTP 503 `forecast_history_unavailable`; authorized microstructure capture #53207653597 still in_progress with no artifacts.

- Chat №52 additional implementation: discovered existing public `/api/v1/trades` route for supported crypto only (GOLD excluded); added rolling last-100-trade CVD, BUY-taker share, sample count and freshness to Mini App for SOL/SUI/ETH. GOLD CVD remains disabled until its route/quantity semantics are verified. First browser CI caught 320px horizontal overflow from a status badge; CSS wrapping/shortened label fixed. Exact head `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`; CI #53213324845 in progress at last check (syntax and deterministic tests passed, Chromium smoke running). Detailed report has route semantics and fix. Authorized capture #53207653597 still in progress/no artifacts.

- Chat №52 final CVD validation: exact Mini App head `4e8b0479303598c258a84d5fb7ecff7c5f405cb8`; Mini App clean integration #53213324845 SUCCESS (all syntax, deterministic tests, Chromium/WebKit, GOLD SCALPER browser and static artifact checks), GOLD Collector integration #53213324877 SUCCESS. External GET-only smoke #53213324848 FAILED on existing `GET /api/forecasts` HTTP 503 `forecast_history_unavailable`. First CVD-enabled browser run caught 320px horizontal overflow; fixed and final exact-head run passed. PR #355 body updated; remains Draft/unmerged/not mergeable pending base reconciliation. Authorized capture #53207653597 still in progress/no artifacts.
