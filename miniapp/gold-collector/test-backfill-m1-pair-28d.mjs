import assert from "node:assert/strict";
import { parseArgs, buildPair } from "./backfill-m1-pair-28d.mjs";

const minute = 60_000;
const from = 1_798_000_000_000 - (1_798_000_000_000 % minute);
const to = from + 2 * minute;
const now = to + minute;

assert.deepEqual(parseArgs(["--from", String(from), "--to", String(to), "--output", "pair.json"], now), {
  from, to, output: "pair.json", fetch: false
});
assert.equal(parseArgs(["--from", String(from), "--to", String(to), "--output", "pair.json", "--fetch"], now).fetch, true);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(to), "--output", "pair.json", "--fetch", "--fetch"], now), /duplicate/);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(to + minute), "--output", "pair.json"], now), /closed minute/);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(from + 29 * 24 * 60 * minute), "--output", "pair.json"], now), /28 days/);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(to), "--output", "../pair.json"], now), /plain file/);

const requests = [];
const delays = [];
const rowsLast = Array.from({ length: 2 }, (_, i) => ({
  time: from + i * minute, open: "100", high: "102", low: "99", close: "101", volume: "5"
}));
const rowsMark = Array.from({ length: 2 }, (_, i) => ({
  openTime: from + i * minute, open: "100", high: "102", low: "99", close: "101", volume: "0",
  closeTime: from + (i + 1) * minute - 1
}));
const result = await buildPair({
  from, to,
  now: () => now,
  sleepImpl: async ms => { delays.push(ms); },
  fetchImpl: async url => {
    const u = new URL(url);
    requests.push(u);
    return new Response(JSON.stringify({
      code: 0,
      data: u.pathname.endsWith("/klines") ? rowsLast : rowsMark
    }), { status: 200 });
  }
});
assert.equal(result.schema, "gold-scalper-last-mark-m1-pair-candidate-v1");
assert.equal(result.counts.expectedPerSeries, 2);
assert.equal(result.counts.lastReturned, 2);
assert.equal(result.counts.markReturned, 2);
assert.equal(result.counts.matched, 2);
assert.equal(result.sources.totalRequests, 2);
assert.equal(delays[0], 1_500);
assert.ok(requests[0].pathname.endsWith("/klines"));
assert.ok(requests[1].pathname.endsWith("/markPriceKlines"));
assert.equal(result.diagnostics.counts.lastMissing, 0);
assert.equal(result.diagnostics.counts.markMissing, 0);
console.log("28-day LAST/MARK pair builder tests passed");
