# GOLD SCALPER accelerated historical screening — 2026-12-25

## Purpose
Reduce calendar waiting by using existing candle history and a multi-fidelity research funnel. Offline/read-only; no production signal logic changes.

## Source
- Read-only D1 export workflow #51822232465, artifact #17862857836; exported 2026-12-25T17:31:05.479Z.
- 2,412 M1 LAST_PRICE candles, 513 M5 candles, 1,995 quote snapshots, 10 depth snapshots.
- M1 span 2026-12-23 13:29Z to 2026-12-25 17:29Z, with one 42,600,000 ms gap (11h50m). Replay splits at this gap.
- Only 313 M1 rows have verified capture mappings. Historical candles cannot be retroactively assigned point-in-time provenance.

## Exploratory baseline replay
Deterministic offline replay of incumbent score construction: EMA9/EMA21 momentum 0.55, price-vs-EMA50 trend 0.30, 30-bar breakout 0.15; Wilder ATR14; decisions only at 5-minute boundaries after a closed M1 candle; score threshold 0.30; next M1 open as hypothetical entry; entry constrained to +/-0.10 ATR around reference close; TP 1.25 ATR; SL 0.80 ATR; 5/7/10/15-minute horizon selection. Same-candle TP+SL classified SL-first and flagged ambiguous; expiry uses last available close. This is simplified exploratory replay, not an exact reproduction of all live execution gates.

Preliminary figures previously reported for this replay (not yet independently regenerated from a committed replay script in this checkpoint):
- 398 candidate entries passed the simplified price-band check.
- 140 TP, 213 SL (15 of those also touched TP in the same candle and were conservatively classified SL-first), 45 horizon expiries.
- Mean gross result +0.064 bps per candidate; 40.95% positive outcomes.
- At illustrative public taker fee 0.05% per side (10 bps round trip, before spread/slippage/funding), mean becomes -9.936 bps per candidate.
- Candidates overlap in time; this is not a one-position-at-a-time portfolio backtest, and outcomes are not fills. Fee is a sensitivity illustration, not user-account-specific confirmation.
- Reproducibility caveat: this summary does not yet include a committed replay runner or raw trade ledger; treat the counts as preliminary until the replay is rerun from a reproducible script. No demonstrated net edge is established. Do not promote or tune live thresholds from it.

## Acceleration method discovered
BingX public Swap API reference documents:
- /openApi/swap/v3/quote/klines: M1 up to 360 days (max 1,440/request), M5 up to 30 days, M15 up to 90 days, H1 up to 730 days. Exclude the currently forming candle.
- /openApi/swap/v1/market/markPriceKlines: corresponding mark-price history, to be analyzed separately from LAST_PRICE.
- /openApi/swap/v2/quote/fundingRate: historical settled funding rates.
References: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md and https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/SKILL.md

Official docs do not prove historical availability for this exact contract. Must test symbol-specific response before assuming history exists. Although docs state high public rate limits, this project previously received 100410 cooldowns: serial bounded requests with conservative backoff only; no bursts or polling increase.

## Faster research funnel
1. Confirm exact contract remains listed and historical endpoints return non-empty rows for NCCOGOLD2USD-USDT.
2. Download M1/M5/M15/H1 in bounded chunks; deduplicate by candle open time; exclude open/current bars; validate OHLCV and continuity. Keep LAST_PRICE and MARK_PRICE separate.
3. Run coarse parameter/feature screening over available history with chronological train/validation/test blocks; no random split. Expand only stable candidates.
4. Multi-fidelity: OHLC screening -> fee sensitivity -> strict quote/depth point-in-time replay for finalists. Candles cannot prove historical spread, queue position, slippage or fills.
5. Include historical funding only when a position crosses settlement; do not infer from current rates.
6. Keep untouched OOS window; purge/embargo overlapping horizons; retain ambiguous barriers as ambiguous.
7. Preserve Strategy A unchanged (verify_strategy_a_unchanged()); challengers remain research-only.

## Bounded historical API probe added
- Added `miniapp/gold-collector/research/probe-bingx-historical.mjs` and `.github/workflows/gold-historical-api-probe.yml` on the research branch. The workflow performs a serial, read-only exact-symbol contract check and fetches at most 1,000 newest candles for each of 1m/5m/15m/1h, excludes open candles, checks OHLCV shape/continuity, and uploads a 7-day artifact. No credentials are required and no D1 writes occur.
- The GitHub connector has not yet surfaced a workflow run for commit `526876a9d1dec5f3a7addefe97c400197c746f87`; therefore endpoint availability for this exact symbol remains unverified. Do not claim the probe succeeded until the run/artifact is inspected.

## Status / safety
- Exact-contract historical endpoint availability has NOT yet been tested directly; documentation is verified, symbol-specific history remains pending.
- No source code, Worker, D1, Pages, Telegram, secrets, FadeHost/main, Paper Engine, real orders, or PR merge changed.
- No new market data inserted; existing one-minute Collector Cron unchanged.
- Manual-entry state remains НЕ ВХОДИТЬ; full exit-side slippage/funding cost integration is not proven.

## Next
Implement a bounded restart-safe historical downloader and offline replay harness under miniapp/gold-collector/ only after verifying endpoint responses. Then run coarse chronological screen and report only stable OOS results with explicit cost sensitivity.

## First API probe result and parser correction
- Historical API probe workflow #51825838350 SUCCESS; artifact #17863158822. Exact contract was confirmed active: `NCCOGOLD2USD-USDT` / `GOLD(XAU)-USDT`.
- BingX returned 999 rows for each of 1m/5m/15m/1h. The first parser reported zero valid rows because it incorrectly required an optional `closeTime` field even though the public Kline object schema can provide `time` instead. This is a probe parser defect, not evidence that the endpoint has no history.
- Parser was corrected to accept `time`/`openTime` and `vol`/`volume`, and to treat `closeTime` as optional. Added a sample raw row to the report for schema verification. The corrected probe still needs a fresh Actions run and artifact inspection before row counts/date ranges can be trusted.
- Official BingX API reference describes Kline data as candle objects with OHLCV and timestamp fields; see https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md. Third-party CCXT implementation also shows object response using `time` for ordinary klines and `openTime` for mark-price klines.

## Confirmed closed-candle coverage and paginated downloader
- Corrected parser run #51826346806 SUCCESS (commit `b63927d83cd18aa9a97fef4ffa0fa2bacc655733`), artifact #17864870556. Exact active contract `NCCOGOLD2USD-USDT` / `GOLD(XAU)-USDT`.
- Verified parsed rows: M1 999 valid / 998 closed (2026-12-25 01:26Z–18:03Z); M5 999 / 998 (2026-12-22 06:50Z–2026-12-25 17:55Z); M15 999 / 998 (2026-12-15 08:30Z–17:45Z); H1 999 / 998 (2026-11-14 04:00Z–2026-12-25 17:00Z). No gaps in these sampled windows. Current in-progress candle excluded.
- Implemented serial paginated downloader with conservative 1.2s minimum request gap, bounded retries/backoff, cursor monotonicity checks, deduplication, OHLCV validation, closed-candle filtering, UTC gap reporting, and target coverage M1 7d / M5 30d / M15 90d / H1 180d. Script commit `59a383c50c8767361092c94a995d405b2f62854c`; workflow upload path updated in `0a13cdbf284b4d43571af4002a0fe714d8c0d80c`.
- Full paginated history workflow #51826508206 (run 7) was created but remains pending/queued in GitHub Actions at the latest check; no paginated artifact yet. Do not claim target coverage reached until it finishes and artifact is inspected.
- Added `miniapp/gold-collector/research/HISTORICAL_REPLAY_AND_PATTERN_DISCOVERY.md`: data tiers, anti-leakage replay rules, strategy families A–I, pattern-discovery feature/label plan, metrics and promotion gates. Everything remains offline research only.

## Pagination debugging checkpoint
- The first backward-pagination attempt using endTime only failed: the API returned an overlapping/latest window, so the downloader correctly failed closed rather than silently duplicating candles. Official BingX API reference documents both startTime and endTime for Klines; startTime is the intended forward cursor. Source: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md.
- Reworked the downloader to page forward with startTime, bounded endTime, strict monotonic cursor/overlap checks, conservative serial pacing and retry/backoff. A source-generation newline defect was caught by Actions and corrected in commit `306fee7c59e50f0faaf4ff14181c25336f31bf09`.
- Latest verification run #51826698581 (run 11) is pending/queued at the latest check; no full-history artifact has been validated yet. Previous run #51826508206 failed on the endTime-only pagination guard; run #51826635831 failed on the temporary source syntax defect. The verified 999-row sample probe remains valid and unchanged.

## Latest paging run and correction
- Full-history attempt #51826698581 SUCCESS only at workflow level; artifact #17864048193 revealed the requested 7d/30d/90d/180d windows were NOT reached. Each interval returned 999 valid closed rows, one page, zero internal gaps; `reachedCutoff=false`. This is a capped recent window, not full coverage.
- Root cause: each request combined `startTime` with an `endTime` spanning the entire target history. BingX returns only the most recent bounded set from that wide range. Official BingX API reference documents start/end/limit and per-interval max limits; CCXT's BingX adapter explicitly bounds endTime to `since + interval × requestLimit` when startTime is used. Sources: https://github.com/BingX-API/api-ai-skills/blob/main/skills/swap-market/api-reference.md and https://github.com/ccxt/ccxt/blob/master/python/ccxt/bingx.py.
- Updated downloader to bound each page to `endTime = min(now-1, cursor + intervalMs*PAGE_LIMIT - 1)` and advance cursor by one page, with response-window, monotonicity and overlap checks. A literal newline escape caused a syntax failure in run #51826915876; repaired. Also removed premature short-page termination so sparse windows are not silently treated as end-of-history.
- Latest verification run #51826971397 (run 14) is pending/queued at last check; no new artifact yet. Do not start replay until artifact confirms target coverage or reports an explicit history boundary.
