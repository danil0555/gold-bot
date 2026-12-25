import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://open-api.bingx.com";
const SYMBOL = "NCCOGOLD2USD-USDT";
const OUT = "artifacts/gold-historical-api-probe";
const INTERVALS = ["1m", "5m", "15m", "1h"];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function get(path, params) {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  const body = await response.json();
  if (!response.ok || String(body?.code) !== "0" || !Array.isArray(body?.data)) {
    throw new Error("BingX historical probe failed: HTTP " + response.status +
      ", code=" + String(body?.code) + ", msg=" + String(body?.msg || "").slice(0, 160));
  }
  return body.data;
}

const contractRows = await get("/openApi/swap/v2/quote/contracts", { symbol: SYMBOL });
const contract = contractRows.find(row => row.symbol === SYMBOL);
if (!contract) throw new Error("Exact GOLD contract is not present in public contract list.");

const now = Date.now();
const results = {};
for (const interval of INTERVALS) {
  await sleep(1100);
  const rows = await get("/openApi/swap/v3/quote/klines", {
    symbol: SYMBOL, interval, endTime: now - 1000, limit: 1000, timeZone: 0
  });
  const normalized = rows.map(row => {
    if (Array.isArray(row)) return {
      openTime: Number(row[0]), open: Number(row[1]), high: Number(row[2]),
      low: Number(row[3]), close: Number(row[4]), volume: Number(row[5]),
      closeTime: Number(row[6])
    };
    return {
      openTime: Number(row.openTime ?? row.time), open: Number(row.open),
      high: Number(row.high), low: Number(row.low), close: Number(row.close),
      volume: Number(row.volume), closeTime: Number(row.closeTime)
    };
  }).filter(row => [row.openTime, row.open, row.high, row.low, row.close, row.volume].every(Number.isFinite))
    .filter(row => row.openTime > 0 && row.openTime < now)
    .sort((a, b) => a.openTime - b.openTime);
  const unique = normalized.filter((row, i) => i === 0 || row.openTime !== normalized[i - 1].openTime);
  const valid = unique.filter(row => row.open > 0 && row.high >= Math.max(row.open, row.close, row.low) &&
    row.low <= Math.min(row.open, row.close, row.high) && row.low > 0 && row.close > 0 && row.volume >= 0);
  const intervalMs = ({ "1m": 60000, "5m": 300000, "15m": 900000, "1h": 3600000 })[interval];
  const closed = valid.filter(row => row.openTime + intervalMs <= now);
  const gaps = [];
  for (let i = 1; i < closed.length; i++) {
    const delta = closed[i].openTime - closed[i - 1].openTime;
    if (delta !== intervalMs) gaps.push({ from: closed[i - 1].openTime, to: closed[i].openTime, missingIntervals: Math.max(0, Math.round(delta / intervalMs) - 1) });
  }
  results[interval] = {
    receivedRows: rows.length, sampleRow: rows[0] ?? null, sampleNormalized: normalized[0] ?? null, validUniqueRows: valid.length, closedRows: closed.length,
    oldestOpenTime: closed[0]?.openTime ?? null, newestOpenTime: closed.at(-1)?.openTime ?? null,
    gaps: gaps.slice(0, 50), candles: closed
  };
}
await mkdir(OUT, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(), symbol: SYMBOL,
  contract: { symbol: contract.symbol, displayName: contract.displayName, status: contract.status },
  endpoint: "/openApi/swap/v3/quote/klines",
  limitations: "Public LAST_PRICE OHLCV only; not historical bid/ask, order book, fills, or point-in-time capture provenance. Probe is bounded to the newest up to 1000 candles per interval.",
  intervals: results
};
await writeFile(OUT + "/probe.json", JSON.stringify(report, null, 2) + "\n", { flag: "w" });
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(results).map(([k, v]) => [k, {
  receivedRows: v.receivedRows, closedRows: v.closedRows, oldestOpenTime: v.oldestOpenTime,
  newestOpenTime: v.newestOpenTime, gaps: v.gaps.length
}])), null, 2) + "\n");
