# 2026-12-23 — nightly data archive, bookTicker pilot and markout causality

Date/time: 2026-12-23 09:36 Europe/Moscow

## Verified work
- Main SHA: 9000c5fd8ff4abeb7702beaab7bd45afc54d0a5b.
- Nightly Research Loop #51228937914 succeeded; daily and cumulative artifacts were downloaded and independently parsed.
- Daily: 20,160 mark + 20,160 contract 1m rows across 14 symbols, 100% coverage, zero missing/duplicate/mismatched timestamps; 42 funding rows.
- Cumulative: 81,242 rows in each price dataset, 182 funding rows, zero duplicate keys, zero mark/contract timestamp-set differences. Actual history ~4.1 days, 97.924401% per-symbol coverage, with one shared 123-minute missing interval (2026-12-21 01:20–03:22 UTC). Merge had 8,946 overlapping price rows and zero changed overlap values.
- BookTicker pilot #50695963071, artifact #17405162185, was opened read-only. 37,106 quotes: BTC 14,392; ETH 14,393; SOL 8,321; 195,004 aggregated trade events and 172,325 depth samples. No invalid/crossed quotes or duplicate exchange timestamps. SOL has 6,078 missing one-second buckets and 3,506 >1s gaps. minute_candles has one row total. Quote table is one-second bucketed, not raw ticks.
- Security audit #51230110948 failed in actionlint/ShellCheck on SC2251 and SC2034; PR #281 fixed them. Its audit #51269136650 passed actionlint and reduced zizmor to two remaining GEMINI_API_KEY environment warnings. Previous microstructure input interpolation fix and Pages permission scoping remain present on main. Manual review confirms sampled key workflows now use SHA-pinned actions and persist-credentials:false; miniapp-worker-deploy and Gemini still consume repository-level secrets outside dedicated Environments. Latest zizmor state remains unverified because actionlint failed first.
- Gemini read-only workflow's next scheduled time was still in the future at the time of this session; no new report was available.
- PR #226 exact-head CI succeeded; PR #227/#228/#229 exact-head CI was not found; PR #230 older requested SHA failed two tests, later head passed, and a new receive-time no-lookahead guard was added.

## Research-only code change
- Updated PR #230 branch research/book-ticker-entry-delay-guard.
- Commits: 34e662bf0fb94b40507eb6ada06d750575b99f92, d03d99938b03b75f31d7ebb8c57895981955b455.
- Added receive-clock ordering, rejects entries not observable before the horizon, requires exits observable after the target and after entry, bounds receive-time exit delay, and adds three regression tests.
- Exact-head push validation #51268171884 passed on d03d999...: 254 deterministic tests + 5 EVAA tests, safe defaults passed. Pull-request validation #51268181948 was still running at audit close; do not merge until that run also completes green.

## Guardrails
No production runtime, main.py, FadeHost, DB/schema, strategies, risk, secrets, deployments or real orders changed.

## Next
1. Verify exact-head CI on d03d999...
2. Make 1s/3s/5s shadow markout semantics explicit and collect higher-resolution quotes.
3. Gate SOL and any incomplete symbol out of pooled markout.
4. Alert on archive continuity gaps.
5. Fix ShellCheck findings and rerun full actionlint + zizmor.
6. Inspect today's Gemini report after it exists.
