# Capture timer cleanup and CI verification — 2026-12-27

Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
PR: #346 (OPEN / DRAFT / unmerged)
Commit: `aebaf01435d47a4a270676be1257d1ce9b6adac5`

## Change

The bounded collector created a Promise.race guard timeout but did not retain/clear its timer after the capture promise completed. This could leave a Node.js timer active after an early connection failure or normal completion, unnecessarily keeping the process alive until the full guard interval.

The guard timer is now stored and cleared in the same `finally` block as the connection and duration timers. This is a narrow resource-cleanup fix; it does not change the 30-minute capture duration, symbols, channels, acceptance criteria, or market-data interpretation.

## Verification

- Source commit is on the isolated research branch.
- PR synchronize triggered current validation workflows:
  - #52025467467: Mini App API validation, in progress at inspection.
  - #52025467483: GOLD collector validation, in progress.
  - #52025467464: Mini App prototype/browser validation, in progress.
  - #52025467509: Cloudflare integration build, queued.
- These are not capture-start commits. The forward-capture gate requires the exact message `ci(research): start forward capture session-NN`; this fix commit does not match it, so it must not start a market-data session.
- Previous session-01 run #52023269484 / job #160852502951 still reports in_progress with no artifact. No duplicate started.
- GitHub PR comments show Cloudflare's integration build for an earlier research commit as Failed / Not deployed. This is an integration build status only; no successful deployment URL was produced and no production deployment was initiated by this work. Do not interpret it as a production change.

## Automation

Existing daily automation `6b27175ae9a881918c8785d7060e2aba` is enabled. Its prompt contains the accelerated archive-reuse and sequential capture instructions. Its schedule remains daily at the existing Europe/Moscow 09:00 DTSTART; the attempted faster cadence was not applied. Latest recorded automation run at inspection was 2026-12-26 06:52 UTC.

## Safety / next step

No Worker, Pages, D1, Telegram, FadeHost, production DB, Paper Engine, private endpoint, secret, or real-trading setting was changed. Do not start session-02 while session-01 remains in_progress. Re-check the stale run and current CI; only proceed to a numbered capture after session-01 becomes terminal and the previous artifact state is reconciled.
