import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../../.github/workflows/gold-collector-readonly-audit.yml", import.meta.url),
  "utf8",
);

assert.match(workflow, /workflow_dispatch:/, "audit must be manual-only");
assert.doesNotMatch(workflow, /^\s*(?:push|pull_request|schedule):/m, "audit must never run automatically");
assert.match(workflow, /confirm_read_only_audit:[\s\S]*?required: true[\s\S]*?default: false[\s\S]*?type: boolean/, "manual dispatch must require an explicit read-only confirmation checkbox");
assert.match(workflow, /if: github\.ref == 'refs\/heads\/main' && inputs\.confirm_read_only_audit == true/, "audit must dispatch from main only after explicit confirmation");
assert.match(workflow, /\^\[0-9a-f\]\{40\}\$/, "require a full lowercase commit SHA");
assert.match(workflow, /ref: \$\{\{ inputs\.source_sha \}\}/, "checkout the exact requested SHA");
assert.match(workflow, /git merge-base --is-ancestor/, "verify source SHA belongs to integration branch");
assert.match(workflow, /persist-credentials: false/, "do not persist checkout credentials");
assert.match(workflow, /miniapp-worker-readonly-audit/, "isolate audit secrets in a dedicated environment");
assert.match(workflow, /CLOUDFLARE_READONLY_API_TOKEN/, "use a dedicated read-only token secret");
assert.doesNotMatch(workflow, /secrets\.CLOUDFLARE_API_TOKEN/, "never reuse the deployment token");
assert.match(workflow, /required reviewers/, "document required GitHub Environment reviewers");
assert.match(workflow, /workers\/scripts\/\$worker\/deployments/, "inspect Worker deployments");
assert.match(workflow, /workers\/scripts\/\$worker\/schedules/, "inspect Cron schedules");
assert.match(workflow, /d1\/database\/\$dbid/, "verify D1 identity");
assert.match(workflow, /d1 migrations list gold-scalper-research --remote/, "list unapplied migrations only");
assert.match(workflow, /SELECT \* FROM d1_migrations ORDER BY id/, "read applied migration journal");
assert.match(workflow, /SELECT name FROM sqlite_master WHERE type='table' ORDER BY name/, "read table names only");
assert.match(workflow, /wrangler@4\.36\.0/, "pin Wrangler version");
assert.equal((workflow.match(/curl --silent --show-error --fail --max-time 30/g) || []).length, 4, "all Cloudflare API GET requests need bounded timeouts");

assert.doesNotMatch(workflow, /d1 migrations apply|wrangler deploy/i, "must never apply migrations or deploy");
assert.doesNotMatch(workflow, /curl[^\n]*(?:-X|--request)\s*(POST|PUT|PATCH|DELETE)/i, "provider API calls must not mutate state");
assert.doesNotMatch(workflow, /\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(TABLE|INDEX)|DROP\s+(TABLE|INDEX)|ALTER\s+TABLE)\b/i, "SQL must remain read-only");
assert.doesNotMatch(workflow, /--command\s+"[^"]*\$\{\{/, "SQL must not contain workflow-input interpolation");

console.log("read-only Cloudflare audit workflow invariants OK");
