# GOLD SCALPER — net-edge input consistency hardening

Date: 2026-12-26
Branch: research/telegram-mini-app

## Change

The research-only `validateManualEntryNetEdge()` helper previously trusted reward/risk distances supplied by its caller. It now recomputes those distances from the forecast side, TP/SL and selected entry price, optionally a depth-VWAP-derived `quoteCheck.entryPrice`. It rejects mismatched geometry, wrong side, VWAP outside entry band, stale quote receipt/event timestamps, expired forecasts, and a snapshot whose expiry does not match the forecast being evaluated.

## Tests added

- caller reward-distance tampering;
- quote/forecast side mismatch;
- VWAP entry outside allowed band;
- expired forecast;
- stale quote snapshot;
- forecast expiry mismatch.

## CI checkpoint

Exact-head Collector Validation #51819932127 was queued and Mini App Validation #51819932128 was running on `f5ffb3ad4afbd6544d49e95c79c081f7abad3932` at time of writing. Earlier Mini App validation #51819399597 passed for the preceding UI state; it does not verify this latest helper update.

## Still deliberately blocked

The helper remains research-only and is not wired to endpoint/UI. No exit-side slippage model is invented. The current live check remains NO_ENTRY because full round-trip costs are not covered.

## Safety

No Worker deployment, Pages publication, D1 migration, Telegram subscription change/test send, secret change, FadeHost/main edit, Paper Engine activation, real exchange orders or PR merge.
