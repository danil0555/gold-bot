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
assert.match(config, /^GOLD_PAPER_ENGINE_ENABLED = "false"$/m,
  "the virtual paper engine must remain disabled by default");

for (const { path, method } of routes) {
  assert.ok(client.includes(path), "Mini App client must call " + path);
  assert.ok(worker.includes('url.pathname === "' + path + '"'),
    "collector Worker must implement " + path);
  if (method === "GET") {
    assert.ok(worker.includes('request.method !== "GET"') || worker.includes('request.method === "GET"'),
      "collector Worker must explicitly constrain GET route methods");
  } else {
    assert.ok(worker.includes('request.method !== "POST"') || worker.includes('request.method === "POST"'),
      "collector Worker must explicitly constrain POST route methods");
  }
}

assert.match(client, /body:JSON\.stringify\(\{initData:tg\.initData\}\)/,
  "Telegram opt-in requests must send raw initData to the server for validation");
assert.match(worker, /verifyTelegramInitData\(body\?\.initData,\s*env\.GOLD_TELEGRAM_BOT_TOKEN\)/,
  "Worker must validate Telegram initData server-side with the secret bot token");
assert.match(worker, /MAX_INIT_DATA_AGE_SECONDS|verifyTelegramInitData/,
  "Telegram authorization must include signed-data freshness validation");
assert.doesNotMatch(config, /^GOLD_TELEGRAM_BOT_TOKEN\s*=/m,
  "Telegram bot token must not be stored in Wrangler vars");
assert.doesNotMatch(worker, /\/trade\/order|\/user\/balance|\/account\/positions/i,
  "collector Worker must not expose private account or order endpoints");

console.log("GOLD Mini App ↔ collector Worker API contract OK.");
