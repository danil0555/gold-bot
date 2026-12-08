# 2026-12-07 — overnight capture request and fresh audit

## User request
The user asked to continue after reviewing prior chat, and specifically requested starting any useful four-hour-or-longer collection before going to sleep.

## Capture decision
- Existing workflow: `.github/workflows/microstructure-capture.yml`, branch `research/market-walkforward-regimes`.
- Trigger: manual `workflow_dispatch` only.
- Inputs: duration 2.5–4.5 hours (default 4); symbols (default BTC-USDT, ETH-USDT, SOL-USDT, XRP-USDT, ADA-USDT, DOGE-USDT, LINK-USDT); optional verified taker fee per side (leave blank unless verified).
- The current GitHub connector can inspect workflows/runs and download artifacts, but exposes no workflow-dispatch/start-run action. No capture was started; do not describe one as running.
- Dispatch URL when user is next available: https://github.com/danil0555/gold-bot/actions/workflows/microstructure-capture.yml
- The existing 4h capture (run #46935600634) is one qualifying UTC date (2026-12-02). Multi-capture coverage requires at least four qualifying UTC dates per symbol; at least three additional dates are still needed. A single overnight 4h run is useful incremental coverage, not sufficient for the aggregate gate.

## Fresh GitHub checks
- PR #141 docs-only head `7db87862e8f12be30eb9afef2359ff0c25358218`; exact-head CI #1230 run `47712141266` success. PR remains Draft/open, not merged.
- PR #144 head `ea521043110e160af61033977c11e046569aee11`; CI #1195 success.
- PR #148 head `deeb61e9265b91aaf80c93a6d3120818a63b016a`; CI #1215 success.
- PR #149 head `e1e4c6c94c4e099d28e1110eb933a866c193133f`; CI #1223 success.
- Required order #144 -> #148 -> rebase/retest #149. All remain Draft; no merge.
- Re-fetched validator and writer sources. Outstanding review issues remain:
  1. Both validator and writer accept JSON numeric `schema_version: 2.0` because they reject bool and compare equality without enforcing exact integer type.
  2. Writer exact-replay path compares only `payload_json` and `payload_sha256`, not denormalized indexed columns; integrity verification checks those columns separately but replay acknowledgment bypasses that comparison.
- Keep existing blocking review comments; do not merge until fixed and regression-tested.

## Production boundary
- Production main and FadeHost remain at verified SHA `3f5c599319b72bfce5c8c758a52d47ccaab59742`.
- No runtime, DB/schema, strategy, risk/leverage/SL/TP, add-on, exchange or live-order changes.
- No Redeploy needed. No user action needed tonight.
