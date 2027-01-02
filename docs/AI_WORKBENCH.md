# GOLD BOT — AI engineering workbench

**Purpose:** make future engineering sessions deterministic, low-friction and resistant to context loss. This is a repository operating manual, not a prompt that overrides platform/system policy.

## 1. Read order — shortest reliable recovery path

At the start of a GOLD BOT session:

1. Read this file and `docs/PROJECT_MAP.md`.
2. Read `docs/PROJECT_STATE.md` and verify its recorded SHA against GitHub; if stale, rebuild the state from live repository data.
3. Read `chat_history/INDEX.md`, then only the newest session report relevant to the task.
4. Read the specific `planned_tasks/*` file for the active workstream.
5. Inspect current branch, HEAD, base branch, working tree/PR state, exact workflow runs and changed files before making changes.
6. Confirm the user's authorization boundary for any production, account, database, runtime or publication action.

Do not read every historical report on every turn. Use the index as a navigation map; retrieve older reports only when a specific decision, failure or provenance question requires them. The history is structured summaries, not a verbatim transcript archive.

## 2. Source-of-truth hierarchy

When records disagree, use this order:

1. **Live GitHub state:** exact branch HEAD, commit tree, PR state, workflow run and job/step result.
2. **Current executable source and tests** at that exact SHA.
3. **Current deployment configuration / verified provider state** for claims about deployed services.
4. `docs/PROJECT_STATE.md` as a concise snapshot, refreshed after verification.
5. Workstream plan in `planned_tasks/`.
6. Dated session reports and `chat_history/INDEX.md`.
7. Older context supplements and conversational recollection.

A document never proves that a deployment, API binding, live collection or runtime setting is active. A green build does not prove publication. A successful deployment job does not prove external reachability or Telegram delivery.

## 3. Hard safety boundaries

- Never enable real exchange orders or private account access. Real orders remain disabled.
- Do not change Strategy A/B, live risk, leverage, entry thresholds, signal execution or production bot behavior during Mini App work.
- Do not change the FadeHost runtime, production DB, schema, secrets, environment variables, process count, port exposure or restart state without explicit, separate user approval.
- Do not publish GitHub Pages or deploy the Cloudflare Worker without explicit approval for that specific release. Approval to continue development is not release approval.
- Before any Worker deployment, inspect every Wrangler `[vars]` entry. Approval to deploy a public market-data proxy is not approval to configure personal-signal forwarding; keep `FADEHOST_API_ORIGIN` absent until a separate approval and FadeHost preflight.
- Before any deployment workflow dispatch, inspect the workflow's checkout `ref`, Wrangler config and complete migration file list. A green test on one branch does not validate a workflow that deploys another branch. Compare migration filenames and contents against the verified remote journal; if migration histories differ, block deployment rather than applying the older chain.
- Enumerate workflows inherited from main as well as newly added workflows. A legacy deployment workflow may still exist and may hard-code a different source branch (for example `feature/gold-scalper-module`); inspect checkout refs and deploy steps before treating it as usable for a clean integration branch. Never dispatch it as a shortcut.
- For FadeHost HTTP listeners, verify the exact app type and Web address sleep behavior before enabling a port listener. The free-tier Web address may sleep the app; do not assume enabling an API endpoint is independent of Telegram polling uptime.
- Keep personal signals default-off. Never expose user-specific data through public market-data routes. Telegram `initData` must be verified server-side; never trust `initDataUnsafe` or a client-supplied user ID.
- Keep paper/demo ledgers and forecasts clearly separate from real account fills, realized PnL or verified trading performance.
- Do not access or print secrets, tokens, private keys, live DB contents, or private account data during ordinary code review.
- Preserve production safety assertions; never weaken a test merely to make CI green.

## 4. Branch and integration strategy

- `main` is the production-adjacent baseline. Treat it as protected even if GitHub reports branch protection disabled.
- Research branches may contain unrelated work and can diverge substantially. Before proposing integration, run an exact compare against current `main`.
- Never merge a long-lived divergent research branch just to recover one feature.
- For feature integration, create a clean branch from current `main`, then import only the reviewed files and minimal tests/workflows required. Preserve existing paths and modules; inspect for collisions before copying.
- A clean integration branch is still not a production release. Open a focused PR only after the imported slice has been tested on its exact head.
- Do not rewrite or force-push shared branches. Use new commits and explicit ancestry.
- Record source branch + SHA for every imported file group; inspect diffs, not just filenames.

## 5. Engineering loop

For each change:

1. **State the invariant:** what must remain true (e.g. no personal request while feature gate is off).
2. **Find the owning code and its tests:** trace HTML -> JS -> API/Worker -> upstream/backend; inspect actual references and build steps.
3. **Form a falsifiable hypothesis:** describe the defect, evidence, and a test that would fail before the fix.
4. **Make the smallest isolated change:** avoid unrelated cleanup and broad refactors.
5. **Add a regression test:** prefer behavior/AST/contract assertions over brittle source-string checks. Keep source assertions only for properties where exact text/path is itself the contract.
6. **Run targeted tests first**, then the relevant full workflow.
7. **Verify exact-head CI:** check workflow run SHA, conclusion, job names, and all required steps. Do not rely on a run attached to a parent/earlier SHA.
8. **Separate validation layers:** source syntax, unit tests, browser fixture, live public upstream smoke, build artifact, deployment, external reachability, real-device Telegram WebView, and actual Telegram delivery are distinct evidence.
9. **Update docs:** workstream plan, current state if materially changed, dated session report and index.
10. **Report only verified outcomes** and one next action.

## 6. Mini App architecture and boundaries

The Telegram Mini App shell is a static client. It contains:
- `miniapp/index.html`: Russian mobile-first dashboard shell and navigation.
- `miniapp/styles.css`: shell styling.
- `miniapp/app.js`: public market data UI, API client, Signals view and feature gating.
- `miniapp/trade-ws.js`: selected-symbol public BingX trade stream.
- `miniapp/gold/`: separate GOLD SCALPER module, forecast presentation, market/engine code and related tests.
- `miniapp/worker/`: Cloudflare Worker source, fixed-route public market proxy and protected personal-signal forwarding path.
- `miniapp/gold-collector/`: separate read-only market collector / research / forecast Worker and D1 schema.
- `miniapp/browser-smoke.mjs`, `miniapp/gold/*test*`, `miniapp/worker/test.mjs`: browser and deterministic regression coverage.

Important separations:
- Public market data is not personal data; CORS is not authentication.
- Worker forwarding is not the authentication authority. FadeHost API validates signed Telegram initData and scopes rows to confirmed recipient delivery.
- Personal Signals client gate `window.GOLD_BOT_CONFIG?.personalSignalsEnabled === true` defaults off.
- FadeHost listener `ENABLE_SIGNAL_API` defaults off.
- GOLD Collector, its D1 database and Worker are isolated from the main bot's SQLite database and trading runtime.
- The GOLD paper engine is disabled unless explicitly enabled in its own isolated environment; real exchange orders remain disabled.

The exact Pages artifact file list is defined by the publication workflow, not by assumptions about the repository tree. Inspect it before changing static paths. A Worker deploy is separate from a Pages artifact.

## 7. CI and release evidence vocabulary

Use these labels precisely:

- **Source validated:** syntax/lint/static contract checks passed.
- **Tests passed:** named unit/integration/browser tests passed at exact SHA.
- **Artifact built:** the intended artifact exists and build job succeeded.
- **Publication skipped/blocked:** no release occurred even if build passed.
- **Deployed:** provider deployment job reports success for the intended version.
- **Reachable:** independent external request to deployed URL succeeded.
- **Real-device checked:** the exact build was opened in Telegram WebView on a device.
- **Delivery verified:** an actual permitted Telegram delivery was observed.

Never compress these into “everything deployed and works”.

## 8. Common failure patterns — prevention rules

- DOM node exists != visible/active. Browser tests must navigate to the correct tab and assert visibility before clicking.
- Async request started != current UI selection. Capture requested tab/filter/symbol before await; discard stale responses and queue/cancel newer user intent.
- YAML file edited != workflow parsed. Parse YAML and verify Actions discovered the expected nonzero jobs.
- Heavy CI workflows must be scoped to the files they actually validate. Use explicit `paths`/`paths-ignore` so Mini App-only or docs-only PRs do not launch unrelated Python strategy suites and cancel useful browser runs. Keep cross-cutting validation explicit and preserve a manual dispatch route where needed.
- GitHub Actions pinning requires the full 40-character commit SHA. A shortened SHA can fail during runner setup before any job step executes; verify every pinned action reference is exactly 40 hexadecimal characters and compare it with the approved upstream release commit.
- Static text contains a forbidden identifier != code accesses that property. Use AST/runtime checks for security invariants; avoid brittle substring rules.
- Green CI != production readiness. Report each validation layer independently.
- Accepted scan rows != unique setups != forecasts != simulated positions != fills != account PnL.
- OHLCV != bid/ask != trades != mark price != account fills. Preserve source provenance and timestamps.
- Upstream rate limit/cooldown != proxy schema defect. Classify provider errors separately.
- A successful artifact build with skipped publish != a release.
- Never repeat a completed smoke test unless the source SHA, environment, provider state or a failure hypothesis changed.

## 9. Resource discipline

Production FadeHost is documented as a 256 MB RAM environment without Shell access. Treat this as a hard budget until verified otherwise. Prefer:
- bounded queues and caches;
- short-lived read-only requests;
- offline deterministic tests;
- isolated preview builds;
- one controlled live smoke per meaningful code revision;
- no new always-on service or extra listener until port routing, memory headroom and restart/rollback are proven.

Do not assume local/GitHub-runner resource measurements predict FadeHost behavior.

## 10. Public API abuse controls

- A public endpoint that fans out to multiple upstream requests must not remain anonymously callable and unthrottled by default. Assess per-request D1 reads, upstream calls, deliberate delays and worst-case concurrent fan-out.
- CORS is a browser response-sharing policy, not authentication or abuse prevention.
- For Telegram Mini App actions, validate signed `initData` server-side and derive the limiter identity from the verified Telegram user ID; never trust a client-supplied user ID.
- Cloudflare Workers Rate Limiting bindings are approximate and local to each Cloudflare location. Do not describe them as a strict global quota. A strict shared quota across locations requires a Durable Object or another strongly consistent coordinator.
- Prefer stable authenticated user keys over IP-only keys; mobile carrier NAT and privacy proxies can group unrelated users.
- Rate-limit rejection tests must prove that D1 and upstream requests are not started. Return HTTP 429 with `Retry-After`, expose that header through CORS when the client needs to read it, and prevent automatic retry storms.
- Run a Wrangler dry-run with a pinned version that supports the binding before recording the config as valid. Never use dry-run as evidence of deployment.

## 11. Cloudflare read-only audit credentials

- Never reuse a deployment token for a read-only audit, even when the workflow only intends to issue GET/SELECT operations. Use a distinct account-owned token with only Workers Scripts Read and D1 Read permissions; never grant Workers Scripts Write or D1 Write.
- Store the read-only token as a GitHub Environment secret, not as the existing repository deployment secret. Configure required reviewers on that environment; a YAML environment name alone does not enforce approval.
- A production audit workflow must be manual-only, require an explicit boolean confirmation defaulting to false, run only from the protected main branch, validate a full source SHA and its ancestry, and execute only bounded GET requests and fixed SELECT statements.
- Test the actual workflow file with a separate static contract test. Avoid a self-referential grep that scans its own forbidden-command pattern.
- Do not dispatch or access Cloudflare until the user separately authorizes read-only access and the repository owner confirms the environment/token controls.

## 12. Documentation maintenance

After substantial work:
- update the active plan rather than creating duplicate plans;
- add one dated report under `chat_history/`;
- update `chat_history/INDEX.md`;
- refresh `docs/PROJECT_STATE.md` only after verifying live state;
- preserve exact commit SHAs, PR numbers, workflow URLs, test scope and skipped gates;
- do not store secrets or raw personal data.

Keep the quick-start short. Keep architecture in the project map. Keep transient facts in the state snapshot. Keep historical reasoning in dated reports.

## 13. Session close checklist

- [ ] Exact branch and HEAD recorded.
- [ ] Changed paths and commits reviewed.
- [ ] Targeted and exact-head CI results verified.
- [ ] Production actions not performed without specific approval.
- [ ] Build/deploy/reachability/device validation not conflated.
- [ ] Plan, session report and index updated.
- [ ] One next step stated.


## Review correction rule — complete-source verification before recording findings (2026-12-30)

Before recording a security, API-contract, cache or deployment finding, re-fetch the complete current file at the exact branch/ref, inspect all call sites and relevant tests, and verify the corresponding configuration. Do not infer that a safeguard is absent from a partial line range, stale checkout or remembered source. Explicitly separate source-level implementation, deterministic test evidence and deployed-provider configuration. If an earlier finding is disproved, correct the plan, state and session report rather than allowing a stale finding to remain actionable.
