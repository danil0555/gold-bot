# GOLD SCALPER — depth-history follow-up audit

Date: 2026-12-26
Branch: `research/telegram-mini-app`
Repository: `danil0555/gold-bot`

## Verified repository / Actions state
- Research branch head at audit start: `b73a3d8857400b578eb71688abe05ee37953ba76`.
- Latest static preview on that head: workflow run #51821336230, SUCCESS. This builds a read-only preview; it does not publish GitHub Pages.
- Latest Mini App validation #51821284814 and Collector validation #51821284780 both passed on implementation head `1942317b94...`; subsequent changes through `b73a3d8857...` were documentation-only.
- Collector deploy workflow on docs head was SKIPPED by its separate approval gate; Mini App/Pages production publish was SKIPPED. No new deploy or publication was performed.
- Previous isolated Worker deployment remains #51821031001 SUCCESS on `abaa06d0ee8d0890e522bb91dd8767104990bb95`.
- D1 migration 0007 remains applied; latest completed remote audit #51821158583 SUCCESS.
- Last read-only D1 export #51821143989 was captured at 2026-12-25T17:22:03.505Z and contained one depth snapshot (20 levels per side). That export predates meaningful accumulation and is only a pipeline smoke proof.

## Data conclusions
- Do not extrapolate a depth/slippage distribution from one snapshot.
- Current session did not obtain a newer D1 export or a fresh aggregate count; therefore the number of depth snapshots accumulated since deployment is NOT VERIFIED in this audit.
- The Cloudflare Collector Cron is configured once per minute, but configuration alone is not proof of uninterrupted successful capture. Require a new read-only export/audit before asserting continuity or sample size.
- Continue strict point-in-time joins only. No post-decision depth may be used to price hypothetical entry. Exit-side visible-book VWAP is a stress estimate, not a guaranteed fill.

## Safety / operational state
- Keep all manual entry decisions at `НЕ ВХОДИТЬ` while exit-side slippage, full round-trip costs, funding and latency/replay evidence are incomplete.
- REAL_TRADING remains disabled. Paper Engine remains disabled. No exchange orders, Telegram messages, subscription changes, secrets changes, FadeHost/main edits, Pages production publication or PR merge were performed.
- No new migration or Worker code deployment was performed in this follow-up.

## Next steps
1. After a meaningful forward-collection interval, obtain a new read-only D1 export and audit depth count, time span, capture freshness, gaps, errors and FK integrity.
2. Analyze top-20 depth distributions and VWAP stress scenarios by notional, spread and volatility, using only historical observations available before each simulated decision.
3. Build TP and SL exit-side studies separately (LONG exits consume bids; SHORT exits consume asks), with insufficient depth marked unavailable.
4. Only after enough data exists, estimate conservative walk-forward cost quantiles and evaluate net edge. Do not relax incumbent signal thresholds on a tiny sample.
