# GOLD SCALPER — signal freshness and manual execution safety

Updated: 2026-12-26
Scope: existing `miniapp/gold-collector/` and `miniapp/gold/` only.
Status: design checkpoint; no runtime changes, D1 migration, Worker deployment, Pages publication, or Telegram subscription changes.

## User requirement

The user intends to execute trades manually on the exchange after receiving GOLD Mini App / Telegram alerts. A directional forecast is not enough: the displayed entry, Bid/Ask, TP/SL and risk/reward must still be valid when the user can act. The system must prefer **NO ENTRY** over a stale or unverified signal. It must not promise profit or zero loss.

## Verified implementation gaps

1. `runScheduledCycle()` calls `collect()`, then `runForecastOnlyCycle()`, then `deliverTelegramOutbox()` once per Worker Cron invocation. `wrangler.toml` configures `* * * * *` (one-minute cadence). This is not a low-latency execution feed.
2. `runForecastOnlyCycle()` creates forecasts on five-minute boundaries using the last stored quote and closed M1/M5 candles.
3. `buildPaperForecast()` permits a quote receipt age up to 90 seconds (`MAX_QUOTE_RECEIPT_AGE_MS`), while the collector's public quote parser rejects quotes older than 15 seconds at collection time. These checks occur at different points; the forecast can still be based on a quote that has aged while waiting for the next forecast boundary.
4. `enqueueForecastAlert()` serializes a static reference price and entry band into Telegram text. It does not bind the message to a final, just-before-send executable Bid/Ask validation.
5. `deliverTelegramOutbox()` retries pending/retry/sending rows with exponential backoff. The current row selection and claim do not join the forecast expiry or current market quote, so an old queued message can be delivered after its useful window.
6. Telegram delivery success only means the Bot API accepted the message; it does not measure when the user saw it or whether the price remained executable.
7. Existing sampled Bid/Ask snapshots (roughly once per collector cycle) are not tick-level execution evidence and cannot validate a precise entry after a delayed notification.

## Target execution-safety contract

Every candidate forecast must have two distinct states:

- **FORECAST**: model predicts a direction; informational only, not a permission to enter.
- **ENTRY_VALIDATED**: a separate, recent executable quote check confirms that the trade is still within its entry constraints and cost/risk gates.

A forecast must never be shown as an actionable trade solely because the model score passed.

### Before an actionable alert is sent

The delivery path must revalidate all of the following against a new quote captured as close as possible to send time:

- forecast is still active and not expired/cancelled;
- quote receipt age is within a strict short TTL (initial design target: <= 2 seconds at validation; this is a target to test, not a claim about current capability);
- exchange timestamp and local receipt timestamp are sane and clock skew bounded;
- LONG entry uses Ask; SHORT entry uses Bid;
- executable side price remains inside the approved entry band;
- spread is below a contract-aware hard ceiling;
- expected net reward after taker fees, spread, conservative slippage and any applicable funding remains positive and above a separately validated minimum;
- TP/SL geometry and minimum contract size remain valid;
- market is not in a disallowed volatility / data-gap / cooldown state.

If any check fails, mark the candidate **STALE / CANCELLED / NO ENTRY** and do not send an actionable alert. Never silently widen the entry band to preserve a signal.

### After Telegram send

- Include forecast ID, side, exact symbol, executable side price (Ask for LONG / Bid for SHORT), quote timestamp, validation timestamp, spread, TP, SL, expected net reward/risk estimate, and a short explicit expiry.
- The Mini App must refresh quote and revalidate on opening the signal; show a prominent **ПРОВЕРИТЬ ВХОД** action/state. The result is a fresh server response, not a cached forecast.
- If the notification arrives after expiry, the app must show **СИГНАЛ УСТАРЕЛ — НЕ ВХОДИТЬ**.
- A revalidation can return READY only while all checks pass; otherwise show a specific block reason and latest quote.
- Do not claim Telegram delivery time equals user receipt time. The user must see quote age and a countdown/expiry, not a false guarantee.
- Outbox retries must never deliver expired or superseded actionable messages. Prefer terminally marking expired rows rather than retrying them.

## Latency architecture decision

The current one-minute Cron + five-minute forecast boundary cannot meet a seconds-level manual-entry freshness objective. Raising the model cadence alone will not solve delivery latency.

A future implementation should separate:
1. **Research / candidate generation** on closed candles (existing research cycle).
2. **Fast quote monitoring** using a supported low-latency public market-data stream or a separately approved service. Avoid tight REST polling that triggers BingX rate limits.
3. **Final validation and alert dispatch** against the latest executable Bid/Ask immediately before send.
4. **User-side revalidation** when opening the Mini App signal, because Telegram transit and notification display delay are outside the collector's control.

Before selecting WebSocket/stream infrastructure, verify the current BingX public stream contract, Cloudflare runtime limits, reconnect/heartbeat behavior, event timestamps, rate limits and operating cost. Do not assume a standard Cron can run every few seconds. Do not introduce paid infrastructure without presenting cost and reliability trade-offs.

## Required tests before any rollout

- quote age at TTL boundary; future timestamp; exchange/local clock skew;
- LONG Ask and SHORT Bid executable entry-side correctness;
- price moves outside entry band between candidate creation and dispatch;
- spread widens before dispatch;
- forecast expires while queued;
- retry occurs after expiry (must not send);
- Telegram send succeeds but delivery is delayed; Mini App revalidation blocks stale signal;
- duplicate/reordered quote events and reconnect gaps;
- market data outage, BingX cooldown, missing contract specs and missing fee/funding data all fail closed;
- TP/SL and net-edge calculation includes conservative execution costs;
- user-facing stale state never displays a green actionable entry.

## Non-negotiable safety

- This work does not enable Paper Engine or real exchange orders.
- No private account/order endpoints or API keys are needed for public-data signal validation.
- No D1 migration, Worker/Cron deploy, Pages publish, secrets change, FadeHost/main change, or PR merge is authorized by this design note.
- Do not call barrier touches confirmed fills or forecast classifications realized PnL.
- Do not promise that any signal prevents losses.

## Next implementation sequence

1. Build pure, deterministic freshness/entry-validation functions and unit tests, without changing production call paths.
2. Add an outbox expiry/cancellation design that can be implemented without unsafe retries; determine whether schema change is necessary only after inspecting the deployed schema.
3. Add a fast market-data path prototype behind tests and an approval gate; measure observed event-to-validation latency and outage behavior.
4. Add Mini App revalidation UI only after the backend contract is stable.
5. Replay and stress-test with realistic quote delay, slippage, spread widening and Telegram delivery delay.
6. Only after evidence and separate approval consider D1/Worker/Pages rollout.


## 2026-12-26 isolated implementation checkpoint

Added `manual-entry-freshness.mjs` and `test-manual-entry-freshness.mjs` on the research branch. The pure gate checks forecast validity/expiry, quote receipt age (2-second default target), exchange/local timestamp ordering and skew, spread ceiling, correct executable side (LONG Ask / SHORT Bid), entry-zone containment and TP/SL geometry. It returns `ENTRY_CHECK_PASSED` only for those checks and explicitly labels the scope as quote/geometry only.

The function is intentionally not wired into the Worker, Telegram outbox, or Mini App. It does not account for fees, slippage, funding, actual fills, nor end-to-end notification transit. Exact-head GitHub Actions lookup for test commit `f789692a2789e982b586e2545398d9e954df443b` returned no workflow runs; tests are therefore not claimed green. No deployment or production change.

Collector Validation workflow now syntax-checks the new module and executes `test-manual-entry-freshness.mjs` (workflow edit commit `966c9f2fb9eeb55da8ea86e7c22304caab4ae81b`). Exact-head workflow lookup returned no runs for that commit; CI remains unverified.
