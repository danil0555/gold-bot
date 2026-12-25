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
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  let lastError;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(25_000) });
      const body = await response.json();
      if (response.ok && String(body?.code) === "0" && Array.isArray(body?.data)) return body.data;
      lastError = new Error("HTTP " + response.status + ", code=" + String(body?.code) + ", msg=" + String(body?.msg || "").slice(0, 160));
    } catch (error) { lastError = error; }
    if (attempt + 1 < MAX_RETRIES) await sleep(Math.min(30_000, 2_000 * (2 ** attempt)));
  }
  throw new Error("BingX request exhausted retries: " + String(lastError?.message || lastError));
}

function normalize(row) {
  const v = Array.isArray(row) ? { openTime: row[0], open: row[1], high: row[2], low: row[3], close: row[4], volume: row[5], closeTime: row[6] } : {
    openTime: row?.openTime ?? row?.time ?? row?.t ?? row?.timestamp,
    open: row?.open ?? row?.o, high: row?.high ?? row?.h, low: row?.low ?? row?.l,
    close: row?.close ?? row?.c, volume: row?.volume ?? row?.vol ?? row?.v, closeTime: row?.closeTime ?? row?.close_time
  };
  const c = { openTime: Number(v.openTime), open: Number(v.open), high: Number(v.high), low: Number(v.low), close: Number(v.close), volume: Number(v.volume), closeTime: v.closeTime == null ? null : Number(v.closeTime) };
  if (![c.openTime, c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite)) return null;
  if (c.openTime <= 0 || c.open <= 0 || c.close <= 0 || c.low <= 0 || c.volume < 0 || c.high < Math.max(c.open, c.close, c.low) || c.low > Math.min(c.open, c.close, c.high)) return null;
  return c;
}

const contracts = await get("/openApi/swap/v2/quote/contracts", { symbol: SYMBOL });
const contract = contracts.find(row => row.symbol === SYMBOL);
if (!contract || Number(contract.status) !== 1) throw new Error("Exact GOLD contract is missing or not active.");
const startedAt = Date.now();
const results = {};

for (const [interval, days] of Object.entries(TARGET_DAYS)) {
  const step = INTERVAL_MS[interval];
  const cutoff = Math.floor((startedAt - days * 86_400_000) / step) * step;
  let cursor = cutoff;
  let pages = 0, rawCount = 0, invalidCount = 0;
  let stoppedReason = "PAGE_LIMIT_REACHED";
  const byTime = new Map(), pageSummaries = [];
  while (pages < MAX_PAGES_PER_INTERVAL) {
    await sleep(MIN_REQUEST_GAP_MS);
    const pageEnd = Math.min(startedAt - 1, cursor + step * PAGE_LIMIT - 1);\n    const raw = await get("/openApi/swap/v3/quote/klines", { symbol: SYMBOL, interval, startTime: cursor, endTime: pageEnd, limit: PAGE_LIMIT, timeZone: 0 });
    pages++; rawCount += raw.length;
    if (!raw.length) { stoppedReason = "NO_MORE_ROWS"; break; }
    const normalized = raw.map(normalize);
    invalidCount += normalized.filter(x => !x).length;
    const valid = normalized.filter(Boolean).filter(x => x.openTime >= cursor && x.openTime <= pageEnd && x.openTime + step <= startedAt).sort((a,b) => a.openTime - b.openTime);
    if (!valid.length) { stoppedReason = "NO_VALID_CLOSED_ROWS_IN_WINDOW"; break; }
    const pageOldest = valid[0].openTime, pageNewest = valid.at(-1).openTime;\n    if (pageNewest > pageEnd || pageOldest < cursor) throw new Error(interval + " response escaped the requested page window.");
    const previousNewest = byTime.size ? Math.max(...byTime.keys()) : null;
    if (previousNewest !== null && pageOldest <= previousNewest) throw new Error(interval + " startTime pagination overlapped or did not advance.");
    pageSummaries.push({ page: pages, rawRows: raw.length, validClosedRows: valid.length, oldestOpenTime: pageOldest, newestOpenTime: pageNewest });
    for (const row of valid) byTime.set(row.openTime, row);
    if (pageNewest + step >= startedAt - step) { stoppedReason = "LATEST_CLOSED_CANDLE_REACHED"; break; }
    if (raw.length < 2) { stoppedReason = "HISTORY_EXHAUSTED_OR_SHORT_PAGE"; break; }
    const next = pageEnd + 1;
    if (next <= cursor || next <= pageNewest) throw new Error(interval + " startTime cursor failed to advance.");
    cursor = next;
  }
  const candles = [...byTime.values()].sort((a,b) => a.openTime - b.openTime);
  const gaps = [];
  for (let i=1;i<candles.length;i++) {
    const delta = candles[i].openTime - candles[i-1].openTime;
    if (delta !== step) gaps.push({ from: candles[i-1].openTime, to: candles[i].openTime, missingIntervals: Math.max(0, Math.round(delta/step)-1) });
  }
  const reachedCutoff = candles.length > 0 && candles[0].openTime <= cutoff + step;
  if (!reachedCutoff && stoppedReason === "PAGE_LIMIT_REACHED") stoppedReason = "PAGE_LIMIT_REACHED_BEFORE_TARGET";
  results[interval] = { targetDays: days, targetCutoff: cutoff, reachedCutoff, stoppedReason, pages, rawCount, invalidCount, validUniqueClosedRows: candles.length, oldestOpenTime: candles[0]?.openTime ?? null, newestOpenTime: candles.at(-1)?.openTime ?? null, gapCount: gaps.length, gaps: gaps.slice(0,250), pageSummaries, candles };
}

await mkdir(OUT, { recursive: true });
const report = { generatedAt: new Date().toISOString(), symbol: SYMBOL, contract: { symbol: contract.symbol, displayName: contract.displayName, status: contract.status }, endpoint: "/openApi/swap/v3/quote/klines", candlePriceType: "LAST_PRICE", limitations: "Historical OHLCV is not historical bid/ask, order book, fills, or point-in-time capture provenance. It supports exploratory replay only; executable-entry and net-PnL claims require separately captured quote/depth/cost evidence.", requestPolicy: { minGapMs: MIN_REQUEST_GAP_MS, pageLimit: PAGE_LIMIT, maxRetries: MAX_RETRIES }, intervals: results };
await writeFile(OUT + "/history.json", JSON.stringify(report) + "\n", { flag: "w" });
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(results).map(([key,v]) => [key, { targetDays:v.targetDays, reachedCutoff:v.reachedCutoff, stoppedReason:v.stoppedReason, pages:v.pages, rows:v.validUniqueClosedRows, oldestOpenTime:v.oldestOpenTime, newestOpenTime:v.newestOpenTime, gaps:v.gapCount }])), null, 2) + "\n");
