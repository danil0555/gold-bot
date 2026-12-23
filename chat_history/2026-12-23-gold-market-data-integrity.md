# GOLD SCALPER — market-data integrity collector checkpoint

Date: 2026-12-23

## PR #289 merged

- PR: https://github.com/danil0555/gold-bot/pull/289
- Merge commit into `research/telegram-mini-app`: `daee01286a9b3e0996016a552b81293021dd147c`.
- Reviewed PR head: `a138798cc9c6e9ae808470e225e68c653ff462b3`.
- Scope: 8 files; 120 additions, 35 deletions.
- Exact-head GOLD collector validation #51327153456 passed.
- Exact-head read-only API validation #51327153464 passed.
- Exact-head Mini App prototype validation #51327139058 passed, including Chromium, mobile WebKit, JavaScript syntax, live read-only market-proxy smoke and static/security checks. A duplicate run #51327153550 remained stuck during browser installation, but the successful run #51327139058 was on the same exact head and completed every step successfully.
- The PR was marked ready for review after all required checks passed, then merged. No Pages publication or collector deployment occurred.

## Collector changes

- Cron cadence changed from every 5 minutes to every minute (UTC).
- Added public top-of-book Bid/Ask price and size capture from BingX `/openApi/swap/v2/quote/bookTicker`.
- Added D1 migration `0002_quotes.sql`: `gold_quotes` table and `quotes_seen` counter in `collection_runs`.
- Candles must be UTC-aligned and fully closed before persistence.
- Only the newest forming candle may be excluded; an invalid older candle or a gap rejects the interval window.
- Quote rows require the exact configured symbol, fresh timestamp (<=15 seconds), positive Bid/Ask and sizes, and non-crossed book.
- Deterministic tests added to CI for quote freshness/geometry, closed candles, continuity, forming-candle exclusion, response ordering and failure cases.
- One quote sample per minute is not tick data; it cannot reconstruct intraminute spread changes, queue position, slippage or actual fills. No historical backfill.

## Deployment remains blocked — do not claim collection is active

- Last known Cloudflare D1 authorization check returned API error 10000. No later successful D1 authorization test has been observed.
- The deployment workflow currently lives on `feature/gold-scalper-module` and checks out that branch. PR #289 merged into `research/telegram-mini-app`; the deployment branch has not yet been synchronized with the merged collector source/migration. Do not trigger it against stale code.
- The workflow uses the protected `miniapp-worker-production` environment and the Cloudflare secrets. A push marker or manual dispatch could trigger a remote migration/deploy; do not do so until the deployment branch contains the reviewed source and D1 authorization is verified.
- Database `gold-scalper-research` exists (ID `8f2c116c-6342-4e90-b34f-70d162207d00`), but migration `0002_quotes.sql` has not been applied and no first scheduled writes have been verified.
- Candidate symbol `NCCOGOLD2USD-USDT` still requires a successful live metadata/market response confirming it matches the user's GOLD(XAU)-USDT instrument.

## Next actions

1. Prepare a deployment branch containing only the reviewed collector source, migration, Wrangler schedule and deployment checks; preserve unrelated feature-branch history and avoid merging the divergent Mini App research branch wholesale.
2. Resolve/verify D1 API authorization without asking the user to repeat the previous Cloudflare dashboard navigation.
3. Only then trigger the guarded isolated deployment; verify Worker health, a successful scheduled run, and non-empty `collection_runs`, `gold_candles` and `gold_quotes`.
4. After data accumulates, build common-data 1m/5m/10m walk-forward research with Bid/Ask, fees and realistic execution caveats. Do not infer strategy profitability from collection success.

No production bot runtime, Strategy A/B, FadeHost, production DB, risk/leverage, private BingX account API, real orders or Pages release changed.
