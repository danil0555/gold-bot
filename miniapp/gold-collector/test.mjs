import assert from "node:assert/strict";
import { fetchBingx, resetBingxCooldownsForTests } from "./src/bingx-client.js";
const mod = await import(new URL("./src/index.js", import.meta.url));
const { default: worker, parseCandle, parseQuote, parseContractSpecs, parseCandleWindow } = mod;
const now = Date.now();
const minute = Math.floor(now / 60_000) * 60_000 - 60_000;
const fiveMinute = Math.floor(now / 300_000) * 300_000 - 300_000;
const valid = { time: minute, open: "4000", high: "4010", low: "3990", close: "4005", volume: "12" };
assert.equal(parseCandle(valid, "1m", now).close, 4005);
assert.equal(parseCandle({ ...valid, high: "3999" }, "1m", now), null);
assert.equal(parseCandle({ ...valid, time: minute + 60_000 }, "1m", now), null, "forming candle must be rejected");
assert.equal(parseCandle({ ...valid, time: minute - 1 }, "1m", now), null, "off-grid candle must be rejected");
assert.equal(parseCandle({ ...valid, time: now - 3 * 60 * 60 * 1000 }, "1m", now), null);
assert.equal(parseCandle({ ...valid, time: fiveMinute }, "5m", now).close, 4005);
assert.equal(parseCandle(valid, "2m", now), null);
const quote = { symbol: "NCCOGOLD2USD-USDT", time: now, bidPrice: "4000", askPrice: "4000.5", bidQty: "2", askQty: "3" };
assert.equal(parseQuote(quote, now).ask, 4000.5);
const bingxQuote = { symbol: "NCCOGOLD2USD-USDT", time: now, bid_price: "3603.27", ask_price: "3603.28", bid_qty: "140.6971", ask_qty: "297.3634" };
assert.deepEqual(parseQuote(bingxQuote, now), {
  symbol: "NCCOGOLD2USD-USDT", observed_at: now, bid: 3603.27, ask: 3603.28, bid_qty: 140.6971, ask_qty: 297.3634
}, "BingX book_ticker snake_case payload must be accepted");
assert.equal(parseQuote({ ...quote, askPrice: "3999" }, now), null);
assert.equal(parseQuote({ ...quote, time: now - 20_000 }, now), null);
assert.equal(parseQuote({ ...quote, time: now + 10_000 }, now), null);
const contractSpecs = parseContractSpecs({
  symbol: "NCCOGOLD2USD-USDT", status: 1, size: "1",
  quantityPrecision: 4, pricePrecision: 2,
  makerFeeRate: "0.0002", takerFeeRate: "0.0005",
  tradeMinQuantity: "0.0001", tradeMinUSDT: "2"
}, now);
assert.deepEqual(contractSpecs, {
  symbol: "NCCOGOLD2USD-USDT", contract_size: 1,
  quantity_precision: 4, price_precision: 2,
  maker_fee_rate: 0.0002, taker_fee_rate: 0.0005,
  min_quantity: 0.0001, min_notional_usdt: 2, collected_at: now
});
assert.equal(parseContractSpecs({ symbol: "NCCOGOLD2USD-USDT", size: "1" }, now), null,
  "incomplete contract specifications must fail closed for paper execution");

const nextMinute = Math.floor(now / 60_000) * 60_000;
const forming = { ...valid, time: nextMinute };
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute}], "1m", now).length, 2);
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute}, forming], "1m", now).length, 2, "only newest forming candle may be excluded");
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000, high: "3999"}, {...valid, time: minute}], "1m", now), null, "invalid oldest candle must reject the entire window");
assert.equal(parseCandleWindow([{...valid, time: minute - 60_000}, {...valid, time: minute + 60_000}], "1m", now), null, "gapped window must reject");
assert.equal(parseCandleWindow([{...valid, time: minute}, {...valid, time: minute - 60_000}], "1m", now).length, 2, "out-of-order API rows are normalized by timestamp");
const health = await worker.fetch(new Request("https://collector.example/health", {
  headers: { Origin: "https://danil0555.github.io" }
}));
assert.equal(health.status, 200);
assert.equal((await health.json()).mode, "scheduled-shadow-paper-only");
assert.equal(health.headers.get("Access-Control-Allow-Origin"), "https://danil0555.github.io");
const snapshotUnavailable = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  headers: { Origin: "https://danil0555.github.io" }
}), {});
assert.equal(snapshotUnavailable.status, 503, "read API must fail closed before D1 paper migration");
const preflight = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  method: "OPTIONS", headers: { Origin: "https://danil0555.github.io" }
}));
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get("Access-Control-Allow-Methods"), "GET, OPTIONS");
const localPreflight = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  method: "OPTIONS", headers: { Origin: "http://127.0.0.1:4173" }
}));
assert.equal(localPreflight.status, 403, "loopback origins are not granted access to the deployed paper API");
const blockedOrigin = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  method: "OPTIONS", headers: { Origin: "https://evil.example" }
}));
assert.equal(blockedOrigin.status, 403);
const writeAttempt = await worker.fetch(new Request("https://collector.example/api/v1/paper/snapshot", {
  method: "POST", headers: { Origin: "https://danil0555.github.io" }
}), {});
assert.equal(writeAttempt.status, 404, "public API must not expose mutation methods");
const missing = await worker.fetch(new Request("https://collector.example/"));
assert.equal(missing.status, 404);

resetBingxCooldownsForTests();
let fakeNow = 1_800_000_000_000;
let rateLimitCalls = 0;
const rateLimitedFetch = async () => {
  rateLimitCalls++;
  return new Response(JSON.stringify({
    code: 100410,
    msg: "Rate limit exceeded. Please retry after " + (fakeNow + 179_000) + " (in 179s)."
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};
await assert.rejects(
  () => fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker?symbol=NCCOGOLD2USD-USDT", {
    fetchImpl: rateLimitedFetch, now: () => fakeNow, sleep: async () => {}, random: () => 0
  }),
  error => error.code === 100410 && error.retryAt === fakeNow + 300_000 && error.message.includes("/openApi/swap/v2/quote/bookTicker")
);
assert.equal(rateLimitCalls, 1, "100410 must not be retried inside the same invocation");
await assert.rejects(
  () => fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker?symbol=OTHER", {
    fetchImpl: rateLimitedFetch, now: () => fakeNow + 60_000, sleep: async () => {}, random: () => 0
  }),
  error => error.code === 100410 && error.retryAt === fakeNow + 300_000
);
assert.equal(rateLimitCalls, 1, "endpoint cooldown must suppress subsequent scheduled requests within the isolate");
resetBingxCooldownsForTests();

let transientCalls = 0;
const transientDelays = [];
const transientFetch = async () => {
  transientCalls++;
  return new Response(JSON.stringify(transientCalls < 3
    ? { code: 100500, msg: "system busy" }
    : { code: 0, data: { ok: true } }), { status: 200 });
};
const transientResult = await fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/contracts", {
  fetchImpl: transientFetch, now: () => fakeNow,
  sleep: async ms => transientDelays.push(ms), random: () => 0.5
});
assert.deepEqual(transientResult, { ok: true });
assert.equal(transientCalls, 3, "transient 100500 gets at most two retries");
assert.deepEqual(transientDelays, [250, 500], "transient retries use bounded exponential delay plus jitter");

console.log("GOLD collector tests passed: closed/aligned candle validation, continuity, fresh Bid/Ask, health route and 404.");
