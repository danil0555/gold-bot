# Gemini read-only engineering audit — 2026-12-20

## Purpose
Add a separately gated AI reviewer to GitHub Actions so routine code and methodology audits can run without the user repeatedly prompting ChatGPT.

## Current implementation in this branch
- Added `.github/workflows/gemini-readonly-audit.yml`.
- Added `GEMINI.md` with gold-bot-specific safety and audit policy.
- Added `.geminiignore` to exclude environment files, secrets, databases, backups, personal chat archives and BOT_CONTEXT files from Gemini file discovery.
- Workflow is manual + daily schedule (08:20 Europe/Berlin winter time; cron 07:20 UTC).
- The workflow checks for `GEMINI_API_KEY` without printing it and skips model execution when the secret is absent.
- Gemini Action is pinned to the reviewed v0.1.22 commit SHA. The Gemini CLI package currently uses the Action's `latest` default; this is a remaining reproducibility item to pin after validating a known-good CLI version.
- GitHub token permissions are read-only; checkout credentials are disabled.
- Gemini built-in tools are allowlisted to read-only file inspection (`read_file`, `list_directory`, `grep_search`, `glob`); shell, web, write and edit tools are not in the allowlist.
- The workflow checks out the selected ref (`github.ref`), not always main, so a manual run can audit the branch on which it is launched.
- The Action writes its report to the GitHub Actions job summary. It does not create PRs or modify repository files.
- This is intentionally a first-stage auditor, not an autonomous code-writing agent.

## Required owner action
1. Add the already-created Google AI Studio key as repository secret `GEMINI_API_KEY` in Settings → Secrets and variables → Actions.
2. Never paste the key into chat, issues, workflow files or commits.
3. After the PR is merged, run the workflow once manually from main and inspect the Actions summary.
4. Only after a successful low-cost run should we consider a separate tightly scoped agent that can prepare Draft PRs. No auto-merge or production access.

## Cost and data boundary
- GitHub Actions scheduling does not guarantee free Gemini inference. Actual usage is subject to Google's current free-tier quotas and account billing configuration.
- Do not attach paid billing solely to make this workflow pass without explicit user approval.
- This workflow is internal repository engineering only; it is not a Gemini API feature exposed to Telegram/Mini App users.
- No production code, trading strategy, database, FadeHost or real-order settings are changed.
