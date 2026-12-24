# Cloudflare Preview: read-only API diagnostic path — 2026-12-24

## User friction and decision
The Cloudflare dashboard navigation instructions were not usable for the user on iPhone and in English. The user explicitly requested a way to avoid repeated screenshots, copying English labels, and manual navigation.

No remote-control access to the user's iPhone or direct Cloudflare account connector is available in this ChatGPT session. Plugin discovery found no Cloudflare connector. GitHub is connected, and the repository already has GitHub Actions secrets named `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.

## Change made
Added a read-only diagnostic workflow on feature branch `feature/gold-scalper-m1-backfill`:

- File: `.github/workflows/cloudflare-preview-diagnostic.yml`
- Commit: `4f5a3f558b0e57f83de06ddc103751c334eb8907`
- Workflow link: https://github.com/danil0555/gold-bot/blob/feature/gold-scalper-m1-backfill/.github/workflows/cloudflare-preview-diagnostic.yml
- Intended Actions link: https://github.com/danil0555/gold-bot/actions/workflows/cloudflare-preview-diagnostic.yml

The workflow uses existing GitHub secrets without printing them. It performs GET-only requests:
1. Lists Workers scripts and resolves `gold-scalper-shadow-collector` tag.
2. Reads that Worker's Workers Builds configuration.
3. Lists registered Worker Previews and prints branch names / auto-build state.
It does not change settings, create Previews, deploy, promote Production, or touch D1/Cron.

## Verification status
Immediately after commit, GitHub's exact-commit workflow-run lookup returned no push runs. Therefore the workflow has NOT been observed running yet and no Cloudflare API result is available. Do not claim that the diagnostic succeeded. If the run starts, a 403 at the Builds API likely indicates the token lacks `Workers Builds Configuration: Read`; the workflow reports the HTTP status and API error without exposing token values. Workers Scripts read access is also required for the initial script lookup.

## Cloudflare documentation basis
Cloudflare documents:
- Existing Workers Builds connections may need a one-time migration to Worker Previews; this is irreversible and must not be initiated without explicit user approval.
- Read-only API endpoints exist to get build settings and list Previews.
- Previews are distinct from Production Worker versions/deployments.
Official docs:
https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/
https://developers.cloudflare.com/api/builds/workers/methods/migrate-to-previews/

## Safety boundary
No migration, settings change, Preview creation, deployment, Production promotion, D1 mutation, Cron change, or secret retrieval occurred. PR #337 remains Draft. Do not invoke the irreversible `migrate_to_previews` API as part of diagnosis. The next step is to inspect whether GitHub Actions actually ran; if not, diagnose the workflow trigger/Actions availability using GitHub rather than asking the user to navigate Cloudflare.
