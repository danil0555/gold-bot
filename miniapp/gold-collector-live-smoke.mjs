import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("./gold/index.html", import.meta.url), "utf8");
const match = html.match(/<meta\\s+name=["']gold-paper-api["']\\s+content=["']([^"']+)["']/i);
assert.ok(match, "gold-paper-api meta endpoint is missing");

const base = new URL(match[1]);
assert.equal(base.protocol, "https:", "Collector endpoint must use HTTPS");
assert.equal(base.hostname, "gold-scalper-shadow-collector.bespalovdanil21.workers.dev",
  "Unexpected Collector endpoint; review before changing the allowlist");

async function get(path) {
  const response = await fetch(new URL(path, base), {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    redirect: "error",
  });
  const body = await response.json().catch(() => null);
  assert.equal(response.status, 200, `GET ${path} returned HTTP ${response.status}: ${JSON.stringify(body)}`);
  assert.ok(body && typeof body === "object" && !Array.isArray(body), `GET ${path} returned invalid JSON`);
  return body;
}

const health = await get("/health");
assert.equal(health.service, "gold-scalper-shadow-collector");
assert.equal(health.mode, "scheduled-read-only-forecast");
assert.equal(health.paper_engine_enabled, false,
  "Paper Engine must remain disabled in the external Collector");

const forecasts = await get("/api/forecasts?limit=1&offset=0");
assert.ok(Array.isArray(forecasts.items), "Forecast response items must be an array");
assert.ok(Number.isInteger(forecasts.total) && forecasts.total >= 0, "Forecast total must be a non-negative integer");
assert.equal(forecasts.limit, 1);
assert.equal(forecasts.offset, 0);
assert.equal(typeof forecasts.has_more, "boolean");
assert.ok(forecasts.next_offset === null || Number.isInteger(forecasts.next_offset));

if (forecasts.items.length) {
  const item = forecasts.items[0];
  assert.equal(typeof item.forecast_id, "string");
  assert.ok(item.forecast_id.length > 0);
  assert.ok(["SIGNAL", "OBSERVATION"].includes(item.status));
}

console.log(JSON.stringify({
  ok: true,
  service: health.service,
  mode: health.mode,
  paper_engine_enabled: health.paper_engine_enabled,
  forecast_total: forecasts.total,
  first_page_items: forecasts.items.length,
  telegram_delivery_configured: Boolean(health.telegram_delivery_configured),
  access: "GET-only; no D1 writes; no Telegram subscription changes",
}, null, 2));
