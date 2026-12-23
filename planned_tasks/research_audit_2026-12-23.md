# Research audit — 2026-12-23

Updated: 2026-12-23 09:36 Europe/Moscow

## Scope and guardrails
Read-only inspection of current GitHub Actions, artifacts, PRs and research data, plus a research-only markout evaluator correction. No production runtime, main.py, FadeHost, production SQLite/schema, Strategy A/B, risk settings, credentials, deployments or real orders were changed.

Main commit inspected: https://github.com/danil0555/gold-bot/commit/9000c5fd8ff4abeb7702beaab7bd45afc54d0a5b

## Nightly Gold Bot Research Loop — latest run
- Run [#51228937914](https://github.com/danil0555/gold-bot/actions/runs/51228937914), main SHA above.
- Job “Validate research code and collect fresh public market data” — Success. Safe defaults/tests, 24-hour collection, fail-closed daily coverage validation, previous archive download, merge and both uploads all succeeded.
- Daily artifact [#17618394220](https://github.com/danil0555/gold-bot/actions/runs/51228937914/artifacts/17618394220).
- Cumulative artifact [#17619831466](https://github.com/danil0555/gold-bot/actions/runs/51228937914/artifacts/17619831466).

### Daily artifact — downloaded and independently checked
- Window: 2026-12-22 02:32 UTC to 2026-12-23 02:32 UTC.
- 14 symbols; 1,440 mark and 1,440 contract 1m rows per symbol.
- Totals: 20,160 mark rows, 20,160 contract rows, 42 settled funding rows.
- Exact mark/contract timestamp alignment; zero duplicate symbol/time keys; zero missing minute bars; all symbols 100% coverage.
- Funding: 42 records across 14 symbols, 40 positive and 2 negative; zero duplicate symbol/funding-time keys.
- Nightly job log search found no BingX 100410 / HTTP 429 / rate-limit / cooldown messages. Deterministic research tests: 62 passed, 1 non-blocking scikit-learn FutureWarning. This is a log observation, not proof that no transient network errors occurred outside logged output.

### Cumulative archive — downloaded and independently checked
- Retention cap: 90 days; actual observed span: 2026-12-18 23:46 UTC through 2026-12-23 02:31 UTC (~4.1 days), not 90 days.
- 81,242 mark rows and 81,242 contract rows across 14 symbols: 5,803 rows per symbol in each dataset.
- Zero duplicate keys in either dataset; zero mark-only/contract-only timestamps; all 14 symbols have identical timestamp sets.
- Funding: 182 rows, 14 symbols, 171 positive, 11 negative, zero duplicate keys.
- Coverage between first and last timestamp: 97.924401% per symbol; 123 missing minute bars per symbol.
- Exact shared gap: 2026-12-21 01:20–03:22 UTC (123 missing one-minute bars between 01:19 and 03:23). This is an archive-history gap, not a gap in the current daily capture.
- Merge stats for each price file: 20,160 current rows + 70,028 previous rows, 8,946 overlapping rows, 0 changed overlap values, 81,242 retained rows. Funding: 42 current + 154 previous, 14 overlaps, 0 changed overlap values, 182 final rows.
- Latest merge is internally consistent and deduplicated. It preserves the historical gap rather than fabricating candles. It does not prove a continuous 90-day history.

## 4-hour public bookTicker pilot #50695963071
- Run [#50695963071](https://github.com/danil0555/gold-bot/actions/runs/50695963071), completed Success; collector and syntax/test jobs succeeded.
- Artifact [bingx-book-ticker-pilot-4h #17405162185](https://github.com/danil0555/gold-bot/actions/runs/50695963071/artifacts/17405162185), downloaded and opened SQLite read-only; PRAGMA quick_check = ok.
- Capture span: approximately 4 hours (14,398 seconds).

### Actual SQLite measurements
| Table | Rows |
|---|---:|
| book_ticker_quotes | 37,106 |
| minute_features | 720 (240 per symbol; 195,004 aggregated trade events) |
| depth samples | 172,325 total |
| minute_candles | 1 total |
| derivatives_snapshots | 240 (80 per symbol) |
| collector_events | 29 |

Aggregated channel counts by symbol: BTC trades 95,817 / depth 71,788; ETH trades 80,965 / depth 71,758; SOL trades 18,222 / depth 28,779. Collector events: 24 subscription acknowledgements, 2 WS connection epochs and 3 first-kline diagnostics.

BookTicker rows by symbol:
- BTC-USDT: 14,392; 7 missing one-second buckets across the span; 3 gaps over one second; max gap 6s.
- ETH-USDT: 14,393; 6 missing one-second buckets; 2 gaps over one second; max gap 6s.
- SOL-USDT: 8,321; 6,078 missing one-second buckets; 3,506 gaps over one second; max gap 7s.

Timestamp and quote checks:
- Zero duplicate exchange timestamps per symbol.
- Zero non-positive/invalid bid/ask or negative quantities in stored rows.
- Zero crossed quotes (bid >= ask) in the stored sample.
- Stored feed_latency_ms exactly matched received_ts_ms - exchange_ts_ms.
- Latency p50: 120ms all three; p95: BTC 250ms, ETH 247ms, SOL 264ms; p99: BTC 345ms, ETH 352ms, SOL 378ms; maximum: BTC 474ms, ETH 485ms, SOL 2,262ms.
- Collector event log contains two WS connection epochs and subscription acknowledgements. No 100410 application rate-limit errors were found in this pilot job log; textual “429” matches were unrelated dependency version text.

Interpretation:
- BTC/ETH quote snapshots are close to one-second coverage; SOL is materially incomplete and must not be pooled as equally reliable.
- The collector stores one quote per symbol/received-second bucket using replace-on-conflict. It is not a raw tick tape; multiple updates within one second are overwritten.
- The pilot contains no Strategy B signal timestamps or execution records. It can support quote-quality diagnostics, but cannot yet provide signal-conditioned 1/3/5-second markout evidence.
- minute_candles has only one row, so this artifact is not usable as a full OHLCV replay dataset. The 240 minute_features rows are aggregates, not replacement candles.

## Security audit — latest observed run
- Run [#51230110948](https://github.com/danil0555/gold-bot/actions/runs/51230110948), main SHA above.
- Checkout without persisted credentials succeeded.
- actionlint step failed before zizmor; zizmor was skipped. This run does not provide a fresh zizmor finding set.
- actionlint embedded ShellCheck output identifies two non-YAML workflow-script issues in .github/workflows/gold-collector-deploy.yml: SC2251 (negated grep command in a multi-line script) and SC2034 (unused loop variable attempt). The run failure is not evidence of a shell-input injection or credential leak.
- Previously reported shell-input injection in .github/workflows/microstructure-capture.yml remains fixed on current main: inputs are passed through step-level environment variables and referenced as quoted shell variables, not interpolated directly into run scripts.
- Pages permission scope remains appropriately job-scoped in .github/workflows/static.yml: workflow default is contents:read; pages:write and id-token:write are only on the publish job.
- Manual current-main inspection of python-validation.yml, nightly-research.yml, ws-rest-artifact-reconciliation.yml and the Mini App deployment workflows confirms the sampled checkout/setup/upload/deploy actions are SHA-pinned; sampled checkouts use persist-credentials:false. This is a source review, not a substitute for zizmor.
- Remaining likely warning to revalidate: miniapp-worker-deploy.yml and gemini-readonly-audit.yml consume repository-level secrets rather than a dedicated GitHub Environment. The GOLD collector deploy workflow does use miniapp-worker-production. The Mini App Worker deploy remains gated by explicit publish marker/manual boolean, but environment protection is still a separate boundary.
- Do not claim the full security audit is clean: zizmor did not execute in this latest run. Prior findings must be reclassified only after a fresh successful zizmor pass; do not mark warnings resolved based solely on manual sampling.

## Security hardening follow-up PR #281

- Draft PR [#281](https://github.com/danil0555/gold-bot/pull/281), current head d1b3776976bcfde644bbb61b1d3d4332cc89a488.
- The branch-push audit [#51269136650](https://github.com/danil0555/gold-bot/actions/runs/51269136650) completed actionlint successfully. Zizmor v1.33.0 reported only two remaining warnings, both for GEMINI_API_KEY being referenced outside a dedicated GitHub Environment (workflow lines 34 and 51); no unpinned action, shell injection, persisted checkout credential, broad permission, missing concurrency or other finding was emitted in this run.
- Fixes since the first pass: actionlint's SC2251/SC2034 findings resolved; all three GOLD collector action pins now carry matching release comments; Mini App Worker deploy job is bound to the existing miniapp-worker-production environment. The two Gemini secret warnings remain intentionally visible; do not suppress them or claim the audit is green.
- PR #281 also adds pull_request coverage for workflow-file changes. Exact-head Python validation [#51269146551](https://github.com/danil0555/gold-bot/actions/runs/51269146551) completed Success: 271 deterministic tests passed across the selected modules, compile/import safety and all included reliability/API/feed tests passed. The security audit remains non-green solely because of the two Gemini environment warnings. PR remains Draft and unmerged.

## Gemini read-only audit
- Current main workflow remains read-only: checkout credentials disabled, contents:read, and Gemini tools limited to file/list/grep/glob operations. It explicitly prohibits shell/network/write operations and excludes secrets, DBs and chat history.
- At 09:36 Moscow / 07:36 Berlin on 2026-12-23, today's 08:20 Berlin scheduled run was still in the future. No new Gemini report was available to review in this session.

## PR #226–#230 status and causal-time review
All listed PRs remain open Drafts; none was merged by this session.
- [PR #226](https://github.com/danil0555/gold-bot/pull/226), head 23de321e9a44713c3a0ee59fc9b9b31f8dd85be9: exact-head Python validation run [#50690868043](https://github.com/danil0555/gold-bot/actions/runs/50690868043) Success.
- [PR #227](https://github.com/danil0555/gold-bot/pull/227), head 619910fb8e074dea3a6f4c0aaf27ce89685b8fe5: no workflow run associated with this exact head was returned; CI not confirmed.
- [PR #228](https://github.com/danil0555/gold-bot/pull/228), head 0aee9ae4f178808299bf7383d20afe23d818c4d9: no workflow run associated with this exact head was returned; CI not confirmed.
- [PR #229](https://github.com/danil0555/gold-bot/pull/229), current head a0272177cf6507d1bb5647a7b558c642bdbc396b: no workflow run associated with this exact head was returned. Pilot run #50695963071 used an earlier branch SHA 49f7074d1aad53f838c15e6f331ec2ace6b03e45; its artifact findings above apply to that captured data only.
- [PR #230](https://github.com/danil0555/gold-bot/pull/230): user-specified older head 61940efcd005c6406783c1ad312f4d2c80297738 had run [#50696166609](https://github.com/danil0555/gold-bot/actions/runs/50696166609) fail with two regression failures. Later head ebebb2f0db4d8fe0346fccee249d494fe348756b passed [#50780674453](https://github.com/danil0555/gold-bot/actions/runs/50780674453). This session added a further receive-time causality guard and three tests; new head is d03d99938b03b75f31d7ebb8c57895981955b455. Its exact-head CI is not yet visible and must be treated as pending.

### Causal-time issue found and corrected on PR #230 branch
The evaluator previously rejected an entry only when its exchange timestamp was at/after the markout horizon. A quote can have an exchange timestamp before the horizon but arrive locally after the horizon; that quote was not observable in time to enter before the horizon. Exit selection also needed to ensure the exit quote was received after the target and after the entry quote was observable.

Research-only changes on research/book-ticker-entry-delay-guard:
- reject out-of-order receive timestamps as well as out-of-order exchange timestamps;
- mark a horizon unresolved if either entry exchange time or entry receive time is at/after the horizon;
- require exit exchange and receive timestamps to be at/after the target, and exit receive time to be strictly after entry receive time;
- enforce exit-delay tolerance against both exchange and receive clocks;
- report observable elapsed time and exit receive delay;
- add three regression tests for late-observed entry, delayed-observed exit, and receive-time regression.

Commits:
- [34e662bf0fb94b40507eb6ada06d750575b99f92](https://github.com/danil0555/gold-bot/commit/34e662bf0fb94b40507eb6ada06d750575b99f92)
- [d03d99938b03b75f31d7ebb8c57895981955b455](https://github.com/danil0555/gold-bot/commit/d03d99938b03b75f31d7ebb8c57895981955b455)

Exact-head push validation run [#51268171884](https://github.com/danil0555/gold-bot/actions/runs/51268171884) completed successfully on d03d99938b03b75f31d7ebb8c57895981955b455: 254 deterministic tests passed, 5 EVAA tests passed, and safe runtime assertions passed. The separate pull_request run [#51268181948](https://github.com/danil0555/gold-bot/actions/runs/51268181948) was still in progress at the end of this audit. The existing Draft PR #230 remains open and unmerged.

Other causal/model limitations:
- The evaluator's current CLI defaults are in minutes, not the desired 1/3/5-second shadow markouts. The next step is to make the seconds-based measurement contract explicit and preserve longer horizons separately.
- Because the SQLite collector keeps only one quote per second, the existing pilot is insufficient to validate precise sub-second timing or high-fidelity 1-second markouts. A higher-resolution capture path is required.
- The CLI accepts a manually supplied decision timestamp and side; the pilot does not contain a Strategy B signal event ledger. Do not generate synthetic signal PnL or claim the data tests the strategy.
- LONG Ask-entry/Bid-exit and SHORT Bid-entry/Ask-exit are directionally correct. Quoted spread is embedded in gross return. Fee, slippage and funding remain assumptions, not observed fills. A zero slippage default must not be described as a realistic execution model.

## Next engineering priorities
1. Verify exact-head CI for PR #230 new head d03d99938b03b75f31d7ebb8c57895981955b455; fix any regressions before promoting the evaluator.
2. Define signal-time versus observable-entry-time semantics and implement explicit 1s/3s/5s horizons. Require receive-time causality, quote freshness, and a high-resolution (not one-row-per-second) data source.
3. Improve bookTicker collector quality gates: symbol-specific coverage thresholds, per-symbol receive gaps and latency tails; exclude SOL from pooled markout until its coverage is adequate.
4. Add an archive-level continuity alert for the shared 124-minute gap; keep missing bars explicit and do not interpolate.
5. Review PR #281 exact-head Python CI; decide whether to move GEMINI_API_KEY to a dedicated protected Environment (requires moving the secret in GitHub Settings) before expecting a clean zizmor gate. Do not lower severity policy to get green.
6. Read today's Gemini report only after the scheduled run completes and the non-empty report artifact/summary is available.

## Agent/tool decision
Agent/tool decision (current public docs checked 2026-12-23): GitHub Agentic Workflows is GA and latest stable gh-aw release observed is v1.4.8 (2026-12-05). It supports Copilot, Claude, Codex and Gemini, defaults to read-only with safe outputs, and documents 1 AIC = $0.01 plus per-run max-ai-credits. Copilot requires a Copilot plan; this user has none. Best fit once a Gemini key/quota is confirmed: one internal read-only issue/CI investigator with no write tools except a validated Draft-PR safe output, max-ai-credits cap, no production secrets and ephemeral runner. Sources: https://docs.github.com/en/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-github-agentic-workflows ; https://github.github.com/gh-aw/blog/2026-12-05-release-notes-v1-4-8/.

OpenHands Agent Canvas is MIT/open-source and free to self-host, but requires a backend (local machine/VM/Docker) and bring-your-own LLM key; Teams pricing is $500/month. Not suitable for the 256MB FadeHost and laptop setup remains deferred. Sources: https://docs.openhands.dev/overview/introduction ; https://hub.openhands.dev/pricing.

mini-swe-agent is MIT and lightweight, but still requires an LLM provider and isolated execution/sandbox; no reason to add it before the GitHub-native read-only workflow is stable. Source: https://github.com/SWE-agent/mini-swe-agent.

Do not install an autonomous coding agent yet. Keep deterministic Actions plus read-only Gemini; use a disposable read-only checkout, scoped token, no production secrets, one issue per run and human-reviewed Draft PR output. GitHub SHA pinning guidance: https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles and https://docs.zizmor.sh/audits/#unpinned-uses.
