const SYMBOL = "NCCOGOLD2USD-USDT";
const CONTRACTS = "https://open-api.bingx.com/openApi/swap/v2/quote/contracts";
const SCHEDULE = "https://open-api.bingx.com/openApi/swap/v1/quote/tradingSchedule";
const KLINES = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

function response(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
async function bingx(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    if (!res.ok) throw new Error("bingx_http_" + res.status);
    const body = await res.json();
    if (String(body.code) !== "0") throw new Error("bingx_code_" + String(body.code));
    return body.data;
  } finally { clearTimeout(timeout); }
}
function parseCandle(row, interval, now) {
  const time = Number(row.time ?? row.t);
  const open = Number(row.open ?? row.o), high = Number(row.high ?? row.h);
  const low = Number(row.low ?? row.l), close = Number(row.close ?? row.c);
  const volume = Number(row.volume ?? row.v);
  if (![time, open, high, low, close, volume].every(Number.isFinite)) return null;
  if (time <= 0 || time > now + 5000 || now - time > MAX_AGE_MS) return null;
  if (open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0) return null;
  if (high < Math.max(open, close, low) || low > Math.min(open, close, high)) return null;
  return { symbol: SYMBOL, interval, open_time: Math.trunc(time), open, high, low, close, volume };
}
async function collect(env) {
  if (!env.GOLD_RESEARCH_DB) throw new Error("d1_binding_missing");
  const now = Date.now();
  const contractData = await bingx(CONTRACTS + "?symbol=" + encodeURIComponent(SYMBOL));
  const contracts = Array.isArray(contractData) ? contractData : [contractData];
  const contract = contracts.find(x => x && x.symbol === SYMBOL);
  if (!contract || Number(contract.status) !== 1) throw new Error("gold_contract_not_active");
  const scheduleData = await bingx(SCHEDULE + "?symbol=" + encodeURIComponent(SYMBOL));
  const schedules = Array.isArray(scheduleData) ? scheduleData : [scheduleData];
  const schedule = schedules.find(x => x && x.symbol === SYMBOL);
  if (!schedule || String(schedule.marketStatus).toLowerCase() !== "open") throw new Error("gold_market_not_open");
  const intervals = ["1m", "5m"];
  const rows = [];
  for (const interval of intervals) {
    const limit = interval === "1m" ? 10 : 4;
    const data = await bingx(KLINES + "?symbol=" + encodeURIComponent(SYMBOL) + "&interval=" + interval + "&limit=" + limit);
    if (!Array.isArray(data)) throw new Error("invalid_klines_payload_" + interval);
    for (const item of data) {
      const candle = parseCandle(item, interval, now);
      if (candle) rows.push(candle);
    }
    if (!rows.some(x => x.interval === interval)) throw new Error("no_fresh_candles_" + interval);
  }
  const statements = rows.map(c => env.GOLD_RESEARCH_DB.prepare(
    "INSERT OR IGNORE INTO gold_candles (symbol, interval, open_time, open, high, low, close, volume, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(c.symbol, c.interval, c.open_time, c.open, c.high, c.low, c.close, c.volume, now));
  statements.push(env.GOLD_RESEARCH_DB.prepare(
    "INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, error) VALUES (?, ?, ?, ?, ?, NULL)"
  ).bind(crypto.randomUUID(), now, Date.now(), "success", rows.length));
  await env.GOLD_RESEARCH_DB.batch(statements);
  return { status: "success", symbol: SYMBOL, candles_seen: rows.length, collected_at: new Date(now).toISOString() };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.pathname !== "/health") return response({ error: "not_found" }, 404);
    return response({ service: "gold-scalper-shadow-collector", mode: "scheduled-read-only", symbol: SYMBOL, writes: "separate D1 research database only" });
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil((async () => {
      const started = Date.now();
      try {
        await collect(env);
      } catch (error) {
        if (env.GOLD_RESEARCH_DB) {
          await env.GOLD_RESEARCH_DB.prepare(
            "INSERT INTO collection_runs (run_id, started_at, completed_at, status, candles_seen, error) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(crypto.randomUUID(), started, Date.now(), "error", 0, String(error?.message || "unknown").slice(0, 200)).run();
        }
      }
    })());
  }
};

export { collect, parseCandle };
