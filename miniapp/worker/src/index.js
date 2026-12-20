const ALLOWED = new Set(["BTC-USDT","ETH-USDT","BNB-USDT","SOL-USDT","XRP-USDT","DOGE-USDT","ADA-USDT","AVAX-USDT","LINK-USDT","LTC-USDT","TRX-USDT","DOT-USDT","BCH-USDT","SUI-USDT"]);
const INTERVALS = new Set(["1h","4h","1d","1w"]);
const TICKER_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/ticker";
const KLINES_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";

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
async function cachedFetch(requestUrl, cacheKey, headers, ctx, transform) {
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) return json(await cached.json(),200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"HIT"});
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),8000);
  try {
    const upstream = await fetch(requestUrl,{method:"GET",headers:{"Accept":"application/json"},signal:controller.signal});
    if (!upstream.ok) return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);
    const payload = await upstream.json();
    if (String(payload.code) !== "0") return json({error:"upstream_business_error",upstream_code:payload.code},502,headers);
    const result = transform(payload);
    if (result.error) return json(result,502,headers);
    const responseHeaders = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=10, s-maxage=10"};
    ctx.waitUntil(cache.put(cacheKey,new Response(JSON.stringify(result),{headers:responseHeaders})));
    return json(result,200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"MISS"});
  } catch (error) {
    return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);
  } finally {
    clearTimeout(timeout);
  }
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
    if (request.method !== "GET") return json({error:"not_found"},404,headers);
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return json({error:"origin_not_allowed"},403,headers);

    if (url.pathname === "/api/v1/ticker") {
      const requested = (url.searchParams.get("symbols") || [...ALLOWED].join(",")).split(",").map(x=>x.trim().toUpperCase()).filter(Boolean);
      const symbols = [...new Set(requested)];
      if (symbols.length !== ALLOWED.size || symbols.some(x=>!ALLOWED.has(x)) || [...ALLOWED].some(x=>!symbols.includes(x))) return json({error:"invalid_symbols"},400,headers);
      const cacheUrl = new URL(request.url);
      cacheUrl.search = "?symbols="+symbols.slice().sort().join(",");
      const cacheKey = new Request(cacheUrl.toString(),{method:"GET"});
      const upstreamUrl = TICKER_UPSTREAM;
      return cachedFetch(upstreamUrl,cacheKey,headers,ctx,payload=>{
        const rows = Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]);
        const wanted = new Set(symbols);
        const items = rows.filter(row=>row&&wanted.has(row.symbol)).map(row=>({
          symbol:row.symbol,last_price:Number(row.lastPrice),change_24h_pct:Number(row.priceChangePercent),
          bid_price:Number(row.bidPrice),ask_price:Number(row.askPrice)
        })).filter(row=>Number.isFinite(row.last_price)&&row.last_price>0&&Number.isFinite(row.change_24h_pct));
        if (items.length !== symbols.length) return {error:"incomplete_upstream_data",received:items.length,requested:symbols.length};
        return {source:"BingX public USDⓢ-M ticker",observed_at:new Date().toISOString(),items};
      });
    }

    if (url.pathname === "/api/v1/klines") {
      const symbol=(url.searchParams.get("symbol")||"").trim().toUpperCase();
      const interval=(url.searchParams.get("interval")||"4h").trim();
      const limitRaw=url.searchParams.get("limit")||"100";
      const limit=Number(limitRaw);
      if (!ALLOWED.has(symbol) || !INTERVALS.has(interval) || !Number.isInteger(limit) || limit<50 || limit>200) return json({error:"invalid_kline_parameters"},400,headers);
      const cacheUrl=new URL(request.url);
      cacheUrl.search="?symbol="+symbol+"&interval="+interval+"&limit="+limit;
      const cacheKey=new Request(cacheUrl.toString(),{method:"GET"});
      const upstreamUrl=KLINES_UPSTREAM+"?symbol="+encodeURIComponent(symbol)+"&interval="+encodeURIComponent(interval)+"&limit="+limit;
      return cachedFetch(upstreamUrl,cacheKey,headers,ctx,payload=>{
        if (!Array.isArray(payload.data)) return {error:"invalid_kline_payload"};
        const items=payload.data.map(row=>({
          time:Number(row.time),open:Number(row.open),high:Number(row.high),low:Number(row.low),close:Number(row.close),volume:Number(row.volume)
        })).filter(row=>Number.isFinite(row.time)&&Number.isFinite(row.open)&&Number.isFinite(row.high)&&Number.isFinite(row.low)&&Number.isFinite(row.close)&&Number.isFinite(row.volume)&&row.open>0&&row.high>0&&row.low>0&&row.close>0&&row.high>=Math.max(row.open,row.close,row.low)&&row.low<=Math.min(row.open,row.close,row.high));
        if (items.length<50) return {error:"insufficient_valid_klines",received:items.length};
        items.sort((a,b)=>a.time-b.time);
        return {source:"BingX public USDⓢ-M klines",symbol,interval,observed_at:new Date().toISOString(),items};
      });
    }
    return json({error:"not_found"},404,headers);
  }
};
