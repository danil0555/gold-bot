# Forward capture workflow hardening — 2026-12-27

PR #346: https://github.com/danil0555/gold-bot/pull/346
Branch: `research/gold-multiasset-opportunity-screen-clean-20261227`
Commits:
- `7e4537d8e0bdaaa69746731380743751ad3dbdb8` — bind artifacts to numbered session
- `299f77b2a2971fea930989cdee4dee652c3b4af2` — correct Bash regex escaping

## Problem found

The forward-capture workflow had a commit-message gate for numbered sessions, but the job environment and artifact path/name were hardcoded to `session-01`. A later explicitly numbered session commit could pass the gate but still write into session-01's artifact path, risking overwrite/confusion and corrupting the pre-registered sequence.

## Change made

- Removed the hardcoded session ID and output path from the job-level environment.
- Gate now accepts only exact single-line commit messages of the form `ci(research): start forward capture session-NN`, where NN is 01–09 or 10.
- The accepted session ID is exported as a step output and to `GITHUB_ENV` for the capture script.
- Capture output directory and artifact name are derived from that same validated session ID.
- Corrected the Bash regex escaping after inspecting the committed workflow source.
- No new capture was started by these commits: their messages are documentation/fix messages, not the explicit capture-start message, so the gate must skip collection.

## Existing session-01 state

Run #52023269484 / job #160852502951 remains reported by GitHub as `in_progress`. Steps 1–4 completed; step 5 “Capture public read-only market tape for 30 minutes” remains in progress; upload step is pending; run has no artifacts. GitHub log download returns BlobNotFound. Current GitHub connector does not expose a workflow-run cancellation action. Do not start a duplicate or count this session as valid.

## Validation status

- Workflow source was fetched after both commits; the final gate regex is visibly single-escaped in the YAML block.
- Combined commit status for `299f77b2a2971fea930989cdee4dee652c3b4af2` returned no statuses at the time of check; no new CI result is claimed here.
- The original PR remains OPEN / DRAFT / unmerged.
- No production deploy, Worker/Pages/D1 changes, Telegram, private endpoint, database, Paper Engine, or trading changes.

## Next action

Wait for the existing session-01 run to reach a terminal state or for GitHub to expose a supported cancellation route. Only then start a separately numbered session with the exact commit-message gate. Keep the 10-window / 5-day protocol unchanged; do not lower episode-count requirements or cherry-pick only volatile periods.
