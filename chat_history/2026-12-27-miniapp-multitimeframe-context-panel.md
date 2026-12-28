# 2026-12-27 — Mini App multi-timeframe price context panel

## Scope and branch
Implemented in the isolated unified-shell branch for PR #348:
https://github.com/danil0555/gold-bot/pull/348

The change is a read-only analytics feature for the crypto market views. It does not modify the Worker, exchange connectivity, trading logic, virtual ledger or production runtime.

## UI
Added a "Контекст цены" card to the Analytics view. It shows the latest fully closed candle context for:
- M1: 60-bar lookback
- M5: 24-bar lookback
- M15: 16-bar lookback
- H1: 12-bar lookback

Each timeframe shows direction, net move (percent), path straightness, channel position, latest range relative to the preceding median range, and the time of its last closed candle.

The explanatory summary only describes agreement/disagreement between short and higher horizons. The card explicitly says it does not establish cause, predict price or authorize an entry. It does not use aggressor flow, best-quote size imbalance or depth imbalance; those remain separate, not-yet-integrated observations.

## Data contract and fail-closed behavior
- Uses only the existing public read-only proxy endpoint /api/v1/klines.
- Requests M1 limit 100 and M5/M15/H1 limit 50; the deployed proxy accepts these intervals and limits.
- A common decision timestamp is derived from the earliest successful response observation time, floored to a full UTC minute.
- Candles are eligible only when openTime + intervalMs <= decisionAt; active/incomplete candles are excluded.
- Requires strictly increasing, interval-aligned timestamps; validates OHLCV values and freshness; rejects duplicate/unsorted rows.
- Requires a contiguous lookback window for each interval. A gap in the recent window produces "НЕТ ДАННЫХ" for that horizon instead of interpolating or carrying values across the gap.
- Stale observation timestamps and stale last-closed bars are rejected.
- If one interval fails, the other valid horizons can still display, with a visible partial-data state.
- When the user changes market, all previous market context is cleared synchronously before requesting the new symbol. Late responses for the old symbol are discarded; the latest selected symbol is then reloaded.
- Refreshes every 60 seconds only while Analytics is active and the app is visible; also refreshes on tab selection and app resume.

## Related chart diagnostics fix
The chart data freshness note and the market-structure explanation previously wrote to the same DOM element, so the structure renderer could overwrite missing-interval information. Split them into chart-detail and chart-structure-detail; both are now retained and tested separately.

## Verification
- Mini App browser smoke #52123074023: SUCCESS, Chromium and mobile WebKit, including:
  - M1 recent-gap rejection while M5/M15/H1 remain available;
  - no context candle closes after the decision timestamp (active-candle fixture);
  - immediate clearing of the previous symbol's context on market switch;
  - no causal/forecast/entry claims in the UI;
  - chart gap diagnostics and structure explanation remain separate.
- Read-only API validation #52123198403: SUCCESS; live public proxy checked M1, M5, M15 and H1 routes/limits.
- Static PR preview build #52123198379: SUCCESS; preview only, not production publication.
- Browser validation run #52123190852 was still running at the last status check; the preceding full Chromium + mobile WebKit run on identical app code completed successfully.

## Safety and release status
No Worker deployment or code change, no D1 mutation, no new data collection, no Telegram activation, no Paper Engine activation, no exchange account connection, no private exchange API, and no orders.
PR #348 remains OPEN/DRAFT and unmerged. Production GitHub Pages was not updated. The feature remains a draft until the complete Mini App is ready and the user explicitly approves release.

## Latest full browser checkpoint
- Mini App prototype validation #52123190852: SUCCESS on the app code at commit 98010b0993efb2b3babc9db8c99533c0f28c38aa, including Chromium and mobile WebKit. Later PR commits were documentation-only.
