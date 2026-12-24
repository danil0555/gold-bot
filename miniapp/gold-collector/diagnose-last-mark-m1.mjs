#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const STEP_MS = 60_000;
const DEFAULT_RUN_THRESHOLD = 5;

function loadCandidate(value, expectedSchema, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " candidate must be an object");
  if (value.schema !== expectedSchema) throw new TypeError(label + " candidate schema mismatch");
  if (value.symbol !== "NCCOGOLD2USD-USDT" || value.interval !== "1m") throw new TypeError(label + " symbol/interval mismatch");
  if (!value.range || !Number.isSafeInteger(value.range.from) || !Number.isSafeInteger(value.range.to) ||
      value.range.toExclusive !== true || value.range.from % STEP_MS || value.range.to % STEP_MS ||
      value.range.to <= value.range.from || (value.range.to - value.range.from) % STEP_MS) {
    throw new TypeError(label + " range is invalid");
  }
  if (!Array.isArray(value.candles)) throw new TypeError(label + " candles must be an array");
  const byTime = new Map();
  for (const row of value.candles) {
    if (!row || typeof row !== "object" || !Number.isSafeInteger(row.open_time) ||
        row.open_time % STEP_MS || row.open_time < value.range.from || row.open_time >= value.range.to) {
      throw new TypeError(label + " candle timestamp is invalid");
    }
    if (byTime.has(row.open_time)) throw new TypeError(label + " duplicate timestamp " + row.open_time);
    const values = [row.open, row.high, row.low, row.close];
    if (!values.every(v => typeof v === "number" && Number.isFinite(v) && v > 0) ||
        row.high < Math.max(row.open, row.close, row.low) ||
        row.low > Math.min(row.open, row.close, row.high)) throw new TypeError(label + " OHLC envelope is invalid");
    if (typeof row.volume !== "number" || !Number.isFinite(row.volume) || row.volume < 0) {
      throw new TypeError(label + " volume is invalid");
    }
    byTime.set(row.open_time, row);
  }
  return { metadata: value, byTime };
}

export function diagnoseSeries(lastCandidate, markCandidate, { unchangedRunMinutes = DEFAULT_RUN_THRESHOLD } = {}) {
  if (!Number.isSafeInteger(unchangedRunMinutes) || unchangedRunMinutes < 2) throw new TypeError("unchangedRunMinutes must be an integer >= 2");
  const last = loadCandidate(lastCandidate, "gold-scalper-m1-backfill-candidate-v1", "LAST_PRICE");
  const mark = loadCandidate(markCandidate, "gold-scalper-mark-m1-backfill-candidate-v1", "MARK_PRICE");
  const lr = last.metadata.range, mr = mark.metadata.range;
  if (last.metadata.symbol !== mark.metadata.symbol || lr.from !== mr.from || lr.to !== mr.to) {
    throw new TypeError("LAST_PRICE and MARK_PRICE ranges/symbols must match exactly");
  }
  const expected = (lr.to - lr.from) / STEP_MS;
  const rows = [];
  let unchangedTransitions = 0, unchangedStart = null;
  let maxUnchangedMinutes = 0, maxUnchangedStart = null;
  let previousMarkClose;
  let allMarkVolumeZero = mark.byTime.size > 0;

  for (let t = lr.from; t < lr.to; t += STEP_MS) {
    const l = last.byTime.get(t), m = mark.byTime.get(t);
    const flags = [];
    if (!l) flags.push("LAST_MISSING");
    if (!m) flags.push("MARK_MISSING");
    if (l && l.open === l.close) flags.push("LAST_FLAT_BODY");
    if (m && m.open === m.close) flags.push("MARK_FLAT_BODY");
    if (m && m.high === m.low) flags.push("MARK_ZERO_RANGE");
    if (m && m.volume !== 0) allMarkVolumeZero = false;

    const markUnchanged = !!m && previousMarkClose !== undefined && m.close === previousMarkClose;
    if (markUnchanged) {
      flags.push("MARK_CLOSE_UNCHANGED");
      if (unchangedTransitions === 0) unchangedStart = t - STEP_MS;
      unchangedTransitions++;
      const runMinutes = unchangedTransitions + 1;
      if (runMinutes > maxUnchangedMinutes) {
        maxUnchangedMinutes = runMinutes;
        maxUnchangedStart = unchangedStart;
      }
    } else {
      unchangedTransitions = 0;
      unchangedStart = null;
    }
    previousMarkClose = m ? m.close : undefined;

    if (l && m) {
      const abs = Math.abs(m.close - l.close);
      flags.push("MATCHED");
      rows.push({ open_time: t, last_close: l.close, mark_close: m.close,
        abs_close_diff: abs, abs_close_diff_pct: abs / l.close * 100, flags });
    } else {
      rows.push({ open_time: t, last_close: l?.close ?? null, mark_close: m?.close ?? null,
        abs_close_diff: null, abs_close_diff_pct: null, flags });
    }
  }

  let runStart = -1;
  for (let i = 0; i <= rows.length; i++) {
    if (i < rows.length && rows[i].flags.includes("MARK_CLOSE_UNCHANGED")) {
      if (runStart < 0) runStart = i - 1;
    } else if (runStart >= 0) {
      if (i - runStart >= unchangedRunMinutes) {
        for (let j = Math.max(0, runStart); j < i; j++) rows[j].flags.push("MARK_UNCHANGED_CLOSE_RUN");
      }
      runStart = -1;
    }
  }

  const count = flag => rows.filter(r => r.flags.includes(flag)).length;
  const matched = rows.filter(r => r.flags.includes("MATCHED"))
    .map(r => r.abs_close_diff_pct).sort((a, b) => a - b);
  const median = values => values.length
    ? (values.length % 2 ? values[(values.length - 1) / 2] : (values[values.length / 2 - 1] + values[values.length / 2]) / 2)
    : null;
  const maxFlatRun = (() => {
    let current = 0, max = 0, start = null, maxStart = null;
    for (const r of rows) {
      if (r.flags.includes("MARK_FLAT_BODY")) {
        if (!current) start = r.open_time;
        current++;
        if (current > max) { max = current; maxStart = start; }
      } else current = 0;
    }
    return { minutes: max, from: maxStart };
  })();

  return {
    schema: "gold-scalper-last-mark-diagnostics-v1",
    symbol: last.metadata.symbol,
    interval: "1m",
    range: { from: lr.from, to: lr.to, toExclusive: true },
    inputs: {
      lastSchema: last.metadata.schema,
      markSchema: mark.metadata.schema,
      lastSource: last.metadata.source ?? null,
      markSource: mark.metadata.source ?? null
    },
    counts: {
      expected,
      lastRows: last.byTime.size,
      markRows: mark.byTime.size,
      lastMissing: count("LAST_MISSING"),
      markMissing: count("MARK_MISSING"),
      matched: count("MATCHED"),
      lastFlatBody: count("LAST_FLAT_BODY"),
      markFlatBody: count("MARK_FLAT_BODY"),
      markZeroRange: count("MARK_ZERO_RANGE"),
      markUnchangedClose: count("MARK_CLOSE_UNCHANGED"),
      markUnchangedCloseRun: count("MARK_UNCHANGED_CLOSE_RUN")
    },
    markPriceDiagnostics: {
      allReturnedVolumeValuesZero: allMarkVolumeZero,
      volumeInterpretation: "UNAVAILABLE_NOT_LIQUIDITY",
      unchangedCloseRunThresholdMinutes: unchangedRunMinutes,
      longestConsecutiveUnchangedCloseRunMinutes: maxUnchangedMinutes,
      longestUnchangedCloseRunFrom: maxUnchangedStart,
      longestConsecutiveFlatBodyRun: maxFlatRun
    },
    matchedCloseDivergencePct: {
      medianAbsolute: median(matched),
      p95Absolute: matched.length ? matched[Math.min(matched.length - 1, Math.ceil(matched.length * 0.95) - 1)] : null,
      maxAbsolute: matched.length ? matched[matched.length - 1] : null
    },
    limitations: [
      "Diagnostics only: no candle is filtered, repaired, interpolated, or synthesized.",
      "LAST_PRICE OHLC is not an executable bid/ask fill; MARK_PRICE is a separate reference/liquidation-price series.",
      "MARK_PRICE endpoint volume is reported as unavailable when all returned values are zero; it is never treated as trade volume or liquidity.",
      "This comparison does not establish feed freshness, contract trading status, trade activity, or exchange session state.",
      "Executable replay still requires historical bid/ask or trades, decision-time provenance, fees, funding, contract specifications, maintenance-margin tiers, and liquidation/closing-fee rules."
    ],
    rows
  };
}

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--help" && argv.length === 1) return { help: true };
    if (!["--last", "--mark", "--output", "--unchanged-run-minutes"].includes(key)) throw new TypeError("unknown argument: " + key);
    if (Object.hasOwn(values, key)) throw new TypeError("duplicate argument: " + key);
    values[key] = argv[++i];
    if (!values[key] || values[key].startsWith("--")) throw new TypeError("missing value for " + key);
  }
  for (const key of ["--last", "--mark", "--output"]) if (!values[key]) throw new TypeError(key + " is required");
  const threshold = values["--unchanged-run-minutes"] === undefined ? DEFAULT_RUN_THRESHOLD : Number(values["--unchanged-run-minutes"]);
  if (!Number.isSafeInteger(threshold) || threshold < 2) throw new TypeError("--unchanged-run-minutes must be an integer >= 2");
  return { last: values["--last"], mark: values["--mark"], output: values["--output"], unchangedRunMinutes: threshold };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Usage: node diagnose-last-mark-m1.mjs --last LAST.json --mark MARK.json --output REPORT.json [--unchanged-run-minutes 5]\n");
    return;
  }
  const [last, mark] = await Promise.all([readFile(args.last, "utf8"), readFile(args.mark, "utf8")]);
  const report = diagnoseSeries(JSON.parse(last), JSON.parse(mark), args);
  await writeFile(args.output, JSON.stringify(report, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
  process.stdout.write(JSON.stringify({ output: args.output, counts: report.counts, reportSchema: report.schema, immutableCreate: true, databaseWrites: false }) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    process.stderr.write(String(error?.message || error) + "\n");
    process.exitCode = 1;
  });
}
