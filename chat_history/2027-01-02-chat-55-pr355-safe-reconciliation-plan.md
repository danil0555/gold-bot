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


## Execution after user authorization (2027-01-02)

User explicitly authorized creating a separate temporary branch from the verified PR #355 head and performing a normal merge of current main into it. Executed only on the temporary branch.

- Created branch `integration/miniapp-main-reconcile-20270102` from exact PR #355 head `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
- Read exact Git trees for main and PR head. Confirmed five main-only paths were new additions, and the only shared changed path was `chat_history/INDEX.md`.
- Reconciled the index by preserving the PR branch's full content and adding the exact Chat №33 entry from main once. New index blob SHA: `2ce13e4b082f2e98763ea4407c2953b475b27e71`.
- Created merge commit `32f940878fb96236ae46968074bcd846da44506c` with ordered parents:
  1. `c238db5d7fcd9a964b695c7ec1d307cfff19d251` (tested Mini App head)
  2. `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c` (main)
- Updated only the temporary branch ref using a non-force update with expected old SHA `c238db5d7fcd9a964b695c7ec1d307cfff19d251`; GitHub confirmed success.
- Re-read merge commit and ref. Temporary branch now points exactly to `32f940878fb96236ae46968074bcd846da44506c`. Compare against main: ahead 318 / behind 0; merge base is exactly current main SHA.
- Compare from original PR head to merge commit shows exactly six changed paths: the five main-only files and `chat_history/INDEX.md` (+1 entry). The five imported files have exactly the same blob SHAs as main:
  - workflow `8ab8b199f481a1915b1b856a25a64e3841cb79f4`
  - Chat #33 report `b2d5d3d7d94112b610b0a7be7dac4b003a694f71`
  - detector `df72e0a854b636110f5594cce3db8984acb52ae7`
  - screen `e4de3b261884d2f2d09e52833c00e1689ebdafad`
  - tests `8eabefa92e7a643fec3283852cfcb340cbe8c406`
- Index read-back confirms both Chat №33 and Chat №26 entries are present; the Chat №20–26 history from the PR head was preserved.
- Rechecked PR #355: still open, Draft, unmerged, same head `c238db5d7fcd9a964b695c7ec1d307cfff19d251`. Original integration branch ref also remains at that SHA. Main remains at `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- **CI has not yet been run on merge SHA.** The Mini App workflow's push trigger is restricted to the original integration branch, and the GitHub connector does not expose a workflow-dispatch action. A temporary validation PR would trigger pull_request CI, but was not created because user authorized branch reconciliation, not creation of an additional PR.
- No PR #355 update, merge into main, force update, deployment, Pages publication, Worker/D1/Telegram/secrets change, strategy/risk change or exchange order.

## Current exact checkpoint

- Temporary branch: `integration/miniapp-main-reconcile-20270102`
- Merge SHA: `32f940878fb96236ae46968074bcd846da44506c`
- Main parent: `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`
- Tested Mini App parent: `c238db5d7fcd9a964b695c7ec1d307cfff19d251`
- PR #355 unchanged: Draft/open/unmerged.
- Next: obtain authorization to create a clearly labelled temporary Draft validation PR from the temporary branch to main, run exact-merge-SHA CI, then close that temporary PR without merging. Do not update PR #355 until validation succeeds.


## Temporary validation PR and exact-head CI (authorized; completed)

User authorized a clearly labelled temporary Draft PR to trigger pull_request CI, then close it without merging.

- Created temporary Draft PR #364: https://github.com/danil0555/gold-bot/pull/364
  - Head `integration/miniapp-main-reconcile-20270102`
  - Exact head SHA `32f940878fb96236ae46968074bcd846da44506c`
  - Base `main` SHA `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`
- All five checks ran on exact merge SHA and completed SUCCESS:
  - Mini App integration run #53314857727 — SUCCESS. All steps successful: syntax, deterministic Worker/GOLD tests, Mini App Chromium + mobile WebKit, GOLD SCALPER Chromium + mobile WebKit, static asset verification and artifact upload.
  - Worker safety run #53314857415 — SUCCESS.
  - GOLD Collector/API contract run #53314857666 — SUCCESS; all 14 steps successful.
  - Read-only live GET smoke run #53314857370 — SUCCESS. This is a GET-only dependency smoke, not a deployment or write test.
  - Python validation run #53314857726 — SUCCESS; 35 required deterministic steps passed. Explicitly skipped optional synthetic 14-symbol benchmark, optional online BingX 7-day early-reversal diagnostic, BCH replay artifact and read-only 7-day historical backtest. Skipped stages are not passes.
- Preview artifact:
  - ID `18473495260`, name `miniapp-clean-integration-preview`, size 150,789 bytes, 16 files.
  - GitHub digest and independent local SHA-256 both `1e07c1ddfbc5e40b4b39eeff76697d1effe0e2ed0a8afe28560db3ca5865708c`.
  - ZIP integrity check passed; expected app assets present.
- Closed temporary PR #364 at 2027-01-02T15:08:00Z, state closed, merged=false. Its body records all five CI runs and artifact digest.
- Rechecked final refs:
  - PR #355 remains Draft/open/unmerged, exact head `c238db5d7fcd9a964b695c7ec1d307cfff19d251`.
  - Original branch `integration/miniapp-clean-main-20261230` remains at the same SHA.
  - Temporary reconciliation branch remains at `32f940878fb96236ae46968074bcd846da44506c`.
  - `main` remains at `baadab9eec8a5fe34bc4999b4e5a372171ef3e8c`.
- Thus the reconciled merge commit is fully CI-validated and has a verified non-production preview artifact. It has NOT been merged into main, and PR #355 has NOT been updated to this branch. No Pages publication, Worker deployment, D1 mutation, Telegram change, secrets/credentials change, strategy/risk change or exchange order.
- Next safe product-integration step: separately authorize updating PR #355 to use the validated reconciliation branch/head (or replacing it with a new product PR); no change is made automatically here.
