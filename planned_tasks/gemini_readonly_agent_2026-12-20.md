# Gemini read-only engineering audit — 2026-12-20

## Purpose
Add a low-cost, separately gated AI reviewer to the existing GitHub Actions research workflow so routine code and methodology audits can run without the user repeatedly prompting ChatGPT.

## Current implementation in this branch
- Added `.github/workflows/gemini-readonly-audit.yml`.
- Added `GEMINI.md` with repository-specific safety and audit policy.
- Workflow is manual + daily schedule, checks for `GEMINI_API_KEY` without printing it, and skips Gemini when the secret is absent.
- Gemini Action is pinned to the reviewed v0.1.22 commit SHA.
- GitHub token permissions are read-only; checkout credentials are disabled.
- Gemini built-in tools are allowlisted to read-only file inspection (`read_file`, `list_directory`, `grep_search`, `glob`); shell and write/edit tools are unavailable.
- The workflow checks out `main`, excludes personal/archive/database/credential files, and writes its report only to the GitHub Actions job summary. It does not create PRs or modify files.
- This is intentionally a first-stage auditor, not an autonomous code-writing agent.

## Required owner action
1. Add the already-created Google AI Studio key as repository secret `GEMINI_API_KEY` in Settings → Secrets and variables → Actions.
2. Never paste the key into chat, issues, workflow files or commits.
3. After this PR is reviewed/merged, run the workflow once manually and inspect the Actions summary.
4. Only after a successful low-cost run should we consider a separate tightly scoped agent that can prepare Draft PRs. No auto-merge or production access.

## Cost and data boundary
- A GitHub Actions schedule does not make Gemini API usage guaranteed-free. Actual usage is subject to the Google project’s current free-tier quotas and account billing configuration.
- Do not attach paid billing solely to make this workflow pass without explicit user approval.
- This workflow is internal repository engineering only; it is not a Gemini API feature exposed to Telegram/Mini App users.
- No production code, trading strategy, database, FadeHost or real-order settings are changed.
