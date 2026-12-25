# GOLD SCALPER — notional sizing and entry-depth estimate
Date: 2026-12-25
Branch: `research/telegram-mini-app`

## Implemented
- Extended `validateForecastForDelivery()` with an optional manual position notional. Existing Telegram pre-send calls omit this argument and retain their existing behavior.
- Reads the full current `contract_specs` row, including contract size, quantity precision, minimum quantity/notional and public taker fee rate.
- For a user-entered notional between 2 and 5,000 USDT, calculates rounded-down BingX contract quantity and corresponding base-asset depth quantity using `calculateManualOrderSizing()`.
- Estimates entry VWAP and visible-book slippage with `estimateDepthExecution()`. Depth quantities are consumed as base-asset units; contract size is applied only by the sizing helper.
- Deliberately returns `NO_ENTRY / NET_COSTS_NOT_FULLY_COVERED` after displaying sizing and entry estimate. Exit-side slippage, verified account-specific fee schedule and funding coverage are not yet established. A visible public taker fee is informational only and does not complete net edge.
- `POST /api/entry-check` accepts optional `notionalUsdt`, validates the 2–5,000 USDT range and passes it to the server validator.
- Existing server-backed forecast cards now include a USDT notional input and send it with the D1 forecast ID. UI explains the calculated quantity/VWAP and explicitly says exit slippage/funding are not covered.
- Added input styling.

## Commits
- `b40ab148a43fe2dc82c93beec7d9b12196886dcc` — size and entry depth VWAP estimate.
- `6c2f91b5d391bf3263351e79c0aba48e55ba10f3` — accept position notional in endpoint.
- `05cfe006e1392319652b688b68df96822868409a` — add Mini App position-size input.
- `a2a3e64f450d047a8c1eee03768659943bd6c83b` — style input.
- `810a3d750f0c79f4527d96e52ba673de11ff2dd5` — attempted execution test extension; exact branch placement needs confirmation and must not be counted as validated.

## CI
- Collector Validation #51817986047: SUCCESS.
- Mini App Validation #51817986046: SUCCESS (Chromium, mobile WebKit, syntax, live read-only proxy smoke, static/API/security checks). This run includes the code through the notional input commit.
- Later workflow runs #51817972142 and #51818017995 were still in progress at checkpoint; #51818033768 still in progress.
- Static Preview #51817972186: SUCCESS; deploy Worker and production Pages publication were skipped by approval gates.

## Safety and limitations
- This is not an entry authorization. Any notional request deliberately returns `NO_ENTRY` with `NET_COSTS_NOT_FULLY_COVERED`.
- Public taker fee is not account-specific; no verified user-specific discount schedule.
- No conservative exit-side slippage model and no funding coverage yet.
- No deployment, Pages publication, migration, subscription activation, real order, Paper Engine activation, secret change, FadeHost/main change or PR merge.

## Next
1. Add exact-branch regression tests for notional sizing, VWAP, insufficient depth, invalid notional and fail-closed net-cost state.
2. Model conservative TP/SL exit costs using a documented stress policy, not guessed market impact.
3. Fetch premiumIndex/funding schedule and determine whether funding could occur over the forecast horizon and potential holding buffer.
4. Keep account fee schedule unknown unless user supplies/authorizes a supported account source; otherwise use conservative public taker fee and label it.
5. Wire complete cost inputs into `validateManualEntryNetEdge()`; require fresh matched quote/depth and fail closed for any incomplete field.
6. Re-run exact-head CI before any separately approved release.
