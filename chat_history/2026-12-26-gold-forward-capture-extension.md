# GOLD SCALPER — forward microstructure capture extension

Date: 2026-12-26  
Repository: danil0555/gold-bot  
PR: #344 (Draft, open, unmerged)  
Branch: research/gold-early-precursor-audit-20261226

## Purpose
Prepare an independently repeatable, bounded forward-data capture for the exact GOLD instrument `NCCOGOLD2USD-USDT`. The 360-day M1 archive has already been inspected and cannot serve as blind out-of-sample evidence. New sessions must preserve actual public market observations and keep LONG/SHORT discovery separate.

## Changes
- Extended `miniapp/gold-collector/research/probe-gold-websocket-flow.mjs` with `GOLD_CAPTURE_HOURS` (0.5–4.5 hours; default 0.5 for backwards compatibility).
- Increased bounded in-memory ceilings for a four-hour session: 250,000 trades, 40,000 best-Bid/Ask updates, 9,000 sampled depth snapshots, and 100 kline rejection diagnostics. Capacity use is reported in the summary; the workflow rejects a run if any buffer fills.
- Capture stop reason is now explicit: `DURATION_REACHED` versus `SOCKET_CLOSED_EARLY` or capacity termination. A clean server-side close before the requested duration is no longer misreported as a completed capture.
- Summary and tape record configured duration. Captures retain raw public trades, best Bid/Ask snapshots, sampled depth snapshots, closed M1 candles, and past-only flow features with later LAST_PRICE markouts.
- Added `.github/workflows/gold-forward-microstructure-capture.yml`, manual `workflow_dispatch` only. Default 4 hours; accepts 0.5–4.5 hours. It checks all four channel acknowledgements, full requested duration, minimum trade/book observations and uncapped buffers, then uploads a 30-day artifact.
- Workflow permissions are read-only `contents: read`. No schedule, push-triggered capture, credentials, account access, orders, DB writes, Worker, D1, Telegram, Pages publication or trading runtime integration.

## Validation state
- Source update commit: `a7a78f562f989dc408e63e5c30fa1c1c55337d40`.
- Workflow creation commit: `677fc558785665478eb4fe2d03fc79b5c051bc86`.
- Latest PR head when recorded: `677fc558785665478eb4fe2d03fc79b5c051bc86`.
- Exact-head PR checks are pending: replay #51945423368, collector #51945423318, API #51945423426, Mini App #51945423321. Do not mark the code change validated until all finish.
- One bounded run was started by the one-shot marker commit `d9913bebf53b589621896f110595216c1bfa438f`: workflow #51945613953, push event, configured default 4 hours. At the time of this update the capture step is still running; no artifact has been accepted or analyzed yet.

## Research interpretation and gates
- Four hours is one bounded session, not a multi-day holdout. Several separate sessions across different UTC days and both active/quiet conditions are needed before evaluating a transition hypothesis.
- Best Bid/Ask and sampled depth are point-in-time observations, not proof of executable fills. Any later cost-aware analysis must model LONG entry at Ask / exit at Bid and SHORT entry at Bid / exit at Ask, with conservative fees, slippage and stale-quote checks.
- LAST_PRICE trade markouts are descriptive and cannot be reported as executable PnL.
- Freeze detector definitions and metrics before reviewing forward outcomes. No threshold tuning on the already-inspected historical archive. Report coverage, gaps, channel uptime, sample counts, LONG/SHORT independently, and candidate event burden.
- Do not use the joint historical cohort as a gate, ranking suppressor or trade entry signal. Existing broad discovery must remain non-suppressing.

## Safety
PR #344 remains Draft. No merge or production deployment. No production Worker/cron, D1 migration/write, Pages publish, Telegram, Paper Engine, Strategy A/B changes, secrets, FadeHost/main edits, or real orders.


## First attempt outcome and workflow correction

- Workflow run #51945613953 completed `failure` at 2026-12-26T16:11:02Z. The WebSocket capture step itself succeeded; the duration/channel/capacity validation step failed, and artifact upload was skipped. No artifact exists and no market-tape analysis is valid from this attempt.
- Root cause identified from the workflow definition: for a `push` event, `inputs.capture_hours` is empty. The capture step correctly used `${{ inputs.capture_hours || 4 }}`, but the final validation step used `${{ inputs.capture_hours }}` without the 4-hour fallback. Python therefore received an empty `CAPTURE_HOURS` and failed while parsing it. This is a workflow input-default bug, not evidence that the market-data socket or tape collector failed.
- Fixed the final validation environment to `${{ inputs.capture_hours || 4 }}` in commit `a363491c7d23fe40f654ef7c95ad54f4759c77dd`.
- Re-triggered the same bounded read-only 4h capture by updating the path-gated one-shot marker in commit `2a093de3680e7522138f97d1d54db6aef73211ee`. The new attempt must pass full duration, all four subscription acknowledgements, minimum tape counts and uncapped buffers before its artifact is accepted.
- No detector thresholds, candidate discovery, trading settings or production systems changed. PR #344 remains Draft/unmerged.
