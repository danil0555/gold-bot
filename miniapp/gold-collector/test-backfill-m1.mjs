import assert from "node:assert/strict";
import { parseArgs, validateCandle, reconcileCandles, fetchRange, buildBackfill } from "./backfill-m1.mjs";

const now = Math.floor(Date.now() / 60_000) * 60_000 - 120_000;
const minute = 60_000;
const from = now - 5 * minute;
const to = now - minute;
const rows = Array.from({ length: 4 }, (_, i) => ({
  time: from + i * minute, open: "100", high: "102", low: "99", close: "101", volume: "5"
}));

assert.deepEqual(parseArgs(["--from", String(from), "--to", String(to), "--output", "candidate.json"]), {
  from, to, output: "candidate.json", fetch: false
});
assert.equal(parseArgs(["--from", String(from), "--to", String(to), "--output", "candidate.json", "--fetch"]).fetch, true);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(to), "--output", "candidate.json", "--fetch", "--fetch"]), /duplicate argument/);
assert.throws(() => parseArgs(["--from", String(from), "--to", String(to), "--output", "candidate.json", "--typo", "ignored"]), /unknown argument/);
assert.throws(() => parseArgs(["--help", "--fetch"]), /cannot be combined/);
assert.throws(() => parseArgs(["--from", "1", "--to", "2", "--output", "x"]), /minute boundaries/);
assert.throws(() => validateCandle({ ...rows[0], high: "98" }, now), /OHLCV/);
assert.throws(() => validateCandle({ ...rows[0], volume: null }, now), /volume is missing/);
assert.throws(() => validateCandle({ ...rows[0], volume: " " }, now), /volume is missing/);
assert.throws(() => validateCandle({ ...rows[0], time: from + 1 }, now), /timestamp/);
assert.throws(() => reconcileCandles([rows[0], rows[0]], from, to, now), /duplicate/);

const reconciled = reconcileCandles([rows[0], rows[2], rows[3]], from, to, now);
assert.equal(reconciled.candles.length, 3);
assert.deepEqual(reconciled.missing, [from + minute]);

const requestUrls = [];
let clock = now;
const fetched = await fetchRange({
  from, to,
  now: () => clock,
  sleepImpl: async ms => { clock += ms; },
  fetchImpl: async url => {
    requestUrls.push(new URL(url));
    const start = Number(new URL(url).searchParams.get("startTime"));
    const end = Number(new URL(url).searchParams.get("endTime")) + 1;
    const data = rows.filter(row => row.time >= start && row.time < end);
    return new Response(JSON.stringify({ code: 0, data }), { status: 200 });
  }
});
assert.equal(fetched.rawRows.length, 4);
assert.equal(requestUrls.length, 1);
assert.equal(requestUrls[0].searchParams.get("symbol"), "NCCOGOLD2USD-USDT");
assert.equal(requestUrls[0].searchParams.get("interval"), "1m");
assert.equal(requestUrls[0].searchParams.get("limit"), "4");

// Exercise pagination and enforce the minimum interval between request starts.
const longFrom = from - 300 * minute;
const longTo = longFrom + 302 * minute;
const longRows = Array.from({ length: 302 }, (_, i) => ({
  time: longFrom + i * minute, open: "100", high: "102", low: "99", close: "101", volume: "5"
}));
let pacedClock = now;
const requestStarts = [];
const pageLimits = [];
const paged = await fetchRange({
  from: longFrom, to: longTo,
  now: () => pacedClock,
  sleepImpl: async ms => { pacedClock += ms; },
  fetchImpl: async url => {
    requestStarts.push(pacedClock);
    const parsed = new URL(url);
    const start = Number(parsed.searchParams.get("startTime"));
    const end = Number(parsed.searchParams.get("endTime")) + 1;
    pageLimits.push(Number(parsed.searchParams.get("limit")));
    const data = longRows.filter(row => row.time >= start && row.time < end);
    pacedClock += 200;
    return new Response(JSON.stringify({ code: 0, data }), { status: 200 });
  }
});
assert.equal(paged.rawRows.length, 302);
assert.deepEqual(pageLimits, [300, 2]);
assert.equal(requestStarts.length, 2);
assert.ok(requestStarts[1] - requestStarts[0] >= 1_500, "request starts must be at least 1.5 seconds apart");

await assert.rejects(() => fetchRange({
  from, to, now: () => now, sleepImpl: async () => {},
  fetchImpl: async () => new Response(JSON.stringify({ code: 100410, msg: "rate limited" }), { status: 200 })
}), /stopped without retry/);

const candidate = await buildBackfill({
  from, to, now: () => now, sleepImpl: async () => {},
  fetchImpl: async () => new Response(JSON.stringify({ code: 0, data: rows }), { status: 200 })
});
assert.equal(candidate.schema, "gold-scalper-m1-backfill-candidate-v1");
assert.equal(candidate.counts.expected, 4);
assert.equal(candidate.counts.returned, 4);
assert.equal(candidate.counts.missing, 0);
assert.ok(candidate.limitations.some(item => item.includes("never writes to D1")));

process.stdout.write("M1 backfill candidate tests passed\n");
