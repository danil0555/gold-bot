# Gold Bot — post-production governance and feedback contracts
Date: 2026-12-22
Branch: research/miniapp-governance-control-layer
Status: implementation contract. The Control UI is read-only; runtime integrations remain gated.

## Boundary and shared lineage

These layers depend on stable point-in-time data, immutable decisions, outcomes and (for execution audit) fill events. The Mini App is a readiness dashboard, not proof that the engines are live. No real orders, strategy/risk/SL/TP changes, production DB changes, FadeHost deployment or private BingX credentials are in scope. Missing or stale input must be MISSING/UNRELIABLE, never a cached value presented as current.

Every derived record carries schema_version, object_id, event_time, available_at, created_at, symbol, venue, interval/window, source_id, source_observed_at, ingest_received_at, feature_schema_version, code_commit, config_hash, decision_id where applicable, provenance.environment (PRODUCTION|SHADOW|RESEARCH), provenance.disposition (ACCEPTED|REJECTED|NOT_APPLICABLE), quality.status (GOOD|DEGRADED|UNRELIABLE|MISSING), reason_codes and coverage. Provenance is assigned by the trusted decision service, never browser input or LLM text. Feature snapshots are point-in-time; future/backfilled values cannot enter old decisions.

## A. Execution Risk Layer

### Input: ExecutionRiskSnapshot
Required: decision_id, symbol, side, reference_price, requested_notional; book.best_bid/best_ask/depth_bands/observed_at/sequence_valid; flow.imbalance_persistence, flow.price_impact_persistence, flow.trade_intensity, flow.signed_volume_coverage; latency.signal_created_at, latency.cost_model_started_at, latency.budget_ms; versions.cost_model and versions.feature_schema. Every flow feature includes value, window_ms, observed_at, coverage and quality.

Toxicity is a continuous vector. VPIN may be one optional feature, never a standalone veto. Persistence/intensity must derive from executed trades and validated book events, not static snapshots alone.

### Output: ExecutionRiskEstimate
status READY|DEGRADED|UNRELIABLE; slippage_quantiles_bps {p50,p75,p90,p95,p99}; slippage_cvar95_bps; expected_spread_bps, expected_impact_bps, expected_delay_bps, expected_partial_fill_cost_bps; toxicity_features; book_age_ms; decision_latency_ms; latency_budget_ms; reason_codes; model_version; calibration_window; sample_count.

Cost Model predicts a conditional distribution, not just mean slippage. First implementation may use quantile regression or calibrated conditional empirical distributions. CVaR95 is expected adverse slippage conditional on being at/above predicted p95. Meta-labeling and sizing receive p50/p95/CVaR and uncertainty. Toxicity itself is not a binary allow/deny; any sizing/abstention rule is a separate deterministic policy.

If book age exceeds source-specific freshness SLA, sequence is invalid, flow coverage is below its declared minimum, or latency budget is exhausted, return UNRELIABLE and do not substitute the last book. Initial proposal: streaming best-book age <= 1,000 ms for a high-frequency estimate; REST depth snapshots remain display-only until a separate study validates freshness/sampling. This is a provisional gate, not a measured BingX SLA. Measure end-to-end latency from signal creation to estimate availability.

Sources: validated public BingX trades and sequenced depth, ticker/reference price, collector diagnostics and monotonic timing. UI shows freshness, flow coverage, p50/p95/CVaR only when a validated API returns the full contract; otherwise “нет данных”. Risks: VPIN-only overfit, confusing resting depth with executed flow, stale snapshot reuse, mean-only slippage, mismatched notional/side/horizon.

## B. Model Lifecycle & Retirement Protocol

State machine: ADDED -> ACTIVE -> DEGRADED -> SUSPENDED -> RETIRED; RETIRED -> REINSTATED -> ACTIVE only after new validation. A materially new build starts as ADDED. Each transition is append-only: model_id, from_state, to_state, reason_code, evidence_window_ids, baseline_model_id, replacement_model_id, approver, timestamp and artifact_manifest_hash.

ADDED->ACTIVE requires schema/contract tests, deterministic replay, chronological walk-forward and untouched OOS gates. ACTIVE->DEGRADED is a warning, not a firing. DEGRADED->ACTIVE requires recovery and green data/implementation checks. DEGRADED->SUSPENDED requires a hard safety/data-integrity failure or predeclared sequential boundary. SUSPENDED->ACTIVE requires root cause fixed, golden replay and fresh validation. SUSPENDED->RETIRED requires every retirement gate. Automated monitoring may recommend; governance approval records the transition.

Retirement requires simultaneously: (1) significantly below frozen production baseline for 3 consecutive predeclared non-overlapping periods; (2) multiple/sequential-testing correction (default Holm, family-wise alpha 0.05), effect size and confidence interval; (3) a replacement passing chronological OOS and shadow gates; (4) data-quality failure and implementation regression ruled out; (5) model owner/governance approval. One bad window never retires a model. Review cadence may be weekly, but periods count only after minimum independent clusters and resolved-outcome coverage set in advance.

Three diagnoses, three actions:
- STRATEGY_DECAY: feed/schema healthy; golden replay deterministic; valid OOS clusters show deteriorating net expectancy, calibration or tail risk. Mark DEGRADED and compare replacement.
- DATA_QUALITY_FAILURE: stale timestamps, missing sequence, reconnect gaps, candle mismatch, abnormal missingness, duplicate/out-of-order rate, low coverage, clock skew or API rate-limit errors. Mark affected decisions UNRELIABLE; pause training/evaluation for affected windows; repair collector. Do not blame the model.
- IMPLEMENTATION_REGRESSION: same frozen inputs no longer reproduce features/output within tolerance; schema/normalization/code hash changed unexpectedly; golden replay fails. SUSPEND implementation, rollback/fix code, preserve model.

Reproducibility manifest pins raw-data artifact IDs/checksums; point-in-time FeatureSnapshot schema and values; model weights/binary; training dataset manifest and label definition; preprocessing/normalization/feature order; strategy code commit/config hash/random seeds/dependency lock/container digest; Cost Model version/calibration window; regime detector version and filtered probabilities available at decision time; ensemble version/weights; Decision Ledger row; Outcome Engine version and ambiguity policy. Replay runs in isolation against exact pinned artifacts and compares feature hash, model output, decision contract and cost estimate. Mismatches are recorded, not silently patched with current data.

Proposed shadow replacement floor: >=30 calendar days, >=100 independent non-overlapping decision clusters, >=3 distinct observed regimes, plus predeclared minimum resolved outcomes per symbol/horizon. Require better net expectancy after conservative costs, no unacceptable CVaR/drawdown increase, calibration not worse, positive fold stability, no single symbol/day dominance. These are provisional minimums, not universal statistical guarantees; insufficient sample remains SHADOW_VALIDATING.

Mini App shows state, reason, review date, evidence windows, baseline/replacement IDs and diagnosis. No UI control can force state. Retired artifacts are never deleted.

## C. LLM Explanation Layer — Structural Guard

LLM receives a read-only projection of an immutable Decision Ledger record. It has no tools, DB write capability, signal-generation endpoint or order endpoint. Trusted service sends provenance as typed fields separate from prompt prose.

Input: decision_id, decision_contract_hash, contract_schema_version; immutable symbol/side/entry/stop/target/size/expiry; environment/disposition; strategy_id/version; allowlisted feature_refs with values/units/timestamps/quality; prompt_version/model_id/max_input_tokens.

Allowed output schema only: decision_id, explanation_text, cited_feature_refs[], uncertainty_notes[]. No side, price, size, stop, target, confidence override, action or instruction fields.

This is a pre-publication guard for the explanation artifact, not a component that can approve, reject or rewrite the trade decision. Signal creation and delivery remain independent of LLM availability. If LLM output is malformed, truncated or conflicting, reject only the explanation and use a deterministic fallback; the immutable signal remains untouched. There is no route from LLM output to Decision Ledger mutation, strategy selection, sizing or order execution. If a future design proposes such a route, it is a separate architecture change and must be rejected by default.\n\nEnforcement: (1) canonicalize immutable decision outside prompt and hash it; (2) send typed payload in a trusted structured channel, mandatory restrictions before variable context, but never rely on prompt order; (3) strict JSON schema with additionalProperties=false; (4) server-side parse, reject malformed/truncated output and unknown feature refs; provenance is taken from trusted request context, never model output; (5) recompute/compare decision hash and keep LLM service unable to write ledger; (6) publish only on PASS, else deterministic fallback “объяснение недоступно; исходное решение не изменено”.

Audit: llm_audit_id, decision_id, environment/disposition, provider/model/version, prompt/template hash, input hash, token counts, truncation flag, raw and parsed output, guard verdict/reasons, cited refs, decision hash before/after, timestamp and latency. Encrypt/restrict raw outputs; no secrets or unrelated user content. Conflicting/invented trade fields => reject explanation, preserve decision, store diff and increment incident counter. Repeated failures disable explanation only, not strategy. UI shows PASSED/REJECTED/FALLBACK and provenance; shadow/rejected content never appears as accepted production signal.

## D. Decision-Post Audit Layer

Event: decision_id, order_intent_id, fill_id, environment, symbol, side; expected reference price/time and frozen expected cost distribution/model version; fill price/time/quantity, remaining quantity, fee, funding, venue/source/quality; order arrival, first fill, completion/cancel times; book/trade snapshot references at decision and fill. Current Mini App has no live fill feed: first version must use paper fills marked SIMULATED, never actual execution.

For side sign s (+1 buy, -1 sell), compute adverse implementation shortfall in bps against frozen decision reference. Attribute to spread (half-spread at decision with synchronized quote), delay (adverse mid movement to arrival/first fill), impact (residual linked to size using validated pre/post book/flow), partial-fill (unfilled residual and completion/cancel cost), fees and funding separately. Attribution components must sum to total within tolerance or attribution_status=INCOMPLETE. Never infer impact from OHLC alone.

Quality labels GOOD|NORMAL|DEGRADED|UNRELIABLE by instrument/regime/strategy/window. Aggregates: median, p90/p95/p99, CVaR95, fill ratio, attribution completeness, sample count, independent clusters and confidence interval.

Avoid circularity: freeze predicted cost distribution and decision-time features before fill; compute realized target only after fill completion; train next Cost Model on pre-decision features -> realized slippage with chronological splits and out-of-fold predictions. Never use realized slippage/post-fill features as inputs to the same decision's prediction. Meta-model may consume frozen predicted quantiles/CVaR at decision time; realized quality is a later label for future versions. Update calibration after minimum batches/daily, not per fill.

UI shows per instrument/regime/strategy median/P95/P99/CVaR, fill ratio, attribution, sample size and SIMULATED label. Real execution metrics stay hidden until an authorized real fill source exists.

## E. Dynamic Ensemble + Replay

Expert contract: expert_id/version, regime_scope, prediction, calibration_version, feature_dependencies[], health_status, oos_evidence_id. Ensemble output: selected_experts[], weights[], gating_reason, regime_posterior, ensemble_version and decision_id.

Hard gating for mutually exclusive experts, clear specializations or structural breaks; include safe fallback/abstain. Soft weighting only when outputs are calibrated on same target/horizon and compatible scale; weights non-negative, sum to one and have per-expert caps. Hysteresis requires challenger advantage above predeclared margin for K consecutive observations/clusters, minimum dwell time and max weight-change rate. No switch on one HMM tick. Filtered HMM probabilities may inform gating but are not sole evidence. Sudden-break detector may suspend selection and enter SAFE_FALLBACK pending validation.

Replay buffer stores compact point-in-time FeatureSnapshots, labels/outcomes, regime posterior, provenance, sample weights and all version references. Raw WebSocket payloads remain immutable external artifacts with checksums/retention, not unbounded live DB copies. Sample stratified by regime/symbol/direction/time cluster; reserve current-regime and prior-regime replay shares; keep chronological holdout clusters out; deduplicate correlated windows and preserve rare regimes. When a regime returns, retrieve its validated historical examples without future-label leakage.

Feature monitor tracks PSI/KS, missingness, range/outlier rate, freshness, conditional predictive importance and sign stability by regime. Drift marks dependent experts DEGRADED and triggers ablation/retraining; it does not instantly delete a feature/expert. Schema/unit changes are implementation incidents. UI shows active experts, regime, weights/gating reason, replay coverage and feature alerts; label research-only until validated.

## F. Integration order, MVP and prohibitions

Dependency order:
1. Stabilize BingX capture: event timestamps, source freshness, sequence/reconnect integrity, gap metrics, REST cooldown, contract/mark/trade/depth reconciliation. Otherwise data defects masquerade as toxicity, drift or strategy decay.
2. Signal Contract + immutable point-in-time Feature Snapshot and provenance.
3. Append-only Decision Ledger with accepted/rejected and production/shadow provenance.
4. Outcome Engine with horizon, costs/funding assumptions, ambiguous same-candle handling and unresolved labels.
5. Shadow Mode for accepted/rejected candidates; counterfactual outcomes are not executable fills.
6. Research: chronological WFO, CPCV/purging as complement, untouched OOS, cluster-aware inference and kill criteria.
7. A MVP: freshness/coverage/status/reason codes; add toxicity/slippage quantiles only after synchronized trade+book history.
8. C MVP: deterministic output schema, provenance guard and no tools/write capability before any LLM explanation.
9. B MVP: lifecycle event log and separate incident diagnosis; automatic retirement disabled until replacement evidence exists.
10. D MVP: paper-fill event and expected-vs-simulated attribution; online cost updates deferred.
11. E MVP: offline regime-tagged replay and feature-health report; live gating/weight changes deferred.
12. UI displays verified API data only. User-specific APIs require raw Telegram initData HMAC validation, expiry, authorization and rate limits. Public Worker remains read-only.

MVP vs deferred:
- A: first show source freshness, book age, flow coverage and UNRELIABLE. Defer quantile/CVaR model until adequate synchronized samples.
- B: first append-only lifecycle statuses and diagnosis. Defer automated retirement/reinstatement.
- C: first strict schema, typed provenance, no tools/write path, fail-closed parser. Defer shadow explanations until separately validated.
- D: first paper fill and explicit SIMULATED label. Defer real-fill attribution and online cost updates.
- E: first offline replay snapshots and expert comparison. Defer live ensemble switching and online learning.

Forbidden before data stabilization: toxicity-driven sizing, slippage quantile training, model retirement, dynamic ensemble switching, online feature deletion or claims about execution quality. Do not infer fills from OHLC/static depth. The 3-hour capture with one independent daily cluster is pipeline validation, not evidence of strategy edge or a replacement validation set.

Acceptance tests for implementation PRs: versioned schema and source timestamp/quality on every endpoint; stale/missing/invalid provenance fails closed; production/shadow/rejected/simulated remain separate; no post-outcome leakage; every UI statistic includes sample size/period/source quality; golden replay pins artifacts; CI covers truncated LLM output, missing provenance, stale book, invalid sequence, delayed labels, attribution mismatch, replay leakage and lifecycle guards; UI labels planned/research/simulated/live verified states.

## Runtime integration checkpoint — 2026-12-22 00:43 MSK

PR #241 is merged into `research/telegram-mini-app` (merge commit `0853434536c23cf06df896b18f4467af0cc1e152`). It connects the first live, read-only part of A to the existing public BingX depth endpoint.

### A — connected diagnostic subset
- Poll `GET /api/v1/depth?symbol=...&limit=20` only while the Control tab is active, every 3 seconds.
- Validate symbol, payload shape, minimum level count, exchange observation timestamp, positive price/quantity levels, and non-crossed best bid/ask.
- Display snapshot age, top-of-book spread (bps), and top-20 notional depth imbalance.
- `FRESH` at <=5s; `DEGRADED` at >5s and <=10s; `UNRELIABLE` at >10s or on invalid/missing/future timestamp or invalid/crossed book.
- On `UNRELIABLE`, clear the numeric values. Never carry forward last-known book metrics as current.
- The imbalance is explicitly a static REST-book snapshot, not executed trade flow or toxicity. This is not a slippage estimate, CVaR, sequenced order book, execution quote, or trade permission.

### Validation and publication boundary
- PR #241 checks passed: Mini App prototype validation and read-only API/Worker validation. Post-merge validation run `50906220619` is queued/in progress and must be checked before declaring the branch fully validated.
- The GitHub Pages publish workflow was skipped by design; no public publication occurred. The current public app remains unchanged until the owner explicitly approves the publish workflow.
- B (lifecycle), C (LLM inference guard), D (fill audit), and E (dynamic ensemble/replay) remain design/readiness-only. They require canonical ledger/outcome/fill/provenance/model artifacts and cannot be truthfully connected to the present public market-data-only Worker.
- No production Strategy A/B, risk, production database, FadeHost deployment, or real-order path was changed.
