# 2026-12-29 — Historical session-study provenance disclosure

## Scope
Continued Mini App work on `feature/miniapp-trade-flow-20261229`. Reviewed the historical session-open event study consumed by the Strategy tab.

## Finding
The report contains a 365-day 30-minute BingX candle window with a 180-day secondary slice. Its explicit coverage interval is `2025-12-21T22:30:00Z` through `2026-12-21T22:30:00Z`; it was generated at `2026-12-21T23:07:45Z`. The Strategy tab already described the analysis as historical research, but the data-window boundary was not surfaced in the quality/provenance line.

## Change
- `miniapp/app.js`: the Strategy report quality line now displays the exact UTC data window from `period_utc`, and explicitly labels the report as historical, not live data and not a trading signal.
- `miniapp/browser-smoke.mjs`: added a browser assertion for the exact start/end dates and non-live disclosure.
- Existing report values, research calculations, Strategy A/B rules, market data, and trading configuration were not changed.

## Validation
- Prototype validation run #52489755431 was triggered by code/test commit `e01672b560f852c443ee1bbec0775d8045402ddc`; status was in progress at the time of this checkpoint. Do not claim success until the run reports a successful conclusion.
- The previous full browser validation #52465713118 passed on code SHA `e803f33f5cded61d66a426fe8ec4d1b3252b5b3a`; it predates this change and does not validate the new assertion.

## Release and safety
- PR #351 remains OPEN / DRAFT / UNMERGED; GitHub reports `mergeable=false`, `mergeable_state=dirty`. No merge attempted.
- PR #352 remains OPEN / DRAFT / UNMERGED and is stacked on PR #351.
- No Pages publication, Worker deployment, D1 mutation, FadeHost/main bot change, private API connection, Telegram activation, Paper Engine activation, or real order.
- Next: wait for #52489755431, inspect any failure against the exact head, then continue the independent WebView lifecycle and empty/error-state audit. Resolve the existing PR stack conflict before any future integration; release still requires explicit user approval.
