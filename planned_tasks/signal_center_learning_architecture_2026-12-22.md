# Gold Bot Signal Center and Evidence-Gated Learning Architecture

**Date:** 2026-12-22  
**Branch:** `research/signal-center-learning-2026-12-22`  
**Status:** design and source audit only; no production code, database, strategy, runtime, secrets or deployment changed.  
**User-approved next scope:** a protected read-only Mini App API for the user's own signals. This approval does not yet authorize production outcome-writer, candidate-ledger, schema migration or strategy changes.

## 1. Product objective

Turn the Mini App's existing signal/journal area into a trustworthy **Signal Center** spanning:
- live actionable signals from the production bot;
- a durable history of published signals and their lifecycle;
- independently computed, auditable signal outcomes;
- separate shadow/research candidates from every supported market-analysis direction;
- evidence-based learning and model/strategy comparisons.

The UI must never mix an actionable production signal with an unapproved shadow candidate, a generic market forecast, a news interpretation, or a backtest result.

The objective is not to maximize the number of alerts. It is to measure the quality, stability and usefulness of every decision, including rejected opportunities and cases where the data was insufficient.

## 2. Verified production audit (source review, 2026-12-22)

Reviewed current `main.py` and existing Mini App sources.

### Existing signal storage
- SQLite already has `signals` and `signal_events`.
- `save_signal()` stores accepted, non-cancelled signals and writes a `created` event in the same transaction.
- `save_signal()` suppresses duplicate `setup_key` and same-side/symbol/strategy cooldown candidates. These suppressed candidates are not stored as decisions.
- The signal row contains symbol, market, side, entry, SL, one TP column, RR, score, reasons, strategy version, live price, bid/ask, spread, expiry, entry mode/zone, confirmation rule, quality score, market regime and estimated fee/slippage/net RR.
- `tp` is currently populated from `sig["tp2"]`. The user-facing contract must expose one target only and must not accidentally display an intermediate target.
- `expire_stale_signals()` changes ACTIVE/WAITING_LEVEL/NEW to EXPIRED when TTL elapses and writes an `expired` event.
- A `signals.result` column exists, but this source audit found no verified writer that records TP-first, SL-first or another final outcome.
- No verified TP/SL outcome evaluator or outcome event writer was found.
- `market_candles` is pruned to the latest 1,500 rows per market/symbol/interval; it is not a durable long-term outcome archive.
- Rejection reasons and stages are mostly held in runtime status/logs; there is no complete durable candidate ledger for every accepted and rejected evaluation.
- Current production signal persistence is therefore a useful starting point, not a complete self-learning dataset.

### Existing Mini App
- A `Сигналы и журнал` tab already exists as a placeholder and explicitly says the bot source is not connected.
- A separate `Обучение` tab currently calculates a local browser-only hourly momentum forecast and stores its history in that browser. It is not connected to Strategy B, does not represent bot signals and is not server-side training.
- The Mini App's Cloudflare Worker currently serves public BingX ticker, klines and depth only. It has no connection to the bot SQLite database or private signal data.
- The Worker checks Origin for CORS, but Origin validation is not authentication and must never be treated as access control for private signals.

## 3. Core domain model: keep three streams separate

### A. Published production signals
Only actual signals accepted and saved by the live bot. These are eligible for the user's primary signal feed.

### B. Shadow candidates
Candidates produced by disabled strategies, alternative horizons, market-regime models, news/microstructure research or experimental models. They must be visibly marked `ТЕНЕВОЙ / НЕ ТОРГОВАТЬ`, never sent as live trade instructions and never counted as production Strategy B signals.

### C. Rejected decisions
Candidates rejected by filters, cooldown, deduplication, quality, cost, data health or arbitration. Preserve rejection stage and reason so research can evaluate false negatives and missed opportunities. A rejected candidate must not be retroactively promoted to a signal just because price later moved.

Every row/event carries an explicit `origin` (production/shadow/research), `strategy_id`, immutable `strategy_version`, `horizon`, `decision_id`, data provenance and event timestamps. UI filters default to production signals only.

## 4. Signal lifecycle and outcome are separate state machines

Do not overload one `status` field with both whether a recommendation is still actionable and whether its hypothetical price path later hit a barrier.

### Recommendation lifecycle
- `NEW`: published and awaiting entry/confirmation.
- `ACTIVE`: entry conditions are currently valid.
- `ENTRY_REACHED`: modeled entry condition reached before expiry (if the strategy uses a pending/zone entry).
- `EXPIRED`: entry window elapsed without a valid entry.
- `CANCELLED`: explicitly invalidated before entry.
- `DATA_UNRELIABLE`: evaluation suspended because required market data is stale, missing or contradictory.

### Outcome lifecycle (independent)
- `WAITING`: outcome not yet resolved.
- `TP_HIT`: target reached first after valid modeled entry.
- `SL_HIT`: stop reached first after valid modeled entry.
- `TIME_EXIT`: fixed evaluation horizon ended without TP/SL.
- `NO_ENTRY`: valid entry condition was never reached before signal expiry.
- `AMBIGUOUS`: available data cannot prove whether TP or SL was first.
- `DATA_GAP`: outcome cannot be resolved due to missing or unreliable market data.
- `REVIEW_REQUIRED`: inconsistent timestamps/prices or corrupted source require audit.

The UI may show a simple result badge (TP / SL / ожидание / без входа / неопределённо), but must retain the full machine-readable reason and provenance.

### Why expiry is not a loss
A signal that expires before its entry condition is reached is not an SL and must not count as a losing trade. It is `NO_ENTRY`. If a market-entry signal was valid at publication, its modeled entry reference and entry timestamp must be explicitly defined and frozen. Do not silently assume a user's actual fill price: the bot does not know manual execution price unless the user reports it or a separately approved execution record exists.

## 5. Correct, reproducible outcome engine

### Freeze the decision-time contract
At signal creation, preserve:
- exact published entry, stop, single target, side and entry mode;
- entry zone and confirmation rule if applicable;
- creation time, expiry time and first-valid-entry time;
- market, symbol, strategy/version, horizon and decision ID;
- bid/ask and spread snapshot, source and timestamp;
- fee/slippage assumptions and whether they are measured or estimated;
- exact candle/trade source, interval, exchange timestamps, local receive times and data-quality flags;
- code/version hash and feature snapshot identifier.

Do not rewrite historical entry/SL/TP when the live strategy changes.

### Entry rules
- For a market-entry signal, define a conservative modeled fill from the executable side of the quote at the signal's publication/availability time (ask for LONG, bid for SHORT), including the documented latency convention. If only a mid/last price is available, mark the entry-cost estimate as incomplete.
- For a pending/zone signal, entry occurs only when the documented entry condition is met before expiry. If confirmation is required, price touch alone is insufficient.
- Track `published reference price`, `modeled entry price` and `user-reported actual fill` as separate fields.
- Never claim modeled outcome equals the user's realized PnL.

### TP/SL ordering and ambiguity
- Use exchange trade/tick data when its timestamps and coverage are trustworthy; otherwise use the smallest reliable closed-candle interval available.
- If one candle crosses both SL and TP and no lower-level data proves ordering, label `AMBIGUOUS`. Do not choose the favorable barrier or assume an arbitrary order.
- Check price direction correctly for LONG and SHORT. Use conservative executable bid/ask-side barrier semantics where available.
- Require closed bars and strict timestamp alignment. Do not use the still-forming candle to finalize a result.
- If data gaps overlap the possible barrier-touch interval, label `DATA_GAP` or `REVIEW_REQUIRED`, not TP/SL.
- Record the first barrier event, source timestamp, price, interval, source ID and evaluator version; make resolution idempotent and append-only.
- A final result is immutable. Corrections create an explicit superseding audit event with reason; they do not silently overwrite history.

### Time horizons and costs
- Each strategy/horizon must have a pre-registered maximum holding horizon and expiry policy (scalp, intraday, swing, position). Do not apply one universal timeout to all strategies.
- Report gross barrier result separately from estimated net result after fees, spread, slippage and funding where relevant.
- If a cost input is unavailable, show `COST_UNKNOWN`; do not fill it with a made-up value.
- A TP-first label is not automatically a profitable realized trade; report modeled net R/return and cost confidence separately.

## 6. Durable event and learning ledger

Do not overload `signals` or rely on pruned `market_candles` for the whole learning history. Introduce a versioned append-only ledger in a separately reviewed migration, with at minimum:

1. `decision_events`: every evaluated candidate, accepted/rejected, decision stage, reason codes, strategy/version, horizon, origin, event time and stable decision ID.
2. `decision_snapshots`: immutable decision-time feature snapshot and exact market-data provenance; store compact normalized values, not huge duplicated raw payloads.
3. `signal_outcome_events`: append-only entry/TP/SL/expiry/ambiguity/data-gap events with evaluator version and source evidence.
4. `signal_outcomes`: current materialized read model for fast UI queries, rebuildable from immutable events.
5. `experiment_registry`: dataset hash, code SHA, parameters, training/validation/holdout boundaries, model artifact hash, metrics, sample counts and promotion decision.
6. Optional `user_signal_feedback`: user-reported actual entry/exit/skip, clearly marked self-reported and never mixed with exchange-verified market path.

Link accepted ledger decisions to existing `signals.id`; do not duplicate accepted signals as independent records without a stable link. Use unique idempotency keys and transactional writes. Retention and DB growth must be bounded and measured before production migration.

The first version can store compact decision features and outcome events; raw market history should remain in the existing research capture/archive pipeline, with immutable references and checksums.

## 7. Self-learning loop: evidence before promotion

### What the system learns
- calibration of score/rank versus actual outcome frequency;
- which features and rejection reasons are useful by side, symbol, horizon and regime;
- failure attribution: wrong direction, weak setup, late entry, stop/target geometry, regime shift, spread/funding/cost, stale data or ambiguous path;
- comparative performance of B baseline, B ablations, C/D/E and independent research hypotheses;
- whether news, derivatives, order-flow, depth and volatility context add out-of-sample predictive value.

### What it must not do
- Do not let an LLM generate or modify trade direction, entry, SL, TP, leverage or strategy parameters.
- Do not train on a signal's future outcome and then use that outcome as an input to predict the same signal.
- Do not treat every minute or every symbol as independent; account for overlapping labels, clustered episodes and correlated assets.
- Do not auto-tune against the final holdout or promote the best recent window.
- Do not call browser-local toy forecasts "bot learning".
- Do not auto-edit or auto-deploy production strategy.

### Research workflow
1. Freeze immutable decision snapshots before the outcome is known.
2. Resolve labels only after the fixed horizon/barrier window closes.
3. Run data-quality checks and exclude/flag ambiguous or incomplete outcomes transparently.
4. Build chronological, purged walk-forward folds; prevent overlapping label leakage and retain an untouched final holdout.
5. Compare against frozen Strategy B and simple baselines using identical universe, dates, costs and fill assumptions.
6. Report per-fold/per-symbol/per-side/per-regime metrics, sample size, uncertainty, drawdown, net expectancy, PF, turnover and tail concentration.
7. Run challenger models in shadow mode; compare them with the frozen champion on future unseen periods.
8. Require a human-reviewed evidence report and explicit approval before any production change.

Minimum sample gates must be defined per horizon and strategy before examining results; do not invent a universal minimum count after the fact. A model with insufficient data is `INSUFFICIENT_EVIDENCE`, not successful or failed.

## 8. Coverage across market-analysis directions

Use one common event/decision contract but separate strategy families and data provenance:

| Direction | Shadow/production boundary | Outcome / learning target |
|---|---|---|
| Trend, structure, momentum, reversal | Strategy B is current production baseline; new rules remain shadow | Directional barrier outcomes and net R by horizon |
| Volatility and regime detection | Context feature first; separate candidate only if preregistered | Calibration and performance conditional on regime |
| Volume, trades, order flow, depth | Research/shadow until feed completeness and latency are proven | Incremental out-of-sample value, spread/impact and data coverage |
| Derivatives: open interest, funding, basis | Separate sourced features; missing values remain missing | Whether they improve ranking after costs |
| News/events | Asynchronous, provenance-rich, informational/shadow first | Event-time reaction and false-positive/latency audit |
| Multi-timeframe and long horizons | Independent schedules, entries, expiry and barriers | Horizon-specific forward returns and barrier labels |
| Strategy B variants and C/D/E | Independent shadow candidates; no silent suppression | Same-snapshot comparison versus frozen B |
| Market-wide scans and rejected candidates | Record decisions and rejection reasons, not just published alerts | Missed-opportunity analysis without hindsight leakage |

A market observation is not automatically a signal. Only a strategy with a frozen actionable contract may publish an actionable recommendation.

## 9. Mini App UX

Retain the existing tabs but evolve them so the signal workflow is the primary destination:

### Tab: Сигналы
- segmented filters: `Активные`, `История`, `Теневые` (default to Активные / production);
- compact cards: LONG/SHORT, symbol, strategy, horizon, entry, SL, one TP, net RR if verified, age and countdown/expiry;
- clear state badges: `НОВЫЙ`, `АКТУАЛЕН`, `ВХОД НАЙДЕН`, `ОЖИДАНИЕ ИСХОДА`, `TP`, `SL`, `БЕЗ ВХОДА`, `НЕОДНОЗНАЧНО`, `НЕТ ДАННЫХ`;
- signal detail view: original published plan, chart markers, decision rationale, data quality, outcome timeline and exact source evidence;
- no fake live badges; show source and last-updated time.

### Tab: Журнал
- searchable/filterable immutable history;
- filters for strategy, direction, symbol, horizon, date and result;
- aggregate performance cards with sample count and uncertainty;
- separate modeled outcomes from user-reported trades.

### Tab: Обучение
- remove or clearly demote the current browser-only hourly momentum toy from any claim of bot learning;
- show pipeline health: candidates captured, outcomes resolved, ambiguous/data-gap labels, last completed research run;
- compare champion vs challengers by walk-forward fold and untouched holdout;
- show why a candidate is not eligible (insufficient sample, poor net performance, instability, data-quality failure);
- no "AI learned" status without a completed reproducible experiment.

### Visual rules
- dark premium terminal, compact mobile-first cards and readable numeric alignment;
- Russian labels; explain unavoidable technical abbreviations;
- color is supplementary: LONG/SHORT and TP/SL use distinct semantic cues, but state text must always be present;
- separate actionable, shadow and historical areas; never blend them into one ranked feed;
- empty, stale, unauthorized and data-gap states must be explicit, not filled with mock data.

## 10. Secure read-only API design

The user approved adding a protected read-only API for their own signals. The implementation must satisfy:

- Validate Telegram Mini App `initData` server-side using the bot token and Telegram's documented HMAC validation; verify `auth_date` freshness and reject malformed/replayed/stale payloads within a documented policy.
- Derive Telegram user ID only from verified signed `initData`. Never accept a client-supplied user ID, role, subscriber flag or authorization decision.
- Check the verified user against `users.is_active` and applicable notification/subscription policy in the database.
- Use parameterized SELECT queries and strict pagination/limits. Do not return secrets, balances, risk profiles, settings, raw private logs or other users' rows.
- Endpoints are read-only: list active signals, paginated history, signal detail and audit/outcome timeline when available. Until outcome engine exists, return explicit `outcome_status=NOT_TRACKED`; never fabricate TP/SL results.
- Disable shared caching for personalized responses (`Cache-Control: no-store`, `Vary: Authorization` as appropriate). Rate-limit by verified user and IP; cap response size.
- CORS Origin checks are not authentication. Protect the backend origin with a separate service credential if a Worker is used as a gateway; keep credentials in server-side secret storage only.
- Keep the bot token and any service secret out of browser JS, HTML, URLs, logs, Git and public Worker configuration.
- Audit authentication failures without logging raw `initData` or user-sensitive payloads.
- Confirm hosting can expose a small HTTPS endpoint on the existing FadeHost process before choosing the transport. If it cannot, select a separately secured API host; do not expose SQLite or copy a stale DB to GitHub Pages/Cloudflare KV.
- API failure must not block Telegram signal delivery or market scanning.

Suggested read endpoints (exact route names may change during implementation):
- `GET /api/v1/me/signals?state=active&limit=...`
- `GET /api/v1/me/signals/history?cursor=...`
- `GET /api/v1/me/signals/{signal_id}`
- `GET /api/v1/me/signals/{signal_id}/events`

The API initially reads the existing `signals` and `signal_events` tables only. Outcome endpoints expose no result until an independently validated outcome writer exists.

## 11. Safe delivery plan

### Phase 0 — complete
- [x] Audit existing signal persistence, lifecycle and Mini App placeholders.
- [x] Confirm current Mini App journal and local learning panel are not connected to production bot signals.
- [x] Define separation between production signals, shadow candidates and rejected decisions.

### Phase 1 — protected read-only signal feed
- [ ] Verify FadeHost inbound HTTPS/port capability and existing process lifecycle.
- [ ] Implement Telegram `initData` validation, verified-user authorization and strict read-only query layer.
- [ ] Add security tests: invalid hash, stale auth_date, altered user ID, inactive user, pagination abuse, cross-user access, SQL injection, no-store headers.
- [ ] Add API contract fixtures and frontend empty/loading/stale/error states.
- [ ] Connect Mini App `Сигналы` tab to actual API; keep all outcomes `NOT_TRACKED` until Phase 2.
- [ ] Exact-head CI, security review and explicit production deployment approval.

### Phase 2 — outcome engine and durable ledger
- [ ] Specify outcome policy per strategy/horizon and entry mode.
- [ ] Define schema migration, verified backup, integrity/FK checks, rollback and DB growth budget.
- [ ] Implement append-only outcome events and idempotent evaluator in research first.
- [ ] Test LONG/SHORT barriers, gap handling, same-candle TP+SL ambiguity, TTL/no-entry, limit-zone entry, closed-candle-only resolution, data outages, duplicate/reordered events and correction events.
- [ ] Shadow-run against historical/replay data and reconcile samples manually before production writes.
- [ ] Only after explicit separate approval: production schema/instrumentation and scheduled outcome evaluation.

### Phase 3 — full decision ledger
- [ ] Capture accepted and rejected candidate decisions with immutable point-in-time features and reason codes.
- [ ] Link accepted candidates to `signals.id`; retain independent candidate identity for rejected/shadow rows.
- [ ] Add source coverage, feature provenance and bounded retention/archival.
- [ ] Validate that ledger capture does not add unacceptable latency or memory pressure to the 256 MB bot runtime.

### Phase 4 — evidence-gated learning and UX
- [ ] Reuse existing research/backtest/walk-forward/CPCV tooling; do not build duplicate engines.
- [ ] Automate scheduled read-only experiments and artifacts with strict cost/runtime limits.
- [ ] Add champion/challenger reports, calibration, regime analysis and error attribution.
- [ ] Publish only reproducible results with code/data hashes, sample counts, uncertainty and holdout status.
- [ ] Human approval remains mandatory for any production strategy change.

## 12. Explicit non-goals and safeguards

- No real orders; `REAL_TRADING_ENABLED=False` remains unchanged.
- No change to Strategy B filters, entry, SL/TP, risk, leverage, cooldown or expiry in Phase 1.
- No automatic enabling of C/D/E.
- No LLM in the critical market-signal path and no LLM authority over signal fields.
- No auto-training directly on the final holdout and no automatic production model promotion.
- No claims of actual user PnL without verified fills.
- No deployment or production DB migration without the relevant explicit approval.


## 13. Hosting feasibility check — 2026-12-22

FadeHost's current app-hosting documentation confirms that every app receives `PORT` (default 8080), and a web server must bind to `0.0.0.0`. An HTTPS web address is available on the app; on the free tier the address may sleep while idle and wake on request, while the bot process itself can continue running. Therefore a lightweight `aiohttp.web` listener can be integrated into the existing bot event loop without adding a second app or a separate database, subject to enabling a web address on the existing FadeHost app and confirming its actual URL. The API listener must have startup/shutdown cleanup and must not block Telegram polling or market workers.

Official host references:
- https://www.fadehost.com/docs/app-hosting/
- https://www.fadehost.com/docs/discord-bot-hosting/

No FadeHost setting was changed and no service was restarted as part of this feasibility check.


## 14. Recipient-scoped history detail

The existing `telegram_outbox` table snapshots `signal_id` + `user_id` for each recipient at enqueue time and enforces `UNIQUE(signal_id, user_id)`. The protected personal feed should therefore join `signals` to `telegram_outbox` on both `signal_id` and the user ID derived from verified Telegram `initData`; never expose the global `signals` table directly. This also means older signals without an outbox recipient row cannot safely be assumed to have been delivered to this user. They should be omitted from the personal feed or shown only after a separately reviewed legacy-visibility policy. Do not infer recipients from the current subscriber list retroactively.
