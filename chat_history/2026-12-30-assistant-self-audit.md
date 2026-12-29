# 2026-12-30 — assistant self-audit and Mini App CI follow-up

## Scope and method
This is a first structured audit of the assistant's project work, based on the committed `chat_history/` session reports, `chat_history/INDEX.md`, the permanent operating plan, the protected-signals task note, and the exact GitHub Actions logs available on this branch. These files are structured summaries, not a verbatim archive of every ChatGPT message. Therefore this review can identify documented operational mistakes and recurring process risks, but it cannot claim to have audited every past assistant sentence.

## Confirmed mistakes and corrective rules

### 1. Browser fixture used a control on an inactive tab
- Evidence: run #52633792795 failed in Mini App Chromium when the fixture clicked `#signals-refresh` while the Strategy view was active.
- Cause: the test relied on the control existing in the DOM but did not establish that its containing view was active and visible.
- Correction: commit `adef68dc0fe5c4774237770419b5f8e1fd003f54` explicitly navigates to Signals and waits for the active view and visible control. It does not force-click or weaken assertions.
- Prevention: browser tests must assert both DOM presence and user-visible/active state before interaction; navigation state must be explicit in fixtures.

### 2. Static security assertion rejected safe explanatory UI copy
- Evidence: exact-head run #52636046702 passed Chromium and mobile WebKit for both GOLD SCALPER and Mini App, JavaScript syntax, live read-only market proxy and public BingX WebSocket checks. It failed only at static/API/security checks with:
  `Protected signal client may send only signed Telegram initData; never use initDataUnsafe or exchange keys`.
- Cause: the UI's explanatory sentence literally contained the identifier `initDataUnsafe` while saying it was not used. The static check used a broad substring prohibition (`"initDataUnsafe" not in js`), so safe user-facing copy tripped a source-level security assertion.
- Correction: commit `51b7e383681485a66c27a19f02b2a59565e4eccd` changes the UI sentence to “Данные профиля Telegram не используются.” It does not change authentication, request headers, feature gating or security behavior.
- Prevention: static security checks should distinguish executable property access/data flow from harmless documentation text. Keep UI copy semantically clear without embedding forbidden identifiers; test both source-level security properties and runtime behavior.

### 3. YAML indentation caused a workflow to parse into zero jobs
- Evidence: earlier run #52633635735 and the task report record an accidentally unindented Python assertion in a YAML block.
- Correction: commit `3cb99d7fcf16e10d75ce226f5a570c88c319755b` repaired indentation.
- Prevention: after editing workflow YAML, parse the file and inspect the Actions run's discovered job count before interpreting a run as a code/test result.

### 4. Static assertions are brittle when coupled to exact formatting
- Evidence: this session's failing security check was a broad literal substring assertion rather than a syntax/data-flow check. Other project checks intentionally inspect source snippets and ordering, which can also break on harmless refactors.
- Prevention: prefer AST/behavior tests for security invariants; reserve exact-string checks for stable contracts where literal form is itself important. On failure, identify which assertion failed before changing implementation or weakening the check.

### 5. CI success and actual product readiness were previously at risk of being conflated
- Evidence: the permanent operating plan explicitly says CI success is only CI status; substantive outcomes require artifact/log inspection. Prior reports also distinguish a built static artifact from a published site, a deployed Worker from verified recurring invocations, and browser automation from Telegram iOS WebView validation.
- Prevention: report each layer separately: source validation, browser fixture, live upstream smoke, build artifact, deployment, external reachability, and real-device validation. Never infer one from another.

## Additional recurring process risks found in the reports
- Credential troubleshooting can generate repeated attempts when the actual failure layer is not isolated. The D1/token reports demonstrate why identity verification, permission verification, secret-value validity, resource scope and deploy outcome must be separate diagnostic steps. Never ask for token values in chat.
- Market-data rate limiting (BingX 100410 / Worker 503 cooldown) must be reported as degraded upstream availability, not misclassified as a proxy schema failure or hidden as a successful live-data check.
- Accepted scan rows, unique setups, forecasts, simulated positions, fills and account PnL are different quantities. Keep their denominators and evidence explicit.
- A build or preview is not publication. A successful deployment is not proof of actual scheduled invocations or Telegram delivery.
- A successful browser test is not proof of hosted Telegram iOS WebView behavior. Do not repeat the same smoke test without a new reason.

## New operating checklist for this project
Before any code change:
1. Read the latest relevant session report, planned task and current branch/head; verify the exact file and current state.
2. State the intended invariant and the smallest safe change.
3. Keep production, runtime, database, Worker, Pages, real orders and user credentials outside scope unless separately authorized.

Before declaring validation:
1. Confirm the run's head SHA equals the intended commit.
2. Inspect every required job and step, not just the overall badge.
3. Read the failing step's log and classify the failure (product defect, test-fixture defect, brittle assertion, environment/upstream limitation, or permission/approval gate).
4. Do not relax security assertions merely to obtain green CI; improve the assertion or implementation while preserving the security property.
5. Distinguish skipped, pending, degraded, failed and successful outcomes.

After a mistake:
1. Record the evidence, root cause, correction commit and preventive rule in this audit.
2. Add a regression test when practical.
3. Update the index and resume from the latest exact head; do not repeat already completed successful stages without a reason.

## Current Mini App validation checkpoint
- Failed run: #52636046702, head `adef68dc0fe5c4774237770419b5f8e1fd003f54`.
- Passed: GOLD SCALPER Chromium and mobile WebKit; Mini App Chromium and mobile WebKit; frontend/Worker syntax; deployed read-only market proxy; public BingX WebSocket protocol.
- Failed: static assets/API/security step, due to the safe UI copy containing the forbidden identifier as described above.
- Corrective commit: `51b7e383681485a66c27a19f02b2a59565e4eccd`.
- Exact-head push validation: run #52636514379 was queued/in progress at the time this report was written; browser installation had started. No pass is claimed yet.
- Publication workflow #52636514426 completed with both publish and Worker deploy jobs skipped by the explicit safety guard. Static preview workflow #52636514445 was queued at checkpoint; it is not production publication.
- No FadeHost listener activation, Worker origin binding, production Pages publication, Worker deployment, runtime restart, DB change, collector activation or trading/order change was performed.

## Limitation
This audit is a working quality-control record, not model-weight training. It can guide future project work through persistent rules and regression checks. It cannot modify GPT-6's underlying parameters. The repository's session summaries are not full chat transcripts, so a complete utterance-by-utterance audit would require exporting and providing the relevant full conversations.

## Next
1. Inspect exact-head run #52636514379 and resolve any remaining failure without weakening security.
2. Add this audit to `chat_history/INDEX.md`.
3. Continue the Mini App integration only on the research branch; keep protected signals disabled and all production actions behind separate explicit approval.

## Follow-up verification — 2026-12-30
- Exact-head validation #52636514379 completed **SUCCESS** on `51b7e383681485a66c27a19f02b2a59565e4eccd`.
- Every required step passed: GOLD SCALPER Chromium and mobile WebKit; Mini App Chromium and mobile WebKit; frontend/Worker syntax; deployed read-only market proxy; public BingX WebSocket protocol; static assets/API/security checks; isolated Render preview build and API shutdown verification.
- This confirms the wording-only correction resolved the static assertion failure while the protected client behavior and security checks remained green. It does not activate the protected API or publish the client.
- Static preview workflow #52636692665 completed its build and uploaded the validated Pages artifact; its `publish` job was **skipped**. Separate combined Mini App publication workflow #52636692652 and collector deploy #52636692632 were also **skipped** by safety gates.
- Documentation commits `60c2905af729ce85514d36b1db14ac335c1832be` and `1aefab3c75c4b1777b9f60ae73e9526f9e564c15` recorded the audit and indexed it. They did not alter application/runtime code.
- Current verified boundary: research branch source is validated; static artifact is built; production Pages publication for this protected-signals client is not performed; Worker and FadeHost configuration remain unchanged; `ENABLE_SIGNAL_API=false`; client feature gate remains off by default.

### 6. Personal Signals tab request race
- Evidence: source review found `loadBotSignals()` returned immediately whenever `signalBusy` was true. A user switching Active/History during an in-flight request therefore lost the new fetch. The old request also read the mutable global `signalState` after awaiting, so stale active items could be rendered with a History status label.
- Correction: `74e682a3c9c863e37e3aa68a77ab63af48143bcf` captures the requested state, discards stale responses, queues the latest tab selection and resets pagination on tab changes. `dbf828e16c909bafbbdda64ebc4653535e131c38` adds a delayed-response browser regression.
- Validation: exact-head run #52639579426 SUCCESS; Mini App Chromium and mobile WebKit both passed the new race scenario, and all other required checks passed.
- Prevention: for asynchronous UI requests, capture request parameters/state before awaiting; never render from mutable selection state without verifying it still matches; queue or cancel user intent rather than silently dropping it. Add delayed-response tests for tab/filter switches.

### 7. Branch divergence must be rechecked before integration
- Evidence: exact GitHub compare currently reports `main...research/telegram-mini-app` as diverged: 1,651 commits ahead, 289 behind, and 300 changed-file records returned. The main branch does not contain `miniapp/`; the research branch contains the full app plus many unrelated workflows, research artifacts and project history.
- Correction: no PR was opened and no merge attempted. The earlier rough divergence estimate (390 ahead / 230 behind) was stale.
- Prevention: always query exact compare metadata immediately before proposing a PR. If a long-lived research branch has diverged, create a clean integration branch from current main and import only the reviewed product subtree/files; never merge the full research branch to recover one feature.

## Follow-up verification — 2026-12-30
- Signal tab race fix exact-head run #52639579426 completed SUCCESS on `dbf828e16c909bafbbdda64ebc4653535e131c38`. Both GOLD SCALPER browser tests, Mini App Chromium/mobile WebKit (including delayed Active→History race), frontend/Worker syntax, live read-only market proxy, public BingX WebSocket, static/API/security and isolated Render preview/API shutdown passed.
- Static preview build #52639579459 succeeded and its publish job was skipped. Mini App/Worker production publish #52639579225 and collector deployment #52639579333 were skipped.
- Exact branch comparison: `main...research/telegram-mini-app` is diverged, 1,651 ahead / 289 behind. Main has no `miniapp/` directory. No PR or merge was created.
- No production Pages/Worker/FadeHost/runtime/DB/trading changes were made.
