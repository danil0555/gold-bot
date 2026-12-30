# Combined strategy research plan — short-cycle execution

Status: planned, research-only.  
Owner context: user requested GOLD/TimesFM and multi-asset movement research to proceed in parallel, with combined checkpoints every 2–3 days.

## Workstreams (parallel)

### A. GOLD forecast comparison
- Continue existing TimesFM 2.5 experiment; do not start a duplicate run while #52851665025 is active.
- Source SHA under evaluation: `c9ae24a1ab7d127dd11c05ce4648c54fe8794c48`.
- On completion inspect uploaded JSON artifact, source/data hashes, actual sample counts and 5m/10m metrics.
- Compare point MAE/RMSE with last-value and drift baselines on identical origins.
- Report quantile q10–q90 coverage and interval width; do not treat forecast error as trading PnL.
- If still running at next checkpoint, inspect exact job/step duration and available logs once; decide whether to optimize batching or split horizons. Never report an unfinished inference as a result.

### B. Market movement discovery
- Frozen reference: `gold-m1-movement-events-v2`, detector source blob `df72e0a854b636110f5594cce3db8984acb52ae7`.
- Existing 90d reference data: SUI/DOGE/SOL/ETH, 129,600 M1 bars each, zero missing minute intervals in the archive.
- Existing short archive: 14 symbols, about 11 days, 15,731 contract and mark rows per symbol; use only for exploratory scan, not 90d validation.
- Extend collection to a fixed, explicit symbol universe; require >=90 calendar days, report gaps/segments per symbol, never interpolate.
- Keep original four-symbol 90d report frozen as a reference. New symbol history should be a separate artifact and report, with its own hash and generated timestamp.
- Add volatility-normalized event labels alongside fixed 10 bps diagnostic labels. Freeze parameters before chronological holdout; don't optimize on holdout.
- Report LONG and SHORT independently: early recall, any-detection rate, false alarms per hour, lead-time distribution, missed moves and forward adverse/favorable excursions. Excursions are not fills or net PnL.
- Add event-context joins only with timestamped data: macro calendar/news release times, BTC/ETH common moves, contract/mark divergence, funding, volume, and available order-flow/depth. Clearly label unavailable historical fields.

## Combined cadence
- One shared checkpoint every 2–3 days.
- Publish interim results as soon as a workstream finishes; don't hold one for the other.
- No repeated full test unless code/data changed, prior run failed, or a specific unresolved issue justifies it.
- At each checkpoint: status by exact SHA/run ID, completed jobs, artifact IDs/hashes, key metrics, blockers, next one action.
- Prefer one targeted test per change plus one integrated check, rather than broad repeated CI matrices.

## Acceptance gates before any strategy integration
1. Reproducible data provenance and sufficient continuous history.
2. Chronological walk-forward/holdout, with no look-ahead or tuning on test.
3. LONG and SHORT independently evaluated.
4. Comparison against simple baselines.
5. False-positive rate and missed-move rate reported, not just attractive examples.
6. Execution costs supported by data before any net-PnL claim.
7. Independent replication on later, unseen data.
8. Explicit user approval for any active signal, Mini App, bot, risk, account, or execution change.

## Explicit non-goals
No live signal changes, no automatic exchange orders, no production deployment, no Cloudflare/D1/Worker/Pages operations, no Telegram subscription or delivery changes, no FadeHost operations, no PR merge.
