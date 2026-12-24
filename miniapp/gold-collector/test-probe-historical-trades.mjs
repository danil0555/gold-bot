import assert from "node:assert/strict";
import { parseArgs, validateTrades, fetchProbe } from "./probe-historical-trades.mjs";

assert.deepEqual(parseArgs([]), { limit: 20, output: "gold-historical-trades-probe.json", fromId: null, fetch: false });
assert.equal(parseArgs(["--limit", "5", "--fetch"]).fetch, true);
assert.equal(parseArgs(["--from-id", "219916176"]).fromId, "219916176");
assert.throws(() => parseArgs(["--from-id", "1e3"]), /positive decimal integer string/);\nassert.throws(() => parseArgs(["--from-id", "0"]), /positive decimal integer string/);
assert.throws(() => parseArgs(["--limit", "21"]), /1 to 20/);
assert.throws(() => parseArgs(["--fetch", "--fetch"]), /duplicate/);
assert.throws(() => parseArgs(["--bad"]), /unknown/);
assert.throws(() => parseArgs(["--output", "../bad.json"]), /plain file/);

const sample = [
  { id: "1002", price: "3650.12", qty: "0.001", quoteQty: "3.65012", time: 1798117000000, isBuyerMaker: true },
  { id: "1001", price: "3650.11", qty: "0.002", quoteQty: "7.30022", time: 1798116999000, isBuyerMaker: false }
];
const checked = validateTrades(sample);
assert.equal(checked.observed.count, 2);
assert.equal(checked.observed.idOrder, "nonincreasing");
assert.equal(checked.observed.timeOrder, "nonincreasing");
assert.throws(() => validateTrades([]), /coverage is UNKNOWN/);
assert.throws(() => validateTrades([sample[0], sample[0]]), /duplicate trade id/);
assert.throws(() => validateTrades([{ ...sample[0], id: 1002 }]), /decimal integer string/);
assert.throws(() => validateTrades([{ ...sample[0], time: 1798117000 }]), /millisecond/);
assert.throws(() => validateTrades([{ ...sample[0], isBuyerMaker: "true" }]), /must be boolean/);
assert.throws(() => validateTrades([{ ...sample[0], price: "NaN" }]), /decimal string/);
assert.throws(() => validateTrades([{ ...sample[0], price: 3650.12 }]), /decimal string/);
assert.throws(() => validateTrades([{ ...sample[0], qty: "1e-3" }]), /decimal string/);
assert.throws(() => validateTrades([{ ...sample[0], quoteQty: "0x10" }]), /decimal string/);
assert.throws(() => validateTrades([{ ...sample[0], price: "0.000" }]), /must be positive/);
assert.equal(validateTrades([{ ...sample[0], price: "0.0000000000000000000000000000000000000000000000000001" }]).trades[0].price, "0.0000000000000000000000000000000000000000000000000001");
assert.equal(validateTrades([{ ...sample[0], qty: "999999999999999999999999999999999999999999999999999999" }]).trades[0].qty, "999999999999999999999999999999999999999999999999999999");

let requested;
const result = await fetchProbe({
  limit: 1,
  fromId: "1001",
  now: () => 1798117317000,
  fetchImpl: async (url, options) => {
    requested = { url: new URL(url), options };
    return new Response(JSON.stringify({ code: 0, data: sample }), { status: 200 });
  }
});
assert.equal(requested.url.searchParams.get("symbol"), "NCCOGOLD2USD-USDT");
assert.equal(requested.url.searchParams.get("limit"), "1");
assert.equal(requested.url.searchParams.get("fromId"), "1001");
assert.equal(requested.url.searchParams.get("timestamp"), "1798117317000");
assert.equal(requested.options.method, "GET");
assert.equal(result.trades.length, 2);
assert.equal(result.fromId, "1001");
assert.equal(result.returnedMoreThanRequested, true);
assert.equal(result.observed.minId, "1001");
assert.equal(result.observed.maxId, "1002");
assert.equal(result.observed.idSpan, "2");
assert.equal(result.observed.idRangeContiguous, true);
assert.equal(result.observed.minTime, 1798116999000);
assert.equal(result.observed.maxTime, 1798117000000);
assert.equal(result.observed.timeSpanMs, 1000);
assert.match(result.interpretation, /NOT_COMPLETE_HISTORY/);

await assert.rejects(() => fetchProbe({
  now: () => 1798117317000,
  fetchImpl: async () => new Response(JSON.stringify({ code: 100410, msg: "rate limited" }), { status: 200 })
}), /BingX API error 100410/);
console.log("Historical trades probe tests passed");
