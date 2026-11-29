# Capture-scoped v2 four-hour run

This branch contains an isolated GitHub Actions workflow for a four-hour, read-only public BingX capture into a disposable SQLite database. It does not access production data, private account endpoints, credentials, or place orders.

The workflow validates the capture database before generating exploratory event-study diagnostics. Results must be interpreted as research only; four hours do not establish profitability or a validated trading edge.

## Controlled workflow trigger

The four-hour collector is read-only and isolated from production. Ordinary code/documentation merges to this research branch must not start another long collection automatically. The capture job is gated behind an explicit `[run-capture]` commit-message prefix. For example, a deliberate research checkpoint commit can use the message `[run-capture] start next four-hour window`. The current queued/in-progress runs #17 and #18 were created before this guard was added; let them finish and do not cancel them solely because this guard is being introduced.

The capture concurrency group is job-scoped, not workflow-scoped. This ensures a normal push that does not carry the `[run-capture]` marker is skipped before it can replace an already queued capture in the concurrency group.
