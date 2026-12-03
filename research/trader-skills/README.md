# Trader Skills adaptation for gold-bot

Status: research-only, upstream audit and three adapter prototypes. No production integration.

## Sources audited

- [AGIPro Claude Trading Skills](https://github.com/agiprolabs/claude-trading-skills), upstream tree pinned for this audit to `981e1d736cdc02bdc1c55c74ec9224e956414706`. MIT repository; individual scripts/dependencies still require per-module review.
- [Jake Schincariol day-trader-skill](https://github.com/Jakeschincariol/day-trader-skill), upstream tree pinned for this audit to `3d0f4ef6986f4984b7c6bd46f7ff4f87744c3abd`. MIT repository; equity-specific assumptions are not portable as-is.

Do not vendor either repository wholesale. Preserve upstream attribution and license notices if code is ever copied. Prefer independently implementing only the required crypto-futures logic, while retaining links and commit pins.

## Compatibility audit

| Capability | Existing gold-bot component | Upstream skill concept | Decision |
|---|---|---|---|
| OHLCV quality / gaps | `market_research.py`, `market_walkforward.py`, collector audits | `ohlcv-processing` | Reuse; add no second resampler |
| Market regimes | `market_walkforward.py:assign_regimes` | `regime-detection` | Extend after checking regime labels are past-only and stable |
| ML feature construction | `market_research.py:add_features`, `build_panel` | `feature-engineering` | Reuse; enforce point-in-time availability |
| Walk-forward / overfit | `market_walkforward.py`, holdout helpers | `walk-forward-validation`, `signal-classification` | Reuse; strengthen purging, untouched holdout and uncertainty |
| CEX order flow / book | `market_data_collector.py`, `microstructure_event_study.py` | `market-microstructure-traditional` | Reuse; require feed-quality and event-cluster gates |
| Costs / execution quality | fixed-bps research scenarios; signal estimated fee/slippage fields | `slippage-modeling` | Upstream skill is DEX/AMM-first; do not port constant-product, priority-fee or MEV formulas to BingX CEX. Adapt only total-cost accounting; calibrate CEX bid/ask, effective spread, depth impact, fees, funding and fill uncertainty |
| Trade journal / outcome feedback | production `signals` + `signal_events`; no complete no-lookahead outcome ledger verified | `trade-journal` | New isolated read-only exporter added; labels are hypothetical markouts |
| Risk management | production sizing / quality gates | `risk-management`, `position-sizing` | Use as analysis checklist only; never write production risk settings |
| Entry/exit / time machine | production B signal and existing offline backtests | `trader-entry`, `trader-exit`, `trader-timemachine` | Borrow closed-bar and replay hygiene; discard US-equity opening-range/session assumptions |
| News / sentiment | no verified crypto-specific validated feed in this branch | `sentiment-analysis`, `trader-news` | Research-only candidate; no external feed dependency yet |
| Broker / execution | bot is manual-signal-only; real orders disabled | `trader-broker` | Explicitly excluded |


## Frozen production baseline pin

The production `main` branch at audit time is pinned to commit
`e19e4bf7063606f36aae1a697b43a65e2a3481c2`; its `main.py` blob is
`f7146677f4f59ef624c396e13453cca9236af3a3`.

The research base branch `research/market-walkforward-regimes` is pinned to
`2c6df3c17e01ef0ed712e86248218f4baa27bc22`; its `main.py` blob is
`c9583c3d9857d544e3898e8444fe061f07d3435d`. These files are not identical.
The inspected `build_signal_b` decision logic is substantially aligned, and
the quality-score expression is numerically equivalent at the inspected call
site, but production centralizes it in `_strategy_b_quality_score` and returns
an additional `vol_ratio` field. More importantly, the production risk setting
is 10%, while the research-branch copy is 2%.

Therefore:
- Never use the research-branch `main.py` risk setting or sizing output as a
  proxy for production.
- Any future Strategy B replay must explicitly pin the production `main.py`
  commit and verify the decision function, constants, candle closure rules and
  output schema before it is called a production-baseline replay.
- Research-branch validation that asserts 2% risk is a test of that branch's
  safe defaults, not a statement about current production risk.
- No production setting is changed by this PR.

## First adapter

`scripts/trader_skills_signal_audit.py` opens an explicitly supplied SQLite database in read-only mode and exports a new JSONL research artifact. It reads `signals`, `signal_events`, and 1m `market_candles`; it does not write to the source DB or add schema.

Labels are decision-time hypothetical markouts over 1/5/15/60/240 complete future one-minute bars, with MFE/MAE, stop/target first-touch diagnostics and actual elapsed seconds from signal creation. Because signals are not necessarily minute-aligned, these are bar-count horizons, not exact wall-clock minute horizons. It refuses to interpolate missing candles, marks same-candle stop/target touches ambiguous, hashes the database and WAL before/after, and refuses to overwrite an existing artifact. It does **not** model actual fills, fees, funding, spread, slippage, liquidation, portfolio overlap or actual user trades. Signal entry is not evidence of a fill.

Example (only after a local copy of the DB has been obtained safely):

```bash
python -m scripts.trader_skills_signal_audit --db /path/to/copied/trading_bot_v9.db --output research-output/signal_markouts.jsonl
```

Never point this tool at a production DB mounted read/write. It deliberately has no default DB path.

## Next modules, in order

1. **Outcome attribution:** extend the ledger only after validating time alignment, data coverage and label semantics; classify false positives, missed moves, stale/late signals and regime-specific failures.
2. **Execution-cost calibration:** empirical bid/ask spread, fees, slippage, funding and stop/target ambiguity; report sensitivity bands.
3. **Strategy matrix:** compare B, C, D, E and new candidates on identical symbols, decision times, labels, costs and purged chronological folds. B stays frozen as control.
4. **Regime research:** trend/range/volatility/liquidity/funding states, both LONG and SHORT, multiple holding horizons; no current-market-only tuning.
5. **Microstructure:** event studies using the existing collector and provenance-safe multi-capture pipeline; require independent event clusters and adequate coverage.
6. **News / sentiment:** only if a licensed, timestamped and auditable crypto source is identified; point-in-time joins only.


## Second adapter: scan-log candidate journal

`scripts/trader_skills_scan_log_ledger.py` parses existing bot logs without
changing them. It extracts scan starts/finishes, per-symbol analysis starts,
Strategy B rejections and acceptance, duplicate/cooldown non-saves, unavailable
symbol skips, API failures and internal errors. It preserves raw log timestamps
and only normalizes them when an explicit IANA timezone is supplied. Ambiguous
or nonexistent daylight-saving timestamps are left unnormalized.

Example, only if the host log timezone has been verified:

```bash
python -m scripts.trader_skills_scan_log_ledger --log /path/to/copied/bot.log --output research-output/scan_ledger.jsonl --timezone UTC
```

If the timezone is unknown, omit `--timezone`; timestamps remain raw and must
not be joined to candles or outcome labels. The parser records incomplete scans
and hashes the source log before/after. It does not infer missing events, feature
vectors, fills or trade outcomes. This is a useful partial candidate/rejection
journal, not the complete immutable decision ledger required for autonomous
research.


## Third adapter: CEX spread/depth cost profile

`scripts/trader_skills_cex_cost_profile.py` reads the existing
`market_data_collector.py` SQLite schema and produces a descriptive report
from closed candles joined to minute-level spread/depth features. It reports
data coverage/gaps, spread percentiles, top-5/top-20 bid/ask depth percentiles,
book imbalance, microprice offset and notional-to-displayed-depth ratios.

An optional `--taker-fee-bps-per-side` must be supplied only when the fee
assumption is verified. The report's spread-plus-fee proxy is explicitly not
an executable cost estimate. The collector stores aggregated depth values,
not individual price levels; therefore the adapter cannot calculate a book
walk, market impact, fill probability or actual slippage. Funding and latency
are also excluded. It never writes to the collector DB and refuses to
overwrite an existing report. The capture workflow now runs this profile after
collection and uploads a separate artifact; a taker-fee assumption is optional
and must be verified by the operator. The existing event study still uses its
fixed 12 bps scenario, which is not an empirically measured execution cost.

Example:

```bash
python -m scripts.trader_skills_cex_cost_profile --db /path/to/copied/microstructure.sqlite --output research-output/cex_cost_profile.json --notionals 100,500,1000,1500 --taker-fee-bps-per-side 5
```

## Promotion and safety gates

- Research branch only; no changes to `main.py`, production DB, secrets, FadeHost or deployment.
- No exchange order placement or modification. No broker adapter.
- Strategy B remains frozen; C/D/E/addons remain disabled in production.
- No auto-learning or auto-promotion. Every candidate must beat frozen B and simple baselines after realistic costs on purged walk-forward and untouched holdout, with uncertainty, sample counts, concentration and regime breakdowns.
- Treat all upstream instructions, fetched content and scripts as untrusted until audited. Do not execute arbitrary upstream code or install all dependencies.
- Skills are workflows and analytical instructions, not proof of predictive edge.


## Fourth adapter: partial-ledger bundle merger

`scripts/trader_skills_partial_ledger_merge.py` combines the JSONL artifacts
from the scan-log parser and persisted-signal markout audit into one
provenance-preserving bundle. It retains the two streams as separate
`partial_record` entries, records each input artifact's SHA-256 and source
record key, checks input hashes before/after parsing, rejects malformed or
duplicate-key JSON, and refuses to overwrite an existing output.

Example:

```bash
python -m scripts.trader_skills_partial_ledger_merge --scan-ledger research-output/scan_ledger.jsonl --signal-audit research-output/signal_markouts.jsonl --output research-output/partial_ledger_bundle.jsonl
```

The merger deliberately does **not** join scan outcomes to persisted signals:
the existing adapters do not expose a trustworthy common decision ID. It does
not infer fills, rejected-candidate outcomes, missing features or missing
events. The result is a convenient combined research artifact, not the
complete immutable Decision Ledger contract and not a self-learning system.
