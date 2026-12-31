#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SYMBOL = "NCCOGOLD2USD-USDT";
const TABLES = Object.freeze([
  { key: "m1Candles", cursor: "m1After", after: row => Number(row.open_time), keyOf: row => `${row.symbol}|1m|${row.open_time}` },
  { key: "m5Candles", cursor: "m5After", after: row => Number(row.open_time), keyOf: row => `${row.symbol}|5m|${row.open_time}` },
  { key: "quotes", cursor: "quotesAfterCollectedAt", after: row => ({ quotesAfterCollectedAt: Number(row.collected_at), quotesAfterObservedAt: Number(row.observed_at) }), keyOf: row => `${row.symbol}|${row.collected_at}|${row.observed_at}` },
  { key: "contractSpecsHistory", cursor: "specsAfter", after: row => Number(row.collected_at), keyOf: row => `${row.symbol}|${row.collected_at}` },
  { key: "collectionRuns", cursor: "runsAfter", after: row => ({ runsAfter: Number(row.decision_at), runsAfterId: String(row.run_id) }), keyOf: row => String(row.run_id) }
]);
const SOURCE_KEYS = Object.freeze({
  m1Candles: "gold_candles",
  m5Candles: null,
  quotes: "gold_quotes",
  contractSpecsHistory: "contract_specs_history",
  collectionRuns: "collection_runs"
});

function assertInteger(value, name, minimum = 1) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new TypeError(name + " must be a safe integer >= " + minimum);
  }
}
function validatePage(payload, expected) {
  if (!payload || payload.symbol !== SYMBOL ||
      payload.decisionTimeBasis !== "collection_runs.decision_at" ||
      !payload.range || payload.range.from !== expected.from ||
      payload.range.to !== expected.to || payload.range.toExclusive !== true ||
      !payload.counts || !payload.sourceCounts || !payload.returnedCounts ||
      !payload.hasMore || !payload.items || !payload.nextCursor) {
    throw new TypeError("history export response has an invalid manifest");
  }
  for (const key of ["gold_candles", "gold_quotes", "contract_specs_history", "collection_runs"]) {
    assertInteger(payload.sourceCounts[key], "sourceCounts." + key, 0);
  }
  for (const table of TABLES) {
    const rows = payload.items[table.key];
    if (!Array.isArray(rows) || payload.returnedCounts[table.key] !== rows.length ||
        typeof payload.hasMore[table.key] !== "boolean" ||
        !Number.isSafeInteger(payload.counts[table.key]) || payload.counts[table.key] < 0) {
      throw new TypeError("history export page is malformed for " + table.key);
    }
    if (rows.length > expected.limit) throw new TypeError("history export page exceeds requested limit");
  }
  if (payload.sourceCounts.gold_candles !==
      payload.counts.m1Candles + payload.counts.m5Candles ||
      payload.sourceCounts.gold_quotes !== payload.counts.quotes ||
      payload.sourceCounts.contract_specs_history !== payload.counts.contractSpecsHistory ||
      payload.sourceCounts.collection_runs !== payload.counts.collectionRuns) {
    throw new TypeError("history export source count manifest is inconsistent");
  }
}
function sameCounts(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function setCursor(params, table, row, to) {
  if (table.key === "quotes") {
    const value = row
      ? table.after(row)
      : { quotesAfterCollectedAt: to - 1, quotesAfterObservedAt: Number.MAX_SAFE_INTEGER };
    params.set("quotesAfterCollectedAt", String(value.quotesAfterCollectedAt));
    params.set("quotesAfterObservedAt", String(value.quotesAfterObservedAt));
    return;
  }
  if (table.key === "collectionRuns") {
    const value = row
      ? table.after(row)
      : { runsAfter: to - 1, runsAfterId: "\uffff" };
    params.set("runsAfter", String(value.runsAfter));
    params.set("runsAfterId", String(value.runsAfterId));
    return;
  }
  const value = row ? table.after(row) : to - 1;
  params.set(table.cursor, String(value));
}
function validateCursorProgress(previous, next, table) {
  if (table.key === "quotes") {
    const a = Number(previous.quotesAfterCollectedAt ?? 0);
    const b = Number(next.quotesAfterCollectedAt);
    const ao = Number(previous.quotesAfterObservedAt ?? 0);
    const bo = Number(next.quotesAfterObservedAt);
    if (!(b > a || (b === a && bo > ao))) throw new TypeError("quote pagination cursor did not advance");
  } else if (table.key === "collectionRuns") {
    const a = Number(previous.runsAfter ?? 0), b = Number(next.runsAfter);
    const ai = String(previous.runsAfterId ?? ""), bi = String(next.runsAfterId);
    if (!(b > a || (b === a && bi > ai))) throw new TypeError("collection-run pagination cursor did not advance");
  } else if (!(Number(next[table.cursor]) > Number(previous[table.cursor] ?? 0))) {
    throw new TypeError(table.key + " pagination cursor did not advance");
  }
}

export async function downloadHistoricalExport({
  baseUrl, from, to, token, limit = 500, fetchImpl = globalThis.fetch,
  maxPages = 10_000
}) {
  assertInteger(from, "from");
  assertInteger(to, "to");
  if (to <= from || to - from > 90 * 24 * 60 * 60 * 1000) {
    throw new TypeError("requested export range must be positive and no longer than 90 days");
  }
  assertInteger(limit, "limit");
  assertInteger(maxPages, "maxPages");
  if (limit > 1000) throw new TypeError("limit cannot exceed 1000");
  if (typeof token !== "string" || token.length < 24) throw new TypeError("a history export token of at least 24 characters is required");
  if (typeof fetchImpl !== "function") throw new TypeError("fetch implementation is required");
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" || base.username || base.password) {
    throw new TypeError("baseUrl must be an HTTPS URL without embedded credentials");
  }

  const cursorParams = new URLSearchParams();
  const collected = Object.fromEntries(TABLES.map(table => [table.key, []]));
  const seen = Object.fromEntries(TABLES.map(table => [table.key, new Set()]));
  let manifest = null;
  let pageCount = 0;
  let more = true;

  while (more) {
    if (++pageCount > maxPages) throw new Error("history export exceeded the maximum page count");
    const url = new URL("/api/v1/history/export", base);
    url.searchParams.set("from", String(from));
    url.searchParams.set("to", String(to));
    url.searchParams.set("limit", String(limit));
    for (const [key, value] of cursorParams) url.searchParams.set(key, value);

    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "error",
      headers: { Accept: "application/json", Authorization: "Bearer " + token }
    });
    if (!response || !response.ok) {
      throw new Error("history export request failed with HTTP " + (response?.status ?? "unknown"));
    }
    const payload = await response.json();
    validatePage(payload, { from, to, limit });
    const stable = {
      symbol: payload.symbol,
      decisionTimeBasis: payload.decisionTimeBasis,
      range: payload.range,
      counts: payload.counts,
      sourceCounts: payload.sourceCounts
    };
    if (manifest && !sameCounts(manifest, stable)) {
      throw new Error("history export manifest changed between pages; discard this partial export and retry");
    }
    manifest ??= stable;

    more = false;
    for (const table of TABLES) {
      const rows = payload.items[table.key];
      for (const row of rows) {
        const key = table.keyOf(row);
        if (seen[table.key].has(key)) throw new Error("duplicate " + table.key + " row across export pages: " + key);
        seen[table.key].add(key);
        collected[table.key].push(row);
      }
      const next = payload.nextCursor;
      if (payload.hasMore[table.key]) {
        const cursorKeys = table.key === "quotes"
          ? ["quotesAfterCollectedAt", "quotesAfterObservedAt"]
          : table.key === "collectionRuns"
            ? ["runsAfter", "runsAfterId"]
            : [table.cursor];
        if (!cursorKeys.every(key => Object.hasOwn(next, key))) {
          throw new TypeError("missing next cursor for " + table.key);
        }
        validateCursorProgress(Object.fromEntries(cursorKeys.map(key => [key, cursorParams.get(key)])), next, table);
        for (const key of cursorKeys) cursorParams.set(key, String(next[key]));
        more = true;
      } else {
        // Keep completed tables beyond the exclusive end on subsequent pages.
        setCursor(cursorParams, table, rows.at(-1) ?? null, to);
      }
    }
  }

  for (const table of TABLES) {
    if (collected[table.key].length !== manifest.counts[table.key]) {
      throw new Error(table.key + " export row count does not match the stable source manifest");
    }
  }
  if (manifest.sourceCounts.gold_candles !== collected.m1Candles.length + collected.m5Candles.length ||
      manifest.sourceCounts.gold_quotes !== collected.quotes.length ||
      manifest.sourceCounts.contract_specs_history !== collected.contractSpecsHistory.length ||
      manifest.sourceCounts.collection_runs !== collected.collectionRuns.length) {
    throw new Error("downloaded rows do not reconcile to the sourceCounts manifest");
  }
  return {
    symbol: SYMBOL,
    decisionTimeBasis: manifest.decisionTimeBasis,
    range: manifest.range,
    sourceCounts: manifest.sourceCounts,
    m1Candles: collected.m1Candles,
    m5Candles: collected.m5Candles,
    quotes: collected.quotes,
    contractSpecsHistory: collected.contractSpecsHistory,
    collectionRuns: collected.collectionRuns,
    download: { pages: pageCount, limit, complete: true }
  };
}

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!["--base-url", "--from", "--to", "--limit", "--output"].includes(key) || !argv[i + 1]) {
      throw new TypeError("usage: node download-history-export.mjs --base-url https://worker.example --from <epoch-ms> --to <epoch-ms> --output <file> [--limit 500]");
    }
    values[key.slice(2)] = argv[++i];
  }
  for (const key of ["base-url", "from", "to", "output"]) {
    if (!values[key]) throw new TypeError("missing required argument --" + key);
  }
  return {
    baseUrl: values["base-url"],
    from: Number(values.from),
    to: Number(values.to),
    limit: values.limit == null ? 500 : Number(values.limit),
    output: resolve(values.output)
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const token = process.env.GOLD_HISTORY_EXPORT_TOKEN;
  const dataset = await downloadHistoricalExport({ ...args, token });
  writeFileSync(args.output, JSON.stringify(dataset, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({
    output: args.output,
    pages: dataset.download.pages,
    sourceCounts: dataset.sourceCounts,
    decisionTimeBasis: dataset.decisionTimeBasis
  }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error?.message || String(error));
    process.exitCode = 1;
  });
}
