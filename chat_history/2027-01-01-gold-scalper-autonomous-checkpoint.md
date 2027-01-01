# GOLD SCALPER autonomous checkpoint — 2027-01-01

## Baseline and exact source state
- Re-read `planned_tasks/gold-scalper-autonomous-plan.md` and `chat_history/INDEX.md` on `feature/gold-scalper-module`.
- Confirmed branch exists. PR #279 is CLOSED/MERGED (merge commit `ac08b0ed44521bf1cbb165587868579df9a50b37`); do not reopen it.
- Last code/test commit: `842043e75892383e1fc7922e0e2244e7fcde0b42`.
- Documentation/index follow-up commit: `138134ed43a34132621b28ce85fe8f7ee19b7cbc`.
- Confirmed commit `138134e...` exists and contains only the chat-history index update. No broad branch merge/rebase or protected-file changes were made.

## Fresh public BingX documentation review — 2027-01-01
- Checked the current official [BingX API documentation](https://developers.bingx.com/) and [BingX API FAQ](https://bingx.com/en/support/articles/18616973128975) on this run.
- Current common-error reference explicitly distinguishes:
  1. Instant REST endpoint throttling with no unblock timestamp: reduce concurrency and use bounded exponential backoff with jitter.
  2. Timed REST IP/UID/endpoint restriction: stop polling and wait for the supplied unblock timestamp and/or HTTP `Retry-After` seconds; repeated requests during cooldown do not extend the timer.
  3. WebSocket per-connection subscription/request throttling: separate pacing path; do not treat as REST cooldown.
- The FAQ (updated in December 2026) also says 100410 may follow too many invalid requests; correct invalid parameters first and reduce request volume. This supports retaining fail-closed error handling rather than retrying invalid requests indefinitely.
- Reviewed `miniapp/gold-collector/src/bingx-client.js`: it parses Retry-After seconds and millisecond/second timestamps in the message, applies endpoint-scoped timed cooldown, performs bounded jittered retries for instant throttles, and separates REST handling from WebSocket logic. No speculative code change was justified.
- Sources: https://developers.bingx.com/ ; https://bingx.com/en/support/articles/18616973128975 ; https://github.com/BingX-API/api-ai-skills/blob/main/skills/references/error-codes.md

## Exact-head CI evidence
- `842043e75892383e1fc7922e0e2244e7fcde0b42` — GOLD shadow collector validation run **53015254023**, SUCCESS.
- Same exact SHA — Mini App prototype validation run **53015254065**, SUCCESS.
- Same exact SHA — read-only preview artifact run **53015254003**, SUCCESS.
- Same exact SHA — guarded Worker deployment run **53015253959**, SKIPPED by manual-approval gate.
- Documentation/index commit `138134ed43a34132621b28ce85fe8f7ee19b7cbc` — preview artifact run **53015295738**, SUCCESS; guarded Worker deployment run **53015295708**, SKIPPED. These are docs-only changes; Collector/Mini App source validation passed on the parent code/test SHA above.
- Run links:
  - https://github.com/danil0555/gold-bot/actions/runs/53015254023
  - https://github.com/danil0555/gold-bot/actions/runs/53015254065
  - https://github.com/danil0555/gold-bot/actions/runs/53015254003
  - https://github.com/danil0555/gold-bot/actions/runs/53015253959
  - https://github.com/danil0555/gold-bot/actions/runs/53015295738
  - https://github.com/danil0555/gold-bot/actions/runs/53015295708
- Collector and Mini App CI on exact code/test SHA are confirmed green. No Worker deployment is claimed.

## Current implementation state and blocker
- Export downloader redirect hardening and `maxPages` safe-integer guard are present; regression tests cover redirect rejection, invalid page bounds, cursor progression, manifest reconciliation and duplicate rows.
- Historical replay engine has synthetic fixture coverage for closed-candle/no-lookahead constraints, quote freshness, failed collection expiry, Ask/Bid execution, SL-first ambiguity, fees/slippage and unresolved end-of-window positions.
- No real D1 export/replay/OOS result is available. The dedicated `CLOUDFLARE_D1_READ_TOKEN` is still not confirmed; the manual fixed-SELECT audit cannot be run without it.
- PR #279 remains merged. No D1 remote read/export/migration, Worker deployment, Pages publication, secret mutation, paper-engine activation or real trading occurred.

## Next step
- Continue offline chronological holdout/replay robustness work and inspect any remaining data-integrity edge cases without relying on remote D1.
- When the user configures the dedicated D1 Read-only token and manually runs the schema audit, verify `rows_written = 0` and inspect the artifact before any export.
- Remote migrations 0003–0005, deliberate Worker deployment and Pages publication remain separately approval-gated.
