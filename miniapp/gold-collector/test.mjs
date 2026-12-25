import assert from "node:assert/strict";
import { fetchBingx, resetBingxCooldownsForTests } from "./src/bingx-client.js";
import { parseHistoryExportParams, exportHistoricalDataset, MAX_COLLECTION_RUN_MS } from "./src/history-export.js";
const mod = await import(new URL("./src/index.js", import.meta.url));
const { default: worker, parseCandle, parseQuote, parseContractSpecs, parseCandleWindow, isPaperEngineEnabled, getPersistedRateLimitCooldown, getTableColumns } = mod;
assert.equal(isPaperEngineEnabled({}), false, "paper engine is disabled when no explicit flag is configured");
assert.equal(isPaperEngineEnabled({ GOLD_PAPER_ENGINE_ENABLED: "false" }), false);
assert.equal(isPaperEngineEnabled({ GOLD_PAPER_ENGINE_ENABLED: "TRUE" }), false, "activation flag must match exact lowercase true");
assert.equal(isPaperEngineEnabled({ GOLD_PAPER_ENGINE_ENABLED: true }), false, "boolean values do not activate the engine");
assert.equal(isPaperEngineEnabled({ GOLD_PAPER_ENGINE_ENABLED: "true" }), true, "only the explicit string true opts in");

const legacySchemaDb = {
  prepare(sql) {
    assert.equal(sql, "PRAGMA table_info(collection_runs)");
    return { async all() { return { results: [
      { name: "run_id" }, { name: "started_at" }, { name: "completed_at" },
      { name: "status" }, { name: "candles_seen" }, { name: "quotes_seen" }, { name: "error" }
    ] }; } };
  }
};
const legacyRunColumns = await getTableColumns(legacySchemaDb, "collection_runs");
assert.equal(legacyRunColumns.has("contract_specs_seen"), false,
  "legacy D1 schema must be detected without assuming optional metadata columns");
assert.equal(legacyRunColumns.has("decision_at"), false,
  "legacy D1 schema must be detected without assuming decision_at");
assert.equal(legacyRunColumns.has("error"), true,
  "legacy D1 retains the required error column used for cooldown and failure audit");
await assert.rejects(() => getTableColumns(legacySchemaDb, "collection_runs; DROP TABLE gold_candles"),
  /invalid D1 table name/);

const cooldownSql = [];
const cooldownDb = {
  prepare(sql) {
    cooldownSql.push(sql);
    return {
      bind(...args) {
        assert.deepEqual(args, [1_799_999_700_000]);
        return { async first() { return { completed_at: 1_799_999_850_000, error: "bingx_code_100410:blocked:retry_at=1800000179000:test" }; } };
      }
    };
  }
};
assert.deepEqual(
  await getPersistedRateLimitCooldown(cooldownDb, 1_800_000_000_000),
  { active: true, retryAt: 1_800_000_179_000, kind: "blocked" },
  "a recent persisted 100410 event suppresses collection across Worker isolate restarts"
);
assert.ok(cooldownSql[0].includes("error LIKE 'bingx_code_100410:%'"));
assert.ok(cooldownSql[0].includes("SELECT completed_at, error"), "persisted cooldown reads the classified error text");
const legacyTimestampDb = {
  prepare() {
    return { bind() { return { async first() {
      return {
        completed_at: 1_799_999_850_000,
        error: "bingx_code_100410:https://open-api.bingx.com/openApi/swap/v2/quote/klines: Rate limit exceeded. Please retry after 1800000179000 (in 179s)."
      };
    } }; } };
  }
};
assert.deepEqual(
  await getPersistedRateLimitCooldown(legacyTimestampDb, 1_800_000_000_000),
  { active: true, retryAt: 1_800_000_179_000, kind: "legacy_timestamp" },
  "older persisted 100410 rows with a server timestamp retain their original unblock boundary"
);
const instantPersistedDb = {
  prepare() {
    return { bind() { return { async first() {
      return { completed_at: 1_799_999_990_000, error: "bingx_code_100410:instant:test:Too many requests" };
    } }; } };
  }
};
assert.deepEqual(
  await getPersistedRateLimitCooldown(instantPersistedDb, 1_800_000_000_000),
  { active: false, retryAt: null, kind: "instant" },
  "instant burst throttling must not become a persisted five-minute block"
);
const expiredCooldownDb = {
  prepare() {
    return { bind() { return { async first() { return null; } }; } };
  }
};
assert.deepEqual(
  await getPersistedRateLimitCooldown(expiredCooldownDb, 1_800_000_000_000),
  { active: false, retryAt: null },
  "expired rate-limit events fall outside the five-minute lookup window"
);
const emptyCooldownDb = {
  prepare() { return { bind() { return { async first() { return null; } }; } }; }
};
assert.deepEqual(
  await getPersistedRateLimitCooldown(emptyCooldownDb, 1_800_000_000_000),
  { active: false, retryAt: null },
  "collection is not delayed without a persisted 100410 event"
);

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
assert.equal(parseQuote({ ...quote, askPrice: "4000" }, now), null,
  "locked Bid/Ask snapshots must not be persisted as executable quotes");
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

// Integration regression: scheduled collection must succeed against the observed 0001+0002 schema.
const legacyStatements = [];
const legacyDb = {
  prepare(sql) {
    return {
      sql,
      bind(...args) { return { sql, args, async first() { return null; }, async run() { legacyStatements.push({ sql, args }); return { success: true }; } }; },
      async first() {
        if (sql.includes("FROM collection_runs WHERE status = 'error'")) return null;
        if (sql.includes("sqlite_master") && sql.includes("contract_specs")) return null;
        if (sql.includes("sqlite_master") && sql.includes("contract_specs_history")) return null;
        throw new Error("unexpected legacy D1 first query: " + sql);
      },
      async all() {
        if (sql === "PRAGMA table_info(collection_runs)") return { results: [
          { name: "run_id" }, { name: "started_at" }, { name: "completed_at" },
          { name: "status" }, { name: "candles_seen" }, { name: "quotes_seen" }, { name: "error" }
        ] };
        throw new Error("unexpected legacy D1 all query: " + sql);
      },
      async run() { legacyStatements.push({ sql, args: [] }); return { success: true }; }
    };
  },
  async batch(statements) {
    legacyStatements.push(...statements);
    return statements.map(() => ({ success: true, meta: { changes: 1 } }));
  }
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  const parsedUrl = new URL(String(url));
  let data;
  if (parsedUrl.pathname.endsWith("/quote/contracts")) {
    data = [{ symbol: "NCCOGOLD2USD-USDT", status: 1, size: "1",
      quantityPrecision: 4, pricePrecision: 2, makerFeeRate: "0.0002",
      takerFeeRate: "0.0005", tradeMinQuantity: "0.0001", tradeMinUSDT: "2" }];
  } else if (parsedUrl.pathname.endsWith("/quote/tradingSchedule")) {
    data = [{ symbol: "NCCOGOLD2USD-USDT", marketStatus: "open" }];
  } else if (parsedUrl.pathname.endsWith("/quote/klines")) {
    const interval = parsedUrl.searchParams.get("interval");
    const step = interval === "1m" ? 60_000 : 300_000;
    const count = interval === "1m" ? 30 : 26;
    const lastClosed = Math.floor(Date.now() / step) * step - step;
    data = Array.from({ length: count }, (_, index) => {
      const time = lastClosed - (count - index - 1) * step;
      return { time, open: "4000", high: "4010", low: "3990", close: "4005", volume: "12" };
    });
  } else if (parsedUrl.pathname.endsWith("/quote/bookTicker")) {
    data = { symbol: "NCCOGOLD2USD-USDT", time: Date.now(),
      bidPrice: "4000", askPrice: "4000.5", bidQty: "2", askQty: "3" };
  } else {
    throw new Error("unexpected mocked BingX URL: " + parsedUrl.href);
  }
  return new Response(JSON.stringify({ code: 0, data }), { status: 200 });
};
let scheduledPromise;
try {
  await worker.scheduled({}, { GOLD_RESEARCH_DB: legacyDb, GOLD_PAPER_ENGINE_ENABLED: "false" }, {
    waitUntil(promise) { scheduledPromise = promise; }
  });
  await scheduledPromise;
} finally {
  globalThis.fetch = originalFetch;
}
const legacyRunInsert = legacyStatements.find(statement =>
  statement.sql?.startsWith("INSERT INTO collection_runs")
);
assert.ok(legacyRunInsert, "scheduled collector writes a successful collection_runs row on legacy D1");
assert.ok(legacyRunInsert.sql.includes("candles_seen") && legacyRunInsert.sql.includes("quotes_seen"));
assert.ok(!legacyRunInsert.sql.includes("contract_specs_seen"),
  "legacy success INSERT omits metadata counters absent from remote D1");
assert.ok(!legacyStatements.some(statement => statement.sql?.includes("UPDATE collection_runs SET decision_at")),
  "legacy scheduled collection skips decision_at UPDATE when the column is absent");
assert.ok(legacyStatements.some(statement => statement.sql?.includes("INSERT OR IGNORE INTO gold_quotes")),
  "legacy scheduled collection still persists the quote snapshot");

// A 100410 during the second K-line request must produce an error-run only:
// no quote endpoint request and no candle/quote persistence from the partial cycle.
resetBingxCooldownsForTests();
const rateLimitedRunStatements = [];
const rateLimitedDb = {
  prepare(sql) {
    return {
      sql,
      bind(...args) {
        return {
          sql, args,
          async first() { return null; },
          async run() { rateLimitedRunStatements.push({ sql, args }); return { success: true }; }
        };
      },
      async first() {
        if (sql.includes("FROM collection_runs WHERE status = 'error'")) return null;
        throw new Error("unexpected rate-limited D1 first query: " + sql);
      },
      async all() {
        if (sql === "PRAGMA table_info(collection_runs)") return { results: [
          { name: "run_id" }, { name: "started_at" }, { name: "completed_at" },
          { name: "status" }, { name: "candles_seen" }, { name: "quotes_seen" }, { name: "error" }
        ] };
        throw new Error("unexpected rate-limited D1 all query: " + sql);
      },
      async run() { rateLimitedRunStatements.push({ sql, args: [] }); return { success: true }; }
    };
  },
  async batch(statements) {
    rateLimitedRunStatements.push(...statements);
    return statements.map(() => ({ success: true, meta: { changes: 1 } }));
  }
};
let rateLimitedKlineCalls = 0;
let rateLimitedQuoteCalls = 0;
const rateLimitOriginalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  const parsedUrl = new URL(String(url));
  if (parsedUrl.pathname.endsWith("/quote/contracts")) {
    return new Response(JSON.stringify({ code: 0, data: [{
      symbol: "NCCOGOLD2USD-USDT", status: 1, size: "1",
      quantityPrecision: 4, pricePrecision: 2, makerFeeRate: "0.0002",
      takerFeeRate: "0.0005", tradeMinQuantity: "0.0001", tradeMinUSDT: "2"
    }] }), { status: 200 });
  }
  if (parsedUrl.pathname.endsWith("/quote/tradingSchedule")) {
    return new Response(JSON.stringify({ code: 0, data: [
      { symbol: "NCCOGOLD2USD-USDT", marketStatus: "open" }
    ] }), { status: 200 });
  }
  if (parsedUrl.pathname.endsWith("/quote/klines")) {
    rateLimitedKlineCalls++;
    if (parsedUrl.searchParams.get("interval") === "5m") {
      return new Response(JSON.stringify({ code: 100410, msg: "Too many requests, please retry later" }), { status: 200 });
    }
    const step = 60_000, count = 30;
    const lastClosed = Math.floor(Date.now() / step) * step - step;
    const data = Array.from({ length: count }, (_, index) => {
      const time = lastClosed - (count - index - 1) * step;
      return { time, open: "4000", high: "4010", low: "3990", close: "4005", volume: "12" };
    });
    return new Response(JSON.stringify({ code: 0, data }), { status: 200 });
  }
  if (parsedUrl.pathname.endsWith("/quote/bookTicker")) {
    rateLimitedQuoteCalls++;
    return new Response(JSON.stringify({ code: 0, data: {
      symbol: "NCCOGOLD2USD-USDT", time: Date.now(),
      bidPrice: "4000", askPrice: "4000.5", bidQty: "2", askQty: "3"
    } }), { status: 200 });
  }
  throw new Error("unexpected rate-limited mock URL: " + parsedUrl.href);
};
let rateLimitedScheduledPromise;
try {
  await worker.scheduled({}, {
    GOLD_RESEARCH_DB: rateLimitedDb, GOLD_PAPER_ENGINE_ENABLED: "false"
  }, { waitUntil(promise) { rateLimitedScheduledPromise = promise; } });
  await rateLimitedScheduledPromise;
} finally {
  globalThis.fetch = rateLimitOriginalFetch;
  resetBingxCooldownsForTests();
}
const failedCollectionRun = rateLimitedRunStatements.find(statement =>
  statement.sql?.startsWith("INSERT INTO collection_runs")
);
assert.ok(failedCollectionRun, "100410 must persist an error collection run");
assert.equal(failedCollectionRun.args[3], "error");
assert.equal(failedCollectionRun.args[4], 0, "failed partial cycle records zero candles");
assert.equal(failedCollectionRun.args[5], 0, "failed partial cycle records zero quotes");
assert.ok(String(failedCollectionRun.args[6]).startsWith("bingx_code_100410:instant:"));
assert.equal(rateLimitedKlineCalls, 4, "M1 succeeds, M5 100410 is retried at most twice");
assert.equal(rateLimitedQuoteCalls, 0, "collector must not fetch a quote after the K-line failure");
assert.equal(rateLimitedRunStatements.some(statement =>
  statement.sql?.includes("INSERT OR IGNORE INTO gold_quotes")), false,
  "no false quote row may be written for a failed collection cycle");
assert.equal(rateLimitedRunStatements.some(statement =>
  statement.sql?.includes("INSERT OR IGNORE INTO gold_candles")), false,
  "no partial candle rows may be committed for a failed collection cycle");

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

const historyPreflight = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=1000000&to=10000000", {
  method: "OPTIONS", headers: { Origin: "https://danil0555.github.io" }
}));
assert.equal(historyPreflight.status, 204, "history export permits Pages CORS preflight");
assert.ok(historyPreflight.headers.get("Access-Control-Allow-Headers").includes("Authorization"),
  "history export CORS allows the dedicated bearer token header");
const historyLocalPreflight = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=1000000&to=10000000", {
  method: "OPTIONS", headers: { Origin: "http://127.0.0.1:4173" }
}));
assert.equal(historyLocalPreflight.status, 403, "history export does not grant loopback CORS");
const historyExportToken = "test-history-export-token-0123456789";
const disabledHistoryExport = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=1000000&to=10000000", {
  headers: { Origin: "https://danil0555.github.io" }
}), {});
assert.equal(disabledHistoryExport.status, 503, "history export stays disabled without its dedicated token");
const invalidHistoryRange = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=5000&to=1000", {
  headers: { Origin: "https://danil0555.github.io", Authorization: "Bearer " + historyExportToken }
}), { GOLD_HISTORY_EXPORT_TOKEN: historyExportToken });
assert.equal(invalidHistoryRange.status, 400, "invalid history range is rejected before D1 access");
const unavailableHistory = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=1000000&to=10000000", {
  headers: { Origin: "https://danil0555.github.io", Authorization: "Bearer " + historyExportToken }
}), { GOLD_HISTORY_EXPORT_TOKEN: historyExportToken });
assert.equal(unavailableHistory.status, 503, "history export fails closed without the D1 binding");
const historyWriteAttempt = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=1000000&to=10000000", {
  method: "POST", headers: { Origin: "https://danil0555.github.io" }
}), {});
assert.equal(historyWriteAttempt.status, 404, "history export exposes no mutation method");

assert.equal(MAX_COLLECTION_RUN_MS, 50_000, "collector and history exporter share the same run-duration limit");
const historyParams = parseHistoryExportParams(new URL("https://collector.example/api/v1/history/export?from=100000000&to=110000000&limit=1"));
assert.equal(historyParams.symbol, "NCCOGOLD2USD-USDT");
assert.equal(historyParams.m1After, 98559999);
assert.equal(historyParams.m5After, 93279999);
assert.equal(historyParams.quotesAfterCollectedAt, 99879999);
assert.equal(historyParams.specsAfter, 99879999);
assert.equal(historyParams.runsAfter, 99999999);
assert.equal(historyParams.runFrom, 99880000);
assert.equal(historyParams.runQueryFrom, 99830000);
assert.equal(historyParams.m1From, 98560000);
assert.equal(historyParams.m5From, 93280000);
assert.equal(historyParams.m1From, historyParams.runFrom - 22 * 60_000, "export includes the complete 22-candle M1 warm-up");
assert.equal(historyParams.m5From, historyParams.runFrom - 22 * 300_000, "export includes the complete 22-candle M5 warm-up");
assert.equal(historyParams.limit, 1);
assert.throws(() => parseHistoryExportParams(new URL("https://collector.example/api/v1/history/export?from=1000&to=9999999999999")),
  /cannot exceed 90 days/);
assert.throws(() => parseHistoryExportParams(new URL("https://collector.example/api/v1/history/export?from=100000000&to=110000000&limit=1001")),
  /limit must be between/);
const recentHistoryTo = Date.now() - 60_000;
assert.throws(() => parseHistoryExportParams(new URL(
  "https://collector.example/api/v1/history/export?from=" + (recentHistoryTo - 10_000) + "&to=" + recentHistoryTo
)), /at least five minutes in the past/);

const historyRows = {
  m1: [
    { symbol: "NCCOGOLD2USD-USDT", interval: "1m", open_time: 840000, open: 1, high: 2, low: 1, close: 2, volume: 3, collected_at: 900000 },
    { symbol: "NCCOGOLD2USD-USDT", interval: "1m", open_time: 1140000, open: 1, high: 2, low: 1, close: 2, volume: 3, collected_at: 1200000 }
  ],
  m5: [
    { symbol: "NCCOGOLD2USD-USDT", interval: "5m", open_time: 600000, open: 1, high: 2, low: 1, close: 2, volume: 3, collected_at: 900000 },
    { symbol: "NCCOGOLD2USD-USDT", interval: "5m", open_time: 900000, open: 1, high: 2, low: 1, close: 2, volume: 3, collected_at: 1200000 }
  ],
  quotes: [
    { symbol: "NCCOGOLD2USD-USDT", observed_at: 899990, bid: 1, ask: 2, bid_qty: 3, ask_qty: 4, collected_at: 900000 },
    { symbol: "NCCOGOLD2USD-USDT", observed_at: 1199990, bid: 1, ask: 2, bid_qty: 3, ask_qty: 4, collected_at: 1200000 }
  ],
  specs: [
    { symbol: "NCCOGOLD2USD-USDT", collected_at: 900000, contract_size: 1, quantity_precision: 2, price_precision: 2, maker_fee_rate: 0.0002, taker_fee_rate: 0.0005, min_quantity: 0.01, min_notional_usdt: 2 },
    { symbol: "NCCOGOLD2USD-USDT", collected_at: 1200000, contract_size: 1, quantity_precision: 2, price_precision: 2, maker_fee_rate: 0.0002, taker_fee_rate: 0.0005, min_quantity: 0.01, min_notional_usdt: 2 }
  ],
  runs: [
    { run_id: "r1", started_at: 879990, completed_at: 900010, decision_at: 900020, status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 1, contract_specs_history_seen: 1, error: null },
    { run_id: "r2", started_at: 1199990, completed_at: 1200010, decision_at: 1200020, status: "success", candles_seen: 54, quotes_seen: 1, contract_specs_seen: 1, contract_specs_history_seen: 1, error: null }
  ]
};
const historySql = [];
let historyBatchCalls = 0;
let historyBatchStatements;
const fakeHistoryDb = {
  prepare(sql) {
    historySql.push(sql);
    return {
      bind(...args) { return { sql, args }; }
    };
  },
  async batch(statements) {
    historyBatchCalls++;
    historyBatchStatements = statements;
    assert.equal(statements.length, 11, "counts and data pages share one D1 batch snapshot");
    return statements.map(({ sql }) => {
      if (sql.includes("decision_at IS NULL")) return { results: [{ count: 0 }] };
      if (sql.includes("COUNT(*)")) return { results: [{ count: 2 }] };
      if (sql.includes("FROM gold_candles") && sql.includes("interval = '1m'")) return { results: historyRows.m1 };
      if (sql.includes("FROM gold_candles") && sql.includes("interval = '5m'")) return { results: historyRows.m5 };
      if (sql.startsWith("SELECT r.run_id")) return { results: historyRows.runs };
      if (sql.startsWith("SELECT q.symbol")) return { results: historyRows.quotes };
      if (sql.startsWith("SELECT s.symbol")) return { results: historyRows.specs };
      throw new Error("unexpected history SQL: " + sql);
    });
  }
};
const exportedHistory = await exportHistoricalDataset(fakeHistoryDb, historyParams);
assert.equal(exportedHistory.decisionTimeBasis, "collection_runs.decision_at");
assert.equal(historyBatchCalls, 1, "all export counts and rows come from one D1 batch snapshot");
assert.deepEqual(historyBatchStatements[0].args, [99950000, 110000000]);
assert.deepEqual(historyBatchStatements[1].args, ["NCCOGOLD2USD-USDT", 98560000, 110000000, 99880000, 110000000, 110000000]);
assert.deepEqual(historyBatchStatements[2].args, ["NCCOGOLD2USD-USDT", 93280000, 110000000, 99880000, 110000000, 110000000]);
assert.deepEqual(historyBatchStatements[3].args, ["NCCOGOLD2USD-USDT", 99880000, 110000000, 99830000, 110000000, 110000000, 100000000, 110000000]);
assert.deepEqual(historyBatchStatements[5].args, [99830000, 110000000, 110000000, 100000000, 110000000]);
assert.deepEqual(historyBatchStatements[6].args, ["NCCOGOLD2USD-USDT", 98560000, 110000000, 98559999, 99880000, 110000000, 110000000, 2]);
assert.deepEqual(historyBatchStatements[7].args, ["NCCOGOLD2USD-USDT", 93280000, 110000000, 93279999, 99880000, 110000000, 110000000, 2]);
assert.deepEqual(historyBatchStatements[8].args, ["NCCOGOLD2USD-USDT", 99880000, 110000000, 99830000, 110000000, 110000000, 100000000, 110000000, 99879999, 99879999, 0, 2]);
assert.deepEqual(historyBatchStatements[10].args, [99830000, 110000000, 110000000, 100000000, 110000000, 99999999, 99999999, "", 2]);
assert.deepEqual(exportedHistory.counts, {
  m1Candles: 2, m5Candles: 2, quotes: 2, contractSpecsHistory: 2, collectionRuns: 2
});
assert.deepEqual(exportedHistory.sourceCounts, {
  gold_candles: 4, gold_quotes: 2, contract_specs_history: 2, collection_runs: 2
});
assert.deepEqual(exportedHistory.returnedCounts, {
  m1Candles: 1, m5Candles: 1, quotes: 1, contractSpecsHistory: 1, collectionRuns: 1
});
assert.ok(Object.values(exportedHistory.hasMore).every(Boolean), "each table exposes its own pagination state");
assert.equal(exportedHistory.nextCursor.m1After, 840000);
assert.equal(exportedHistory.nextCursor.quotesAfterCollectedAt, 900000);
assert.equal(exportedHistory.nextCursor.quotesAfterObservedAt, 899990);
assert.equal(exportedHistory.nextCursor.runsAfter, 900020);
assert.equal(exportedHistory.nextCursor.runsAfterId, "r1");
assert.equal(exportedHistory.range.sourceLookbackFrom, 99880000);
assert.equal(exportedHistory.range.sourceRunLookbackFrom, 99830000);
assert.equal(exportedHistory.range.m1WarmupFrom, 98560000);
assert.equal(exportedHistory.range.m5WarmupFrom, 93280000);
assert.ok(historySql.filter(sql => sql.includes("FROM gold_quotes") || sql.includes("FROM contract_specs_history"))
  .every(sql => sql.includes("EXISTS (SELECT 1 FROM collection_runs") && sql.includes("r.decision_at >= ?")),
  "quotes and contract metadata are tied to recorded engine decision events");
assert.ok(historySql.some(sql => sql.startsWith("SELECT COUNT(*) AS count FROM collection_runs r") && sql.includes("r.decision_at >= ?")),
  "collection run count is bounded by engine decision time");
assert.ok(historySql.some(sql => sql.startsWith("SELECT r.run_id") && sql.includes("r.decision_at >= ?")),
  "collection run pages are bounded by engine decision time");
assert.ok(historySql.every(sql => /^SELECT\s/i.test(sql.trim())), "history export performs SELECT-only D1 queries");
assert.ok(historySql.filter(sql => sql.includes("FROM gold_candles")).every(sql => sql.includes("collected_at < ?")),
  "history export excludes candles persisted after the frozen range end");
assert.ok(historySql.filter(sql => sql.includes("interval = '1m'")).every(sql =>
  sql.includes("open_time + 60000 >= ?") && sql.includes("open_time + 60000 <= ?")),
  "history export includes M1 warmup candles closing at the source start and excludes unclosed bars");
assert.ok(historySql.filter(sql => sql.includes("interval = '5m'")).every(sql =>
  sql.includes("open_time + 300000 >= ?") && sql.includes("open_time + 300000 <= ?")),
  "history export includes M5 warmup candles closing at the source start and excludes unclosed bars");
assert.ok(historySql.filter(sql => sql.includes("FROM collection_runs r") && sql.includes("r.decision_at >= ?"))
  .every(sql => sql.includes("r.completed_at < ?")),
  "decision-windowed history queries exclude unfinished collection runs");
assert.ok(historySql.some(sql => sql.startsWith("SELECT COUNT(*) AS count FROM collection_runs WHERE") &&
  sql.includes("decision_at IS NULL") && sql.includes("completed_at < ?")),
  "history export fails closed when a completed run has no recorded decision timestamp");
assert.ok(historySql.every(sql => !/paper_(accounts|forecasts|trades|events)/i.test(sql)), "history export never exposes paper ledger tables");

const unauthorizedHistory = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=900000&to=10000000&limit=1", {
  headers: { Origin: "https://danil0555.github.io", Authorization: "Bearer wrong-token" }
}), { GOLD_RESEARCH_DB: fakeHistoryDb, GOLD_HISTORY_EXPORT_TOKEN: "a".repeat(32) });
assert.equal(unauthorizedHistory.status, 401, "history export rejects an invalid bearer token");
const routedHistory = await worker.fetch(new Request("https://collector.example/api/v1/history/export?from=900000&to=10000000&limit=1", {
  headers: { Origin: "https://danil0555.github.io", Authorization: "Bearer " + "a".repeat(32) }
}), { GOLD_RESEARCH_DB: fakeHistoryDb, GOLD_HISTORY_EXPORT_TOKEN: "a".repeat(32) });
const unauthenticatedHistory = await worker.fetch(new Request(
  "https://collector.example/api/v1/history/export?from=900000&to=10000000&limit=1",
  { headers: { Origin: "https://danil0555.github.io" } }
), { GOLD_RESEARCH_DB: fakeHistoryDb, GOLD_HISTORY_EXPORT_TOKEN: "a".repeat(32) });
assert.equal(unauthenticatedHistory.status, 401, "history export requires the dedicated bearer token");
const unconfiguredHistory = await worker.fetch(new Request(
  "https://collector.example/api/v1/history/export?from=900000&to=10000000&limit=1",
  { headers: { Origin: "https://danil0555.github.io", Authorization: "Bearer " + "a".repeat(32) } }
), { GOLD_RESEARCH_DB: fakeHistoryDb });
assert.equal(unconfiguredHistory.status, 503, "history export stays disabled without its secret");
assert.equal(routedHistory.status, 200);
assert.equal(routedHistory.headers.get("Access-Control-Allow-Origin"), "https://danil0555.github.io");
assert.equal((await routedHistory.json()).service, "gold-scalper-history-export");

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
  error => error.code === 100410 && error.retryAt === fakeNow + 179_000 &&
    error.message.includes("blocked:retry_at=" + (fakeNow + 179_000)) &&
    error.message.includes("/openApi/swap/v2/quote/bookTicker")
);
assert.equal(rateLimitCalls, 1, "100410 must not be retried inside the same invocation");
await assert.rejects(
  () => fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/bookTicker?symbol=OTHER", {
    fetchImpl: rateLimitedFetch, now: () => fakeNow + 60_000, sleep: async () => {}, random: () => 0
  }),
  error => error.code === 100410 && error.retryAt === fakeNow + 179_000
);
assert.equal(rateLimitCalls, 1, "endpoint cooldown must suppress subsequent scheduled requests within the isolate");
resetBingxCooldownsForTests();

resetBingxCooldownsForTests();

let instantCalls = 0;
const instantDelays = [];
const instantFetch = async () => {
  instantCalls++;
  return new Response(JSON.stringify({
    code: 100410, msg: "Too many requests, please retry later"
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};
await assert.rejects(
  () => fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/klines?symbol=NCCOGOLD2USD-USDT", {
    fetchImpl: instantFetch, now: () => fakeNow, sleep: async ms => instantDelays.push(ms), random: () => 0
  }),
  error => error.code === 100410 && error.retryAt === fakeNow + 1_000 &&
    error.message.startsWith("bingx_code_100410:instant:")
);
assert.equal(instantCalls, 3, "instant 100410 receives at most two retries");
assert.deepEqual(instantDelays, [125, 250], "instant 100410 uses bounded exponential backoff with injected 0.5x jitter");
await assert.rejects(
  () => fetchBingx("https://open-api.bingx.com/openApi/swap/v2/quote/klines?symbol=NCCOGOLD2USD-USDT", {
    fetchImpl: instantFetch, now: () => fakeNow + 500, sleep: async () => {}, random: () => 0
  }),
  error => error.code === 100410 && error.retryAt === fakeNow + 1_000
);
assert.equal(instantCalls, 3, "instant throttle cooldown suppresses immediate same-isolate retries");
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
