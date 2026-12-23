# GOLD SCALPER — continuous trade-cycle direction and single-position ledger

Date: 2026-12-23

## User's clarified end goal

The user delegated technical decisions and clarified the actual product objective: GOLD SCALPER should support continuous manual trading sessions by repeatedly evaluating the market, selecting an appropriate 1/5/10-minute (or evidence-supported) horizon, issuing LONG/SHORT forecasts, tracking outcomes, and presenting the next qualifying setup after the previous virtual trade closes. Signal quality matters more than signal frequency. No forced trades during poor conditions.

The user asked to preserve the full project context in structured `chat_history/`, `chat_history/INDEX.md` and `planned_tasks/` records. These are concise project summaries, not verbatim exports of every ChatGPT message.

## PR #284 chart and research review completed

- PR #284 merged into `research/telegram-mini-app` at `e497ad2b0d78c0f0792b4dd30fbf362f8542df88`.
- Exact PR head: `0e42266d99adff8d52e8e1c7c72f9ce7c67213f9`.
- Mini App CI #51313638826 passed; API validation #51313638780 passed. Earlier exact-code head validation #51312152669 also passed Chromium/mobile WebKit and static/security checks; live proxy smoke was skipped.
- PR scope: 11 files (GOLD chart, tests, research literature and history/task docs). No Worker, collector, production runtime, DB/schema, strategy/risk or order code. No Pages publication.

## Important code audit finding and correction in progress

The existing local `paper-performance.js` independently scored every resolved directional forecast. That would overstate the virtual ledger if future 1m/5m/10m forecast streams overlap, and would violate the user's explicit one-active-virtual-trade rule.

Created branch `feature/gold-single-position-ledger` from `research/telegram-mini-app` and changed:
- `paper-performance.js`: chronological single-position lifecycle replay; overlapping forecasts remain in forecast history but are excluded from PnL; pending trades reserve the slot; DATA_GAP occupies its stated horizon but contributes no PnL; a new forecast may be selected exactly at prior expiry.
- `paper-performance.test.mjs`: tests for overlap, opposite-side suppression, pending reservation, expiry reopening and DATA_GAP release.
- `gold.js`: shows the count of overlapping forecasts suppressed from the virtual ledger.

Exact commits:
- `7afb323155ea569e8d6a2626fb763dee1e8c1cd2` performance logic.
- `68c023ef9c89be553bbfcb8720130d31e1962366` tests.
- `f28d0025e7d8a71f7de19e08f86070e28a7c9a7a` Mini App display note.
- `5c380738d629ae2b2beab89e73262689974a71ba` actual-resolution-time slot release; `6668857744c3355fdb903c493d667dfc44083886` early-close regression test.

Focused Node tests passed locally, including early TP/SL release. Exact-head Mini App CI #51315297081 was still running at last poll; read-only API validation #51315297123 passed. The PR is not merged or published.

## Current limitations and next work

- Forecast generator is still 5-minute only, local to an open page, and stores up to 2,000 rows in localStorage. It is not a durable server-side trade state machine and does not run while the page is closed.
- Current technical score/scenario is heuristic, not a validated signal. No evidence currently justifies promoting it or choosing among 1m/5m/10m.
- Performance calculator still omits spread, slippage, funding, latency, liquidation and verified fills. Display remains a simplified hypothetical estimate.
- Build a common historical GOLD replay harness and independent 1m/5m/10m candidate models; compare on the same contract data, costs, walk-forward folds and untouched holdout. Do not tune against the final holdout.
- BingX's official notice says GOLD(XAU) supports 24/7 trading but can still be temporarily closed or delayed because of external data instability/holidays; live contract status must gate the cycle. Official product page labels GOLD(XAU)-USDT. The API symbol and long-history availability still require live metadata verification.
- Confirm the exact BingX GOLD contract and historical data availability before any strategy inference. D1 collector remains blocked by Cloudflare account API code 10000; no claim of ongoing historical capture.
- After validation, build durable event lifecycle `FORECASTED -> OPEN_VIRTUAL -> CLOSED_TP/SL/EXPIRY/UNRESOLVED`, preserving one active position and immediate re-evaluation after close.
- No production code, DB/schema, Strategy A/B, risk/leverage, FadeHost, private/account API, real orders or Pages publication changed.


## Follow-up — early barrier-close timestamp correction

- User clarified that the next setup should follow the completion of the previous virtual trade, not wait for an arbitrary fixed 5–10-minute delay. The intended cadence is continuous re-evaluation after TP/SL/expiry, with no forced trade when no validated edge exists.
- Found that the 5m forecast resolver only evaluated after the full horizon and always set `resolvedAt = expiresAt`, even if TP/SL had already been touched in an earlier closed 1m candle.
- Corrected the resolver to process each completed 1m candle after a 30s close grace, stop at the first TP/SL touch, stamp the actual candle-close time, and retain conservative SL-first handling when both barriers are inside one candle. Added `horizonMinutes: 5` to forecast records.
- Regression tests now cover early TP close, close grace, and a real missing-candle case without a prior TP/SL. The first test run exposed that the old DATA_GAP fixture accidentally hit TP before the missing candle; the fixture was corrected to remain inside the barriers.
- Local Node tests passed for the forecast stream and single-position ledger; JavaScript syntax checks passed. GitHub exact-head Actions are not yet visible for the final test commit `94e7e18cd270b5a0459286bb8982ba7b1e4d9cc4`; PR #285 remains open and must not be merged before fresh exact-head CI.
- Next: validate final head, then implement independent 1m/5m/10m research candidates and durable state. Current generator remains 5m-only, foreground-only and localStorage-backed.


## Final code checkpoint for this session — 2026-12-23

- Added regression coverage for early SL and same-candle TP+SL ambiguity (SL-first). The initial fixture did not cross the ATR-scaled stop; adjusted the synthetic candle beyond the actual calculated barrier and reran successfully.
- Final code/test checkpoint: `f147d75a9964977b731af53fed2e50f300510cd3`. Local Node tests passed for forecast-stream and single-position ledger; `node --check` passed for forecast stream source/test.
- Latest code changes are not yet covered by a visible GitHub Actions run. PR #285 remains open; no merge or Pages publication.
