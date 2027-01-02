# Chat №55 — PR #355 safe reconciliation plan (2027-01-02)

## Scope
Read-only GitHub history and file-diff audit. No branch mutation, merge, rebase, PR retarget, deployment or publication.

## Verified refs
- Integration branch / PR #355 head: `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Current `main` ref resolved by GitHub compare: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Common merge base: `5b93c55f103a32f4c67309015a3cfea57dbc84c0`.
- PR #355 remains Draft/open/unmerged (last verified in Chat №54; this chat did not mutate PR state).

## Exact divergence
- `main` is exactly 1 commit ahead of the common merge base.
- PR #355 head is 317 commits ahead of the same merge base.
- Compare `main...c238db5d...`: diverged, 317 ahead / 1 behind; merge base unchanged.
- The one main-only commit is `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`, titled “Research: 90-day multi-asset screen with strict coverage gate” (PR #358 merge).
- The commit adds exactly six paths:
  1. `.github/workflows/multiasset-90d-public-research.yml`
  2. `chat_history/2026-12-31-chat-33-multiasset-90d-expansion.md`
  3. `chat_history/INDEX.md` (one appended Chat №33 entry)
  4. `miniapp/gold-collector/research/movement-event-detector.mjs`
  5. `miniapp/gold-collector/research/multiasset-opportunity-screen.mjs`
  6. `miniapp/gold-collector/research/test-multiasset-opportunity-screen.mjs`
- Comparing each side from the common merge base shows only one shared changed path: `chat_history/INDEX.md`. The integration branch has 96 changed-file records from the merge base; the other five main-only paths do not overlap its changed-file set.
- The index comparison confirms main appended its Chat №33 entry at EOF, while the integration branch independently appended 11 lines for Chats №20–26. This is the only identified textual merge hotspot; because both sides append at EOF, Git may report an add/add-at-end conflict or require manual ordering/reconciliation. The actual merge conflict set has not been generated, so do not claim a tested conflict-free merge.

## Safe reconciliation recommendation (not executed)
1. Keep the existing PR #355 branch and exact tested head intact; do not force-rebase or retarget the PR.
2. Create a separate temporary integration/reconciliation branch from the current PR head (or use an isolated local worktree) and merge the exact current `main` SHA into it with a normal non-fast-forward merge.
3. Resolve `chat_history/INDEX.md` by retaining both the Chat №33 entry from main and all Chat №20–26 entries from the integration branch, without dropping or duplicating entries.
4. Verify the five main-only research files and workflow are present unchanged, and verify all existing Mini App/Worker/Collector files remain intact.
5. Run the required exact-head CI on the reconciliation merge commit. Treat any skipped optional stages as skipped, not passed. Recheck PR diff, status and artifact. Only then consider updating PR #355 to the reconciliation branch, and only with separate explicit authorization.
6. Do not merge PR #355 into main or publish/deploy Mini App/Worker as part of this reconciliation.

## Existing validation preserved
- Exact product SHA `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Mini App clean integration CI run #53303489701 SUCCESS on that exact SHA.
- Preview artifact #18467868255 independently verified; ZIP SHA-256 `5f90c05497f237bda38ed6ff4607972d4112d04ca164bb1315816846ccb2a4f7`.
- Existing successful CI evidence applies to the exact current PR head, not to any future merge commit.

## Safety boundary
No Git ref was moved; no commit, merge, rebase, PR update, workflow dispatch, deployment, Pages publication, Worker/D1/Telegram change, secrets/credentials change, strategy/risk change or exchange order was made.

## Next step
If reconciliation is authorized, perform the normal merge only on a separate temporary branch, preserve both index histories, and validate the resulting exact merge SHA before proposing any PR update. Otherwise continue with non-mutating Mini App work while leaving PR #355 untouched.
