import assert from "node:assert/strict";
import { collect, parseBingxCooldown, runScheduledCycle } from "./src/index.js";

const realFetch = globalThis.fetch;
const now = Date.now();
const symbol = "NCCOGOLD2USD-USDT";
const makeCandles = (intervalMs, count) => {
  const lastClosedOpen = Math.floor(now / intervalMs) * intervalMs - intervalMs;
  return Array.from({ length: count }, (_, i) => {
    const time = lastClosedOpen - (count - 1 - i) * intervalMs;
    const close = 4000 + i * 0.1;
    return { time, open: close - 0.05, high: close + 0.1, low: close - 0.1, close, volume: 10 + i };
  });
};
const responses = [
  { match: "/quote/contracts", data: [{ symbol, status: 1, size: "1", quantityPrecision: 3,
    pricePrecision: 2, makerFeeRate: "0.0002", takerFeeRate: "0.0005",
    tradeMinQuantity: "0.001", tradeMinUSDT: "2" }] },
  { match: "/quote/tradingSchedule", data: [{ symbol, marketStatus: "open" }] },
  { match: "/quote/bookTicker", data: { book_ticker: { symbol, time: now,
    bid_price: "4000", ask_price: "4000.1", bid_qty: "5", ask_qty: "6" } } },
  { match: "/quote/depth", data: { T: now, bids: [[4000, 5], [3999.9, 7]], asks: [[4000.1, 6], [4000.2, 8]] } },
  { match: "interval=1m", data: makeCandles(60_000, 10) },
  { match: "interval=5m", data: makeCandles(300_000, 4) }
];
globalThis.fetch = async url => {
  const entry = responses.find(x => String(url).includes(x.match));
  assert.ok(entry, "unexpected BingX endpoint: " + url);
  return new Response(JSON.stringify({ code: "0", data: entry.data }), {
    status: 200, headers: { "Content-Type": "application/json" }
  });
};

const statements = [];
const db = {
  prepare(sql) {
    return { sql, values: [], bind(...values) { this.values = values; return this; }, async all() { return { results: [] }; } };
  },
  async batch(items) { statements.push(...items); return []; }
};
try {
  const result = await collect({ GOLD_RESEARCH_DB: db }, now - 1000, "fixed-capture-run");
  assert.equal(result.status, "success");
  assert.equal(result.run_id, "fixed-capture-run");
  assert.equal(result.capture_count, 4);
  assert.equal(result.depth_snapshots_seen, 1);
  const run = statements.find(x => /INSERT INTO collection_runs/.test(x.sql));
  assert.equal(run.values[0], "fixed-capture-run");
  assert.match(statements[0].sql, /INSERT INTO collection_runs/,
    "run row must be inserted before rows with foreign-key references");
  const manifests = statements.filter(x => /INSERT INTO gold_capture_provenance/.test(x.sql));
  assert.equal(manifests.length, 4);
  assert.deepEqual(manifests.map(x => x.values[2]).sort(),
    ["candlesM1", "candlesM5", "contractSpecs", "quotes"]);
  assert.ok(manifests.filter(x => x.values[2].startsWith("candles")).every(x => x.values[6] === "LAST_PRICE"));
  assert.equal(statements.filter(x => /INSERT INTO gold_candle_capture_rows/.test(x.sql)).length, 2,
    "only the newest closed candle per interval receives a provenance mapping");
  assert.ok(manifests.filter(x => x.values[2].startsWith("candles")).every(x => x.values[9] === 1));
  assert.equal(statements.filter(x => /INSERT INTO gold_quote_capture_rows/.test(x.sql)).length, 1);
  assert.equal(statements.filter(x => /INSERT INTO gold_contract_specs_history/.test(x.sql)).length, 1);
  const depthInsert = statements.find(x => /INSERT OR IGNORE INTO gold_depth_snapshots/.test(x.sql));
  assert.ok(depthInsert, "one append-only depth snapshot is persisted per collector cycle");
  assert.equal(depthInsert.values[0], "fixed-capture-run:depth");
  assert.equal(depthInsert.values[1], "fixed-capture-run");
  assert.equal(depthInsert.values[8], 2);
  assert.deepEqual(JSON.parse(depthInsert.values[9]), [[4000, 5], [3999.9, 7]]);
  assert.deepEqual(JSON.parse(depthInsert.values[10]), [[4000.1, 6], [4000.2, 8]]);
  assert.match(depthInsert.values[11], /^[a-f0-9]{64}$/);
  assert.equal(depthInsert.values[12], "gold-collector-provenance-v1");
  assert.ok(statements.every(x => !/DELETE|UPDATE gold_telegram|trade\/order/i.test(x.sql)));
  console.log("GOLD collector provenance integration tests passed: shared run ID, four captures, depth history, repeated candle mappings, quote and contract history, LAST_PRICE basis.");
} finally {
  globalThis.fetch = realFetch;
}

 
// Failed collection must be logged against the same run ID supplied to collect.
{
  const logged = [];
  const errorDb = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async run() { logged.push({ sql: this.sql, values: this.values }); return {}; },
        async all() { return { results: [] }; } };
    },
    async batch(items) { logged.push(...items.map(x => ({ sql: x.sql, values: x.values }))); return []; }
  };
  let seenRunId = null;
  await runScheduledCycle({ GOLD_RESEARCH_DB: errorDb },
    123456,
    async (_env, _started, runId) => { seenRunId = runId; throw new Error("synthetic_collection_failure"); },
    async () => { throw new Error("paper cycle should not run"); },
    async () => {});
  const failure = logged.find(x => /INSERT INTO collection_runs/.test(x.sql));
  assert.ok(failure);
  assert.equal(failure.values[0], seenRunId);
  assert.equal(failure.values[1], 123456);
  assert.equal(failure.values[3], "error");
  assert.equal(failure.values[6], "synthetic_collection_failure");
}


// 100410 diagnostics preserve endpoint, bounded server message and Retry-After.
{
  const originalFetch = globalThis.fetch;
  const logged = [];
  globalThis.fetch = async url => new Response(JSON.stringify({
    code: 100410, msg: "Rate limit exceeded. Please retry after 1798163448000 (in 300s).", data: {}
  }), { status: 200, headers: { "Content-Type": "application/json", "Retry-After": "300" } });
  const diagnosticDb = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async run() { logged.push({ sql: this.sql, values: this.values }); return {}; },
        async all() { return { results: [] }; } };
    },
    async batch(items) { logged.push(...items.map(x => ({ sql: x.sql, values: x.values }))); return []; }
  };
  try {
    await runScheduledCycle({ GOLD_RESEARCH_DB: diagnosticDb }, 123457, undefined, async () => {}, async () => {});
    assert.equal(logged.length, 2, "failure and cooldown must be committed together");
    const error = logged.find(x => /INSERT INTO collection_runs/.test(x.sql)).values[6];
    const cooldown = logged.find(x => /INSERT INTO gold_endpoint_cooldowns/.test(x.sql));
    assert.ok(cooldown);
    assert.match(error, /bingx_code_100410/);
    assert.ok(error.includes("endpoint=/openApi/swap/v2/quote/contracts"));
    assert.match(error, /retry_after=300/);
    assert.match(error, /in 300s/);
    assert.ok(error.length <= 200, "persisted error diagnostics remain bounded");
  } finally {
    globalThis.fetch = originalFetch;
  }
}


// HTTP-level BingX throttling must retain endpoint and Retry-After even when HTTP is non-2xx.
{
  const originalFetch = globalThis.fetch;
  const logged = [];
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: 100410, msg: "Too many requests; retry after 300 seconds."
  }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "300" } });
  const diagnosticDb = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async run() { logged.push({ sql: this.sql, values: this.values }); return {}; },
        async all() { return { results: [] }; } };
    },
    async batch(items) { logged.push(...items.map(x => ({ sql: x.sql, values: x.values }))); return []; }
  };
  try {
    await runScheduledCycle({ GOLD_RESEARCH_DB: diagnosticDb }, 123458, undefined, async () => {}, async () => {});
    assert.equal(logged.length, 2, "failure and cooldown must be committed together");
    const error = logged.find(x => /INSERT INTO collection_runs/.test(x.sql)).values[6];
    assert.match(error, /bingx_http_429/);
    assert.ok(error.includes("endpoint=/openApi/swap/v2/quote/contracts"));
    assert.match(error, /retry_after=300/);
    assert.match(error, /Too many requests/);
    assert.ok(error.length <= 200, "HTTP error diagnostics remain bounded");
  } finally {
    globalThis.fetch = originalFetch;
  }
}


// A 100410 response produces a bounded, endpoint-specific persistent cooldown.
{
  const now = 1_798_163_000_000;
  const parsed = parseBingxCooldown(new Error(
    "bingx_code_100410 endpoint=/openApi/swap/v2/quote/contracts retry_after=300 msg=Rate limit exceeded (in 300s)."
  ), now);
  assert.equal(parsed.endpoint, "/openApi/swap/v2/quote/contracts");
  assert.equal(parsed.blockedUntil, now + 300_000);
  assert.equal(parsed.retryAfterSeconds, 300);
  assert.ok(parsed.message.length <= 120);
  assert.equal(parseBingxCooldown(new Error("bingx_code_100410 missing_endpoint"), now), null);
  assert.equal(parseBingxCooldown(new Error("bingx_code_100500 endpoint=/x"), now), null);
  const messageDelay = parseBingxCooldown(new Error(
    "bingx_code_100410 endpoint=/openApi/swap/v2/quote/contracts msg=Please retry after 420 seconds."
  ), now);
  assert.equal(messageDelay.retryAfterSeconds, 420,
    "explicit server retry delay must override the default 300-second fallback");
}

// An active cooldown is checked before any outbound BingX request.
{
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls++; throw new Error("unexpected BingX request during cooldown"); };
  const db = {
    prepare(sql) {
      return { sql, bind() { return this; }, async all() {
        return { results: [{ endpoint: "/openApi/swap/v2/quote/contracts", blocked_until: Date.now() + 120_000 }] };
      } };
    }
  };
  try {
    await assert.rejects(
      collect({ GOLD_RESEARCH_DB: db }, Date.now(), "cooldown-test-run"),
      /bingx_cooldown_active endpoint=\/openApi\/swap\/v2\/quote\/contracts/
    );
    assert.equal(fetchCalls, 0, "active endpoint cooldown must suppress the outbound request");
  } finally { globalThis.fetch = originalFetch; }
}

// When a request is throttled, the scheduled-cycle error transaction stores both
// the run failure and the endpoint cooldown; no retry is attempted.
{
  const originalFetch = globalThis.fetch;
  const written = [];
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: 100410, msg: "Rate limit exceeded; retry after 300s."
  }), { status: 200, headers: { "Content-Type": "application/json", "Retry-After": "300" } });
  const db = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async all() { return { results: [] }; } };
    },
    async batch(items) { written.push(...items); return []; }
  };
  try {
    const before = Date.now();
    await runScheduledCycle({ GOLD_RESEARCH_DB: db }, 123459, undefined, async () => {}, async () => {});
    const cooldown = written.find(x => /INSERT INTO gold_endpoint_cooldowns/.test(x.sql));
    assert.ok(cooldown, "100410 must persist endpoint cooldown state");
    assert.equal(cooldown.values[0], "/openApi/swap/v2/quote/contracts");
    assert.ok(cooldown.values[1] >= before + 299_000 && cooldown.values[1] <= Date.now() + 301_000,
      "cooldown expiry must be based on the actual 100410 response time");
    assert.equal(cooldown.values[2], 300);
    assert.equal(written.filter(x => /INSERT INTO collection_runs/.test(x.sql)).length, 1);
  } finally { globalThis.fetch = originalFetch; }
}


// A cooldown skip still reaches the independent forecast cycle; its own freshness
// gates decide whether any new forecast/alert can be produced from retained data.
{
  const writes = [];
  let forecastCalls = 0;
  let evaluationRunId = null;
  const db = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async all() { return { results: [] }; },
        async run() { writes.push({ sql: this.sql, values: this.values }); return {}; } };
    },
    async batch(items) { writes.push(...items); return []; }
  };
  await runScheduledCycle(
    { GOLD_RESEARCH_DB: db },
    123460,
    async () => { throw new Error("bingx_cooldown_active endpoint=/openApi/swap/v2/quote/contracts blocked_until=123999"); },
    async () => { throw new Error("paper engine must remain disabled"); },
    async (_db, _evaluatedAt, runId) => { forecastCalls++; evaluationRunId = runId; return { forecastAction: "NOT_BOUNDARY" }; }
  );
  assert.equal(forecastCalls, 1, "forecast cycle remains independent from market collection");
  assert.match(evaluationRunId, /^[0-9a-f-]{36}$/i,
    "the scheduler collection run ID must be passed to the forecast evaluation");
  assert.equal(writes.length, 1, "cooldown skip logs only the collection failure; it does not extend cooldown");
  assert.match(writes[0].sql, /INSERT INTO collection_runs/);
}


// RFC 7231 HTTP-date Retry-After is normalized to a relative delay before persistence.
{
  const originalFetch = globalThis.fetch;
  const written = [];
  const retryDate = new Date(Date.now() + 300_000).toUTCString();
  globalThis.fetch = async () => new Response(JSON.stringify({
    code: 100410, msg: "Request rate limit exceeded."
  }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": retryDate } });
  const db = {
    prepare(sql) {
      return { sql, values: [], bind(...values) { this.values = values; return this; },
        async all() { return { results: [] }; } };
    },
    async batch(items) { written.push(...items); return []; }
  };
  try {
    await runScheduledCycle({ GOLD_RESEARCH_DB: db }, 123461, undefined, async () => {}, async () => {});
    const cooldown = written.find(x => /INSERT INTO gold_endpoint_cooldowns/.test(x.sql));
    assert.ok(cooldown);
    assert.ok(cooldown.values[2] >= 295 && cooldown.values[2] <= 305,
      "HTTP-date Retry-After should be normalized to approximately 300 seconds");
  } finally { globalThis.fetch = originalFetch; }
}
