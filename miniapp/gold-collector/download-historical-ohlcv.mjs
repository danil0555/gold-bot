// Download bounded public BingX USDT-M historical candles for offline GOLD research.
// No credentials, account endpoints, D1 writes, order endpoints, or production dependencies.
import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://open-api.bingx.com";
const SYMBOL = "NCCOGOLD2USD-USDT";
const OUT = process.env.GOLD_HISTORY_DIR || "artifacts/gold-historical-market";
const NOW = Date.now();
const DAY = 86_400_000;
const WINDOWS = [
  { interval: "1m", step: 60_000, days: 30, limit: 1440 },
  { interval: "5m", step: 300_000, days: 30, limit: 1000 },
  { interval: "15m", step: 900_000, days: 90, limit: 1000 },
  { interval: "1h", step: 3_600_000, days: 365, limit: 1000 }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function getJson(url) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
      const body = await response.json();
      if (!response.ok || String(body?.code) !== "0" || !Array.isArray(body?.data)) {
        throw new Error(`BingX HTTP ${response.status} code=${body?.code ?? "missing"} msg=${String(body?.msg ?? "").slice(0,120)}`);
      }
      return body.data;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(1000 * (attempt + 1));
    }
  }
  throw lastError;
}
function parse(row, interval, step) {
  const time = Number(row?.time ?? row?.openTime ?? row?.t);
  const open = Number(row?.open ?? row?.o), high = Number(row?.high ?? row?.h);
  const low = Number(row?.low ?? row?.l), close = Number(row?.close ?? row?.c);
  const volume = Number(row?.volume ?? row?.v);
  if (![time,open,high,low,close,volume].every(Number.isFinite) ||
      time <= 0 || time % step !== 0 || open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 ||
      high < Math.max(open,close,low) || low > Math.min(open,close,high)) return null;
  return { symbol: SYMBOL, interval, open_time: time, open, high, low, close, volume,
    close_time: Number(row?.closeTime ?? row?.close_time ?? time + step - 1) };
}
async function fetchInterval(config) {
  const start = Math.floor((NOW - config.days * DAY) / config.step) * config.step;
  const end = Math.floor(NOW / config.step) * config.step;
  const rows = new Map();
  let cursor = start, requests = 0;
  while (cursor < end) {
    const chunkEnd = Math.min(end, cursor + config.step * config.limit);
    const url = new URL("/openApi/swap/v3/quote/klines", BASE);
    url.searchParams.set("symbol", SYMBOL);
    url.searchParams.set("interval", config.interval);
    url.searchParams.set("startTime", String(cursor));
    url.searchParams.set("endTime", String(chunkEnd));
    url.searchParams.set("limit", String(config.limit));
    const data = await getJson(url);
    requests++;
    for (const raw of data) {
      const candle = parse(raw, config.interval, config.step);
      if (candle && candle.open_time >= cursor && candle.open_time < chunkEnd) rows.set(candle.open_time, candle);
    }
    cursor = chunkEnd;
    // Keep requests deliberately slow and predictable; this is a one-off public-data research job.
    await sleep(250);
  }
  const sorted = [...rows.values()].sort((a,b)=>a.open_time-b.open_time);
  const gaps = [];
  for (let i=1;i<sorted.length;i++) if (sorted[i].open_time-sorted[i-1].open_time !== config.step) gaps.push({
    from: sorted[i-1].open_time, to: sorted[i].open_time,
    missingBars: Math.max(0, Math.round((sorted[i].open_time-sorted[i-1].open_time)/config.step)-1)
  });
  return { interval: config.interval, requestedDays: config.days, requestCount: requests,
    rowCount: sorted.length, firstOpenTime: sorted[0]?.open_time ?? null,
    lastOpenTime: sorted.at(-1)?.open_time ?? null, gapCount: gaps.length, gaps: gaps.slice(0,100), rows: sorted };
}

await mkdir(OUT, { recursive: true });
// Confirm exact contract is currently listed before downloading its history.
const contractsUrl = new URL("/openApi/swap/v2/quote/contracts", BASE);
contractsUrl.searchParams.set("symbol", SYMBOL);
const contracts = await getJson(contractsUrl);
if (!contracts.some(row => row?.symbol === SYMBOL)) throw new Error(`Exact contract not listed: ${SYMBOL}`);
const results = [];
for (const config of WINDOWS) {
  const result = await fetchInterval(config);
  if (!result.rowCount) throw new Error(`No historical candles returned for ${config.interval}; stop rather than substituting another instrument.`);
  results.push(result);
  process.stdout.write(`${config.interval}: ${result.rowCount} bars; ${result.requestCount} requests; gaps=${result.gapCount}\\n`);
}
const bundle = {
  format: "bingx-gold-historical-ohlcv-v1",
  downloadedAt: new Date().toISOString(),
  symbol: SYMBOL,
  source: "BingX public USDT-M swap REST; historical OHLCV only; not point-in-time quotes, order book, fills, or funding",
  windows: results.map(({rows,...summary})=>summary),
  datasets: Object.fromEntries(results.map(x=>[x.interval,x.rows]))
};
await writeFile(`${OUT}/gold-bingx-historical-ohlcv.json`, JSON.stringify(bundle));
await writeFile(`${OUT}/gold-bingx-historical-summary.json`, JSON.stringify({
  format: bundle.format, downloadedAt: bundle.downloadedAt, symbol: SYMBOL,
  source: bundle.source, windows: bundle.windows
}, null, 2));
process.stdout.write("Historical GOLD OHLCV export completed. No trading or database writes were performed.\\n");

// Research workflow trigger checkpoint: public OHLCV only; no live execution.
