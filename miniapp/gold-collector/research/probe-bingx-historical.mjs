import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://open-api.bingx.com";
const SYMBOL = "NCCOGOLD2USD-USDT";
const OUT = "artifacts/gold-historical-api-probe";
const TARGET_DAYS = { "1m": 7, "5m": 30, "15m": 90, "1h": 180 };
const INTERVAL_MS = { "1m": 60_000, "5m": 300_000, "15m": 900_000, "1h": 3_600_000 };
const PAGE_LIMIT = 1000;
const MIN_REQUEST_GAP_MS = 1_200;
const MAX_RETRIES = 4;
const MAX_PAGES_PER_INTERVAL = 400;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function get(path, params) {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  let lastError;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(25_000)
      });
      const body = await response.json();
      if (response.ok && String(body?.code) === "0" && Array.isArray(body?.data)) return body.data;
      const message = "HTTP " + response.status + ", code=" + String(body?.code) +
        ", msg=" + String(body?.msg || "").slice(0, 160);
      // Rate-limit / temporary exchange errors are retried with exponential backoff.
      if (attempt + 1 < MAX_RETRIES) {
        await sleep(Math.min(30_000, 2_000 * (2 ** attempt)));
        lastError = new Error(message);
        continue;
      }
      throw new Error(message);
    } catch (error) {
      lastError = error;
      if (attempt + 1 < MAX_RETRIES) await sleep(Math.min(30_000, 2_000 * (2 ** attempt)));
    }
  }
  throw new Error("BingX historical request exhausted retries: " + String(lastError?.message || lastError));
}

function normalize(row) {
  const value = Array.isArray(row) ? {
    openTime: row[0], open: row[1], high: row[2], low: row[3], close: row[4],
    volume: row[5], closeTime: row[6]
  } : {
    openTime: row?.openTime ?? row?.time ?? row?.t ?? row?.timestamp,
    open: row?.open ?? row?.o, high: row?.high ?? row?.h,
    low: row?.low ?? row?.l, close: row?.close ?? row?.c,
    volume: row?.volume ?? row?.vol ?? row?.v,
    closeTime: row?.closeTime ?? row?.close_time
  };
  const result = {
    openTime: Number(value.openTime), open: Number(value.open), high: Number(value.high),
    low: Number(value.low), close: Number(value.close), volume: Number(value.volume),
    closeTime: value.closeTime == null ? null : Number(value.closeTime)
  };
  if (![result.openTime, result.open, result.high, result.low, result.close, result.volume].every(Number.isFinite)) return null;
  if (result.openTime <= 0 || result.open <= 0 || result.close <= 0 || result.low <= 0 ||
      result.high < Math.max(result.open, result.close, result.low) ||
      result.low > Math.min(result.open, result.close, result.high) || result.volume < 0) return null;
  return result;
}

const contractRows = await get("/openApi/swap/v2/quote/contracts", { symbol: SYMBOL });
const contract = contractRows.find(row => row.symbol === SYMBOL);
if (!contract || Number(contract.status) !== 1) throw new Error("Exact GOLD contract is missing or not active.");

const startedAt = Date.now();
const results = {};
for (const [interval, days] of Object.entries(TARGET_DAYS)) {
  const step = INTERVAL_MS[interval];
  const cutoff = startedAt - days * 86_400_000;
  let cursorStartTime = Math.floor(cutoff / step) * step;
  let pages = 0;
  let rawCount = 0;
  let invalidCount = 0;
  let reachedCutoff = false;
  let stoppedReason = "PAGE_LIMIT_REACHED";
  const byTime = new Map();
  const pageSummaries = [];

  while (pages < MAX_PAGES_PER_INTERVAL) {
    await sleep(MIN_REQUEST_GAP_MS);
    const raw = await get("/openApi/swap/v3/quote/klines", {
      symbol: SYMBOL, interval, startTime: cursorStartTime, endTime: startedAt - 1, limit: PAGE_LIMIT, timeZone: 0
    });
    pages++;
    rawCount += raw.length;
    if (!raw.length) {
      stoppedReason = "NO_MORE_ROWS";
      break;
    }
    const normalized = raw.map(normalize);
    invalidCount += normalized.filter(x => !x).length;
    const valid = normalized.filter(Boolean)
      .filter(row => row.openTime + step <= startedAt)
      .sort((a, b) => a.openTime - b.openTime);
    if (!valid.length) {
      stoppedReason = "NO_VALID_CLOSED_ROWS";
      break;
    }
    const pageOldest = valid[0].openTime;
    const pageNewest = valid.at(-1).openTime;
    pageSummaries.push({ page: pages, rawRows: raw.length, validClosedRows: valid.length,
      oldestOpenTime: pageOldest, newestOpenTime: pageNewest });
    if (pages > 1 && pageNewest >= cursorEndTime + 1) {
      throw new Error(interval + " pagination did not move backwards; endTime cursor may be ignored.");
    }
    for (const row of valid) byTime.set(row.openTime, row);
    if (pageOldest <= cutoff) {
      reachedCutoff = true;
      stoppedReason = "TARGET_COVERAGE_REACHED";
      break;
    }
    if (raw.length < 2) {
      stoppedReason = "HISTORY_EXHAUSTED_OR_SHORT_PAGE";
      break;
    }
    const nextCursor = pageOldest - 1;
    if (nextCursor >= cursorEndTime) throw new Error(interval + " pagination cursor failed to decrease.");
    cursorEndTime = nextCursor;
  }

  const candles = [...byTime.values()].sort((a, b) => a.openTime - b.openTime);\n  reachedCutoff = candles.length > 0 && candles[0].openTime <= cutoff + step;\n  if (!reachedCutoff && stoppedReason === "PAGE_LIMIT_REACHED") stoppedReason = "PAGE_LIMIT_REACHED_BEFORE_TARGET";
  const gaps = [];
  for (let i = 1; i < candles.length; i++) {
    const delta = candles[i].openTime - candles[i - 1].openTime;
    if (delta !== step) gaps.push({
      from: candles[i - 1].openTime, to: candles[i].openTime,
      missingIntervals: Math.max(0, Math.round(delta / step) - 1)
    });
  }
  results[interval] = {
    targetDays: days, targetCutoff: cutoff, reachedCutoff, stoppedReason,
    pages, rawCount, invalidCount, validUniqueClosedRows: candles.length,
    oldestOpenTime: candles[0]?.openTime ?? null,
    newestOpenTime: candles.at(-1)?.openTime ?? null,
    gapCount: gaps.length, gaps: gaps.slice(0, 250),
    pageSummaries, candles
  };
}

await mkdir(OUT, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(), symbol: SYMBOL,
  contract: { symbol: contract.symbol, displayName: contract.displayName, status: contract.status },
  endpoint: "/openApi/swap/v3/quote/klines",
  candlePriceType: "LAST_PRICE",
  limitations: "Historical OHLCV is not historical bid/ask, order book, fills, or point-in-time capture provenance. It supports exploratory strategy replay only; executable-entry and net-PnL claims require separately captured quote/depth/cost evidence.",
  requestPolicy: { minGapMs: MIN_REQUEST_GAP_MS, pageLimit: PAGE_LIMIT, maxRetries: MAX_RETRIES },
  intervals: results
};
await writeFile(OUT + "/history.json", JSON.stringify(report) + "\n", { flag: "w" });
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(results).map(([key, value]) => [key, {
  targetDays: value.targetDays, reachedCutoff: value.reachedCutoff,
  stoppedReason: value.stoppedReason, pages: value.pages,
  rows: value.validUniqueClosedRows, oldestOpenTime: value.oldestOpenTime,
  newestOpenTime: value.newestOpenTime, gaps: value.gapCount
}])), null, 2) + "\n");
