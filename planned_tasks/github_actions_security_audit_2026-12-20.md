# GitHub Actions security audit — 2026-12-20

## First automated scan

- Nightly workflow commit: `be4bd4d776d13cf30630fa2fca49cf68dfa60360`.
- Scan run: [Actions #50617307175](https://github.com/danil0555/gold-bot/actions/runs/50617307175).
- `actionlint 1.7.12`: passed across the workflow files present on `main`.
- `zizmor v1.33.0`, auditor persona: completed and returned findings (exit code 14). This is a genuine audit failure, not a clean scan. It identified several categories:
  - shell injection risk from direct interpolation of `workflow_dispatch` inputs in `microstructure-capture.yml`;
  - multiple actions referenced by mutable tags rather than immutable commit SHAs;
  - checkout credential persistence not explicitly disabled;
  - missing concurrency limits on some workflows;
  - workflow-wide Pages deployment permissions;
  - Cloudflare deployment secrets used outside a dedicated GitHub environment.
- The scan was on `main` at the audit commit, before the two fixes below were included in that scan. A subsequent audit is queued behind the running nightly collection and must be checked before declaring the fixes verified.

## Immediate fixes committed to main

1. `microstructure-capture.yml`, commit `dfb547a3f0874cae2d6c0ebd789c703830f23383`:
   - `inputs.symbols` and `inputs.duration_hours` are now passed through step environment variables and referenced as quoted shell variables.
   - This removes direct GitHub expression expansion in the shell command.
2. `static.yml`, commit `d7b74d590ed695ece329eb8b05ba0f730ac599ec`:
   - Pages `write` and OIDC `write` permissions moved from workflow scope into the publish job only.
3. `nightly-research.yml`, commit `9b9027b43665bf903f3755adfcf6562e6c36bbca`:
   - Research checkout now uses `persist-credentials: false`.

## Remaining issues to triage

- Pin third-party Actions to reviewed immutable SHAs; do not bulk-rewrite every workflow without checking compatibility and release provenance.
- Add `persist-credentials: false` to other checkout steps where no later authenticated git push is required.
- Add concurrency groups to long-running manual data-collection workflows.
- Review Cloudflare deployment secret handling. Keep deployment manual and restricted; consider a dedicated protected GitHub Environment only after confirming the user's account can configure it.
- Re-run zizmor against the updated default branch and then the research branch. Verify whether the two immediate fixes removed their original findings.
- Keep the security scan visible and blocking while findings remain. Do not mask failures with `continue-on-error`.

## Safety boundary

No strategy logic, production `main.py`, FadeHost runtime, SQLite data, risk settings or real-order controls were changed. These changes are limited to GitHub workflow input handling and permission scoping.


## Follow-up verification after the immediate fixes

- Follow-up audit run: [Actions #50617388679](https://github.com/danil0555/gold-bot/actions/runs/50617388679), commit `9b9027b43665bf903f3755adfcf6562e6c36bbca`.
- `actionlint` passed again.
- `zizmor` no longer reported the prior shell-template injection in `microstructure-capture.yml`.
- `zizmor` no longer reported workflow-wide excessive Pages permissions in `static.yml`.
- The overall zizmor job still fails because remaining workflows have unpinned actions; it also reports checkout credential persistence, missing concurrency on some manual capture workflows, and Cloudflare secrets outside a dedicated Environment. Do not treat the repository as fully remediated.
- Keep this audit visible and failing until the remaining high-confidence findings are triaged. No broad automated rewrites.

## Second nightly data collection

- Run: [Actions #50617307175](https://github.com/danil0555/gold-bot/actions/runs/50617307175).
- Dataset artifact: [gold-bot-nightly-execution-data #17362428178](https://github.com/danil0555/gold-bot/actions/runs/50617307175/artifacts/17362428178), 402,267 bytes.
- Window: 2026-12-19 11:09 UTC to 2026-12-20 11:09 UTC.
- 14 symbols × 1,440 one-minute bars for mark price and contract price = 20,160 rows in each file.
- Funding history: 42 records, three per symbol.
- All 14 symbols show 100% mark and contract coverage, zero missing minute bars, zero timestamp mismatches; CSVs contain no duplicate symbol/timestamp keys.
- Contract-price CSV retains 1m volume. OHLC and volume are not proof of actual fills, bid/ask spread, queue position or slippage.
- A descriptive contract-close/mark-close basis was computed. It is not a bid/ask spread or execution-cost estimate and should not be used as one.


## Separate security workflow and hardening branch result

- A dedicated workflow now audits GitHub Actions on changes under `.github/workflows/**` and daily at 23:27 Europe/Berlin: `.github/workflows/workflow-security-audit.yml`.
- The nightly market-data workflow no longer runs the security job in the same workflow execution. This prevents a security finding from making a valid market-data collection run appear failed.
- Hardening branch: `fix/github-actions-security-hardening`, 15 commits ahead of main at the latest comparison.
- It pins the third-party actions used by the audited workflows to verified immutable SHAs (checkout v7.0.1, setup-python v7.1.0, upload-artifact v7.0.2, Pages actions v5/v3/v4.0.5, Cloudflare Wrangler action v4.1.3).
- Checkout steps that do not push code now set `persist-credentials: false`.
- Added concurrency groups to the manual BingX and WS/REST collection workflows; restricted Python validation token permissions to `contents: read`; added explicit job-level Pages permissions and comments.
- Cloudflare Worker deploy job now declares the `cloudflare-worker-production` GitHub Environment. Before merging this PR, the repository owner must configure required reviewers/protection rules for that environment. No deployment is triggered by this branch.
- Final hardening scan: [Actions #50618279829](https://github.com/danil0555/gold-bot/actions/runs/50618279829), both actionlint and zizmor completed successfully. Zizmor is configured to fail on high-severity findings; low-severity informational notices are not blocking.
- The previous audit findings for direct shell interpolation, mutable action refs, checkout credential persistence and broad permissions were addressed in this branch or in the immediate main-branch fixes described above.
- Python validation on the hardening branch: [Actions #50618279827](https://github.com/danil0555/gold-bot/actions/runs/50618279827) was still running when this note was updated. Do not mark the PR fully validated until it completes.

No trading code, production runtime, FadeHost or database changes are included.


## Draft PR for remaining workflow hardening

- Draft PR: [#201 — security: harden GitHub Actions workflows](https://github.com/danil0555/gold-bot/pull/201).
- Head: `fix/github-actions-security-hardening`; base: `main`; 10 workflow files changed.
- Python validation passed: [Actions #50618279827](https://github.com/danil0555/gold-bot/actions/runs/50618279827).
- High-severity security scan passed: [Actions #50618279829](https://github.com/danil0555/gold-bot/actions/runs/50618279829).
- PR remains Draft and unmerged. Do not merge automatically.
- Before merge, the owner must configure required reviewers/protection rules for GitHub Environment `cloudflare-worker-production`. The branch only declares the environment; it does not create approval rules by itself.
- The security workflow now blocks on high-severity findings. This is an explicit threshold: lower-severity informational notices are not blocking, so the main branch's broader zizmor warnings should still be reviewed as follow-up work.
