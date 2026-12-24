#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SYMBOL = "NCCOGOLD2USD-USDT";
const API_URL = "https://open-api.bingx.com/openApi/swap/v1/market/historicalTrades";

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--fetch") {
      if (out.fetch) throw new TypeError("duplicate --fetch");
      out.fetch = true;
      continue;
    }
    if (key === "--help") {
      if (argv.length !== 1) throw new TypeError("--help cannot be combined with other arguments");
      return { help: true };
    }
    if (!["--limit", "--output", "--from-id"].includes(key)) throw new TypeError("unknown argument: " + key);
    if (Object.hasOwn(out, key)) throw new TypeError("duplicate argument: " + key);
    out[key] = argv[++i];
    if (!out[key] || out[key].startsWith("--")) throw new TypeError("missing value for " + key);
  }
  if (out.help) return { help: true };
  const limit = Number(out["--limit"] ?? "20");
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new TypeError("--limit must be an integer from 1 to 20");
  const fromId = out["--from-id"] ?? null;
  if (fromId !== null && (!/^\d+$/.test(fromId) || !/[1-9]/.test(fromId))) {
    throw new TypeError("--from-id must be a positive decimal integer string");
  }
  const output = out["--output"] ?? "gold-historical-trades-probe.json";
  if (output.includes("/") || output.includes("\\") || output === "." || output === "..") {
    throw new TypeError("--output must be a plain file name");
  }
  return { limit, output, fromId, fetch: out.fetch === true };
}

function positiveDecimal(value, field) {
  if (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value)) {
    throw new TypeError("trade " + field + " must be a decimal string");
  }
  // Keep exchange decimals as strings: Number() can round, overflow, or underflow.
  if (!/[1-9]/.test(value)) throw new TypeError("trade " + field + " must be positive");
  return value;
}

export function validateTrades(rows) {
  if (!Array.isArray(rows)) throw new TypeError("response data must be an array");
  if (rows.length === 0) throw new TypeError("empty historical-trades response: coverage is UNKNOWN");
  const seen = new Set();
  const normalized = rows.map((row, i) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new TypeError("trade row " + i + " must be an object");
    if (typeof row.id !== "string") throw new TypeError("trade id must be a decimal integer string");
    const id = row.id;
    if (id.length === 0 || [...id].some(ch => ch < "0" || ch > "9")) throw new TypeError("trade id must be a decimal integer string");
    if (seen.has(id)) throw new TypeError("duplicate trade id: " + id);
    seen.add(id);
    const time = Number(row.time);
    if (!Number.isSafeInteger(time) || time <= 0 || time < 1_000_000_000_000) {
      throw new TypeError("trade time must be a Unix millisecond timestamp");
    }
    if (typeof row.isBuyerMaker !== "boolean") throw new TypeError("isBuyerMaker must be boolean");
    return {
      id,
      price: positiveDecimal(row.price, "price"),
      qty: positiveDecimal(row.qty, "qty"),
      quoteQty: positiveDecimal(row.quoteQty, "quoteQty"),
      time,
      isBuyerMaker: row.isBuyerMaker
    };
  });
  const ids = normalized.map(x => BigInt(x.id));
  const times = normalized.map(x => x.time);
  const idMin = ids.reduce((a, b) => a < b ? a : b);
  const idMax = ids.reduce((a, b) => a > b ? a : b);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const direction = values => values.every((v, i) => i === 0 || v >= values[i - 1])
    ? "nondecreasing"
    : values.every((v, i) => i === 0 || v <= values[i - 1]) ? "nonincreasing" : "mixed";
  return {
    trades: normalized,
    observed: {
      count: normalized.length,
      firstId: normalized[0].id,
      lastId: normalized.at(-1).id,
      minId: idMin.toString(),
      maxId: idMax.toString(),
      idSpan: (idMax - idMin + 1n).toString(),
      idRangeContiguous: idMax - idMin + 1n === BigInt(normalized.length),
      idOrder: direction(ids),
      firstTime: times[0],
      lastTime: times.at(-1),
      minTime,
      maxTime,
      timeSpanMs: maxTime - minTime,
      timeOrder: direction(times),
      duplicateIds: 0
    }
  };
}

export async function fetchProbe({ limit = 20, fromId = null, now = () => Date.now(), fetchImpl = fetch } = {}) {
  const timestamp = now();
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) throw new TypeError("invalid current timestamp");
  if (fromId !== null && (typeof fromId !== "string" || !/^\d+$/.test(fromId) || !/[1-9]/.test(fromId))) {
    throw new TypeError("fromId must be a positive decimal integer string");
  }
  const url = new URL(API_URL);
  url.searchParams.set("symbol", SYMBOL);
  url.searchParams.set("timestamp", String(timestamp));
  url.searchParams.set("limit", String(limit));\n  if (fromId !== null) url.searchParams.set("fromId", fromId);
  const response = await fetchImpl(url, { method: "GET", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("BingX HTTP " + response.status);
  const payload = await response.json();
  if (!payload || payload.code !== 0) {
    throw new Error("BingX API error " + String(payload?.code) + ": " + String(payload?.msg ?? "invalid response"));
  }
  const checked = validateTrades(payload.data);
  return {
    schema: "gold-scalper-historical-trades-probe-v1",
    capturedAt: new Date(timestamp).toISOString(),
    symbol: SYMBOL,
    endpoint: API_URL,
    requestedLimit: limit,
    returnedMoreThanRequested: checked.observed.count > limit,
    ...checked,
    interpretation: "ONE_PUBLIC_SNAPSHOT_ONLY; NOT_COMPLETE_HISTORY; NOT_EXECUTABLE_FILLS; NO_SLIPPAGE_CALIBRATION"
  };
}

async function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 2; return; }
  if (args.help) {
    console.log("Plan-only by default. Use --fetch for one public read-only request. --limit 1..20; --output plain-file-name.");
    return;
  }
  console.log(JSON.stringify({ mode: args.fetch ? "FETCH" : "PLAN_ONLY", symbol: SYMBOL, limit: args.limit, fromId: args.fromId, output: args.output }));
  if (!args.fetch) return;
  const result = await fetchProbe({ limit: args.limit, fromId: args.fromId });
  await writeFile(args.output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify(result.observed));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
