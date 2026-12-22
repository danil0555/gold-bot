# 2026-12-22 — protected Mini App feed and hypothetical signal-performance pipeline

## User request
Continue project work while the four-hour public market-data pilot runs. The user also requested hypothetical performance in percentages: what the balance might have earned or lost if all delivered signals had been traded.

## Research branch and PR
- Branch: `research/signal-api-readonly-2026-12-22`
- Draft PR #252: https://github.com/danil0555/gold-bot/pull/252
- Latest verified branch head at time of this note: `768ceb31cf84eaf1297afaba46a57c773bd2c017` (documentation-only follow-up after the code/test head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1)).
- PR remains Draft. No merge, production deployment, FadeHost restart, production DB migration/write, strategy/risk change, or real trading change.

## Protected read-only Mini App API
- `scripts/signal_api.py` starts an aiohttp read-only API alongside Telegram polling in the research branch.
- Telegram Mini App `initData` is validated server-side with HMAC and freshness checks; user identity comes only from signed Telegram data.
- SQLite opens read-only; queries are parameterized; the personal feed is scoped through `telegram_outbox`.
- Only outbox rows with `status='sent'` and non-null `sent_at` are exposed. Pending, inflight, failed, expired, and sent-without-timestamp rows are excluded from list, detail, and event history.
- API exposes `delivered_at` from outbox `sent_at` so downstream outcome timing begins after acknowledged Telegram delivery.
- Legacy `signals.result` is suppressed and returned as `NOT_TRACKED`; it is not a verified outcome source.
- Dedicated protected-API CI passed on code head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1`; latest API-specific run `51059061184` passed. Tests cover HMAC tampering/staleness, recipient isolation, inactive users, origin checks, no-store, delivery timestamp, and exclusion of pending/failed/inflight/unacknowledged deliveries.

## Hypothetical outcome and portfolio research
- `scripts/paper_signal_outcomes.py` resolves delivered market-entry signals using the next complete 1m candle after Telegram delivery.
- It respects expiry and 0.5R entry drift; uses the displayed final TP and SL; handles stop gaps; excludes same-candle TP/SL ambiguity, internal candle gaps, duplicate candles, unsupported level-entry mode, and right-censored history.
- Maximum evaluation horizon is 240 one-minute bars. Open/right-censored outcomes are not forced into wins or losses.
- Production expiry timestamps are UTC-naive text from `utc_text()`; parser accepts that exact format as UTC and rejects ambiguous naive ISO timestamps.
- Signal-time fee/spread/slippage estimates are retained for context only. A portfolio-ready outcome requires explicit sourced round-trip fees, spread, slippage, and funding. Missing funding means no net return and no trade passed to portfolio aggregation.
- `scripts/paper_portfolio.py` compounds risk on realized equity; defaults to 100 USDT, 1% risk and 5x leverage; reserves margin; allows one open position per symbol and caps global concurrency; rejects excessive aggregate risk, gap-through-stop outcomes worse than -1R, and unmodelled liquidation losses. It reports expectancy, average win/loss, profit factor, max losing streak, monthly returns and realized drawdown. With no verified trades, PnL/return/drawdown are null rather than falsely showing 0%.
- Dedicated paper-portfolio/outcome CI passed: 30 deterministic tests on the latest code branch before the documentation-only follow-up. Full Python validation run `51059061299` passed on code head `88bdf574f3ddf7a9a769a78e3ef8a699936a03f1`; later documentation-only commit `768ceb...` has its own full validation run pending/in progress at the time of this note.
- Existing research-only Decision Ledger v2 tools on `research/market-walkforward-regimes` were reviewed; reuse them rather than creating a duplicate decision ledger.

## Source-audit limitation
- Current production `signals.result` has no verified TP/SL writer.
- Current `signal_events` records creation/expiry, not TP/SL close outcomes.
- Therefore historical production performance percentages cannot be reconstructed reliably from legacy fields. New outcomes must be captured prospectively, with a separately approved outcome writer before any production DB writes.

## Four-hour market-data pilot
- Workflow run: https://github.com/danil0555/gold-bot/actions/runs/51013211483
- Branch `research/book-ticker-pilot-4h`, head `c0322a91bde80582a6288437addc5108ae61c9dc`.
- Started 2026-12-22 08:40:55 UTC (11:40:55 Moscow); planned four-hour capture window ends around 15:40:55 Moscow.
- The run completed successfully and uploaded artifact ID `17547713031` (SQLite capture). SQLite integrity check is `ok`.
- Quality gate result: `LIMITED`, not GO. BTC BookTicker coverage 100.00% (14,400 rows); ETH 99.99% (14,399); SOL 63.45% (9,137 rows; max observed gap 6s). SOL's lower event density does not prove packet loss because the stream is event-driven.
- REST 1m candles: 243 closed valid candles per symbol, complete coverage; 34 BingX REST rate-limit errors occurred but retry/cooldown recovered coverage. Minute features: 240 per symbol. Derivatives: 80 snapshots per symbol, including OI and funding. Depth samples: BTC 71,931, ETH 71,923, SOL 28,775. No closed WS minute candles were persisted.
- REST-only microstructure event study used 717 joined rows, past-only 120m rolling thresholds, 5m event thinning and 12 bps assumed round-trip costs. Mean net returns were negative across all four exploratory event hypotheses and 1m/5m/15m horizons (about -8.56 to -15.42 bps); however there was only one independent 24h time cluster, so inference is explicitly insufficient. This is not Strategy B performance or actual signal PnL.
- A T-only WebSocket candle finalization bug was found: the 2s local-clock grace could discard the previous minute when the next minute arrived. It was fixed with a regression test on `research/book-ticker-pilot-4h`; fix commit `421edddb608812d2e84e7a2b3dd147d59364921d`. The current artifact predates the fix and therefore has zero persisted WS candles. The audit summary is committed as `research-output/book_ticker_pilot_4h_quality_report.json` on that research branch.
- The collector covers public BTC/ETH/SOL market data only; the separate execution-data job was skipped. No strategy profitability conclusion can be drawn from this pilot.

## Next actions
1. Poll run `51013211483`; when complete, download the artifact and run the capture-quality audit. Inspect coverage, gaps, source mix and provenance before any event study.
2. Let the latest full CI complete; keep PR #252 Draft and research-only.
3. Continue outcome/funding source integration without writing production DB or deploying the API.
4. Only after separately approved production outcome capture can the Mini App show actual prospective performance statistics.

## Merge and final safety verification
- User explicitly approved merging the reviewed work into the working code.
- PR #252 was marked ready and squash-merged: https://github.com/danil0555/gold-bot/pull/252
- Merge commit on `main`: `5e8d53c82d8e26a339cc4caff2b7b8edad578c79`; its Git tree exactly matches the fully tested PR head `167fef6bbed526c2e4f5c21603e1f9b1c9a13780`.
- Exact PR-head CI checks all succeeded: full Python validation `51062057109`, protected API validation `51062057163`, paper portfolio validation `51062057117`.
- API listener startup default is `ENABLE_SIGNAL_API=false`; merge does not start the listener by default. No FadeHost configuration, API enablement, DB migration/write, outcome writer, strategy/risk change or intentional restart/deploy was performed.
- Paper portfolio fail-closed change: if a gap-through-stop or unmodelled-liquidation result is excluded, status is `INCOMPLETE_UNMODELLED_OUTCOMES`; headline net return, final equity and drawdown are null. Tests assert this.
- After merge, main branch SHA is `5e8d53c82d8e26a339cc4caff2b7b8edad578c79`. CI was validated against the identical tree on the PR head; the squash merge commit itself did not trigger the Python workflow because its push filter excludes main.

## CI workflow security follow-up
- PR #253 was merged as `e3558f74aaff5fdeceb9d4b7d306150f89353147`: pinned actions in the two new research workflows and disabled checkout credential persistence. Their API, paper portfolio and full Python CI all passed on exact head `a7e711b68237b6485dc1c082e53016d8b12bb026`.
- The repository-wide Actions audit still fails on pre-existing workflows (including Python validation, static Pages, Mini App publish/Worker deploy, historical probes, replay and capture workflows) due to unpinned actions and other warnings. The two research workflows added with PR #252 no longer appear in the audit's unpinned-action findings.
- PR #254 https://github.com/danil0555/gold-bot/pull/254 is open to harden the frequently used Python validation workflow: pin checkout/setup-python/upload-artifact, disable checkout credential persistence, restrict permissions to contents: read, and name the job. Exact-head Python CI run `51063490565` is queued; do not merge until it completes successfully.
- No production runtime/deployment changes were made in these CI-only follow-ups.

## Follow-up CI security hardening
- PR #253 merged: `e3558f74aaff5fdeceb9d4b7d306150f89353147`. Pinned the two new research workflows' checkout/setup-python actions and disabled persisted checkout credentials.
- PR #255 merged: `db92e2ea5d91523091b6ff56384013598fb8aed3`. Pinned all remaining third-party workflow actions across the repository to full commit SHAs; moved to Node 24-compatible releases (checkout v7, setup-python v6, upload-artifact v7, Pages v5/v6, Wrangler v4.1.3); set `persist-credentials: false` on all checkout steps; added least-privilege permission defaults and concurrency guards.
- PR #256 merged: `b406eae92c505d28c5149bee15f90667cfc03f57`. Added explanatory permission comments and a missing WS/REST reconciliation concurrency guard.
- Validation for PR #255: full Python validation, API tests, and paper-portfolio tests all passed. Validation for PR #256: full Python validation passed. After PR #255/256, actionlint passes and zizmor reports no unpinned actions or checkout credential persistence. The security audit still exits non-zero because six remaining warnings concern repository secrets used by Gemini/Cloudflare workflows outside GitHub Environments. Moving those secrets requires configuring environment-scoped secrets/protection in repository settings; no secrets were changed, to avoid breaking manual approved workflows.
- The Pages publishing workflow remained skipped after these CI-only merges; no Mini App publication or Cloudflare deployment was triggered. Nightly research loop #51064510834 was automatically queued by the main workflow change and remained independent of production runtime.
- Main branch latest code changes include PRs #252, #253, #255, #256. Real orders remain disabled; API listener remains opt-in/off by default; no production DB writes, schema migration, outcome writer, strategy/risk changes or intentional FadeHost restart/deploy were performed.
