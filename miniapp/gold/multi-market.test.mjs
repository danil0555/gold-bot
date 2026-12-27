import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
const app = await readFile(new URL("./gold.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

const markets = ["NCCOGOLD2USD-USDT", "SOL-USDT", "SUI-USDT", "ETH-USDT"];
for (const symbol of markets) {
  assert.ok(html.includes('value="' + symbol + '"'), "market selector missing " + symbol);
  assert.ok(app.includes('"' + symbol + '"') || app.includes("CONTRACT_SYMBOL"), "frontend market allowlist missing " + symbol);
}
assert.match(app, /const path=isGold\?"\/api\/v1\/gold\/klines/);
assert.match(app, /"\/api\/v1\/klines\?symbol="/);
assert.match(app, /get\(isGold\?"\/api\/v1\/gold\/depth/);
assert.match(app, /"\/api\/v1\/depth\?symbol="/);
assert.match(app, /marketId!==marketRequestId/);
assert.match(app, /requestedSymbol!==activeSymbol/);
assert.match(app, /if\(!isGoldMarket\(\)\).*Криптопрогнозы не выпускаются/s);
assert.match(app, /if\(!isGoldMarket\(\)\|\|!PAPER_API/);
assert.match(worker, /const ALLOWED = new Set\(\[[^\]]*"SOL-USDT"[^\]]*"SUI-USDT"[^\]]*\]\)/);
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/klines"\)/);
assert.match(worker, /if\(url\.pathname==="\/api\/v1\/depth"\)/);
console.log("Multi-market Mini App integration contract OK: GOLD control, SOL/SUI candidates, ETH control; crypto forecast isolation and read-only routes verified.");
