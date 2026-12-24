- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — GOLD quantity-unit correction: raw BingX `size` separated as `exchange_size`, accounting multiplier normalized to 1.0; migration 0006 and exact-head Collector/API/Prototype/Cloudflare Preview checks all passed at `cb784a2d...`; remote D1 still untouched and D1 Read remains the next gate.
- `chat_history/2026-12-24-gold-scalper-cloudflare-settings-ci.md` — Preview command confirmed as `npx wrangler preview`; exact PR #337 head `b1ff7940...` all three Actions green; Preview Builds toggle remains unconfirmed and no Preview deployment authorized.
- `chat_history/2026-12-24-gold-scalper-cloudflare-settings-ci.md` — user-confirmed Cloudflare Build settings (Production branch, Build/Deploy commands, Root directory), exact-head PR #337 three-workflow SUCCESS matrix, and unresolved Preview-command discrepancy / no-deployment authorization.
`chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — refined Cloudflare Preview diagnosis from user-supplied log, exact branch config comparison, Preview isolation/security constraints, and exact-head CI results.
- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact HEAD GitHub Actions green matrix contrasted with Cloudflare preview build failure and the required diagnostic gate.
- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact latest PR #337 HEAD CI matrix (all three green), bounded Mark Price M1 static review, and explicit non-deployment/replay limitations.
# GOLD SCALPER project history

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — live D1 error breakdown, backward-compatible collector writes, exact-head Collector CI and BingX rate-limit follow-up.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — follow-up mocked scheduled-handler test against legacy 0001+0002 D1 schema; exact-head Actions still required for this latest test commit.

## Active implementation plan
- `planned_tasks/gold-scalper-autonomous-plan.md` — product invariants, server engine rules, historical replay backlog, CI state and deployment gates.

## Session history
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 migration preflight, durable BingX rate-limit guard, immutable holdout reports and full 22-bar M1/M5 warm-up export correction.
- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — collector data integrity, D1 paper ledger, shadow engine, read-only API, Mini App panel, timestamped contract metadata, conservative SL-first replay, stale-data execution guards, CI evidence and deployment guardrails.
- `chat_history/2026-12-23-gold-scalper-bingx-backoff.md` — official BingX 100410 cooldown research, bounded retry implementation, regression coverage and exact-head CI checkpoint.
- `chat_history/2026-12-23-gold-scalper-replay-quote-guards.md` — replay quote-integrity finding, invalid snapshot rejection, chronological development/holdout runner, CLI JSON export tests and exact-head collector CI evidence.
- `chat_history/2026-12-23-gold-scalper-holdout-warmup.md` — continuous/fresh candle warm-up, contract-metadata and OHLC/timeframe shape validation for chronological holdout reports, with regression tests and CI checkpoints.
- `chat_history/2026-12-23-gold-scalper-replay-boundary.md` — strict epoch-millisecond holdout split validation, regression tests and exact-head CI checkpoint.
- `chat_history/2026-12-23-gold-scalper-candle-availability.md` — prevents late-persisted candles, future quote observations and future contract metadata from leaking into replay/live decisions; also enforces persistence-time availability in holdout warm-up; includes regression coverage and CI checkpoints; the holdout CLI now hashes the input dataset and exact runner/report-builder/replay implementation files.
- `chat_history/2026-12-23-gold-scalper-holdout-accounting.md` — documents independent development/holdout replay balance resets, adds explicit report accounting metadata and regression coverage.
- `chat_history/2026-12-23-gold-scalper-replay-censoring.md` — also records duplicate normalized input-key rejection, replay report invariance under reversed input row ordering, and the exact-head CI correction.
- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — rejects malformed or symbol-less normalized export rows, preserves valid non-target symbols, and records exact-head CI evidence.
- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records the parallel implementation/API mismatch, read-only preview integration, bidirectional M1/M5 coverage, and persistence-time-aware candle availability.

## Latest checkpoint
- chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md — D1 schema mismatch, migration scope 0003–0005, default-off engine gate, Actions evidence and safe rollout blockers.
- planned_tasks/gold-scalper-d1-rollout-safety.md — verified remote schema state, migration scope, deployment gates and next safe validation task.

## Latest checkpoint
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 schema mismatch, migration preflight, durable BingX 100410 cooldown and deployment gates.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — D1 migration preflight and persistent rate-limit handling task.

## Latest checkpoint
- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — D1 migration preflight, durable BingX rate-limit guard and immutable historical holdout artifacts.

## Scope
All GOLD SCALPER work stays isolated on `feature/gold-scalper-module`, dedicated Worker/D1 and `miniapp/gold/**`. Do not modify the production bot, `main.py`, FadeHost runtime, production DB, Strategy A/B, live risk, private BingX account APIs or real trading.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records the read-only GOLD SCALPER Pages deployment, exact build/CI evidence, and remaining D1/ledger limitations.
- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — also records strict JSON numeric-type validation for normalized candle/quote/contract fields, optional maker-fee checks, regression tests and exact-head Collector CI.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — records successful static-only Pages publication (Actions run 51428776735), exact URLs/artifact/commit, no Worker/D1 deployment, and observation-only UI limitations.

- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — follow-up: per-run reconciliation of collection_runs to quote and contract-history rows, stale/missing metadata fixtures, run interval/gap validation, and exact-head CI pending status.

- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — includes holdout v3 source-run/metadata reconciliation, 90-second quote continuity, persistence-time coverage, and exact Collector CI evidence.
- `chat_history/2026-12-23-gold-scalper-preview-integration.md` — adds the protected, paginated, read-only D1 history export endpoint, local migration 0004/index checks, exact-head CI status, and the remaining CLI/D1 approval gates.

- `chat_history/2026-12-23-gold-scalper-input-symbol-validation.md` — extended with same-snapshot D1 source counts, collection-run/quote/contract metadata reconciliation, 50-second non-overlap guard, 90-second quote-gap gate, and token-gated paginated history export; exact-head CI still running at the recorded point.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 continuation: decision-time export/replay, exact D1 schema mismatch, migration 0003/0005 coupling, CI assertion correction, exact-head Actions and next steps.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 follow-up: paginated history export downloader, cursor/source-count reconciliation, SQL/replay fixture corrections, exact-head Collector and preview CI evidence, remaining D1/Worker gates.


- `chat_history/2026-12-23-gold-scalper-autonomous-development.md` — 2026-12-24 safety hardening: confirmed scheduled engine activation coupling and added exact-string opt-in gate, tests, CI checks and docs.


- GOLD SCALPER 2026-12-24: Worker paper engine now has an exact-string opt-in and a checked-in Wrangler default of `false`; see the 2026-12-24 safety-hardening section in `chat_history/2026-12-23-gold-scalper-autonomous-development.md`.


- `chat_history/2026-12-24-gold-scalper-d1-rollout-safety.md` — final exact-head confirmation: Collector Validation, Mini App Validation and read-only Preview artifact all SUCCESS; Worker Deployment SKIPPED; full 22-bar M1/M5 warm-up export validated; actual D1 export/replay still blocked by old remote schema and unconfigured export token.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — current verified Actions, remaining data-evidence task and strict remote migration/deployment gates.

- `miniapp/gold-collector/READ_ONLY_EXPORT.md` — SELECT-only SQL procedure for exporting the currently approved remote D1 schema; now included on the feature branch for the next real-data diagnostics step.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — backward-compatible collector writes for remote D1 0001+0002 schema, user-observed error classification and Collector Validation SUCCESS.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — added mocked scheduled collection integration test against the old D1 schema; awaiting exact-head Collector Actions.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — final exact-head Collector Validation SUCCESS for legacy D1 scheduled collection test; BingX 100410 docs clarified; Mini App Validation still running at last checkpoint.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — final exact-head Collector and Mini App Validation SUCCESS; legacy D1 scheduled integration test passes; real D1 export/replay and rollout remain outstanding.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — 2026-12-24 BingX request-path inspection: five sequential public requests per scheduled collection; two klines calls share endpoint path; source has in-isolate and persisted five-minute 100410 cooldowns. No deployment/Cron changes. Actual D1 export remains the next evidence blocker.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — added verified request-path findings and the no-speculative-Cron-change gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — separate M1 historical backfill candidate tool, bounded/no-retry public fetch design, fail-closed validation and no-D1-write boundary.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — isolated M1 backfill implementation and exact-head CI / fetch / import approval gates.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — PR #337 first CI failure was a stale fixed-time test fixture; corrected to current UTC time. BingX v3 M1 API request limit/response schema checked against official API reference; live GOLD request remains unverified.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — PR #337: corrected time-dependent test fixture passed Collector CI; latest code/test head also passed Collector Validation and read-only Worker validation. Browser validation status was pending at note time. PR remains Draft; no live fetch or deployment.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — PR #337 browser/API/Collector validation, Cloudflare preview build failure (not deployed), CLI unknown-flag hardening and multi-page rate-spacing regression test; exact-head Actions pending.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact code/test head `1c50c719...`: Collector and read-only API validations SUCCESS; browser validation still pending.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — PR #337 final head `209efcad...`: all three GitHub Actions green; live proxy smoke skipped; Cloudflare Worker preview failed/not deployed; PR remains Draft.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — backfill now rejects null/blank OHLCV fields; exact code/test head `3f27e05e...` awaits CI.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — null/blank OHLCV validation added; Collector and read-only API CI SUCCESS; browser validation pending.

- **2026-12-24:** PR #337 24-hour M1 backfill check approved for 2026-12-23 09:16Z–2026-12-24 09:16Z (exclusive), 1,440 expected slots. Browser/collector/API CI passed; live proxy smoke was skipped. Direct BingX access from the execution container failed DNS resolution, so no candles were fetched. Details: [legacy D1 compatibility and M1 backfill notes](2026-12-24-gold-scalper-legacy-d1-compatibility.md).

- **2026-12-24 live result:** the approved 24-hour BingX M1 fetch succeeded in GitHub Actions run [51554103573](https://github.com/danil0555/gold-bot/actions/runs/51554103573): 1,440/1,440 bars, zero missing minutes, five requests, no database writes. Immutable artifact [gold-m1-24h-20261224](https://github.com/danil0555/gold-bot/actions/runs/51554103573/artifacts/17753843921). This proves only that this bounded interval was returned, not broader history completeness or strategy profitability.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — live 7-day M1 fetch 10,080/10,080 with zero gaps; records the missing-artifact workflow bug and corrected rerun gate.

- chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md — follow-up: corrected 7-day artifact workflow with independent integrity/hash checks; no corrected run/artifact yet; separate mobile WebKit CORS fixture failure recorded.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — corrected 7-day M1 run SUCCESS, immutable artifact/hash, full offline OHLCV audit, weekend flat-body anomaly, exact-head CI and remaining replay/session gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — deeper flat-body anomaly audit, BingX mark-price endpoint documentation, and explicit replay-readiness/data-quality gates; see matching follow-up in `planned_tasks/gold-scalper-d1-rollout-safety.md`.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — approved isolated BingX historical Mark Price M1 comparison workflow, exact seven-day range, safety/validation rules and pending Actions/artifact verification.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — completed Mark Price M1 archive, exact hashes, 10,080-row timestamp join with Last Price, flat/zero-range and zero-volume findings, 45-minute divergence example, and replay interpretation.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — erratum clarifying signed median versus median absolute Mark-vs-Last close divergence; correct absolute median is 0.01 price units / 0.000272922%.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — offline Last Price vs Mark Price diagnostics module, per-minute anomaly flags, unit tests/Collector CI integration and remaining executable replay evidence gates (exact-head CI pending).


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — Last/Mark diagnostics hardened to reset repeated-close runs across missing Mark minutes, validate raw volume, and add a gap-boundary regression (exact-head CI pending).


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — correction of diagnostics implementation and CI coverage audit; new exact-head tests now explicitly wired, result pending.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — final Last/Mark offline diagnostics implementation audit, CI corrections and verified success run `51561660137` on PR head `dcadb672afd758ed07913bc62e28593faa8b582f`.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — chronological holdout report v6 with explicit execution-readiness status and financial replay blockers; Collector regression tests passed on `e22a379c8034bd06af35bfd21bedbd1ae9ca7e89`. Repeat Mark Price acquisition separated from routine PR updates.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — financial replay gates: separate Mark Price, executable Bid/Ask/trades, funding, timestamped margin/maintenance/liquidation rules and atomic liquidation accounting.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — v6 replay readiness hardening with BingX's dual-price liquidation rule, tiered GOLD maintenance-margin formula and unresolved historical trading-hours/suspension evidence; includes repeat Mark Price artifact/hash and exact-head Collector/API checks.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — require Mark + Last liquidation trigger, historical tier/fee/funding inputs and timestamped contract session/suspension evidence before financially faithful replay.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — isolated settled-funding and trading-schedule evidence collector, tests, manual workflow, limitations and CI checkpoint.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — next requirement: capture funding for the backfill period and separately capture the current rolling schedule, preserving that it is not historical session/suspension evidence.

- chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md — live settled funding capture verified: 42 four-hour events for the 7-day M1 sample; current rolling trading schedule captured but explicitly not historical suspension evidence; run 51566661575 and artifact/hash recorded.
- planned_tasks/gold-scalper-d1-rollout-safety.md — next replay gate: verify funding payer/payee semantics and implement direction-aware cashflows; historical session/suspension evidence remains unresolved.
- Funding replay caution: BingX states long/short funding rates can differ for non-crypto markets; generic positive/negative crypto payer rules are not safe for NCCOGOLD2USD-USDT without contract-specific semantics.

- Current funding/contract metadata capture v2 added: historical settled funding + current contract specs + current premiumIndex interval/rate bounds. Direction-specific historical funding remains blocked for nonCryptoCommodity.

- Funding metadata v2 validation: Collector Validation 51567533065 SUCCESS on exact code/docs head; Mini App prototype 51567533063 and read-only API 51567533157 pending at last poll. New v2 live capture not yet run.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — live funding metadata v2 artifact 51567820166, actual contract/funding/schedule fields, stale premiumIndex timestamp finding, and new evidence freshness annotations/tests.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — funding snapshot quality gate: 60-second premiumIndex source-age threshold; schedule capture-time vs configuration-update timestamp distinction; contract constraints remain evidence-only.
- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — v2 funding evidence artifact 51567820166; premiumIndex stale timestamp finding; new snapshot-quality gate, tests, and exact-head CI correction/status.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — isolated replay funding-event annotations: strict event validation, open-position interval matching, boundary ambiguity, cashflow remains blocked; Collector Validation 51569418662 SUCCESS.
- Funding replay follow-up: connect events to normalized holdout export/CLI with provenance/range reconciliation; do not calculate direction-specific cashflows until GOLD-specific settlement semantics are authoritative.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — funding-aware chronological holdout v7: optional full v2 evidence bundle, split-aligned replay annotations, strict provenance/range checks, cashflow still blocked.
- Latest exact-code validation before v7 report-version-only change: Collector Validation 51570055183 SUCCESS; revalidate after final version bump.


- Funding-aware holdout v7 exact-head Collector Validation: 51570200200 SUCCESS on `e2932ce1b1a69795aad271aef93e4fd64796b77b`; browser prototype run 51570200226 pending at last poll.


- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — Mark Price M1 evidence integrated into chronological holdout v8 as a separate reference series; position overlap and TP/SL reference-touch diagnostics; no fills, PnL or liquidation inferred.
- Next gate: exact-head Collector Validation and browser validation for v8; liquidation remains blocked pending timestamped historical margin tiers, maintenance amounts, fees and authoritative dual-price rules.


- Mark Price holdout v8 Collector Validation [51570791191](https://github.com/danil0555/gold-bot/actions/runs/51570791191) SUCCESS on `6b71d3bb53f672d096c706a25ac21a841a5139a3`; browser prototype [51570791184](https://github.com/danil0555/gold-bot/actions/runs/51570791184) pending at last poll.


- Mark Price holdout v8 exact-code checks: Collector Validation 51570791191 SUCCESS; Mini App prototype 51570797381 SUCCESS (Chromium + mobile WebKit; live deployed proxy smoke skipped); read-only API 51570797366 SUCCESS, all on code SHA `6b71d3bb53f672d096c706a25ac21a841a5139a3`.
- Margin research: GOLD maintenance-margin notice effective 2026-01-18 provides formula but not numeric tier rows; official API exposes `/openApi/swap/v1/maintMarginRatio` under general HMAC auth and no historical archive. Historical tier snapshots remain required; no account credentials accessed.


- Final Mark Price holdout v8 Collector Validation 51571094424 SUCCESS on exact code SHA `a695173dc81785a686ddf864d024b312467172a4`; latest Mini App prototype 51571095509 pending at last poll (earlier shell browser validation 51570797381 SUCCESS).


- Follow-up research found a second GOLD maintenance-margin change effective 2026-05-19; existing positions are grandfathered and retain their prior rate. The maintenance-tier endpoint is HMAC-authenticated and does not document tier fields or historical versions. Numeric tier evidence still missing; liquidation remains blocked.


- README now specifies the required effective-dated GOLD maintenance-margin evidence and the no-hardcoding liquidation gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — bounded official-source scope check: distinguish general TradFi temporary risk controls, PAXG/XAUT Standard Futures funding notices and other XAU pairs from exact `NCCOGOLD2USD-USDT`; no later exact-contract MMR table verified; liquidation remains blocked.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — added evidence gates for exact-contract mapping, effective-dated tier tables and temporary session/initial-margin controls.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — official Commodity Perpetual rule discovered: MMR ×1.025 for five minutes before close, affects existing positions; funding may continue while trading is unavailable; GOLD TP cap removed 2026-01-16. Requires exact product/API contract mapping and historical sessions.
- `planned_tasks/gold-scalper-d1-rollout-safety.md` — added session-close MMR uplift and funding-during-closure gates; liquidation remains blocked.

- `chat_history/2026-12-24-gold-scalper-contract-identity.md` — official alias chain from NCCOGOLD2USDUSDT to renamed GOLD(XAU), Commodity Perpetual session-close MMR uplift and funding-semantics conflict; direct contract-ID join and numerical tier tables remain open.


### GOLD(XAU) 24/7 schedule qualification — 2026-12-24 follow-up

The updated BingX TradFi FAQ (displayed as updated 2026-08-03; article note says updated 2026-04-01) explicitly lists GOLD (XAU) among instruments enabled for 24/7 trading, while warning that temporary suspensions can still occur due to unstable market data sources or holidays. It directs users to Info → Trading hours for the latest schedule. This is stronger and more product-specific than generic commodity-futures descriptions of weekly market hours. Do not assign a routine weekly closure to GOLD(XAU) by analogy with other commodities; model it as 24/7 with possible exceptional, time-bounded suspensions unless a historical schedule proves otherwise.

The same FAQ describes TradFi funding as settled every 4–8 hours and gives the usual positive-long-pays / negative-short-pays convention. However, the separate Fee Schedule non-crypto section says long/short funding values may differ for commodities. Preserve this source conflict: the generic FAQ does not by itself establish the actual historical LONG/SHORT cashflow for this exact contract. Use observed settled event timestamps; do not hardcode a cadence or infer amounts/direction until GOLD-specific terms or realized settlement records resolve the discrepancy.

The FAQ also describes time-dependent restrictions near weekly market boundaries and event-driven leverage reductions for new positions. Because GOLD(XAU) is listed as 24/7, do not assume those weekly close windows occur for this product. They may matter only during an actual exceptional suspension/market-close event if BingX applies the commodity rule there; historical trigger timestamps and contract-specific applicability are not yet available. The five-minute pre-close ×1.025 MMR rule remains a conditional rule, not a continuously active uplift.

Source: https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs


### Maintenance-margin archive endpoint follow-up — 2026-12-24

Rechecked both official maintenance-margin announcements and followed their “previous values” links. The Jan 13 announcement explicitly names `NCCOGOLD2USDUSDT`; the May 19 announcement names `GOLD(XAU)`. Both state that existing positions retain their prior MMR schedule and only new positions in a symbol with no current open position take the updated schedule. Both describe the USDⓢ-M formula `notional × MMR − maintenance amount` and say the numeric maintenance amount is published on the maintenance-margin rules page.

The “previous values” links on both announcements currently resolve/redirect to the generic old-maintenance-margin page for `BTC-USDT`, not a GOLD-specific page. The fetched page text contains no GOLD tier table. This is now a reproducible official-link failure, not merely a failed search. Do not copy BTC tier values or use the generic CFD XAUUSD margin example as a substitute: that is a different product (CFD, not NCCOGOLD2USD-USDT Perpetual).

The 2026-08-03 updated TradFi FAQ explicitly lists GOLD(XAU) as 24/7, while warning that temporary suspensions may still occur. It says TradFi funding is settled every 4–8 hours and gives the generic positive-long-pays/negative-short-pays convention. Preserve the previously documented conflict with the separate Fee Schedule non-crypto clause that long/short funding values may differ for commodities. Therefore: use observed event timestamps; do not hardcode a 4h schedule or calculate directional funding cashflows from a single scalar rate until the exact contract settlement semantics are resolved.

The FAQ also describes generic pre-close restrictions for instruments with weekly sessions, but GOLD(XAU) is explicitly 24/7. Do not schedule routine weekly close windows for GOLD. Exceptional suspension/closure periods may still occur; only apply close-window MMR uplift or trading restrictions when an actual timestamped GOLD suspension/session boundary is evidenced. The separate 2026-09-30 TradFi risk-control notice gives temporary leverage limits for new positions (including GOLD XAU) in affected periods, but it does not provide historical event timestamps or the MMR tier table. It must not be used as a permanent leverage setting.

Additional negative finding: official generic CFD XAUUSD margin examples/tier values are explicitly CFD product data, denominated in USDx and with a different execution/margin model. They are not applicable to this USDⓢ-M Perpetual contract and must not enter replay.

Remaining hard blockers: (1) numeric GOLD effective-dated MMR tiers and maintenance amounts; (2) direct contract/page identity evidence for contract_id 101773; (3) timestamped exceptional suspension history and dynamic leverage events; (4) contract-specific long/short funding settlement semantics. Authenticated `maintMarginRatio` remains intentionally uncalled and no API credentials were accessed. Liquidation remains NOT_SIMULATED.

Official sources checked:
- https://bingxservice.zendesk.com/hc/nl/articles/14867854118543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-NCCOGOLD2USDUSDT-in-Perpetual-Futures-2026-01-13
- https://bingxservice.zendesk.com/hc/nl/articles/16169874822543-BingX-to-Update-the-Maintenance-Margin-Rate-Rules-for-GOLD-XAU-in-Perpetual-Futures-2026-05-19
- https://bingxservice.zendesk.com/hc/en-001/articles/15673825908239-BingX-TradFi-FAQs
- https://bingxservice.zendesk.com/hc/en-001/articles/15482597835919-Explanation-of-TradFi-Trading-Risk-Control-Rules-on-BingX
- https://bingxservice.zendesk.com/hc/en-001/articles/17088838065807-CFD-Margin-Calculation


- `chat_history/2026-12-24-gold-scalper-contract-identity.md` — additional official risk-control audit: Sep 30 TradFi notice has conflicting GOLD(XAU) temporary leverage values (200x vs 50x), applies to new positions only, and provides no historical activation times; current GOLD trading page confirms dual Last+Mark liquidation trigger; numerical MMR tiers remain unavailable. Related README and rollout safety plan updated.


- `chat_history/2026-12-24-gold-scalper-contract-identity.md` — correction to risk-control interpretation: 200x pre-close and 50x macro-event limits are separate triggers, both new-position-only; `XAUT(GOLD)USDT` notice is not joined to GOLD(XAU) contract_id 101773; GOLD(XAU) 24/7 notice retains exceptional suspension caveat.


- `chat_history/2026-12-24-gold-scalper-contract-identity.md` — multilingual/public-source MMR search checkpoint: no numerical GOLD tiers or maintenance amounts found; generic 500x TradFi FAQ maximum and third-party DeFiLlama snapshot rejected as contract-specific MMR evidence.


- chat_history/2026-12-24-gold-scalper-contract-identity.md — public unauthenticated GOLD(XAU)-USDT trading-page inspection: dual Last+Mark liquidation rule reconfirmed; visible/indexed margin and price fields are placeholders, no numeric MMR tiers or maintenance amounts exposed. Liquidation remains NOT_SIMULATED.


- chat_history/2026-12-24-gold-scalper-contract-identity.md — official MMR table access boundary: BingX says detailed leverage/margin tables require login; public page has no static tier rows; GOLD “previous values” link redirects to BTC-USDT, so no public GOLD historical tier table is exposed.

- `planned_tasks/gold-scalper-historical-trades-research.md` — public BingX historical-trades endpoint, unknown pagination/lookback semantics, and fail-closed validation plan.
- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — 2026-12-24 public historical-trades endpoint research gate; no GOLD probe or collector yet.

- `planned_tasks/gold-scalper-historical-trades-research.md` — manual-only one-request public probe implemented; unknown pagination/lookback semantics remain a blocker.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — records user-authorized main-only manual Historical Trades workflow, exact-head CI failure diagnosis, feature-only validator correction and remaining manual public probe gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — records exact-head green CI for Historical Trades probe, active main-branch manual workflow, and remaining user-dispatch/artifact gate.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — adds strict string-only trade-ID validation, regression test, and pending exact-head CI/manual probe gates.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact-head PR #337 CI all green on `a26732c5...`; proxy smoke skipped; adjacent funding/schedule workflow failed with likely heredoc indentation defect (root cause unconfirmed); Historical Trades manual probe still awaits dispatch.
- `planned_tasks/gold-scalper-historical-trades-research.md` — updated exact-head CI, untriggered manual probe, and failed adjacent funding-workflow checkpoint.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — records feature-only repair of funding evidence workflow Python heredoc indentation, producer-field cross-check, exact commit `8893194330ad2f0d7f097800b3c3e399f202fa17`, and pending CI verification.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records funding workflow repair as committed but not CI-verified; no new evidence artifact.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — records official BingX Historical Trades string field types and feature-only decimal-string precision hardening with regression tests; CI pending.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records strict decimal-string validation and pending exact-head CI/live probe gates.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — records correction of the decimal-string regex escaping and exact source commit `228f5bb7f845dc753eeac4d281aa46dd51d00827`; full Node CI remains pending.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — decimal validator follow-up: removed `Number()` coercion to preserve extreme decimal precision; added tiny/huge/zero regressions. Commits `19b1e0eb...` and `1542945c...`; exact-head CI pending.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records lexical positivity validation and outstanding exact-head CI/manual probe gates.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact-head CI caught and fixed stale `NaN` assertion; collector validation push/PR and read-only API PR green on `c2132362...`; prototype runs pending; Cloudflare Worker build check failure remains separate and unresolved.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records corrected test and exact-head CI status; live probe and Cloudflare build investigation remain outstanding.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — current HEAD CI: collector + read-only API green; prototype still running; Cloudflare build failure metadata lacks public diagnostics; wrangler config inspected but no deployment inferred.
- `planned_tasks/gold-scalper-historical-trades-research.md` — CI and Cloudflare investigation checkpoint; manual Historical Trades probe still pending.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — all three validation workflows green on code HEAD `f6e0cb48...`; docs HEAD `58dedb31...` has API green, collector queued, prototype running at last poll; Worker deployment/D1/Cron safety boundaries re-confirmed.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records prior fully green CI matrix and latest HEAD recheck; manual probe and Cloudflare diagnostic still pending.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — exact PR HEAD `ee6c626d...` now has all three Actions workflows SUCCESS; Cloudflare build failure remains opaque; no deployment or data mutation.
- `planned_tasks/gold-scalper-historical-trades-research.md` — records exact-head CI success and outstanding manual probe / Cloudflare dashboard diagnosis.

- `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md` — current HEAD API + collector green, prototype running; deployment workflow gates verified; Cloudflare build root cause unavailable without dashboard logs.
- `planned_tasks/gold-scalper-historical-trades-research.md` — deployment-gate and latest CI checkpoint; manual probe still pending.

- `chat_history/2026-12-24-gold-scalper-cloudflare-settings-ci.md` — user-authorized empty isolated `[previews]` config added to feature branch at `a0ac2309...`; all three exact-head GitHub validation workflows SUCCESS; Cloudflare Preview deployment itself remains unverified, PR #337 still Draft/open/unmerged.

- `chat_history/2026-12-24-gold-scalper-cloudflare-settings-ci.md` — Cloudflare Deployments overview confirms active Production version `2a5609d9` on `feature/gold-scalper-module`; no Preview entry for PR #337 shown; exact PR-head GitHub Actions all SUCCESS on `cc1cb21f...`; Preview remains unverified and Production untouched.

- `chat_history/2026-12-24-gold-scalper-cloudflare-settings-ci.md` — user confirmed ten Cloudflare build-history entries are Wrangler manually deployed Production versions (100%); no PR #337 Preview entry shown. Official docs clarify Previews are separate; next check is the Worker environment breadcrumb/Preview selector.

- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — added read-only GitHub Actions diagnostic using existing Cloudflare secrets to inspect Worker build configuration and registered Preview branches; commit `4f5a3f55...`; no workflow run observed yet, no Cloudflare settings/deployments changed.

- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — follow-up explains why the feature-branch diagnostic did not run (GitHub integration commits suppress Actions triggers); adding it to default branch requires separate permission. No Cloudflare API response or Preview status established.

- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — read-only Cloudflare diagnostic workflow copied to `main` with user approval; main commit `b97e922c0d79a2f1b2a8a6ce7bf497b9b3d3097a`; workflow registered but not dispatched because connector has no Actions dispatch operation. Manual run link recorded in report.

- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — records the full Cloudflare custom-token UI checkpoint and assistant instruction failures. Token summary showed Builds Configuration Edit + Workers Scripts Read + unnecessary Workers Metadata Read, scoped to All accounts; user said they were pressing Create Token, but creation success is not yet confirmed. Next: confirm creation, replace GitHub Actions secret without exposing it in chat, rerun read-only diagnostic, and preserve the no-migration/no-deploy boundary. Report commit: `6d14cf53cd6a35f175cda7d12edf31c4e676e59c`.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — 2026-12-24: user-owned Cloudflare token saved to GitHub secret; rerun of diagnostic SUCCESS (run `51619724216`, job `159566847552`). Builds API confirms Preview builds enabled, legacy migration not required, and `feature/gold-scalper-m1-backfill` registered with auto-build=true. Actual latest Preview build result/URL remains to be checked read-only; no deployment or data mutation.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — diagnostic expanded on main at `af5cfdb8bd47ebd9c787af9f3130aad12e57ea38` to read target Preview build history and Preview URLs (GET-only); one manual Actions dispatch is needed to execute the added checks.

- Cloudflare Preview diagnostic follow-up: main workflow shell escaping corrected and read back at `05bec6b4bd956b93277bed2dec4183e9984307d0`; enhanced GET-only build-history check awaits manual dispatch.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — enhanced Cloudflare Preview diagnostic run `51624542550` SUCCESS. Target Preview registered; latest snapshot showed build `queued` for PR head `b2d6015b...`, no Preview URL; older target-branch builds show fail/skipped. Follow-up workflow now fetches logs for newest failed build via GET; latest main commit `290dc935acbc7c1a23e7c5d9fd24b242c80668c0`; awaiting one manual dispatch to validate and retrieve failure reason.


- Cloudflare Preview failure root cause is now visible in read-only logs: Wrangler reports missing `previews` block, although `miniapp/gold-collector/wrangler.toml` at failed commit `dfb8db4e...` demonstrably contains `[previews]`. Likely build working-directory/config discovery mismatch; not yet proven. Diagnostic main commit `ae55df54382731d08ce7e380ec85d27caefcb159` now prints configured and per-build root-directory/command metadata; requires one manual dispatch before any correction.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — Cloudflare Preview root cause confirmed by GET-only API run [51626102004](https://github.com/danil0555/gold-bot/actions/runs/51626102004): configured Preview root directory is `/`, while Wrangler config is under `miniapp/gold-collector`; latest failed logs show config discovery error. Proposed Preview-only root directory correction is `miniapp/gold-collector`, but no Cloudflare mutation/build/deploy was performed; explicit approval required.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — GET-only run [51626102004](https://github.com/danil0555/gold-bot/actions/runs/51626102004) confirms Preview root directory `/` vs Wrangler config at `miniapp/gold-collector`. Added guarded single-Preview PATCH/read-back workflow on main, commit `13ce6352958d7f377c5e25b403b70c69a83e3343`, blob `5ecb4dbcd84e948639e56f76b45fa98490ffccdf`. User authorized the change; manual workflow dispatch still required. No Cloudflare mutation has yet run; no Production/base-config/other Preview/deployment changes.


- Latest Cloudflare Preview status (2026-12-24): run [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210) SUCCESS applied and GET-verified only the target Preview root directory as `miniapp/gold-collector`; deploy command unchanged. This supersedes prior “not yet applied” notes. Next: trigger one Preview-specific build for `feature/gold-scalper-m1-backfill` and inspect URL/logs; no Production build or promotion.


- `chat_history/2026-12-24-gold-scalper-cloudflare-api-diagnostic.md` — Preview-only root directory PATCH is now applied and GET-verified by Actions run [51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210): branch `feature/gold-scalper-m1-backfill`, root `miniapp/gold-collector`, deploy command unchanged. Isolated Preview build workflow added on main, commit `52fb92c118d85487579947a930c28e41cb0a3bd6`, blob `1ee72d01e2c934d83f48d01802f2e4be7a6c401b`; it verifies settings, starts only the target Preview build and polls details/logs. Manual dispatch still required; no build has yet been triggered. No Production/D1/Cron/paper-engine changes.


- Cloudflare Preview root correction [run 51626953210](https://github.com/danil0555/gold-bot/actions/runs/51626953210) SUCCESS: exact Preview branch now GET-verifies `miniapp/gold-collector`; deploy command unchanged; Production/base Preview config/other Previews untouched. Isolated Preview build run [51627327827](https://github.com/danil0555/gold-bot/actions/runs/51627327827) is in progress; wait for its result before any retry. Workflow commit `52fb92c118d85487579947a930c28e41cb0a3bd6`.


- **Cloudflare Preview live**: successful build `46a06409-b81c-43bf-8ca2-0bf6eeaab140` and subsequent `a02b9747-c02e-4a17-818f-9fa8a8b05b97`; stable URL https://feature-gold-scalper-m1-backfill-gold-scalper-shadow-collector.bespalovdanil21.workers.dev. GET-only probe [51628658097](https://github.com/danil0555/gold-bot/actions/runs/51628658097): `/health` HTTP 200; read-only paper snapshot HTTP 503 because Preview intentionally has no D1 binding. Feature commit `d99ef0b4dafbad7321acff13ecd053ddcde8f75d` adds `[previews.vars]` and keeps paper engine false; Cloudflare build `a9a65840-ba22-4935-8d13-9feb42c3a9b8` was queued, awaiting completion. Do not bind Production D1.
- Preview build automation corrected: commit `aaaff5e3b4e183a25f2face6f8ce0cd60b30a2b1` polls exact build UUID and outcome, has bounded API calls/timeouts, manual-only trigger. GET-only status workflow verified stable Preview URL and runtime endpoints. PR #337 remains Draft/open/unmerged.


- **Final Preview verification (2026-12-24)**: builds `a9a65840-ba22-4935-8d13-9feb42c3a9b8` and `7f85478d-9f6c-4dec-9ba4-a2ca72b3ec50` SUCCESS. Stable Preview URL https://feature-gold-scalper-m1-backfill-gold-scalper-shadow-collector.bespalovdanil21.workers.dev; latest unique deployment https://06e3ea3d-gold-scalper-shadow-collector.bespalovdanil21.workers.dev. GET-only run [51629270932](https://github.com/danil0555/gold-bot/actions/runs/51629270932): `/health` 200; paper snapshot 503 due intentionally absent D1. Config commit `d99ef0b4...` adds Preview var `GOLD_PAPER_ENGINE_ENABLED=false`; do not bind Production DB.
- Mini App browser-smoke CORS fixture fixed at commit `419ccc7fb51190b35dcd04fe764fa54a69f4a8b3`; validation [51629042981](https://github.com/danil0555/gold-bot/actions/runs/51629042981) SUCCESS in Chromium and mobile WebKit. GOLD collector validation [51629042992](https://github.com/danil0555/gold-bot/actions/runs/51629042992) and Mini App read-only API validation [51629043310](https://github.com/danil0555/gold-bot/actions/runs/51629043310) SUCCESS. PR #337 remains Draft/open/unmerged.


- `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md` — live public Historical Trades probe: 1,000 returned despite limit 20, contiguous unique IDs, mixed response order, artifact/hash, exact-head CI and next cursor-semantics gate.

- `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md` — follow-up cursor tests show `fromId` is not a usable pagination cursor in live GOLD responses; all snapshots return latest-looking 1,000 rows, including a far-future cursor control. Exact-head CI 3/3 SUCCESS; no database/deployment changes.

- `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md` — REST `fromId` rejected as pagination method; public GOLD WebSocket verified; isolated 5-minute microstructure capture: 1,663 trades, 567 depth samples; 2.5h GOLD+BTC capture run 51633817290 in progress.

- `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md` — public GOLD WebSocket verified; isolated 5-minute microstructure sample (1,663 trades/567 depth snapshots); 28-day LAST/MARK M1 backfill SUCCESS with 40,320 contiguous bars per series and zero missing. MARK quality limitations and artifact SHA-256 documented; 2.5h GOLD+BTC independent-day capture 51633817290 still in progress.

- Contract metadata probe [51634549358](https://github.com/danil0555/gold-bot/actions/runs/51634549358) SUCCESS: GOLD size 0.0001, quantity precision 4, min 0.0006 asset units / 2 USDT, maker 2 bps / taker 5 bps base; artifact/hash and caveats documented in the historical-trades research report.

- GOLD quantity-unit cross-check [51634960203](https://github.com/danil0555/gold-bot/actions/runs/51634960203) SUCCESS: five public REST trades' price×qty matched quoteQty within cent rounding; depth quantities are base-asset units. Artifact 17787694448 and SHA-256 documented in historical-trades research report.

- Exact-head WebKit fixture fix commit `879ccb07b8c97fccbd34b31e93f83799386b803d`: Playwright preflight uses `request.allHeaders()`; Mini App prototype PR+push runs [51638976465](https://github.com/danil0555/gold-bot/actions/runs/51638976465) and [51638969172](https://github.com/danil0555/gold-bot/actions/runs/51638969172) SUCCESS; Collector [51638976460](https://github.com/danil0555/gold-bot/actions/runs/51638976460) and API [51638976422](https://github.com/danil0555/gold-bot/actions/runs/51638976422) SUCCESS; Cloudflare Preview build `ab6eefc9-5817-4955-b2da-792762519f29` SUCCESS. Long 2.5h GOLD+BTC capture 51633817290 remains in progress.

- Added isolated D1 read-only schema inventory: fixed SELECT via D1 `/query`, no export endpoint or migration path, checks `rows_written=0`; tests passed in collector CI [51639718556](https://github.com/danil0555/gold-bot/actions/runs/51639718556). Waiting for separate user-owned D1 Read-only token as secret `CLOUDFLARE_D1_READ_TOKEN`; no remote D1 query has run.
