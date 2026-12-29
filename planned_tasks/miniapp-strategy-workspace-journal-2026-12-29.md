# Mini App Strategy Workspace and Journal — next implementation slice
Date: 2026-12-29
Branch: feature/miniapp-trade-flow-20261229
Status: implementation plan; no production changes.

## Objective
Turn the existing Strategy tab into a useful research workspace and the Journal tab into a truthful, auditable record without fabricating strategy performance or activating private data access.

## Strategy workspace
- Preserve Strategy A as an unchanged control. Do not edit the main bot's strategy code or configuration.
- Show Strategy B as the current strategy only where the state is supported by an explicit, reviewed source; do not invent indicator values, parameters, live state, or validation dates.
- Keep C/D/E as disabled research hypotheses unless a separately approved config explicitly says otherwise.
- Separate strategy definition, validation evidence, and live operational state. Never imply that a static strategy description proves current deployment.
- Provide timeframe/symbol context only from verified Mini App market data. Do not infer strategy decisions from generic market context.
- Performance metrics remain unavailable until sourced from a reproducible, chronological out-of-sample or paper ledger dataset with costs and provenance. Do not fill empty charts with demo percentages.
- A candidate comparison should include sample size, independent date clusters, fee/slippage assumptions, drawdown, expectancy, profit factor, fold consistency, and per-symbol/regime slices only when measured.

## Journal
- Keep the existing personal Telegram signal feed separate from GOLD SCALPER observations and research notes.
- Current frontend loadBotSignals() intentionally renders an unavailable state and makes no private API requests. Do not turn it on by simply calling the Worker route.
- The Worker has an allowlisted private /api/v1/me/signals/... proxy that requires FADEHOST_API_ORIGIN; this is not proof of a configured, authenticated, authorized, or safe live backend.
- Before any personal signal feed is activated, inspect the actual upstream API implementation and prove raw Telegram initData verification, auth age, owner allowlist, no-cache behavior, strict schema projection, rate limiting, and generic failure handling. Do not assume the FadeHost SQLite file is shared with the Worker.
- Journal entries should distinguish: delivered bot signals, GOLD shadow forecasts, paper-ledger outcomes, research hypotheses, and manual notes. Never represent a forecast as a trade or paper outcome as an exchange fill.
- Keep one active virtual GOLD trade maximum in the virtual ledger. Opposite forecasts remain separate observations and must not mutate that active trade or balance.

## Acceptance tests
- Strategy A stays unchanged; Strategy B is not silently modified.
- C/D/E remain disabled by default.
- No fake performance metrics or calibrated probabilities without supporting evidence.
- Private signal API is not called while auth/upstream readiness is unproven.
- GOLD and crypto journal entries are visually and structurally isolated.
- Empty, partial, stale, unavailable, and error states are explicit.
- No orders, account keys, FadeHost DB changes, D1 writes, Worker deploys, or Pages publication.

## Next technical inspection
Review the current Mini App Strategy and Journal UI, the private Worker route, the API contract, and available read-only signal schema. Decide whether the next safe deliverable is (a) a read-only strategy metadata/evidence workspace using already verified data or (b) a separate, independently reviewed private-signal integration design. Do not make production configuration changes.
