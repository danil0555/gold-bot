# GOLD SCALPER — funding-window validation

Date: 2026-12-26
Branch: research/telegram-mini-app

## Implementation

- Added public BingX premiumIndex fetch for NCCOGOLD2USD-USDT in the existing read-only pre-send and manual-entry validation flow.
- Validates symbol, mark price, latest published funding rate, nextFundingTime, fundingIntervalHours (1/2/4/8), updateTime and 60-second maximum age. Freshness is checked again at final quote validation.
- Does not treat latest lastFundingRate as a prediction of the next settlement rate.
- If the next settlement may occur before forecast expiry plus five minutes, returns FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW and suppresses both pre-send alert and manual entry. Invalid/stale funding data fails closed.
- Mini App displays latest rate and countdown with a warning that it is not the next rate forecast.

## Regression coverage

- fresh premiumIndex and LONG payment direction;
- SHORT payment direction for negative latest funding;
- stale funding update timestamp;
- settlement inside the configured hold window;
- pre-send alert suppression when settlement may occur in that window.

## Commits

- 369b41ed3f821be0a329283be4ac86b6cd09cb63 — premiumIndex integration.
- 4d0ea954508ae5cf35aaf3724b3e7add223564d4 — final freshness recheck.
- af0ef306c2de6e058d5da1d50ff8e3f3e0a212f8 — funding regression tests.
- 989477f4a91458829e2b94e9d259df390a580457 — suppress pre-send alert during funding window.
- 5306c642280e9076a0587f43fb381c3fe0b6e075 — Mini App explanation and display.
- 82f0073f87eb3d95af299d835e63997e597fedd0 — pre-send regression assertion.

## Verification checkpoint

Collector Validation #51819072583 and Mini App Validation #51819072533 were in progress at the time this note was created. Static Preview #51819072610 was queued. The guarded production Worker deploy was skipped; the guarded Telegram Mini App publish was skipped. No production changes were made.

## Remaining risk

- A five-minute buffer after forecast expiry is only a conservative signal-window guard, not a guarantee about how long a manually opened trade will remain open. Holding longer can still cross a later funding settlement.
- Exit-side slippage is not inferable from today's book as a future TP/SL execution. It needs empirically grounded stress scenarios / replay, not an arbitrary multiplier.
- Full net-edge integration must use VWAP-adjusted entry, both-side taker fees, target/stop exit slippage, and funding exposure. Until then every manual size check remains NO_ENTRY.

## Safety

No Worker deployment, Pages publication, D1 migration, Telegram subscription change/test send, secret change, FadeHost/main edit, Paper Engine activation, real exchange orders or PR merge.
