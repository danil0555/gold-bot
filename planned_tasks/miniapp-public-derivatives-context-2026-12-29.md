# Mini App derivatives context: public OI and funding — research checkpoint
Date: 2026-12-29

## Goal
Plan a compact read-only derivatives context panel for the unified crypto Mini App. Keep it separate from GOLD SCALPER and from any signal/decision engine. It should explain positioning context, not issue LONG/SHORT recommendations.

## Verified BingX public endpoints
Source: official BingX API documentation and the BingX-API maintained API skill/reference, checked 2026-12-29.

1. Current mark/index/funding context:
   - `GET /openApi/swap/v2/quote/premiumIndex`
   - Public, no API key/signature.
   - Optional `symbol`; for one market use the explicit allowlisted `BASE-USDT`.
   - Fields: `symbol`, `markPrice`, `indexPrice`, `lastFundingRate`, `nextFundingTime` (Unix ms), `fundingIntervalHours` (1/2/4/8), `minFundingRate`, `maxFundingRate`, `updateTime` (Unix ms).
   - Important: `lastFundingRate` is the latest updated/current rate field; it is not the historical settled-rate series. Validate updateTime independently.

2. Current open interest:
   - `GET /openApi/swap/v2/quote/openInterest`
   - Public, no API key/signature; requires symbol.
   - `openInterest` is already quote-currency notional (USDT/USDC), not base quantity. Do not multiply by price or contract size again.
   - Response includes `symbol` and `time` (Unix ms). Timestamp must be validated independently.

3. Historical settled funding:
   - `GET /openApi/swap/v2/quote/fundingRate`
   - Public, no API key/signature; requires symbol.
   - Optional `startTime`, `endTime`, `limit` (documented default 100, max 1000).
   - Records contain `symbol`, `fundingRate`, `fundingTime` (Unix ms), `markPrice`; latest first.
   - This endpoint does not provide the next settlement time or an estimated next rate. Use premiumIndex for nextFundingTime.

## Explicitly excluded from the public Mini App path
- `/openApi/swap/v1/openInterest/history` is in the authenticated trading-analytics section and requires HMAC-SHA256 API-key authentication with Read permission, as does `chartSymbols` used to discover supported symbols. Do not proxy it as a public endpoint, do not request/store a user's BingX key, and do not silently introduce secrets.
- Long/short ratio history and liquidation heatmap/levels/statistics belong to the same authenticated analytics family. Keep them out of the unauthenticated public-data route.
- No private account endpoint, account balance, positions, orders or trading action is needed for this feature.

## Proposed bounded implementation
- Add one strict allowlisted Worker GET route for selected-symbol derivatives context, not an arbitrary URL proxy.
- Initially return current premium/index/funding fields plus current OI. Consider settled funding history as a separate optional subresource only if the UI needs a small recent comparison.
- Use one selected symbol only; fetch on Flow/market context view activation, on symbol change and after WebView resume. Do not poll all 14 markets.
- Cache per symbol at the edge; candidate TTL 15–30 seconds for premiumIndex/OI and several minutes for settled funding history. Keep server timestamps and source timestamps separate.
- Validate response symbol equality, finite positive mark/index prices, finite funding rates, allowed funding interval, positive millisecond timestamps, non-negative OI notional and timestamp freshness. Reject malformed payloads per component.
- Prefer partial availability with explicit per-field unavailable/stale states over presenting stale values as current. Never synthesize OI history from a single current snapshot.
- UI labels should distinguish: current funding estimate/latest update vs settled historical funding; OI is exchange-reported USDT notional; positive funding means longs pay shorts, negative means shorts pay longs. Avoid treating OI increase as a directional signal by itself.
- Add browser tests for symbol-switch stale-response races, independent timestamp staleness, malformed fields, rate-limit cooldown, hidden-state no-polling and partial upstream failure.

## Rate limits and operational constraints
- The documented general public quote endpoints show a generous IP rate limit (300/10s), but that is not a reason to poll aggressively. The current Worker already has a shared 30-second cooldown for BingX 100410/HTTP 418/429 and a bounded allowlist.
- For one selected market, a 30–60 second UI refresh is adequate for context; funding history should refresh much less often.
- Use the existing fixed BingX host and the existing exact APP_ORIGIN CORS gate. Do not widen CORS origins/methods.
- Keep all routes GET-only, read-only and credential-free.

## Release and safety
- Implement only on the existing isolated Mini App feature stack after the current REST/WS slices are reviewed and CI is green.
- No Pages publish, Worker deployment, D1 mutation, Telegram activation, FadeHost/main bot change, Paper Engine activation, real orders or secrets without separate explicit approval.
- The panel must be labelled market context, not a trading signal or calibrated predictive edge.

## Sources
- BingX public swap market endpoint index and field semantics: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/SKILL.md
- BingX public swap market API reference: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md
- Authenticated analytics API reference (shows OI history/long-short ratio authentication boundary): https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-account/api-reference.md
- BingX official API docs: https://developers.bingx.com/
