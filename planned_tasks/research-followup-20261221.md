# Research follow-up — data quality and workflow security

Updated: 2026-12-21

This is a research-only follow-up based on inspected GitHub Actions artifacts. It does not change the production bot, strategy, risk, database, or deployment.

## Verified bookTicker pilot

- Workflow run: [50695963071](https://github.com/danil0555/gold-bot/actions/runs/50695963071), completed successfully on `49f7074d1aad53f838c15e6f331ec2ace6b03e45`.
- Artifact: `bingx-book-ticker-pilot-4h`, artifact ID `17405162185`; downloaded and opened SQLite read-only.
- 4-hour sample: 37,106 bookTicker rows (BTC 14,392; ETH 14,393; SOL 8,321).
- Minute aggregates: 720 rows, 240 per symbol; 195,004 trade events aggregated; 172,325 depth samples.
- Derivatives: 240 snapshots, 80 per symbol; OI, funding and mark price fields populated for all 240.
- No crossed/locked/invalid price or quantity rows in the saved bookTicker sample.
- Feed latency p50 was about 120 ms for each symbol; p95 was 247 ms BTC, 247 ms ETH and 264 ms SOL. SOL had lower quote/depth sample density than BTC/ETH (8,321 quote rows and 28,779 depth samples vs about 14,400 and 71,700 respectively).
- The `minute_candles` table contained only one row (SOL). The collector's kline path therefore has not demonstrated usable four-hour candle coverage. Do not silently fill this gap or treat the pilot as complete OHLCV history.
- This is public market-data capture, not signal outcome data, order execution, or actual fills.

## Verified nightly execution-data archive

- Nightly workflow run: [50706774548](https://github.com/danil0555/gold-bot/actions/runs/50706774548), success.
- Daily artifact contains 14 symbols, each with 1,440/1,440 contract-price and mark-price 1m bars (100% coverage for the requested UTC day); 3 settled funding records per symbol.
- Cumulative artifact ID `17398404126`: 41,636 contract-price bars, 41,636 mark-price bars, and 98 funding records across 14 symbols.
- Current cumulative data span is approximately 2.06 days, despite the archive's 90-day retention setting. Retention is a cap, not evidence that 90 days have been collected.
- Merge had 8,358 overlapping rows and zero changed overlap values; no missing minute bars were reported in the currently available span.
- OHLC and funding are not fill data; execution costs and slippage remain unobserved.

## Verified workflow security findings

- Security workflow run: [50707120275](https://github.com/danil0555/gold-bot/actions/runs/50707120275), failed in zizmor; actionlint step completed successfully.
- Zizmor reports multiple unpinned action references across repository workflows, credential persistence warnings, broad/default permissions, and missing concurrency limits. Findings are not evidence of exploitation, but they prevent a clean security gate.
- Next: inventory findings by workflow and severity; verify each action SHA against the upstream release/tag; reduce permissions and disable checkout credential persistence where compatible; add concurrency only where it cannot cancel required collectors/deployments. Do not suppress findings with a blanket allowlist.

## Verified markout evaluator correction

- PR [#230](https://github.com/danil0555/gold-bot/pull/230) is still draft/open and targets `research/book-ticker-capture-primitives`.
- Updated head: `ebebb2f0db4d8fe0346fccee249d494fe348756b`.
- Exact-head CI run [50780670541](https://github.com/danil0555/gold-bot/actions/runs/50780670541) succeeded: 251 deterministic tests and 5 EVAA tests; safe runtime defaults remained intact.
- Evaluator now bounds delayed exit quotes with `max_exit_delay_ms=2000`; an exit arriving too far after the target horizon is unresolved rather than scored as if timely.

## Next research tasks

1. Instrument the WebSocket collector with per-channel message counts, payload-shape counters, reconnect epochs, malformed/rejected counts, and per-symbol first/last timestamps. Diagnose why the kline table received only one row.
2. Validate kline payload semantics from captured samples before adding a bounded REST fallback; obey BingX rate limits and do not synthesize candles.
3. Quantify SOL quote/depth coverage by minute and decide whether symbol-specific minimum-coverage thresholds are needed before markout evaluation.
4. Continue the rolling execution archive until it has a genuinely measured 90-day span; report actual coverage each day.
5. Produce a separate security-hardening draft PR only after verifying immutable upstream action SHAs and workflow-specific least-privilege permissions.
6. Keep all markouts labeled hypothetical; do not infer real fills or profitability from quote data.

## Guardrails

No production `main.py`, main branch, DB/schema, FadeHost deployment, strategy/risk settings, or real orders are changed. No draft PR is merged by this research task.

## Additional audit — 2026-12-21 evening

### 4-hour bookTicker pilot artifact re-inspected

- Workflow [50792031379](https://github.com/danil0555/gold-bot/actions/runs/50792031379), successful; artifact `bingx-microstructure-capture`, ID `17452524361`.
- SQLite archive downloaded and checked: `PRAGMA integrity_check = ok`.
- Four-hour capture spans 2026-12-21 11:37–15:36 UTC for BTC, ETH, SOL, XRP, ADA, DOGE and LINK.
- `minute_features`: 240 rows per symbol (1,680 total); `derivatives_snapshots`: 480 per symbol (3,360 total); `collector_events`: 74.
- `minute_candles`: only 9 closed rows total (DOGE 5, LINK 3, XRP 1; BTC/ETH/SOL/ADA 0).
- Kline diagnostics report 686,014 total WS messages and 3 reconnect epochs. Per-symbol kline messages were substantial (8,102–34,790), with 0–23 rejected per symbol, but only 9 closed candles persisted. The summary records 3 pending T-only candles discarded by epoch for every symbol.
- This is not a low-volume/no-data issue: trades, depth and derivatives were present. It is a candle lifecycle/reconnect durability issue. Do not treat minute_features as a substitute for OHLCV bars.
- A later research commit `8590b88e` added a public REST kline reconciliation loop and regression tests to `scripts/market_data_collector.py`; exact workflow run [50856616387](https://github.com/danil0555/gold-bot/actions/runs/50856616387) completed successfully and emitted the 180d artifact. Its run job log confirms the walk-forward report and artifact upload. The collector REST reconciliation path itself was added to this branch, but the 4h pilot above predates it; its runtime effectiveness is not yet demonstrated by a fresh capture.
- REST reconciliation should only be considered validated after a later capture shows per-symbol closed-minute coverage, zero duplicates, and explicit REST request/row/saved/error counters. Keep the 5-minute bounded backfill and never persist a forming bar.

### Latest 180-day walk-forward artifact — exploratory, not executable

- Run [50856616387](https://github.com/danil0555/gold-bot/actions/runs/50856616387), artifact `market-walkforward-regimes-180d`, ID `17461348989`; JSON downloaded and parsed.
- 180-day BingX-only study, 29 current-volume-selected contracts, 3 folds, horizons 1h/4h/12h/24h. Includes tokenized non-crypto instruments (gold, silver, oil, NASDAQ, S&P500, NVDA, SOXL and Anthropic-related product), so it is not a pure-crypto universe.
- 4h Logistic at assumed 12 bps: 490 signals, mean net +0.74276%, median +0.62492%, 65.71% positive, PF 2.0029, 9 independent 72h clusters, clustered SE 0.29364%. At 20 bps mean +0.66276%, at 30 bps +0.56276%.
- This is a candidate for further investigation only. It has no portfolio/position-cap simulation, no overlap control, no margin/liquidation model, no tick-level fills or latency, and the 12/20/30 bps deductions are not a validated account-specific execution model. Multiple model/horizon/universe experiments also create selection bias.
- 4h HGB: 341 signals, mean +0.093%, median +0.75255%, 63.05% positive, PF 1.0695, 6 clusters, SE 0.0409%; at 20 bps mean +0.013%, at 30 bps -0.087%. Its positive average is fragile to cost assumptions and the mean/median gap indicates a downside-tail issue.
- 1h Logistic remains negative (-0.32773% at 12 bps); 1h HGB +0.09887% at 12 bps but falls to +0.01887% at 20 and -0.08113% at 30.
- 12h Logistic +1.2161% average but SE 1.1776%, only 9 clusters; this uncertainty is too large to treat as robust. 12h HGB emitted zero signals.
- 24h Logistic +0.22341% with SE 0.55198%; 24h HGB +0.15769%, median -0.17915%, only 46.63% positive and SE 0.72756%. Neither is validated.
- Severe outliers and symbol concentration matter: 4h Logistic's STRK-USDT bucket has 48 signals, mean only +0.01052%, median +2.27563%, minimum -23.3273%, maximum +13.40381%, PF 1.0028. The 4h worst signal rows are concentrated in STRK during 2026-12-03, while the best rows also include STRK. This shows large intraday tail risk and repeated same-symbol opportunities; overlapping signals can overstate independent evidence.
- The report itself explicitly says it has no execution/portfolio simulation, funding cashflows, portfolio sizing, overlapping positions, margin or exchange execution. Current-listing/current-volume universe selection also leaves survivorship/listing bias.
- Do not deploy the 4h Logistic or any ML model from this report. Next: reconstruct disjoint, position-constrained portfolio trades, cap one open position per symbol, model correlated simultaneous signals and run symbol exclusions as pre-registered sensitivity checks (especially STRK and tokenized products), then apply conservative execution costs. Keep a final untouched holdout.

### Current in-progress capture

- Main-branch read-only capture [50863126213](https://github.com/danil0555/gold-bot/actions/runs/50863126213) was still in progress at the time of this audit. It was not started or modified by this task; wait for its artifact before judging the latest collector runtime.
- The successful research run [50856616387] is a distinct 180d walk-forward run, not proof that the REST backfill loop filled the 4h kline gap.

### Updated next-step order

1. Inspect completion and artifacts of main read-only capture #50863126213; check candle counts and REST reconciliation counters if present.
2. Run a small, isolated capture on a research branch only after checking no equivalent capture is active; confirm REST reconciliation actually populates closed minute candles after reconnects.
3. Add a fail-closed data quality gate requiring per-symbol minute coverage and no duplicates before any event study or replay; do not silently substitute trade/depth aggregates for OHLCV.
4. Only then perform non-overlapping portfolio replay of the 4h Logistic candidate with a fixed maximum-position policy, one position per symbol, correlated-signal handling, and cost sensitivity. Compare with a no-model / random-entry control on the same eligible timestamps.
5. Freeze all parameters before the final holdout. No more Optuna tuning against already inspected test windows.
