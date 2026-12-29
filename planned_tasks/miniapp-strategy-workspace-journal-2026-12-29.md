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

## Source inspection result
- Inspected `main.py` on the production `main` branch. It defines the SQLite `signals` and `signal_events` tables, but contains no FastAPI/aiohttp HTTP server, no `/api/v1/me/signals` endpoint, no Telegram Mini App `initData` verification, and no `FADEHOST_API_ORIGIN` configuration.
- The current bot uses aiogram long polling. A schema in SQLite is not a reachable read-only API and does not prove that the Worker can safely access the live FadeHost database.
- The Worker private-signal proxy remains inert without an upstream origin and does not itself prove owner authorization. Do not configure or activate it until a separate authenticated read-only service is designed and approved.

## Next technical inspection
Proceed with a read-only Strategy B rule profile sourced from the current `main.py` code, while preserving Strategy A and keeping C/D/E disabled. Build the first Journal increment as local-only research notes, clearly separated from bot signals and GOLD shadow forecasts. Keep personal signal integration as a separate future task requiring an authenticated upstream API and explicit approval. Do not make production configuration changes.

## Implemented in the current draft
- Added a read-only Strategy B rule profile to the Strategy tab, sourced from main.py v10.2.2. It shows required timeframes/candle coverage, trend alignment, BOS/sweep trigger, ADX/ATR/volume/extension filters, raw score and RR/quality thresholds, and market-vs-level entry logic. It explicitly says this is source-code description, not runtime telemetry.
- Corrected the Strategy B card, Overview diagnostics, and Settings disclosure so they no longer imply that the personal signal feed is connected.
- Added local-only research notes in the Journal tab: three note categories, 1,200-character bound, 50-entry cap without silent eviction, safe text rendering, localStorage persistence, and deletion. The UI states notes are not sent to the bot or Worker and are not signals or trades.
- Added browser coverage for note persistence/deletion/XSS-safe rendering/no API requests, Strategy B rule-profile content, and disconnected personal-signal state. Full browser run #52465173124 passed; the subsequent 50-entry-cap hardening is under final run #52465332376.


## Final validation
- Full browser validation #52465332376: SUCCESS on code head `b15a936d2314a5b86d7204000aeeba694ae6bf61`, including both Mini App browser engines, Strategy B/personal-signal assertions, and local journal assertions.
- Worker validation #52464446981: SUCCESS on `63c26d63d881866cb5e6289deadbeb902c12e557`.
- The personal signal feed remains intentionally disconnected because production main.py has no HTTP API or Telegram initData verification. No production service/configuration changes were made.


## Session research report repair
- Removed the invalid literal escaped-newline suffix from the historical session report JSON. Browser validation #52465713118 passed on `e803f33f5cded61d66a426fe8ec4d1b3252b5b3a`, including 365/180-day period and cost sensitivity controls for all three sessions.
