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

## 2026-12-26 market-stream and outbox hardening checkpoint

### Market-data research

- BingX USDT-M public market WebSocket documentation identifies `wss://open-api-swap.bingx.com/swap-market` and the `{symbol}@bookTicker` channel; the API skill reference reports best bid/ask pushes around every 300 ms. The stream is public and does not require account credentials.
- The target contract is a non-crypto/TradFi GOLD perpetual (`NCCOGOLD2USD-USDT`). Public BingX materials list it among perpetual copy-trading pairs and document separate TradFi trading schedules, but the reviewed material does **not** explicitly confirm that this exact contract is available on the public USDT-M WebSocket `bookTicker` channel. Treat support as unverified until a controlled read-only subscription receives valid GOLD messages and survives reconnects.
- Do not use the Spot WebSocket endpoint for this USDT-M perpetual contract.
- Cloudflare recommends Durable Objects for long-lived WebSocket lifecycle management. However, its WebSocket Hibernation API is for accepted inbound client sockets; outgoing WebSockets do not hibernate and can keep the object active / incur duration charges. On Workers Free, Durable Objects have daily request and duration quotas. A permanently connected feed therefore needs an explicit reconnect, billing and quota design before adoption.
- Current design decision: do not add a Durable Object, change plan, or deploy a streaming service yet. First prove exact-symbol compatibility and measure end-to-end event freshness. If unsupported, evaluate an approved external feed or short-lived read-only REST fallback with strict throttling; never poll aggressively into BingX rate limits.

### Outbox expiry hardening (research branch only)

- Updated `deliverTelegramOutbox()` to mark PENDING/RETRY/SENDING alerts DEAD when their linked forecast has expired.
- Queue selection now joins `gold_forecasts` and selects only rows whose `expires_at > now`.
- The atomic claim repeats the expiry condition, so an expired alert cannot be claimed for a retry even if it passed an earlier queue read.
- No D1 migration is required: this uses the existing `gold_forecasts.expires_at` column.
- Added regression assertions for expiry cleanup, expiry-aware selection and expiry-aware claim in `test/telegram-alerts.test.js`.
- This prevents late retries after forecast expiry. It does **not** yet guarantee a fresh quote at send time, cancel a Telegram send already in flight, or ensure the user receives the message before expiry. Those require the fast feed and user-side revalidation path.

### Verification status

- Implementation commits: outbox change `53cff0aa0b89c9a221022f5349750ccd5626e0db`; regression tests `3610bd6f74b0f318ff0e50b1fb7e495dc081d585`.
- Exact-head GitHub Actions lookup for the test commit returned no runs. Tests are not claimed green.
- No Worker deployment, D1 migration, Pages publication, subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit, or PR merge.

### Additional fail-closed notification behavior

- `enqueueForecastAlert()` now refuses to enqueue a forecast whose `expiresAt` is missing/invalid or already elapsed.
- The Telegram message now explicitly labels itself `ПРЕДВАРИТЕЛЬНЫЙ СИГНАЛ · НЕ ВХОДИТЬ БЕЗ ПОВТОРНОЙ ПРОВЕРКИ`, includes the forecast ID, and says that Bid/Ask is not revalidated at delivery time.
- Regression tests assert both the warning text and expired-forecast enqueue rejection.
- Latest implementation/test commits: `41fbd04331d1d99ce85531026c776d03172f2cd8` and `811b57532f9c36b07b506838c4b581407ae9ab75`. Exact-head Collector Validation lookup still returns no workflow run; do not claim CI success.


## 2026-12-26 provenance aggregation correction and validation

The exact-head Collector Validation run exposed a defect in the stricter provenance guard: it compared every M1 source receipt timestamp to the derived aggregate candle close (M5/M15/H1), incorrectly rejecting valid earlier M1 captures that belong to that aggregate. The correct invariant is per-source: each original M1 capture must be received at/after its own M1 close and by evaluation time.

- resample-m1.mjs now preserves sourceOpenTime for each capture receipt in derived candles.
- gold-ml-features.mjs independently checks that each receipt is at/after sourceOpenTime + 1 minute, that source open time is minute-aligned, and that receipt is not after evaluation.
- Added regression coverage for aggregated source metadata and an inconsistent source-open timestamp.
- An intermediate syntax typo was caught by CI and corrected before the latest run; do not use the intermediate commits as a validated head.
- Final implementation head at this checkpoint: 27a325fd9fcb829f45f6e11547337339f4e492ec.
- GOLD shadow collector validation run #51804692991 completed SUCCESS on that exact head. Static preview build #51804692955 completed SUCCESS. Mini App prototype validation #51804693047 was still running browser dependency / browser checks at the time of this note.
- Worker deploy and Telegram Mini App publication were skipped by approval gates; static preview is a non-production validation artifact only.
- No D1 migration, Worker/Cron deploy, Pages publication, subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit, or PR merge.


## 2026-12-25 — exact-symbol public WebSocket probe

Added a short-lived, read-only BingX USDT-M WebSocket probe for the exact existing GOLD contract `NCCOGOLD2USD-USDT`:

- Script: `miniapp/gold-collector/probe-bingx-gold-ws.mjs`.
- Workflow: `.github/workflows/gold-bingx-ws-probe.yml`.
- The workflow connects to the documented public USDT-M endpoint, subscribes only to `NCCOGOLD2USD-USDT@bookTicker`, handles GZIP frames and Ping/Pong, records acknowledgement/errors, valid Bid/Ask observations, quote-change count, receive intervals and p50/p95/p99 receive-to-receive intervals. It runs for 45 seconds and does not use credentials or private endpoints.
- Probe run #51805140354 was started from commit `0cb1c3555b931d8ea116bcef3c74112cd96526bd`; it remained in progress at the time of this log. No compatibility claim until the completed run and output are inspected.
- Collector validation #51805136555 passed on probe-script commit `0edf15ff2bf8223c29d91a9aed90575be501abc4`; Mini App validation #51805136519 was still running at checkpoint.

### Important timestamp caveat from BingX docs

The current BingX API reference documents `bookTicker` fields `data.T`, `data.b`, `data.B`, `data.a`, `data.A`; however, the same reference explicitly warns that the `ts` field on limited-depth messages is only the server message-construction time, not the matching-engine or source-book update time. Thus local receipt age and server-message age must not be presented as guaranteed source-book age. The probe measures delivery/receipt behavior, not the true upstream age of the book. Before an actionable gate is approved, timestamp semantics for the exact `bookTicker` channel must be verified, and the system must combine it with local receipt TTL, sequence/change behavior, quote sanity, and a final independent check where available. Do not equate 300ms documented push cadence with a 300ms end-to-end execution guarantee.

Official references reviewed: BingX API AI Skills `swap-ws-market` and its `api-reference.md` (bookTicker subscription/payload and timestamp notes).

No production Worker/DO/Pages wiring, D1 migration, Telegram subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit, or PR merge.


## 2026-12-25 — first exact-symbol WebSocket result and cost-aware gate

### Exact GOLD channel compatibility

The first read-only 45-second probe completed successfully: GitHub Actions run #51805140354, workflow `GOLD exact-symbol BingX WebSocket compatibility probe`, commit `0cb1c3555b931d8ea116bcef3c74112cd96526bd`.

Observed results:
- Subscription acknowledgement: code 0 for `NCCOGOLD2USD-USDT@bookTicker`.
- 97 valid Bid/Ask messages, zero malformed quote payloads, zero reported stream errors.
- 8 Ping messages and 8 Pong replies.
- Top-of-book changed twice during the 45-second window (two distinct Bid/Ask states); most messages repeated the same best prices.
- Receive interval p50 397 ms, p95 826 ms, p99 1,198 ms.
- Local receive minus `data.T` p50 120 ms, p95 132 ms, p99 150 ms. This is only an observed timestamp delta; it is not proof of source-book age or executable fillability.
- Last sample in that historical test window was Bid 3644.63 / Ask 3644.64; never reuse it as a live quote.

Conclusion: the exact GOLD symbol is accepted by the public USDT-M WebSocket and returns structurally valid top-of-book updates. The channel is compatible. This is not yet a production freshness guarantee; the short sample and limited price changes require repeated session and reconnect observations. A second probe now exercises three sequential 20-second connections and resubscriptions; run #51805405063 was in progress at checkpoint.

### Cost-aware manual entry prototype

Added `validateManualEntryNetEdge()` to `manual-entry-freshness.mjs` as a second isolated gate after quote/geometry validation. It requires a versioned fee schedule and cost model, explicit funding coverage, entry/exit fee rates, conservative entry/target/stop slippage amounts, cost-model capture time, and an explicit minimum net reward/risk policy. It subtracts round-trip costs from target reward and adds conservative costs to stop risk; missing/stale inputs fail closed.

Regression tests cover complete cost inputs, stale cost model, missing costs, inconsistent funding coverage, uneconomic negative net reward, and missing net-edge policy. Collector Validation #51805442275 SUCCESS on commit `cce2f52b9b79a7e1d5b3e5fbd21b1cb944127061`, including `Manual-entry freshness tests passed.` This remains research-only: no actual account-specific fee schedule or verified slippage/funding estimate has been connected, and the gate is not wired to Worker, Telegram or Mini App.

No production Worker/DO/Pages wiring, D1 migration, Telegram subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit, or PR merge.


## 2026-12-25 — reconnect + REST/depth cross-check and depth VWAP helper

The three-session read-only probe #51805910818 completed SUCCESS on commit `6d544ba259a0bddcfdc970ed1de35f2aab2625ba`.

- Three separate WebSocket connections and three subscription acknowledgements succeeded.
- 117 valid bookTicker messages, zero malformed messages, zero stream errors, 9/9 Ping/Pong responses, zero duplicate/out-of-order `data.T` timestamps.
- This particular 60-second sample had no Bid/Ask changes (one unique top-of-book state); that is not by itself proof of a frozen feed because the independent REST checks immediately afterwards corroborated the same top price and showed fresh server timestamps.
- Receive interval p50/p95/p99: 420 / 1,001 / 1,035 ms. Local receive minus `data.T` p50/p95/p99: 119 / 150 / 158 ms. Treat these as measurements from a GitHub runner, not an end-to-end phone/Telegram guarantee or proof of underlying matching-engine age.
- Contract endpoint returned `status=1`, `apiStateOpen=true`, `apiStateClose=true`, `brokerState=false`; the official BingX broker notice defines `brokerState=false` as permitted (true means prohibited for broker users). Trading Schedule returned `marketStatus=open`, current session `REGULAR`.
- Contract data returned `size=0.0001`, `takerFeeRate=0.0005` (0.05%), `makerFeeRate=0.0002` (0.02%), `tradeMinQuantity=0.0006`, `tradeMinUSDT=2`.
- REST bookTicker returned Bid 3645.08 / Ask 3645.09, server timestamp age 190 ms at read, exactly matching the final WebSocket quote. REST depth snapshot age was 132 ms and top bid/ask prices matched bookTicker. This confirms a fresh, internally consistent REST snapshot at that instant.
- The first REST parser missed the nested `data.book_ticker` response; corrected it in follow-up code. A later probe re-runs the parser and adds premiumIndex/funding context.

### Depth execution estimate

Added `estimateDepthExecution()` as a pure helper. It consumes an explicit requested quantity in the same unit as the order-book depth levels, computes market-order VWAP and slippage for LONG (asks) / SHORT (bids), and fails closed on stale, malformed, unsorted or insufficient depth. It intentionally does **not** convert a USDT notional into contract quantity: the exact TradFi GOLD quantity-unit conversion must be verified before that calculation is used. Tests cover both sides, stale depth, insufficient depth and ordering errors.

Collector validation #51806230211 SUCCESS on commit `e7cfc33418a704013436a869d5a17e4105d51fa2`; Mini App validation #51806230126 SUCCESS; static preview #51806230106 SUCCESS. A newer probe/validation batch was queued after adding premiumIndex data capture. No production Worker deployment, D1 migration, Pages publication, Telegram subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit or PR merge.


## 2026-12-25 — funding, server clock and contract/depth quantity mapping

The extended exact-symbol probe #51806994947 completed SUCCESS on commit `f4ac761a90e17c7b133ffe1f638edbeb7c7238ff`.

- Three WebSocket sessions/resubscriptions succeeded; 109 valid quotes, 9/9 Ping/Pong, zero malformed messages and zero duplicate/out-of-order `data.T` timestamps. One Bid/Ask change occurred during the 60-second observation.
- Receive interval p50/p95/p99: 404 / 909 / 1,069 ms. Receive minus `data.T`: 120 / 153 / 160 ms. The stream is operational, but observed p95 is about 0.9s rather than a guaranteed 300ms end-to-end update; the phone/Telegram path remains unmeasured.
- BingX server-time check: 250ms round trip, local midpoint offset +7ms. REST bookTicker age 282ms (clock-adjusted 289ms), REST depth age 121ms (adjusted 128ms); REST best Bid/Ask exactly matched the final WebSocket quote.
- Contract schedule remained `open` / `REGULAR`; contract status=1 and API open/close flags true. Base contract taker fee 0.0005 (0.05%), maker fee 0.0002 (0.02%).
- `premiumIndex`: mark 3645.82, index 3645.82, last funding rate +0.00005 (0.005%), next funding in about 31.5 minutes at the sample time, funding interval 4h. Positive funding means LONG pays SHORT; funding can still accrue when TradFi markets are closed. Do not treat this one sample as a permanent funding schedule.
- 24h ticker volume/quoteVolume implied quote-per-base multiplier was 0.9989, consistent with turnover being approximately `base-asset quantity × price`. Official BingX market docs state depth levels are base-asset quantities and must not be multiplied by `contracts.size` again. The contract `size=0.0001` converts order contract units into base-asset quantity.
- Added `calculateManualOrderSizing()`: converts a USDT notional into rounded contract order quantity, then into depth base-asset quantity (`orderQuantity × contractSize`), validates min quantity/notional, and supplies the correctly unit-matched quantity to `estimateDepthExecution()`. The depth levels themselves are never multiplied by contract size. This prevents a unit mismatch in market-impact estimation.
- Added `validateManualEntrySnapshot()`, which requires a fresh forecast/Ask-or-Bid quote and a fresh REST depth snapshot whose top prices match bookTicker before net-edge validation. `validateManualEntryNetEdge()` now rejects quote-only inputs; cost-adjusted checks require the combined quote+depth snapshot.
- Collector validation #51807363270 SUCCESS on commit `b383de39b8f8fcee0f40e9612ef78e79b7449d21`. Mini App validation #51807363365 was still running at checkpoint. Worker deployment skipped by approval gate; no production Pages publication.

Official BingX references: public market API skill (`bookTicker`, depth, premiumIndex, server time and tradingSchedule); TradFi guide (market hours, fees and 4–8h funding behavior).


## 2026-12-25 — Telegram send-time freshness gate implemented (research branch)

Added `src/execution-freshness.js` and wired it into the scheduled Telegram outbox path in `src/index.js`.

Before each Telegram message is sent, the Worker now:
1. Confirms the forecast is still a non-expired `SIGNAL` and reads the existing contract-spec row (no migration).
2. Reads BingX Trading Schedule and requires `marketStatus=open` plus a current `REGULAR` session.
3. Measures exchange server-clock offset and round-trip time.
4. Fetches the exact GOLD public `bookTicker`, waits 1.2s to respect per-IP endpoint limits, then fetches depth.
5. Corrects exchange timestamps into the Worker clock domain and requires quote and depth event age/receipt age <=2s, quote/depth receipt skew <=1.5s, matching best Bid/Ask, acceptable spread, and executable LONG Ask / SHORT Bid inside the forecast entry band.
6. Sends only after the check passes. The message includes the Bid/Ask, spread and quote age and warns that Telegram transit can still make it stale; user-side revalidation remains mandatory.

Fail-closed outbox behavior:
- Permanent no-entry reasons (expired, market not in regular session, price outside entry band, stale/mismatched depth, wide spread, stale contract specs) mark the row DEAD and do not send.
- Transient BingX transport/rate-limit failures mark RETRY; every retry re-runs the complete validation.
- If the validator is not wired, the row is marked DEAD rather than silently sending an unchecked alert.
- Successful validation is refreshed if a cached snapshot is older than 1.5s before another recipient is processed.

Implementation commits include `bb9ffb63b81f8c7b5bdc2cf2a3fee417d0500377` (validator), `9618f6594b3fdc330c8386d3c9282abde0351861` (outbox gate), `73bb6c34884e0e1f47d0f11843ef8af8035df80d` (Worker wiring), `99d374231374524dacb736515f7b68eea33b61c4` (exchange event-time freshness), `08d5c6ae5358a55856b9f623f8201cce6418c595` (regular-session requirement), and `6ee3ea9c1e762f67e6c560bdf1befbe0e76eefe0` (transient retry handling). Regression tests cover quote/depth age, event-time staleness, market session, outbox suppression, retry, and fail-closed missing validator.

Exact-head Collector Validation #51808840888 SUCCESS on `055c5be0d6bafaea365a5086eb93f8f06462868f`. Static read-only preview #51808840894 SUCCESS. Mini App prototype validation #51808840938 was still running browser dependency/browser checks at checkpoint. Worker deployment #51808840906 SKIPPED by approval gate; production Mini App publication #51808840990 SKIPPED. No D1 migration or production runtime change.

### Still required before the feature is usable end-to-end

- Add the user-side Mini App `ПРОВЕРИТЬ ВХОД` flow, linked to a forecast ID, with a notional/quantity input and the same fresh quote/depth/net-edge/funding checks at the moment the user is ready to enter.
- Show explicit `НЕ ВХОДИТЬ` reasons and automatically expire the validation after the short freshness window.
- Replay and measure real Telegram send-to-open latency on iPhone/Telegram; server-side validation cannot control Telegram transit or exchange execution.
- Re-audit Telegram subscription state before enabling delivery. The last known D1 audit showed zero enabled GOLD subscriptions; this was not changed in this work.
- Only after Mini App tests and the end-to-end checks pass, request separate approval for Worker deployment and Pages publication.


## 2026-12-25 — First Mini App manual revalidation flow

A read-only endpoint and UI control are now implemented on the research branch:

- `POST /api/entry-check` accepts only a forecast ID, fetches the forecast from D1 itself (the browser cannot supply or alter entry/TP/SL fields), and runs the same final exchange validator used by Telegram delivery.
- Server-forecast rows show `ПРОВЕРИТЬ ВХОД` only for unresolved, unexpired SIGNAL forecasts. Expired forecasts are visibly disabled; resolved outcomes do not show an entry control.
- The UI displays `НЕ ВХОДИТЬ` on failed checks, with localized reasons for expired forecasts, closed sessions, stale quote/depth, mismatched book, excessive spread, price outside the forecast entry band, unavailable BingX and other failures.
- A passing response displays executable side (LONG Ask / SHORT Bid), Bid, Ask, spread and quote age. It explicitly says the snapshot is not a fill guarantee and price must be checked again at the exchange before submitting a manual order. A successful result is automatically marked expired in the UI after one second so an old green result is not left on screen.
- The validator fetch order was reversed: depth first, wait 1.2s for the public REST rate limit, then fetch bookTicker last. This keeps the executable Bid/Ask as fresh as possible at response time while still enforcing depth/quote time skew and freshness.
- Added Worker route integration coverage with a mocked D1 forecast/contract spec and mocked BingX schedule, server time, depth and bookTicker. The Collector validation workflow #51809533390 passed on `936f249f2d1d5482217e69d5eb1246f0c5abc386`, including the new endpoint test. Mini App browser validation #51809533355 was still running mobile WebKit at the latest checkpoint; a follow-up UI guard commit `dbe0dc857b21b21591c26a03410ac41efe338798` limits the control to unresolved forecasts.

This is the first manual revalidation MVP, not yet a full net-edge calculator: user-entered notional sizing, exact account fee schedule, exit-side slippage, funding horizon and post-notification latency calibration remain to be integrated. The server response cannot guarantee that Telegram transit or exchange execution will preserve the displayed price. No Worker deployment, D1 migration or production Pages publication was performed.


## 2026-12-26 — fail-closed contract metadata and sizing regressions

- Audited the notional-aware manual-entry path. Fixed a JavaScript null-coercion defect: a missing public taker fee (null) was previously converted to numeric zero in the response. It is now represented as null / unavailable, never as a free trade.
- Invalid notional is rejected before any BingX request. A notional-based sizing check now requires explicit contract size, quantity precision, minimum quantity and minimum notional fields; missing values return CONTRACT_SPECS_INCOMPLETE. Missing or malformed taker-fee metadata cannot be interpreted as zero.
- Added regression coverage for invalid notional (no upstream calls), successful quantity/VWAP calculation remaining NO_ENTRY, missing fee metadata, missing contract sizing metadata, missing price precision, and insufficient visible depth. The Mini App now explains incomplete contract metadata in Russian.
- Exact-head Collector Validation and Mini App Validation must pass before these changes are treated as verified. This is still research-branch code: no Worker deploy, Pages publish, D1 migration, Telegram subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit or PR merge.
- Remaining execution-safety blockers: exit-side slippage stress model, account-specific fee verification (or conservative explicitly labelled public fee fallback), fresh premiumIndex/funding coverage, net-edge policy integration, and latency/replay testing. Until all are covered, user-facing decision remains НЕ ВХОДИТЬ.


## 2026-12-26 — live premiumIndex / funding-window gate (research branch)

- The user-side and pre-send read-only validation now fetches BingX USDT-M `premiumIndex` for the exact contract `NCCOGOLD2USD-USDT`.
- It validates symbol, mark price, latest published funding rate, next funding timestamp, funding interval (1/2/4/8 hours), update timestamp and a 60-second freshness bound. Freshness is rechecked at the final validation timestamp, not only when the response arrives.
- The latest `lastFundingRate` is explicitly treated as the latest updated rate, not a guaranteed estimate of the next settlement. The API's `nextFundingTime` is treated as a settlement timestamp.
- If settlement may occur before forecast expiry plus a five-minute safety buffer, the validation returns `FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW` and suppresses the pre-send alert as well as the manual-entry check. Missing, stale or malformed funding data fails closed.
- The Mini App explains the block and displays the latest rate and time remaining while explicitly labelling that rate as non-predictive.
- This is not a full funding-cost calculation: if the user holds beyond the defined signal horizon/buffer, a later settlement may still apply. The model therefore never treats this check as proof that funding is irrelevant. It remains `НЕ ВХОДИТЬ` until exit slippage and full cost coverage are validated.
- Added regression fixtures for fresh funding, stale update time, LONG/SHORT payment direction, settlement within the hold window, and suppression of a pre-send alert.
- Exact-head Collector Validation and Mini App Validation for commit `82f0073f87eb3d95af299d835e63997e597fedd0` are running; do not mark them passed until completed.
- No production Worker deploy, Pages publish, D1 migration, Telegram subscription change, Paper Engine activation, real orders, secret change, FadeHost/main edit or PR merge.


### Follow-up test-fixture correction and validation

- The first funding test run exposed an unrelated integration-fixture gap: the existing Worker route test mocked trading schedule, server time, depth and bookTicker but not the newly required premiumIndex endpoint. The dedicated funding tests had passed; the Worker integration test correctly failed closed on the missing mocked response.
- Added a realistic premiumIndex fixture with a fresh update timestamp and a next settlement outside the signal hold window.
- Collector Validation #51819235699 passed on exact commit `276412796d6e0cf298d22a299000fc7c9ab708ea`; Static Preview #51819235768 passed. Mini App Validation #51819235674 was still running browser setup at the checkpoint.


## 2026-12-26 — VWAP-aware entry-band and TP/SL geometry

- The notional-aware manual check now recalculates gross reward and risk using depth-derived entry VWAP, not only the top-of-book Ask/Bid. Entry VWAP must itself remain inside the forecast entry band; otherwise it returns `VWAP_OUTSIDE_ENTRY_ZONE`. If VWAP breaks TP/SL geometry, it returns `INVALID_TP_SL_GEOMETRY_AFTER_VWAP`.
- The UI displays gross R/R at VWAP as informational only and explicitly notes that it excludes fees and exit execution costs. This remains a hard `НЕ ВХОДИТЬ` state until complete net-cost coverage exists.
- Added regression coverage where top-of-book remains inside the entry band but consuming deeper asks pushes VWAP outside the band; the check must reject it.
- Collector Validation for test commit `d48058471f934e68357bb0fdca747112250f36f8` and Mini App Validation for UI commit `e3e2c256c575bb98ffa672a18ab6979d0e64b77c` were running at the checkpoint.


### Final backend validation checkpoint

Collector Validation #51819390036 completed SUCCESS on commit `d48058471f934e68357bb0fdca747112250f36f8`. This includes the funding gate, worker integration fixture, VWAP entry-band check and its regression test. Mini App Validation #51819399597 was still installing browser dependencies at the latest status check; no UI validation success is claimed yet.


## 2026-12-26 — net-edge input consistency hardening

- `validateManualEntryNetEdge()` now recomputes expected gross reward and risk from the forecast direction, TP/SL and selected entry price. It rejects if caller-provided reward/risk distances do not match (`ENTRY_GEOMETRY_MISMATCH`).
- Optional `quoteCheck.entryPrice` supports a depth-VWAP-derived entry price; when supplied it must remain within the forecast entry band. The quote side must match forecast side.
- Net-edge stage now rechecks quote receive/event timestamps, forecast expiry binding, forecast lifetime and clock skew. It rejects stale quote snapshots and a quote snapshot reused with a different forecast expiry.
- This is still a pure helper and is not connected to the production/user-side endpoint. No cost model or exit slippage values are fabricated. No entry authorization is produced by the live endpoint.
- Regression tests cover tampered reward distance, mismatched side, VWAP outside band, expired forecast, stale quote and forecast-expiry mismatch.
- Exact-head Collector Validation #51819932127 was queued and Mini App Validation #51819932128 was running on commit `f5ffb3ad4afbd6544d49e95c79c081f7abad3932` at the checkpoint. Prior UI validation #51819399597 passed on the earlier UI commit; it does not cover these latest helper changes.


### CI update

Collector Validation #51819932127 passed for code commit `f5ffb3ad4afbd6544d49e95c79c081f7abad3932`. Mini App Validation #51819932128 remained in progress during browser dependency installation at the latest checkpoint. A docs-only follow-up head `0d72cf1bc0bb2cb276d3f4552eaa4d86cb6000d8` triggered a new Collector Validation #51819980596. No production deployment or publication was authorized or performed.


## Historical depth data gap

Current persisted `gold_quotes` stores only top-of-book Bid/Ask and quantities; it does not preserve the levels behind the best prices. Consequently historical exit-side VWAP and slippage cannot be calibrated from current D1 history. A design-only proposal for append-only top-20 depth capture, with point-in-time replay safeguards and acceptance criteria, is documented in `DEPTH_HISTORY_PROPOSAL.md`. No migration or collector request was added; a separate approval is required before implementation.

## Order-book depth history capture (2026-12-26; implementation pending schema gate)

- Added collector-side validation and one snapshot write per successful collection cycle for BingX public depth (up to 20 levels per side).
- Stored event timestamp, request start, response receipt/capture timestamp, bid/ask level arrays, SHA-256 payload hash, collector run ID, endpoint and collector version in proposed `gold_depth_snapshots`.
- Parser rejects stale/future depth, crossed books, unsorted levels, non-finite/non-positive prices or quantities, malformed sides and non-monotonic request/response timestamps.
- Integration and SQLite tests cover append-only run linkage and malformed/stale snapshots.
- New migration is `migrations/0007_order_book_depth_history.sql`; config is `wrangler.depth-history-migration.toml`; a dedicated environment-gated workflow applies only this migration.
- The worker deploy workflow now requires the depth table alongside the existing provenance/forecast-lineage schema.
- The Collector change must not be deployed until migration 0007 is successfully applied and verified. Until then the deployed Collector remains on its prior schema-compatible version.
- Even after capture begins, the first snapshots only start a new history; there is no backfill. Exit-side slippage calibration needs adequate forward-collected data and walk-forward validation. All manual-entry checks remain `НЕ ВХОДИТЬ` until full net costs are covered.


## 2026-12-26 — depth-history deployment status correction

The earlier sections labelled depth-history capture as pending are superseded by the completed rollout recorded in `DEPTH_HISTORY_PROPOSAL.md`: migration 0007 was applied and verified, and the isolated Collector Worker deployment #51821031001 succeeded. The first export contained one depth snapshot. The follow-up audit did not obtain a newer export, so current sample size and continuity remain unverified. This does not change the execution decision: manual checks remain hard `НЕ ВХОДИТЬ` until exit-side slippage and all round-trip costs are adequately validated. No Pages production publication, Paper Engine activation or real trading is implied.
