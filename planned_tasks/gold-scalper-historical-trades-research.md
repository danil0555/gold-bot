# GOLD SCALPER — historical trades research task

Updated: 2026-12-24
Repository: danil0555/gold-bot
Branch: feature/gold-scalper-m1-backfill
PR: https://github.com/danil0555/gold-bot/pull/337

## Objective
Determine whether BingX public historical trade prints can provide defensible trade-level execution evidence for isolated GOLD SCALPER replay research. This is evidence acquisition, not a production feature or permission to simulate fills.

## Documented endpoint
- `GET /openApi/swap/v1/market/historicalTrades`.
- Public/no API key or signature; requires `symbol` and current millisecond `timestamp`.
- Optional `fromId`, `recvWindow`, and `limit`; documented limit default 500, maximum 1000.
- Response fields: `id`, `price`, `qty`, `quoteQty`, `time`, `isBuyerMaker`.
- Documented rate limit: 1 request/second.
- Official reference does not specify retention/lookback, cursor direction, ID continuity, or exact paging guarantees.

## Required validation before implementation
1. Publicly probe only the exact candidate symbol `NCCOGOLD2USD-USDT` with no credentials and a small bounded request.
2. Verify API acceptance, response shape, timestamp units, ordering, ID behavior, and whether `fromId` can page backwards/forwards without overlap or gaps.
3. Record the oldest returned trade timestamp and actual coverage. Empty data is unknown/unavailable, not zero trades.
4. Test page boundaries and duplicate/overlap behavior. Fail closed if cursor semantics or coverage cannot be established.
5. Enforce >=1s between request starts; no parallel calls, no blind retries, stop on any API/rate-limit error.
6. If validated, design a separate manual-only artifact collector with exclusive output and immutable hashes. No D1 writer or Worker import.

## Interpretation constraints
- Trade prints are not executable fills and do not alone establish spread, queue position, or slippage.
- Pair with contemporaneous Bid/Ask or order-book evidence before any execution-cost calibration.
- Do not use Recent Trades as a substitute for history; the official API reference notes observed production behavior where requested limits were not reliably enforced.
- Do not update strategy thresholds or claim profitability from a single short sample.
- No changes to Mini App UI, Worker/Cron, D1, Pages, main/FadeHost, credentials, paper engine, or live trading without separate approval.

## Implementation status (2026-12-24)
A standalone probe and mocked regression tests are present: `miniapp/gold-collector/probe-historical-trades.mjs` and `test-probe-historical-trades.mjs`. It is plan-only by default and can make exactly one public GET only with `--fetch`; limit is hard-capped at 20, no retries, 10-second timeout, exclusive output creation, no secrets, and strict response validation. The manual-only workflow is `.github/workflows/gold-historical-trades-probe.yml` (`workflow_dispatch` only). It runs offline tests first, then one bounded request, and retains the JSON artifact for seven days.

No live GOLD probe has run yet. The workflow must be manually dispatched from `feature/gold-scalper-m1-backfill`; the selected run performs one read-only public request, not pagination. Its output can establish API acceptance and a small current sample only. It cannot establish archive depth, cursor semantics, or complete coverage. After the artifact is reviewed, a separately bounded cursor experiment may be designed if the returned IDs support it.

## Current status
Implementation ready for manual validation; historical coverage and cursor behavior remain unverified. See `chat_history/2026-12-24-gold-scalper-legacy-d1-compatibility.md`, section “Public historical-trades endpoint”.


## 2026-12-24 — Manual Historical Trades probe unblocked

The manual-only workflow `.github/workflows/gold-historical-trades-probe.yml` is verified present on `main` and the feature branch (main blob SHA `9821ce474d0d2191f93a1c7482891e45557e3572`). It can now be manually dispatched against `feature/gold-scalper-m1-backfill`. Exact-head validation on `6d09f80d52302b822e506c7776ebb45b48cf58de` exposed a decimal trade-ID test failure; the feature-only validator was changed to explicit ASCII digit checking in `e4741a1ddc19fc50d9f11eefb280fe539717db2c`. Wait for exact-head Collector Validation before considering the fix verified. No live Historical Trades request has yet been run; manual dispatch remains a user action. No D1 import, Worker/Cron/Pages deploy, secrets, paper engine or real orders.


## 2026-12-24 — CI verified; live probe awaits manual dispatch

PR head `3af5c4fcfd7f5493f90ff82c819a0cedcfd95e72` has all three Actions green: Collector Validation `51592519615`, Mini App read-only API `51592519630`, Mini App prototype `51592519645` (live deployed proxy smoke skipped). Probe validator fix is therefore CI-verified. Workflow `gold-historical-trades-probe.yml` is active on `main` (ID `466866144`) and manual-only. No run/artifact observed yet. User action: select `feature/gold-scalper-m1-backfill` in workflow UI and click Run workflow. Do not infer endpoint behavior until artifact review. No D1/deploy/production/paper/real-order changes.


## 2026-12-24 — Trade ID precision hardening

Require BingX historical trade `id` to be a JSON string (not a numeric value) before ASCII-digit validation; numeric JSON IDs may already have lost precision. Regression test added. Source commit `e8bd8c40698ea3788799fd7f859bd352ab674a7d`; test commit `6c077500d2b59b38715125bc4d4d35b07ef83041`. Earlier exact head `3af5c4fcfd7f5493f90ff82c819a0cedcfd95e72` was green on all three validations. New strict-ID head has no Actions result at last poll; verify before calling green. Manual workflow ID `466866144` is active on main but no live run/artifact verified. User action remains dispatch on `feature/gold-scalper-m1-backfill`. No production/D1/Worker/Cron/Pages/paper/real-order change.


## 2026-12-24 — latest verification checkpoint

- PR #337 head `a26732c5be5717193488991dc4687c92d3049213`: Collector Validation 51594140599, Mini App read-only API 51594140657, and Mini App prototype 51594140707 all SUCCESS. The live deployed proxy smoke in the prototype workflow remains skipped; no deployment/publication is implied.
- Manual-only Historical Trades workflow has no observed run/artifact yet. Dispatch remains a user action; no endpoint behavior is inferred before its JSON artifact is inspected.
- A separate funding/schedule workflow push run 51594133158 failed and its GitHub jobs endpoint returned zero jobs. YAML inspection found likely indentation defects in its embedded Python heredoc; root cause remains unconfirmed. Do not use this run as new funding evidence. Workflow repair/rerun is outstanding.
- No D1 import, Worker/Cron/Pages deployment, secrets, paper activation, production change or exchange order.


## 2026-12-24 — funding evidence workflow repair

The feature-branch funding/schedule workflow contained malformed indentation in its embedded Python validation heredoc and summary writer. Repaired in commit `8893194330ad2f0d7f097800b3c3e399f202fa17`. The assertions were checked against the producer's actual `dataQuality` fields. No run was returned for the repair commit at checkpoint time, and the previous failed run exposed no jobs; the fix is committed but not yet CI-verified. Do not treat this as new funding evidence. Feature branch only; no main, D1, deployment, secrets, paper or production changes.


## 2026-12-24 — exact historical trade decimal strings

Official BingX docs type Historical Trades `id`, `price`, `qty`, and `quoteQty` as strings. The probe now requires price/qty/quoteQty to be plain positive decimal strings rather than accepting JSON numbers or exponent/hex syntax. Regression cases cover all three invalid forms. Source commit `881613c8d088138aade577a24caa92949abdba6e`; test commit `6a7a8f9cb4f72994ae8a4aa032d2f704d4f0f839`. Exact-head Actions have not returned; not CI-verified. No live request or artifact exists yet.


## 2026-12-24 — decimal validator regex correction

Corrected a doubled-backslash escaping defect in the decimal-string regex. The checked source now contains the intended single-escaped regex `^\\d+(?:\\.\\d+)?$` in JavaScript. Equivalent regex behavior was checked against decimal/integer, exponent, and hexadecimal samples, but the complete Node tests still need exact-head CI. Correction commit `228f5bb7f845dc753eeac4d281aa46dd51d00827`.


## 2026-12-24 — exact decimal precision follow-up

A second static review caught that `Number(value)` in the positive-decimal validator undermined string preservation by potentially rounding, overflowing or underflowing valid exchange decimal strings. It is now replaced with lexical non-zero digit detection after the strict decimal grammar check. Regression tests cover zero-only, extremely small positive and extremely large positive decimals. Commits: source `19b1e0eb009dca39f02929157a1770dafab71612`; tests `1542945ca31f125124ef42f0b99a5b622fcd2307`. Not yet executed by exact-head Node/Actions CI. Live probe still awaits manual workflow dispatch; no artifact exists.


## 2026-12-24 — decimal validator CI correction

Exact-head CI exposed one stale regression assertion: `price: "NaN"` was expected to fail with `/positive/`, but strict decimal syntax rejects it first with `/decimal string/`. Corrected in test commit `c21323623510f8b4802cd65ab53fd4886ce2a72f`.

For exact HEAD `c21323623510f8b4802cd65ab53fd4886ce2a72f`: collector validation push `51599833954` SUCCESS, collector validation PR `51599841715` SUCCESS, and Mini App read-only API PR `51599841685` SUCCESS. Mini App prototype push `51599833972` and PR `51599841712` were still running at last poll. Earlier exact-head `910271017...` prototype/API PR validations passed, while collector validation failed on the now-corrected stale assertion. Do not mark the full validation matrix green until the two prototype runs complete.

Cloudflare Workers Builds check `159484487443` failed for prior head `910271017...`; no deployment is implied. Failure reason still needs investigation. Historical Trades manual probe has not run and no live artifact exists. No D1, deployment, secrets, paper, production or real-order changes.


## 2026-12-24 — CI and Cloudflare build review

On exact documentation HEAD `f6e0cb481f3e421c4f5006958b95eff997f2c86c`, collector validation PR run `51599947917` and read-only API PR run `51599947981` are SUCCESS. Mini App prototype PR run `51599948127` remains IN_PROGRESS at browser installation; full matrix is not yet green.

Cloudflare Workers Builds check `159484487443` for prior HEAD `910271017...` failed; public GitHub check metadata contains only build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16`, no diagnostic. Dashboard-only detail unavailable in public check response; do not infer cause or deploy/retry. Static `wrangler.toml` review shows a per-minute cron and D1 binding, but config does not prove deployment/activation. No Worker/Cron/D1 changes. PR #337 remains Draft/open/unmerged. Manual Historical Trades probe remains pending.


## 2026-12-24 — green validation matrix and latest HEAD recheck

All three PR validation workflows are SUCCESS on prior code HEAD `f6e0cb481f3e421c4f5006958b95eff997f2c86c`: collector `51599947917`, read-only API `51599947981`, prototype `51599948127`.

After docs advanced PR HEAD to `58dedb310df80e8ae193fcf7cf776d2f9d1bcb64`, exact-head checks were triggered. At last poll: read-only API `51600230638` SUCCESS; collector `51600230611` QUEUED; prototype `51600230606` IN_PROGRESS. Latest HEAD is not fully green yet.

Worker static source/README confirms D1 writes are part of scheduled collection code and Wrangler config declares per-minute Cron; README says migration 0003 unapplied and no deliberate Worker deployment with paper engine. No deployment/Cron/D1/paper operation performed. Cloudflare build failure remains unobservable beyond build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16`. Manual Historical Trades probe still pending.


## 2026-12-24 — exact latest HEAD CI confirmed

All three PR validation workflows completed SUCCESS on exact PR HEAD `ee6c626d500dbf3ce967d52d4b0f843614aeb445`: read-only API `51600341675`, Mini App prototype `51600341692`, collector `51600341815`. PR #337 remains draft/open/unmerged. CI success does not prove deployment. Cloudflare build check `159484487443` remains opaque from public GitHub metadata (build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16` only); dashboard logs inaccessible without account session. No deployment/Cron/D1/secret/paper changes. Manual Historical Trades probe pending.


## 2026-12-24 — deployment gate and latest CI checkpoint

On PR HEAD `759e63094bc79210936661d2c2d4c3615bea95ee`: API run `51602511465` SUCCESS; collector run `51602511528` SUCCESS; prototype run `51602511555` IN_PROGRESS at Chromium/WebKit installation. PR remains draft/open/unmerged.

Static review of `.github/workflows/miniapp-worker-deploy.yml` confirms deployment is gated to `research/telegram-mini-app`, manual dispatch requires `confirm_worker_deploy=true` and protected environment `miniapp-worker-production`, and push requires `[publish-approved-miniapp]`. Feature branch docs commits do not deploy the Mini App proxy. No deployment/D1/Cron/secret changes. Cloudflare build `159484487443` still has no public diagnostic beyond build ID `d5489f5e-605b-4f16-aebd-f2a2328b0f16`; dashboard log access required. Manual Historical Trades probe pending.


## 2026-12-24 — latest exact-head checkpoint

PR #337 HEAD `57f690f38caea9cd1c50cf475a024a67b82a6524`: all three PR Actions passed — read-only API `51602641428`, collector `51602641468`, prototype `51602641550`; each job conclusion SUCCESS. PR remains Draft/open/unmerged. CI is not deployment evidence.

Static review confirms the Mark Price backfill is a bounded research-only fetch (up to seven days; the configured sample makes 34 sequential public requests at >=1.5s intervals, no retries, 10s timeout, exclusive artifact output, no D1 writer). It validates the full minute grid and OHLCV envelope. Mark observations remain diagnostic only: no fills, position exits, PnL or liquidation simulation. Funding cashflows remain blocked until GOLD-specific LONG/SHORT settlement semantics are resolved.

Historical Trades manual workflow has not been dispatched; no live artifact exists. Next research step remains one bounded manual probe followed by inspection of its JSON artifact; it cannot establish archive depth or cursor semantics. No deployment, D1 mutation/migration, secrets, paper activation, production or real orders.


## 2026-12-24 — Cloudflare build diagnostic gate

On exact PR HEAD `78815c8ff262776b7f3fafdf036cf85e6caca525`, all three GitHub Actions validations are SUCCESS (`51607941207`, `51607941218`, `51607941304`), but Cloudflare check `Workers Builds: gold-scalper-shadow-collector` is FAILED. Build ID `344dc5e6-d01d-4474-a918-2fc9ffe8ba25`; dashboard log URL: https://dash.cloudflare.com/e117f99f700ebcf96c1d1833ac57fe72/workers/services/view/gold-scalper-shadow-collector/production/builds/344dc5e6-d01d-4474-a918-2fc9ffe8ba25. Public check metadata has no error details; root cause unknown. Do not guess or deploy. User must provide the visible build-log error from authenticated Cloudflare dashboard before a targeted fix can be justified.


## 2026-12-24 — Cloudflare Preview diagnosis refined

User-provided build log confirms Python dependency installation succeeded and `npx wrangler preview` failed because the active branch config lacks `previews`. On PR #337 head `82984535ea8d578136e1d4a260a595aa4f0aef45`, GitHub Actions collector/API/prototype runs `51608408059`, `51608408048`, `51608407999` are all SUCCESS. Branch comparison: PR head and Cloudflare Production branch `feature/gold-scalper-module` both lack `[previews]`; `research/telegram-mini-app` has an empty block but is not the PR head/base.

Cloudflare official docs: Preview reads the current branch's Wrangler config; empty `previews` is valid. Preview does not inherit production vars/bindings; D1 requires an explicit Preview binding to a test database. Do not copy production D1 into Preview. Cron triggers are not Preview settings. Log's repository-root Python dependency install is a clue that Root directory/build settings should be rechecked, but it does not conclusively prove the saved Root directory value.

No config change pushed: connected branch pushes may create a Cloudflare Preview, and user has not separately authorized Preview deployment. Next step is read-only verification of Cloudflare Settings > Build: Root directory, Build command, Preview command, Production branch, Preview Builds toggle. Do not retry or deploy. No D1/Cron/production/Pages/paper-engine/secret/order actions. Manual Historical Trades probe remains undispatched.


## 2026-12-24 — live Historical Trades probe result

A one-shot public read-only request succeeded: [Actions run 51630202554](https://github.com/danil0555/gold-bot/actions/runs/51630202554), artifact [17786880769](https://github.com/danil0555/gold-bot/actions/runs/51630202554/artifacts/17786880769). Exact symbol `NCCOGOLD2USD-USDT`; requested `limit=20`, actual response 1,000 rows. All 1,000 IDs were unique and formed a contiguous span `219916176`–`219917175`; the raw response had 22 adjacent ID/time inversions and 420 adjacent same-millisecond pairs. Timestamp span was 162.601 seconds. Reported `quoteQty` summed to 2,466,914.74 and matched `price × qty` within 0.004999 absolute rounding difference.

This is one short snapshot only. The server returning 1,000 despite limit 20 is an observed response, not a universal guarantee. Do not infer archive depth, cursor behavior, fills, slippage, PnL or profitability. Raw artifact JSON SHA-256: `b01f04d60f5c246104e4ea0e5551b802d1f3f422329ddfe8247969c09054a3ed`; GitHub artifact digest: `824cbe5c46044dca5cf72a90cd4d4963a6d32314b3b8937285763eb88d3be309`.

Probe code now reports actual-vs-requested count, ID bounds/span/contiguity and timestamp bounds/span. Source `69b47facbbace42bdbd9042e1697b9dcaec954a2`; tests `28e5145c5592e4f2da6a51ace5bcd850e5f14b71`; CI guard `9e34c068237f730e9136ed0659d2713cd0c2e105`. Exact-head Collector/API/Prototype PR validations: `51630498406`, `51630498498`, `51630498341` — all SUCCESS.

Next: one bounded `fromId` semantics probe, then reconcile overlap/gaps/direction before any history-completeness claim. No D1, deployment, secret, paper, production or exchange-order operation.


## 2026-12-24 — Historical Trades cursor is not usable for pagination

Live requests with `fromId=219916176`, `fromId=219919554` (twice), and far-future `fromId=999999999999` all returned 1,000 records despite `limit=20`. In the near-tail test the requested ID was in the middle of the returned page, with hundreds of lower IDs before it. The far-future ID was not in the returned range at all; the endpoint still returned the latest-looking 1,000 rows. This is strong evidence that the endpoint ignores `fromId` for `NCCOGOLD2USD-USDT` or otherwise does not implement documented cursor semantics in the observed environment.

Do not use this endpoint for historical pagination or trade-level replay. Do not infer that a complete history can be reconstructed by advancing `fromId`. Preserve the one-snapshot output as a current trade-print sample only. Next: seek a separate authoritative archive endpoint/provider; otherwise exclude trade-print history from the replay and rely on independently validated M1/M5/Mark/quote evidence with its own limits. Detailed run/artifact IDs and hashes are in `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md`.

Latest exact-head CI on `3c6aac7df8169ae38c6f4437321c5f023297aab1`: Collector 51631580533 SUCCESS; read-only API 51631580397 SUCCESS; Mini App prototype 51631580433 SUCCESS. PR #337 remains Draft/open/unmerged. No D1, deployment, secret, paper, production or exchange-order operation.


## 2026-12-24 — verified GOLD live stream path

The REST historicalTrades endpoint's `fromId` remains unusable for pagination. A better forward-only source was verified:
- WebSocket probe [51632389036](https://github.com/danil0555/gold-bot/actions/runs/51632389036): GOLD `@trade` channel acknowledged, 90 unique trades / 54 data frames in 15s; timestamps ordered, IDs mixed.
- Isolated five-minute capture [51632729986](https://github.com/danil0555/gold-bot/actions/runs/51632729986): 1,663 trades across five minute buckets, 567 depth snapshots, two derivatives snapshots. Artifact 17785709988. No closed Kline rows were persisted in that short window; trade-flow/depth data did persist.
- Existing `main.py` WebSocket list excludes GOLD and its frame buffer is in-memory only. Use `scripts/market_data_collector.py`, which persists to a separate research SQLite DB and does not touch the production bot database.
- First 2.5h GOLD + BTC control run [51633817290](https://github.com/danil0555/gold-bot/actions/runs/51633817290) is in progress. The event-study report uses a fixed 12 bps sensitivity assumption; do not treat as verified execution cost.

Next gate: inspect the long-run artifact, then accumulate at least four independent UTC-day clusters (>=60 minutes per day) before event-study/holdout interpretation. Verify GOLD contract size before treating price×qty aggregates as USDT notional. No D1/production/worker changes, no orders.


## 2026-12-24 — 28-day LAST/MARK M1 dataset is available

Workflow 51632851165 SUCCESS; artifact 17787468816. Exact 28-day UTC range 2026-11-26 09:16Z to 2026-12-24 09:16Z (exclusive), 40,320 contiguous bars per series, zero missing timestamps, 135 requests per series. Extracted JSON SHA-256: `c9eaef1ef58a829a48a95c6ff1527da557a14abdfb8960f26aaed3763cb23b1f`.

LAST M1 is a useful price/volume baseline. MARK volume is zero throughout (unavailable, not liquidity); MARK has 6,021 flat bodies, 4,738 zero-range bars, and a 56-minute maximum unchanged-close run. Preserve quality flags and never use MARK as trade-flow or executable-fill evidence. Exact descriptive statistics and archive digest are in `chat_history/2026-12-24-gold-scalper-historical-trades-probe.md`.

Next: inspect the ongoing independent-day capture 51633817290, validate the contract quantity/notional convention, accumulate >=4 independent UTC-day clusters (>=60 minutes per day), and only then run event-study/holdout comparisons. No D1/production/deploy/paper/order actions.


## 2026-12-24 — live GOLD contract metadata captured

Workflow 51634549358 SUCCESS; artifact 17788665070. Live `NCCOGOLD2USD-USDT` contract snapshot: size 0.0001, quantity precision 4, price precision 2, minimum quantity 0.0006 asset units, minimum notional 2 USDT, maker base rate 0.02%, taker base rate 0.05%, status=1, API open/close=true. Display name GOLD(XAU)-USDT. The 15-second WS trade sample quantities are multiples of 0.0001. Official BingX API docs define `tradeMinQuantity` in coin units and order-book quantities in base-asset units; price×qty is therefore the appropriate provisional quote-turnover calculation, without multiplying by `size` again. Still preserve raw q and cross-check against REST trade `quoteQty` before using as an accounting invariant. Fee rates are base snapshot only, not user's account-specific tier.

A 12 bps total-cost scenario roughly corresponds to 10 bps round-trip base taker fee plus 2 bps extra friction, but neither account-specific fee nor actual slippage is verified. Do not treat 12 bps as measured all-in cost.


### 2026-12-24 — quote turnover formula cross-checked

Workflow 51634960203 SUCCESS; artifact 17787694448. Public REST recent trades returned price, qty and quoteQty; for five trades, price×qty matched quoteQty within cent rounding (max relative difference 0.0921% on a $1.09 print). This validates price×qty for observed trade-flow quote turnover; do not multiply by contract size 0.0001 again. BingX docs define tradeMinQuantity in coin units and depth quantity in base-asset units. Preserve raw price/qty/quoteQty where available and keep depth as a snapshot metric, not executable fill proof.
