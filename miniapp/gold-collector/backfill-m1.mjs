#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SYMBOL = "NCCOGOLD2USD-USDT";
const INTERVAL = "1m";
const STEP_MS = 60_000;
const MAX_RANGE_MS = 7 * 24 * 60 * 60_000;
const PAGE_BARS = 300;
const MIN_REQUEST_GAP_MS = 1_500;
const API_URL = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";

function positiveInteger(value, name) {
  if (!/^\d+$/.test(String(value ?? ""))) throw new TypeError(name + " must be a positive integer");
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) throw new TypeError(name + " must be a positive safe integer");
  return number;
}

export function parseArgs(argv) {
  const values = {};
  const valueFlags = new Set(["--from", "--to", "--output"]);
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) throw new TypeError("unexpected argument: " + key);
    if (key === "--fetch") { if (values.fetch) throw new TypeError("duplicate argument: " + key); values.fetch = true; continue; }
    if (key === "--help") {
      if (argv.length !== 1) throw new TypeError("--help cannot be combined with other arguments");
      values.help = true;
      continue;
    }
    if (!valueFlags.has(key)) throw new TypeError("unknown argument: " + key);
    if (Object.hasOwn(values, key)) throw new TypeError("duplicate argument: " + key);
    values[key] = argv[++i];
    if (!values[key] || values[key].startsWith("--")) throw new TypeError("missing value for " + key);
  }
  if (values.help) return { help: true };
  const from = positiveInteger(values["--from"], "--from");
  const to = positiveInteger(values["--to"], "--to");
  const output = values["--output"];
  if (!output) throw new TypeError("--output is required");
  if (from % STEP_MS || to % STEP_MS || to <= from) throw new TypeError("from/to must be increasing UTC minute boundaries");
  if (to - from > MAX_RANGE_MS) throw new TypeError("range cannot exceed seven days");
  if (to > Math.floor(Date.now() / STEP_MS) * STEP_MS - STEP_MS) {
    throw new TypeError("to must end at least one fully closed minute before current time");
  }
  return { from, to, output, fetch: values.fetch === true };
}

export function validateCandle(row, now = Date.now()) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new TypeError("candle row must be an object");
  const numericField = (value, name) => {
    if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) {
      throw new TypeError("candle " + name + " is missing");
    }
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError("candle " + name + " is not finite");
    return number;
  };
  const time = numericField(row.time ?? row.t, "time");
  const open = numericField(row.open ?? row.o, "open");
  const high = numericField(row.high ?? row.h, "high");
  const low = numericField(row.low ?? row.l, "low");
  const close = numericField(row.close ?? row.c, "close");
  const volume = numericField(row.volume ?? row.v, "volume");
  if (![time, open, high, low, close, volume].every(Number.isFinite)) throw new TypeError("candle contains non-finite fields");
  if (!Number.isSafeInteger(time) || time <= 0 || time % STEP_MS !== 0 || time + STEP_MS > now) {
    throw new TypeError("candle timestamp is invalid, unaligned, or not closed");
  }
  if (open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 ||
      high < Math.max(open, low, close) || low > Math.min(open, high, close)) {
    throw new TypeError("candle OHLCV envelope is invalid");
  }
  return { symbol: SYMBOL, interval: INTERVAL, open_time: time, open, high, low, close, volume };
}

export function reconcileCandles(rawRows, from, to, now = Date.now()) {
  if (!Array.isArray(rawRows)) throw new TypeError("BingX kline response must be an array");
  const byTime = new Map();
  for (const raw of rawRows) {
    const candle = validateCandle(raw, now);
    if (candle.open_time < from || candle.open_time >= to) continue;
    if (byTime.has(candle.open_time)) throw new TypeError("duplicate candle timestamp: " + candle.open_time);
    byTime.set(candle.open_time, candle);
  }
  const candles = [...byTime.values()].sort((a, b) => a.open_time - b.open_time);
  const missing = [];
  for (let time = from; time < to; time += STEP_MS) {
    if (!byTime.has(time)) missing.push(time);
  }
  return { candles, missing };
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

export async function fetchRange({ from, to, fetchImpl = fetch, sleepImpl = sleep, now = Date.now }) {
  const all = [];
  const requests = [];
  let previousRequestAt = 0;
  for (let start = from; start < to; start += PAGE_BARS * STEP_MS) {
    if (previousRequestAt) await sleepImpl(Math.max(0, MIN_REQUEST_GAP_MS - (now() - previousRequestAt)));
    const end = Math.min(to, start + PAGE_BARS * STEP_MS);
    const url = new URL(API_URL);
    url.searchParams.set("symbol", SYMBOL);
    url.searchParams.set("interval", INTERVAL);
    url.searchParams.set("startTime", String(start));
    url.searchParams.set("endTime", String(end - 1));
    url.searchParams.set("limit", String(Math.ceil((end - start) / STEP_MS)));
    previousRequestAt = now();
    const response = await fetchImpl(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    let body;
    try { body = await response.json(); } catch { throw new Error("BingX returned invalid JSON; stopped without retry"); }
    if (!response.ok || Number(body?.code) !== 0 || !Array.isArray(body?.data)) {
      throw new Error("BingX request failed (HTTP " + response.status + ", code " + String(body?.code) + "); stopped without retry");
    }
    requests.push({ from: start, to: end, returned: body.data.length });
    all.push(...body.data);
  }
  return { rawRows: all, requests };
}

export async function buildBackfill({ from, to, fetchImpl, sleepImpl, now = Date.now }) {
  const { rawRows, requests } = await fetchRange({ from, to, fetchImpl, sleepImpl, now });
  const checkedAt = now();
  const result = reconcileCandles(rawRows, from, to, checkedAt);
  return {
    schema: "gold-scalper-m1-backfill-candidate-v1",
    symbol: SYMBOL,
    interval: INTERVAL,
    range: { from, to, toExclusive: true },
    generatedAt: checkedAt,
    source: { exchange: "BingX", endpoint: API_URL, requestCount: requests.length, requests },
    counts: { expected: (to - from) / STEP_MS, returned: result.candles.length, missing: result.missing.length },
    missingOpenTimes: result.missing,
    candles: result.candles,
    limitations: [
      "Candidate only: this tool never writes to D1 or any database.",
      "BingX response rows are exchange history, not proof of original collector capture time.",
      "No quote, mark-price, contract-metadata, or collection-run provenance is created.",
      "Missing timestamps remain missing; they are not interpolated or synthesized."
    ]
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Usage: node miniapp/gold-collector/backfill-m1.mjs --from EPOCH_MS --to EPOCH_MS --output FILE [--fetch]\nDefault is plan-only. --fetch explicitly performs bounded public BingX GET requests.\n");
    return;
  }
  if (!args.fetch) {
    process.stdout.write(JSON.stringify({
      mode: "plan-only",
      symbol: SYMBOL, interval: INTERVAL, from: args.from, to: args.to,
      expectedBars: (args.to - args.from) / STEP_MS,
      maxRangeMs: MAX_RANGE_MS, pageBars: PAGE_BARS,
      minimumRequestGapMs: MIN_REQUEST_GAP_MS,
      note: "No network requests and no file writes. Add --fetch to retrieve a candidate."
    }, null, 2) + "\n");
    return;
  }
  const candidate = await buildBackfill(args);
  await writeFile(args.output, JSON.stringify(candidate, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
  process.stdout.write(JSON.stringify({
    output: args.output, counts: candidate.counts,
    requestCount: candidate.source.requestCount,
    immutableCreate: true,
    databaseWrites: false
  }, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { process.stderr.write(String(error?.message || error) + "\n"); process.exitCode = 1; });
}
