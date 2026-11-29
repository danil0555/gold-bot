# Capture-scoped v2 four-hour run

This branch contains an isolated GitHub Actions workflow for a four-hour, read-only public BingX capture into a disposable SQLite database. It does not access production data, private account endpoints, credentials, or place orders.

The workflow validates the capture database before generating exploratory event-study diagnostics. Results must be interpreted as research only; four hours do not establish profitability or a validated trading edge.

## Controlled workflow trigger

The four-hour collector is read-only and isolated from production. Ordinary code/documentation merges to this research branch must not start another long collection automatically. The capture job is gated behind an explicit `[run-capture]` commit-message prefix (or a manual `workflow_dispatch` event when available). For example, a deliberate research checkpoint commit can use the message `[run-capture] start next four-hour window`. The current queued/in-progress runs #17 and #18 were created before this guard was added; let them finish and do not cancel them solely because this guard is being introduced.
