import assert from "node:assert/strict";
import { downloadHistoricalExport } from "./download-history-export.mjs";

const from = 1_800_000_000_000;
const to = from + 1_500_000;
const token = "test-history-export-token-at-least-24";
const m1 = [1, 2, 3].map(n => ({
  symbol: "NCCOGOLD2USD-USDT", interval: "1m", open_time: from + n * 60_000,
  open: 100 + n, high: 102 + n, low: 99 + n, close: 101 + n,
  volume: 10, collected_at: from + n * 60_000 + 60_000
}));
const m5 = [1, 2, 3].map(n => ({
  ...m1[n - 1], interval: "5m", open_time: from + n * 300_000,
  collected_at: from + n * 300_000 + 300_000
}));
const quotes = [1, 2, 3].map(n => ({
  symbol: "NCCOGOLD2USD-USDT", observed_at: from + n * 60_000,
  bid: 100 + n, ask: 101 + n, bid_qty: 1, ask_qty: 1,
  collected_at: from + n * 60_000 + 100
}));
const specs = [1, 2, 3].map(n => ({
  symbol: "NCCOGOLD2USD-USDT", collected_at: from + n * 60_000 + 200,
  contract_size: 1, quantity_precision: 3, price_precision: 2,
  maker_fee_rate: 0.0002, taker_fee_rate: 0.0005,
  min_quantity: 0.001, min_notional_usdt: 1
}));
const runs = [1, 2, 3].map(n => ({
  run_id: "run-" + n, started_at: from + n * 60_000,
  completed_at: from + n * 60_000 + 300,
  decision_at: from + n * 60_000 + 400,
  status: "success", candles_seen: 56, quotes_seen: 1,
  contract_specs_seen: 1, contract_specs_history_seen: 1, error: null
}));
const sourceCounts = {
  gold_candles: 6, gold_quotes: 3,
  contract_specs_history: 3, collection_runs: 3
};
const counts = {
  m1Candles: 3, m5Candles: 3, quotes: 3,
  contractSpecsHistory: 3, collectionRuns: 3
};
const range = {
  from, to, toExclusive: true, sourceLookbackFrom: from - 120_000,
  sourceRunLookbackFrom: from - 170_000,
  m1WarmupFrom: from - 180_000, m5WarmupFrom: from - 420_000
};
function page(sliceStart, sliceEnd, hasMore) {
  const part = values => values.slice(sliceStart, sliceEnd);
  const items = {
    m1Candles: part(m1), m5Candles: part(m5), quotes: part(quotes),
    contractSpecsHistory: part(specs), collectionRuns: part(runs)
  };
  return {
    symbol: "NCCOGOLD2USD-USDT",
    decisionTimeBasis: "collection_runs.decision_at",
    range, limit: 2, counts, sourceCounts,
    returnedCounts: Object.fromEntries(Object.entries(items).map(([key, rows]) => [key, rows.length])),
    hasMore: Object.fromEntries(Object.keys(items).map(key => [key, hasMore])),
    nextCursor: hasMore ? {
      m1After: m1[1].open_time,
      m5After: m5[1].open_time,
      quotesAfterCollectedAt: quotes[1].collected_at,
      quotesAfterObservedAt: quotes[1].observed_at,
      specsAfter: specs[1].collected_at,
      runsAfter: runs[1].decision_at,
      runsAfterId: runs[1].run_id
    } : {},
    items
  };
}
const requests = [];
const result = await downloadHistoricalExport({
  baseUrl: "https://worker.example",
  from, to, token, limit: 2,
  fetchImpl: async (url, init) => {
    requests.push({ url: new URL(url), init });
    assert.equal(init.redirect, "error", "export bearer token must not follow redirects");
    assert.equal(init.headers.Authorization, "Bearer " + token);
    assert.equal(init.headers.Accept, "application/json");
    return {
      ok: true, status: 200,
      json: async () => requests.length === 1 ? page(0, 2, true) : page(2, 3, false)
    };
  }
});
assert.equal(requests.length, 2);
assert.equal(requests[1].url.searchParams.get("m1After"), String(m1[1].open_time));
assert.equal(requests[1].url.searchParams.get("m5After"), String(m5[1].open_time));
assert.equal(requests[1].url.searchParams.get("quotesAfterCollectedAt"), String(quotes[1].collected_at));
assert.equal(requests[1].url.searchParams.get("quotesAfterObservedAt"), String(quotes[1].observed_at));
assert.equal(requests[1].url.searchParams.get("specsAfter"), String(specs[1].collected_at));
assert.equal(requests[1].url.searchParams.get("runsAfter"), String(runs[1].decision_at));
assert.equal(requests[1].url.searchParams.get("runsAfterId"), runs[1].run_id);
assert.equal(result.download.complete, true);
assert.equal(result.download.pages, 2);
assert.deepEqual(result.sourceCounts, sourceCounts);
assert.deepEqual(result.m1Candles, m1);
assert.deepEqual(result.m5Candles, m5);
assert.deepEqual(result.quotes, quotes);
assert.deepEqual(result.contractSpecsHistory, specs);
assert.deepEqual(result.collectionRuns, runs);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token, limit: 2,
  fetchImpl: async () => ({ ok: false, status: 503 })
}), /HTTP 503/);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token, maxPages: 0,
  fetchImpl: async () => { throw new Error("must reject invalid page bound before network access"); }
}), /maxPages must be a safe integer/);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token,
  fetchImpl: async (_url, init) => {
    assert.equal(init.redirect, "error");
    throw new TypeError("redirect rejected");
  }
}), /redirect rejected/);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "http://worker.example", from, to, token,
  fetchImpl: async () => { throw new Error("must not fetch"); }
}), /HTTPS URL/);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token, limit: 2,
  fetchImpl: async () => ({ ok: false, status: 503 })
}), /HTTP 503/);

await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "http://worker.example", from, to, token,
  fetchImpl: async () => { throw new Error("must not fetch"); }
}), /HTTPS URL/);

let duplicatePage = 0;
await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token, limit: 2,
  fetchImpl: async () => ({
    ok: true, status: 200,
    json: async () => {
      duplicatePage += 1;
      return duplicatePage === 1 ? page(0, 2, true) : page(1, 3, false);
    }
  })
}), /duplicate m1Candles row across export pages/);

let driftingPage = 0;
await assert.rejects(() => downloadHistoricalExport({
  baseUrl: "https://worker.example", from, to, token, limit: 2,
  fetchImpl: async () => ({
    ok: true, status: 200,
    json: async () => {
      driftingPage += 1;
      const payload = driftingPage === 1 ? page(0, 2, true) : page(2, 3, false);
      if (driftingPage === 2) {
        payload.range = { ...payload.range, sourceLookbackFrom: payload.range.sourceLookbackFrom - 1 };
      }
      return payload;
    }
  })
}), /manifest changed between pages/);

console.log("GOLD history export downloader tests passed: bearer auth, multi-page cursors, manifest reconciliation and fail-closed request handling.");
