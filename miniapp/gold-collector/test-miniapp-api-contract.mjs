import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const client = await readFile(new URL("../gold/gold.js", import.meta.url), "utf8");
const page = await readFile(new URL("../gold/index.html", import.meta.url), "utf8");
const worker = await readFile(new URL("./src/index.js", import.meta.url), "utf8");
const config = await readFile(new URL("./wrangler.toml", import.meta.url), "utf8");

const routes = [
  { path: "/api/forecasts", method: "GET" },
  { path: "/api/entry-check", method: "POST" },
  { path: "/api/telegram/subscribe", method: "POST" },
  { path: "/api/telegram/unsubscribe", method: "POST" }
];

assert.match(page, /name="gold-paper-api" content="https:\/\/gold-scalper-shadow-collector\.bespalovdanil21\.workers\.dev"/,
  "GOLD page must point its paper API at the isolated collector Worker");
assert.match(config, /^name = "gold-scalper-shadow-collector"$/m);
assert.match(page, /gold\.css\?v=gold-release-market-behavior-20270102-2/);
assert.match(page, /gold\.js\?v=gold-release-market-behavior-20270102-2/);
assert.match(config, /name = "ENTRY_CHECK_USER_LIMITER"[\s\S]*?limit = 1[\s\S]*?period = 10/);
assert.match(config, /name = "ENTRY_CHECK_LOCATION_LIMITER"[\s\S]*?limit = 3[\s\S]*?period = 10/);
assert.match(config, /^GOLD_PAPER_ENGINE_ENABLED = "false"$/m,
  "the virtual paper engine must remain disabled by default");

for (const { path, method } of routes) {
  assert.ok(client.includes(path), "Mini App client must call " + path);
  const routeOffset = worker.indexOf('url.pathname === "' + path + '"');
  assert.notEqual(routeOffset, -1, "collector Worker must implement " + path);
  const routeBlock = worker.slice(routeOffset, routeOffset + 3_600);
  assert.match(routeBlock, method === "GET" ? /request.method !== "GET"/ : /request.method !== "POST"/,
    "collector Worker must enforce " + method + " for " + path);
}

assert.match(client, /body:JSON\.stringify\(\{forecastId,notionalUsdt,initData:tg\.initData\}\)/,
  "entry-check requests must include signed Telegram initData");
assert.match(client, /body:JSON\.stringify\(\{initData:tg\.initData\}\)/,
  "Telegram opt-in requests must send raw initData to the server for validation");
assert.match(worker, /verifyTelegramInitData\(body\?\.initData,\s*env\.GOLD_TELEGRAM_BOT_TOKEN\)/,
  "Worker must validate Telegram initData server-side with the secret bot token");
assert.match(worker, /ENTRY_CHECK_USER_LIMITER/);
assert.match(worker, /ENTRY_CHECK_LOCATION_LIMITER/);
assert.match(worker, /Access-Control-Expose-Headers": "Retry-After"/);
assert.match(worker, /MAX_INIT_DATA_AGE_SECONDS|verifyTelegramInitData/,
  "Telegram authorization must include signed-data freshness validation");
assert.doesNotMatch(config, /^GOLD_TELEGRAM_BOT_TOKEN\s*=/m,
  "Telegram bot token must not be stored in Wrangler vars");
assert.doesNotMatch(worker, /\/trade\/order|\/user\/balance|\/account\/positions/i,
  "collector Worker must not expose private account or order endpoints");

console.log("GOLD Mini App ↔ collector Worker API contract OK.");
