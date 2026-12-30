const BASE = "https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev";
const ORIGIN = "https://danil0555.github.io";
const SYMBOL = "NCCOGOLD2USD-USDT";

async function read(path) {
  const response = await fetch(BASE + path, {
    headers: { Origin: ORIGIN, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000)
  });
  let body;
  try { body = await response.json(); }
  catch { throw new Error(`Non-JSON response for ${path}: HTTP ${response.status}`); }
  if (response.status === 503 && body.error === "upstream_rate_limited" &&
      Number.isFinite(body.retry_after_seconds) && body.retry_after_seconds > 0) {
    console.log(`DEGRADED ${path}: BingX public endpoint rate-limited; retry after ${body.retry_after_seconds}s`);
    return { limited: true, body };
  }
  if (!response.ok) {
    if (response.status === 503 && body.error === "gold_market_not_open") {
      return { marketClosed: true, body };
    }
    throw new Error(`HTTP ${response.status} for ${path}: ${JSON.stringify(body)}`);
  }
  if (response.headers.get("access-control-allow-origin") !== ORIGIN) {
    throw new Error(`CORS origin mismatch for ${path}`);
  }
  return { body };
}

const contract = await read("/api/v1/gold/contract");
if (contract.limited || contract.body.symbol !== SYMBOL || Number(contract.body.status) !== 1) {
  throw new Error("GOLD fixed contract identity/status was not verified");
}
console.log(`GOLD contract OK: ${contract.body.symbol}`);

const schedule = await read("/api/v1/gold/schedule");
if (schedule.limited || schedule.body.symbol !== SYMBOL ||
    !["open", "close", "pause"].includes(schedule.body.market_status) ||
    !Array.isArray(schedule.body.sessions)) {
  throw new Error("GOLD trading schedule response failed schema checks");
}
console.log(`GOLD schedule OK: market_status=${schedule.body.market_status}; timezone=${schedule.body.time_zone ?? "not supplied"}`);

const depth = await read("/api/v1/gold/depth?limit=20");
if (!depth.limited) {
  const observed = Date.parse(depth.body.observed_at);
  if (depth.body.symbol !== SYMBOL || !Array.isArray(depth.body.bids) ||
      !Array.isArray(depth.body.asks) || depth.body.bids.length < 5 ||
      depth.body.asks.length < 5 || !Number.isFinite(observed) ||
      Date.now() - observed > 30_000 || observed > Date.now() + 5_000) {
    throw new Error("GOLD depth response failed symbol/levels/freshness checks");
  }
  console.log(`GOLD depth OK: ${depth.body.bids.length}/${depth.body.asks.length} levels`);
}

const quote = await read("/api/v1/gold/quote");
if (!quote.limited && !quote.marketClosed) {
  const q = quote.body;
  if (q.symbol !== SYMBOL || !Number.isFinite(q.bid) || !Number.isFinite(q.ask) ||
      q.bid <= 0 || q.ask < q.bid || !Number.isFinite(q.exchange_timestamp) ||
      !Number.isFinite(q.quote_age_ms) || q.quote_age_ms > 10_000 ||
      q.timestamp_source !== "bingx_exchange_event_time") {
    throw new Error("GOLD quote failed best-bid/ask or exchange-timestamp checks");
  }
  console.log(`GOLD quote OK: bid=${q.bid}; ask=${q.ask}; age=${q.quote_age_ms}ms`);
} else if (quote.marketClosed) {
  if (schedule.body.market_status === "open") {
    throw new Error("GOLD quote reports market closed while schedule reports open");
  }
  console.log(`GOLD quote correctly blocked: market_status=${quote.body.market_status}`);
}

let liveKlineIntervals = 0;
for (const interval of ["1m", "3m", "5m", "15m", "4h"]) {
  const result = await read(`/api/v1/gold/klines?interval=${interval}&limit=60`);
  if (result.limited) continue;
  const x = result.body;
  const observed = Date.parse(x.observed_at);
  if (x.symbol !== SYMBOL || x.interval !== interval || !Array.isArray(x.items) ||
      x.items.length < 55 || !Number.isFinite(observed) ||
      Date.now() - observed > 120_000 || observed > Date.now() + 30_000) {
    throw new Error(`GOLD ${interval} klines failed schema/freshness checks`);
  }
  liveKlineIntervals++;
  console.log(`GOLD ${interval} candles OK: ${x.items.length} bars`);
}
if (!liveKlineIntervals) {
  console.log("DEGRADED: all GOLD candle intervals were temporarily rate-limited; deterministic Worker tests remain authoritative for schema coverage.");
} else {
  console.log(`GOLD live kline intervals verified: ${liveKlineIntervals}/5`);
}
