import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../.github/workflows/gold-collector-readonly-audit.yml", import.meta.url),
  "utf8",
);

assert.match(source, /^on:\s*\n\s+workflow_dispatch:/m, "audit must be manual-only");
assert.doesNotMatch(source, /^\s*(?:push|pull_request|schedule):/m, "audit must not run automatically");
assert.equal((source.match(/^      confirm_read_only_audit:/gm) || []).length, 1,
  "confirmation input must be declared exactly once");
assert.match(source, /confirm_read_only_audit:[\s\S]*?required: true[\s\S]*?default: false[\s\S]*?type: boolean/,
  "manual dispatch must require an explicit read-only confirmation checkbox");
assert.match(source, /if: github\.ref == 'refs\/heads\/main' && inputs\.confirm_read_only_audit == true/,
  "audit must run only from main after explicit confirmation");
assert.match(source, /name: miniapp-worker-production/,
  "audit must reuse the existing configured Cloudflare GitHub Environment");
assert.match(source, /secrets\\.CLOUDFLARE_API_TOKEN/,
  "audit must reuse the existing Cloudflare API token secret");
assert.match(source, /secrets\\.CLOUDFLARE_ACCOUNT_ID/,
  "audit must reuse the existing Cloudflare account ID secret");
assert.doesNotMatch(source, /CLOUDFLARE_READONLY_API_TOKEN|miniapp-worker-readonly-audit/,
  "audit must not require a new token or a new GitHub Environment");
assert.match(source, /persist-credentials: false/,
  "checkout credentials must not persist");
assert.match(source, /git merge-base --is-ancestor/,
  "requested SHA must belong to the clean integration branch");
assert.match(source, /\^\[0-9a-f\]\{40\}\$/,
  "source SHA must be a full lowercase 40-character SHA");

const sql = [...source.matchAll(/--command\s+"([^"]+)"/g)].map(match => match[1]);
assert.equal(sql.length, 3, "only three fixed read-only metadata SQL statements are allowed");
assert.ok(sql.every(statement => /^\s*SELECT\b/i.test(statement)),
  "remote SQL statements must be SELECT-only");
assert.match(source, /d1 migrations list [^\n]+--remote/,
  "audit may list unapplied migration files");
assert.match(source, /d1_migrations ORDER BY id/,
  "audit must read the applied migration journal");
assert.match(source, /sqlite_master WHERE type='table'/,
  "audit may inspect table names");
assert.match(source, /pragma_table_info\(\x27gold_forecasts\x27\)/,
  "audit must inspect the actual forecast-history column schema");
assert.match(source, /SELECT cid, name, type, dflt_value, pk FROM pragma_table_info\(\x27gold_forecasts\x27\)/,
  "audit must retrieve actual forecast-history columns without shell-sensitive nested quoting");
assert.doesNotMatch(source, /\b(?:INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|REPLACE|TRUNCATE|PRAGMA|ATTACH|DETACH|VACUUM)\s+/i,
  "workflow source must not contain mutating SQL");
assert.doesNotMatch(source, /\bwrangler\s+(?:deploy|d1\s+migrations\s+apply|d1\s+delete)\b/i,
  "workflow source must not deploy or mutate D1");
assert.doesNotMatch(source, /\bcurl\b[^\n]*(?:-X|--request)\s*(?:POST|PUT|PATCH|DELETE)\b/i,
  "Cloudflare API calls must remain GET-only");
assert.equal((source.match(/curl --silent --show-error --fail --max-time 30/g) || []).length, 4,
  "all Cloudflare API GET requests must have bounded timeouts");

console.log("GOLD Collector read-only audit workflow contract OK.");
