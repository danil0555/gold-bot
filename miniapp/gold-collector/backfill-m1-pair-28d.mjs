#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { buildBackfill } from "./backfill-m1.mjs";
import { buildMarkCandidate } from "./backfill-mark-m1.mjs";
import { diagnoseSeries } from "./diagnose-last-mark-m1.mjs";

const STEP_MS = 60_000;
const MAX_RANGE_MS = 28 * 24 * 60 * 60_000;
const MIN_SOURCE_GAP_MS = 1_500;

function positiveInteger(value, name) {
  if (!/^\\d+$/.test(String(value ?? ""))) throw new TypeError(name + " must be a positive integer");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new TypeError(name + " must be a positive safe integer");
  return n;
}

export function parseArgs(argv, now = Date.now()) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--fetch") {
      if (values.fetch) throw new TypeError("duplicate --fetch");
      values.fetch = true;
      continue;
    }
    if (key === "--help") {
      if (argv.length !== 1) throw new TypeError("--help cannot be combined with other arguments");
      return { help: true };
    }
    if (!["--from", "--to", "--output"].includes(key)) throw new TypeError("unknown argument: " + key);
    if (Object.hasOwn(values, key)) throw new TypeError("duplicate argument: " + key);
    values[key] = argv[++i];
    if (!values[key] || values[key].startsWith("--")) throw new TypeError("missing value for " + key);
  }
  const from = positiveInteger(values["--from"], "--from");
  const to = positiveInteger(values["--to"], "--to");
  const output = values["--output"];
  if (!output || output.includes("/") || output.includes("\\\\") || output === "." || output === "..") {
    throw new TypeError("--output must be a plain file name");
  }
  if (from % STEP_MS || to % STEP_MS || to <= from) throw new TypeError("from/to must be increasing UTC minute boundaries");
  if (to - from > MAX_RANGE_MS) throw new TypeError("range cannot exceed 28 days");
  if (!Number.isSafeInteger(now) || to > Math.floor(now / STEP_MS) * STEP_MS - STEP_MS) {
    throw new TypeError("to must end at least one fully closed minute before current time");
  }
  return { from, to, output, fetch: values.fetch === true };
}

export async function buildPair({ from, to, fetchImpl = fetch, sleepImpl = ms => new Promise(resolve => setTimeout(resolve, ms)), now = Date.now } = {}) {
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from % STEP_MS || to % STEP_MS ||
      to <= from || to - from > MAX_RANGE_MS) {
    throw new TypeError("from/to must be increasing minute boundaries within 28 days");
  }
  const last = await buildBackfill({ from, to, fetchImpl, sleepImpl, now });
  // Each underlying collector paces its own pages. Add a gap between the LAST and MARK request streams too.
  await sleepImpl(MIN_SOURCE_GAP_MS);
  const mark = await buildMarkCandidate({ from, to, fetchImpl, sleepImpl, now });
  const diagnostics = diagnoseSeries(last, mark);
  return {
    schema: "gold-scalper-last-mark-m1-pair-candidate-v1",
    symbol: "NCCOGOLD2USD-USDT",
    interval: "1m",
    range: { from, to, toExclusive: true },
    generatedAt: now(),
    sources: {
      last: last.source,
      mark: mark.source,
      totalRequests: last.source.requestCount + mark.source.requestCount,
      minimumGapBetweenSeriesMs: MIN_SOURCE_GAP_MS
    },
    counts: {
      expectedPerSeries: (to - from) / STEP_MS,
      lastReturned: last.counts.returned,
      markReturned: mark.counts.returned,
      lastMissing: last.counts.missing,
      markMissing: mark.counts.missing,
      matched: diagnostics.counts.matched
    },
    last,
    mark,
    diagnostics,
    limitations: [
      "Research-only immutable candidate; no D1/database writes or Worker invocation.",
      "LAST_PRICE candles are not executable bid/ask fills; MARK_PRICE is a separate reference series.",
      "Reported volume is retained as returned and is not interpreted as executable liquidity.",
      "No original collector run provenance, quote/trade book, fees, funding cashflows, contract tier snapshots, or liquidation history is created.",
      "This 28-day sample does not establish strategy profitability or out-of-sample robustness."
    ]
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Usage: node miniapp/gold-collector/backfill-m1-pair-28d.mjs --from EPOCH_MS --to EPOCH_MS --output FILE [--fetch]\\nPlan-only by default; --fetch performs bounded public GET requests for LAST_PRICE and MARK_PRICE.\\n");
    return;
  }
  if (!args.fetch) {
    process.stdout.write(JSON.stringify({
      mode: "plan-only", symbol: "NCCOGOLD2USD-USDT", interval: "1m",
      from: args.from, to: args.to, expectedBarsPerSeries: (args.to - args.from) / STEP_MS,
      maxRangeMs: MAX_RANGE_MS, pageBars: 300, minimumRequestGapMs: MIN_SOURCE_GAP_MS,
      databaseWrites: false, exchangeOrders: false
    }, null, 2) + "\\n");
    return;
  }
  const candidate = await buildPair(args);
  await writeFile(args.output, JSON.stringify(candidate, null, 2) + "\\n", { encoding: "utf8", flag: "wx" });
  process.stdout.write(JSON.stringify({
    output: args.output, counts: candidate.counts,
    requestCount: candidate.sources.totalRequests, immutableCreate: true,
    databaseWrites: false, exchangeOrders: false
  }, null, 2) + "\\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { process.stderr.write(String(error?.message || error) + "\\n"); process.exitCode = 1; });
}
