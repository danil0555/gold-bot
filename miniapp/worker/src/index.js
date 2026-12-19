const ALLOWED = new Set(["BTC-USDT","ETH-USDT","BNB-USDT","SOL-USDT","XRP-USDT","DOGE-USDT","ADA-USDT","AVAX-USDT","LINK-USDT","LTC-USDT","TRX-USDT","DOT-USDT","BCH-USDT","SUI-USDT"]);
const UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/ticker";

function corsHeaders(origin, allowedOrigin) {
  const headers = {"Vary":"Origin","Cache-Control":"no-store"};
  if (origin && allowedOrigin && origin === allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return headers;
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}});
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin, env.APP_ORIGIN || "");
    if (request.method === "OPTIONS") {
      if (!origin || origin !== (env.APP_ORIGIN || "")) return json({error:"origin_not_allowed"},403,headers);
      return new Response(null,{status:204,headers});
    }
    if (request.method !== "GET" || url.pathname !== "/api/v1/ticker") return json({error:"not_found"},404,headers);
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return json({error:"origin_not_allowed"},403,headers);
    const requested = (url.searchParams.get("symbols") || [...ALLOWED].join(",")).split(",").map(x=>x.trim().toUpperCase()).filter(Boolean);
    const symbols = [...new Set(requested)];
    if (symbols.length !== ALLOWED.size || symbols.some(x=>!ALLOWED.has(x)) || [...ALLOWED].some(x=>!symbols.includes(x))) return json({error:"invalid_symbols"},400,headers);
    const cacheUrl = new URL(request.url);
    cacheUrl.search = "?symbols="+symbols.slice().sort().join(",");
    const cacheKey = new Request(cacheUrl.toString(),{method:"GET"});
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) {
      const body = await cached.json();
      return json(body,200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"HIT"});
    }
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),8000);
    try {
      const upstream = await fetch(UPSTREAM,{method:"GET",headers:{"Accept":"application/json"},signal:controller.signal});
      if (!upstream.ok) return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);
      const payload = await upstream.json();
      if (String(payload.code) !== "0") return json({error:"upstream_business_error",upstream_code:payload.code},502,headers);
      const rows = Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]);
      const wanted = new Set(symbols);
      const items = rows.filter(row=>row&&wanted.has(row.symbol)).map(row=>({
        symbol:row.symbol,
        last_price:Number(row.lastPrice),
        change_24h_pct:Number(row.priceChangePercent),
        bid_price:Number(row.bidPrice),
        ask_price:Number(row.askPrice)
      })).filter(row=>Number.isFinite(row.last_price)&&row.last_price>0&&Number.isFinite(row.change_24h_pct));
      if (items.length !== symbols.length) return json({error:"incomplete_upstream_data",received:items.length,requested:symbols.length},502,headers);
      const result = {source:"BingX public USDⓢ-M ticker",observed_at:new Date().toISOString(),items};
      const responseHeaders = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=10, s-maxage=10"};
      ctx.waitUntil(cache.put(cacheKey,new Response(JSON.stringify(result),{headers:responseHeaders})));
      return json(result,200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"MISS"});
    } catch (error) {
      return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);
    } finally {
      clearTimeout(timeout);
    }
  }
};
