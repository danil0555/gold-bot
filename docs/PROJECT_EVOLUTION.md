# GOLD BOT Mini App — development evolution and lessons

**Evidence scope:** committed plans, source, tests, workflow definitions and dated session reports in the repository. This is a reconstruction of documented project evolution, not a verbatim audit of every ChatGPT message. Undocumented conversational decisions may be missing.

## 1. Product intent — 2026-12-20

The Mini App began as a mobile-first, read-only trading terminal rather than an order-entry product. The product blueprint established five workspaces:
- Overview: selected market, watchlist, bot status and data freshness.
- Chart: price/volume and structure.
- Flow: executed trades and order-book depth as separate data types.
- Strategy: transparent strategy evidence, not live execution.
- Journal: delivered signals and event/audit history.

Settings were intentionally secondary to the main navigation. Market metrics were expected to carry source, timestamp, interval/window, units and freshness. Uncalibrated probabilities and invented signals were explicitly rejected.

**Design principle:** prioritize decision-quality and data provenance, not indicator count.

## 2. First visual system — 2026-12-20

The first five-workspace UI was judged visually weak on iPhone: too many equally weighted cards, small typography, generic navigation glyphs and excessive decoration. The redesign moved to a restrained graphite/gold palette, stronger hierarchy, native system fonts and inline SVG navigation while preserving DOM IDs and existing JS hooks.

**Lesson:** visual polish is part of product correctness on a constrained Telegram WebView, but redesigns should preserve stable DOM contracts and be tested in both Chromium and mobile WebKit.

## 3. Data integrity and access model — 2026-12-22

The project then formalized API boundaries:
- Static client must never receive bot tokens, BingX private credentials, SQLite files or raw user tables.
- Telegram identity must be validated server-side from signed raw `initData`, with freshness checks.
- Public market data and recipient-specific personal data are different trust domains.
- Missing/stale data must remain missing/stale rather than be replaced with plausible demo numbers.
- Performance views must not infer fills or PnL from a signal status.

The main branch later gained `scripts/signal_api.py`: read-only SQLite access, query-only enforcement, HMAC/freshness validation, active-user check and recipient-scoped signal reads through confirmed sent outbox deliveries.

**Lesson:** CORS is not authentication; a static page must never be the authorization authority.

## 4. Separate GOLD SCALPER module — 2026-12-23 onward

GOLD SCALPER was defined as a separate short-horizon research module, not a change to the main bot's Strategy B. The plan required exact BingX contract verification, short holding horizon, multi-timeframe context, realistic costs, conservative same-candle SL-first treatment and no look-ahead.

The project later added an isolated GOLD collector/forecast service and D1 research store. It is separate from the main bot SQLite database and should remain separate from the public Pages artifact.

**Lesson:** never conflate XAU/GOLD contract variants, research forecasts, paper execution, actual exchange fills or main-bot strategy state. Validate contract identity and freshness before displaying executable-looking quotes.

## 5. Multi-market extension — 2026-12-27

The shell evolved to support GOLD plus selected crypto observation markets (SOL, SUI, ETH) without copying GOLD forecasts or virtual ledger to crypto. A past-only movement detector was designed to discover compression, impulse, breakout and failed-breakout events independently of LONG/SHORT direction.

**Lesson:** broad opportunity discovery and trade admission are separate concepts. Do not silently convert an event detector into a hard entry filter or display unvalidated forecasts on markets that only have public context data.

## 6. Flow WebSocket and lifecycle hardening — 2026-12-29

A selected-symbol public BingX trade stream was added after checking the official GZIP frame, Ping/Pong, subscription acknowledgement and aggressor-side semantics. The client was constrained to one selected symbol and one subscription, with bounded deduplication and reconnect handling. REST remained a fallback, and source changes must not mix rows without proven cross-source trade-ID equivalence.

Subsequent lifecycle work addressed pagehide, hidden tabs, offline state, pageshow/bfcache restoration, stale response generations, symbol changes and WebSocket stop/reconnect behavior. Duplicate trade IDs and symbol cross-contamination received explicit regressions.

**Lesson:** browser lifecycle is part of data correctness. A hidden or resumed WebView must not silently display stale stream state as live.

## 7. Protected Personal Signals client — 2026-12-30

A default-off client was prepared for the main branch's existing protected signal API. It requires signed Telegram `initData`, sends it only in a request header, and distinguishes 401, 403 and unavailable API. It never substitutes demo data for missing private data and labels outcomes `NOT_TRACKED`.

A separate regression fixed an asynchronous tab race: switching Active/History while a request was in flight could drop the new request and mislabel stale results. The fix captures requested state, discards stale responses, queues the latest tab selection and resets pagination. Exact-head research-branch run #52639579426 passed both Chromium and mobile WebKit plus other required checks.

**Lesson:** capture UI selection before `await`; stale responses must never be rendered under a newer filter/tab.

## 8. Structural integration problem discovered — 2026-12-30

The long-lived `research/telegram-mini-app` branch diverged substantially from main (compare at audit: 1,658 ahead / 289 behind). Main already had a partial `miniapp/` tree for GOLD modules and Collector, but not the top-level Telegram shell or Worker. Two overlapping GOLD files differed between branches.

The clean integration approach therefore:
- starts from current main;
- imports only reviewed shell/runtime/test files;
- preserves main's existing `paper-ledger.js`, `scenario-engine.js` and Collector;
- keeps Pages and Worker deployment workflows out of the first integration;
- builds a non-production static artifact with an explicit allowlist;
- omits `FADEHOST_API_ORIGIN` from the clean Worker Wrangler config. The research branch config contained a FadeHost URL, which could have been applied by a public Worker deployment. The clean branch deliberately fails closed until a separate personal-API approval and host preflight.

The original research Pages workflow copied root `index.html`, `styles.css`, `app.js` but the HTML also referenced `trade-ws.js`. The new clean-branch artifact assembly explicitly includes and asserts `trade-ws.js`.

**Lesson:** before copying a feature, compare full file paths, content hashes, dependency references and artifact copy commands. A directory existing on main does not prove that the same product shell exists there.

## 9. Process changes adopted

1. One canonical quick-start, project map and current-state snapshot; do not make future sessions reread every report.
2. Live GitHub state outranks stale docs and memory.
3. Keep research branches isolated; use clean-main file imports for feature recovery.
4. Record source SHA for imported components.
5. CI workflows should run on code changes, not documentation-only edits.
6. Artifact assembly must verify every referenced local script/module and explicitly exclude Worker, Collector, tests and secrets.
7. Keep deployment workflows separate from validation workflows.
8. Test async UI race conditions with delayed fixtures.
9. Keep production and private-data activation gates default-off until separate approval and operational preflight.
10. Every report separates source validation, unit tests, browser tests, live upstream smoke, artifact build, deployment, reachability and real-device validation.

## 9A. GOLD collector integration boundary discovered during clean-branch review

The imported GOLD page configures two separate backends: the market Worker for `/api/v1/gold/*`, and a separate `gold-paper-api` origin for forecast history, entry checks and POST alert operations. The initial clean import omitted the matching collector source, so the client/server route contract could not be reproduced from the branch. This was corrected by selectively importing the runtime, migrations 0001–0007 and focused tests from research checkpoint `7d4c1215328b377046b564d6ec2416e337290e86`; a route-contract test now checks the Mini App's paths and methods against the Worker. GET-only smoke #52648351112 confirmed `/health` and `/api/forecasts` were reachable on 2026-12-30, reporting 311 forecast rows and `paper_engine_enabled=false`. It did not test POST routes, Telegram subscriptions/delivery, active Worker version, Cron continuity or full D1 integrity. The historical deployment workflow still checks out `feature/gold-scalper-module`, so source reproducibility does not authorize or prove deployment.

**Lesson:** every client feature needs an explicit dependency manifest: origin, routes, source repository/branch, deployment workflow, backing store, authentication, health evidence and current operational status.

## 10. What is not yet proven

- This repository audit is not a full transcript audit; it covers committed summaries and source evidence.
- Clean integration exact-head CI #52646599500 passed on `10f8c1ffae6a34893b63617f5f331e9888a8a19f`; this validates the imported code, Worker tests and static-reference audit, not production activation or physical Telegram WebView.
- No physical iPhone Telegram WebView check has been established by CI.
- Production Worker route/config and FadeHost personal API listener activation are not proven by a local source test.
- No verified signal outcome/PnL tracking exists in this client.
- Pages publication and Worker deployment for this clean integration have not been approved or performed.
