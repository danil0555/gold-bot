const GOLD_SYMBOL = "NCCOGOLD2USD-USDT";
const GOLD_INTERVALS = new Set(["1m","3m","5m","15m","4h"]);
const CONTRACTS_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/contracts";
const GOLD_SCHEDULE_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v1/quote/tradingSchedule";
const ALLOWED = new Set(["BTC-USDT","ETH-USDT","BNB-USDT","SOL-USDT","XRP-USDT","DOGE-USDT","ADA-USDT","AVAX-USDT","LINK-USDT","LTC-USDT","TRX-USDT","DOT-USDT","BCH-USDT","SUI-USDT"]);
const INTERVALS = new Set(["1m","5m","15m","30m","1h","4h","1d","1w"]);
const TICKER_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/ticker";
const KLINES_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v3/quote/klines";
const DEPTH_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/depth";
const TRADES_UPSTREAM = "https://open-api.bingx.com/openApi/swap/v2/quote/trades";
function corsHeaders(origin,allowedOrigin){const headers={"Vary":"Origin","Cache-Control":"no-store"};if(origin&&allowedOrigin&&origin===allowedOrigin){headers["Access-Control-Allow-Origin"]=allowedOrigin;headers["Access-Control-Allow-Methods"]="GET, OPTIONS";headers["Access-Control-Allow-Headers"]="Accept, Content-Type, X-Telegram-Init-Data, Authorization, Cache-Control, Pragma";}return headers;}
function json(data,status,headers){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}});}
const RATE_LIMIT_COOLDOWN_SECONDS=30;
async function rateLimitCooldown(cache,cacheKey,headers,source){
const payload={error:"upstream_rate_limited",retry_after_seconds:RATE_LIMIT_COOLDOWN_SECONDS,source};
await cache.put(cacheKey,new Response(JSON.stringify(payload),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=30, s-maxage=30"}}));
return json(payload,503,{...headers,"Retry-After":String(RATE_LIMIT_COOLDOWN_SECONDS),"X-Data-Cache":"COOLDOWN"});
}
async function cachedResponse(cached,headers){
const payload=await cached.json();
if(payload&&payload.error==="upstream_rate_limited")return json(payload,503,{...headers,"Retry-After":String(payload.retry_after_seconds||RATE_LIMIT_COOLDOWN_SECONDS),"X-Data-Cache":"COOLDOWN"});
return json(payload,200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"HIT"});
}
async function cachedFetch(requestUrl,cacheKey,headers,ctx,transform){const cache=caches.default,cached=await cache.match(cacheKey);if(cached)return cachedResponse(cached,headers);const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);try{const upstream=await fetch(requestUrl,{method:"GET",headers:{"Accept":"application/json"},signal:controller.signal});if(!upstream.ok){if(upstream.status===418||upstream.status===429)return rateLimitCooldown(cache,cacheKey,headers,"http_"+upstream.status);return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);}const payload=await upstream.json();if(String(payload.code)==="100410")return rateLimitCooldown(cache,cacheKey,headers,"bingx_100410");if(String(payload.code)!=="0")return json({error:"upstream_business_error",upstream_code:payload.code},502,headers);const result=transform(payload);if(result.error)return json(result,502,headers);const responseHeaders={"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=10, s-maxage=10"};ctx.waitUntil(cache.put(cacheKey,new Response(JSON.stringify(result),{headers:responseHeaders})));return json(result,200,{...headers,"Cache-Control":"public, max-age=10, s-maxage=10","X-Data-Cache":"MISS"});}catch(error){return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);}finally{clearTimeout(timeout);}}
export default {async fetch(request,env,ctx){const url=new URL(request.url),origin=request.headers.get("Origin")||"",headers=corsHeaders(origin,env.APP_ORIGIN||"");if(request.method==="OPTIONS"){if(!origin||origin!==(env.APP_ORIGIN||""))return json({error:"origin_not_allowed"},403,headers);return new Response(null,{status:204,headers});}if(request.method!=="GET")return json({error:"not_found"},404,headers);if(!env.APP_ORIGIN||origin!==env.APP_ORIGIN)return json({error:"origin_not_allowed"},403,headers);
// Private signal API: fixed upstream, strict path allowlist, no caching, no redirects.
if(url.pathname.startsWith("/api/v1/me/signals")){
const signalPath=/^\/api\/v1\/me\/signals\/(?:active|history|[0-9]+(?:\/events)?)$/.test(url.pathname);
if(!signalPath)return json({error:"not_found"},404,{...headers,"Cache-Control":"no-store, private"});
if(!env.FADEHOST_API_ORIGIN)return json({error:"signal_api_upstream_not_configured"},503,{...headers,"Cache-Control":"no-store, private"});
let upstreamBase;try{upstreamBase=new URL(env.FADEHOST_API_ORIGIN);}catch(_){return json({error:"signal_api_upstream_invalid"},503,{...headers,"Cache-Control":"no-store, private"});}
if(upstreamBase.protocol!=="https:"||upstreamBase.username||upstreamBase.password||upstreamBase.pathname!=="/"||upstreamBase.search||upstreamBase.hash)return json({error:"signal_api_upstream_invalid"},503,{...headers,"Cache-Control":"no-store, private"});
const upstreamUrl=new URL(url.pathname+url.search,upstreamBase);
const forwardedHeaders=new Headers({"Accept":"application/json"});
for(const name of ["X-Telegram-Init-Data","Authorization"]){const value=request.headers.get(name);if(value)forwardedHeaders.set(name,value);}
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
try{
const upstream=await fetch(upstreamUrl.toString(),{method:"GET",headers:forwardedHeaders,redirect:"manual",cache:"no-store",signal:controller.signal});
if(upstream.status>=300&&upstream.status<400)return json({error:"signal_api_redirect_blocked"},502,{...headers,"Cache-Control":"no-store, private"});
const responseHeaders={...headers,"Cache-Control":"no-store, private","Pragma":"no-cache","X-Content-Type-Options":"nosniff"};
const contentType=upstream.headers.get("Content-Type");if(contentType)responseHeaders["Content-Type"]=contentType;
const body=await upstream.arrayBuffer();
return new Response(body,{status:upstream.status,headers:responseHeaders});
}catch(error){return json({error:error&&error.name==="AbortError"?"signal_api_timeout":"signal_api_unavailable"},502,{...headers,"Cache-Control":"no-store, private","Pragma":"no-cache"});}
finally{clearTimeout(timeout);}
}
// Isolated GOLD(XAU) research routes. Fixed contract symbol; no arbitrary upstream proxy.
if(url.pathname==="/api/v1/gold/contract"){
const upstreamUrl=CONTRACTS_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL);
return cachedFetch(upstreamUrl,new Request(new URL("/api/v1/gold/contract",request.url)),headers,ctx,payload=>{
const rows=Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]);
const row=rows.find(item=>item&&item.symbol===GOLD_SYMBOL);
if(!row)return {error:"gold_contract_not_listed",symbol:GOLD_SYMBOL};
if(Number(row.status)!==1)return {error:"gold_contract_not_active",symbol:GOLD_SYMBOL,status:row.status??null};
const contractSize=Number(row.size),quantityPrecision=Number(row.quantityPrecision),pricePrecision=Number(row.pricePrecision),makerFeeRate=Number(row.makerFeeRate),takerFeeRate=Number(row.takerFeeRate),minQuantity=Number(row.tradeMinQuantity),minNotionalUsdt=Number(row.tradeMinUSDT);const metadata={contract_size:Number.isFinite(contractSize)&&contractSize>0?contractSize:null,quantity_precision:Number.isInteger(quantityPrecision)&&quantityPrecision>=0?quantityPrecision:null,price_precision:Number.isInteger(pricePrecision)&&pricePrecision>=0?pricePrecision:null,maker_fee_rate:Number.isFinite(makerFeeRate)&&makerFeeRate>=0?makerFeeRate:null,taker_fee_rate:Number.isFinite(takerFeeRate)&&takerFeeRate>=0?takerFeeRate:null,min_quantity:Number.isFinite(minQuantity)&&minQuantity>0?minQuantity:null,min_notional_usdt:Number.isFinite(minNotionalUsdt)&&minNotionalUsdt>0?minNotionalUsdt:null};const executionMetadataReady=Object.values(metadata).every(value=>value!==null);return {source:"BingX public contract metadata",observed_at:new Date().toISOString(),symbol:row.symbol,display_name:row.displayName||row.display_name||row.name||null,status:Number(row.status),contract_type:row.contractType??row.type??null,...metadata,execution_metadata_ready:executionMetadataReady};
});
}
if(url.pathname==="/api/v1/gold/klines"){
const contractCheck=await cachedFetch(CONTRACTS_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL),new Request(new URL("/api/v1/gold/contract",request.url)),headers,ctx,payload=>{const rows=Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]);const row=rows.find(item=>item&&item.symbol===GOLD_SYMBOL);if(!row)return {error:"gold_contract_not_listed",symbol:GOLD_SYMBOL};if(Number(row.status)!==1)return {error:"gold_contract_not_active",symbol:GOLD_SYMBOL,status:row.status??null};return {symbol:row.symbol,status:Number(row.status)};});
if(!contractCheck.ok)return contractCheck;
const interval=(url.searchParams.get("interval")||"1m").trim(),limit=Number(url.searchParams.get("limit")||"240");
if(!GOLD_INTERVALS.has(interval)||!Number.isInteger(limit)||limit<55||limit>500)return json({error:"invalid_gold_kline_parameters"},400,headers);
const cacheUrl=new URL(request.url);cacheUrl.search="?interval="+interval+"&limit="+limit;
const upstreamUrl=KLINES_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL)+"&interval="+encodeURIComponent(interval)+"&limit="+limit;
return cachedFetch(upstreamUrl,new Request(cacheUrl.toString()),headers,ctx,payload=>{
if(!Array.isArray(payload.data))return {error:"invalid_gold_kline_payload"};
const items=payload.data.map(row=>({time:Number(row.time),open:Number(row.open),high:Number(row.high),low:Number(row.low),close:Number(row.close),volume:Number(row.volume)})).filter(row=>Number.isFinite(row.time)&&Number.isFinite(row.open)&&Number.isFinite(row.high)&&Number.isFinite(row.low)&&Number.isFinite(row.close)&&Number.isFinite(row.volume)&&row.open>0&&row.high>=Math.max(row.open,row.close,row.low)&&row.low<=Math.min(row.open,row.close,row.high));
if(items.length<55)return {error:"insufficient_gold_klines",received:items.length};
items.sort((a,b)=>a.time-b.time);
return {source:"BingX public GOLD(XAU) USDⓢ-M klines",symbol:GOLD_SYMBOL,interval,observed_at:new Date().toISOString(),items};
});
}
if(url.pathname==="/api/v1/gold/schedule"){
return cachedFetch(GOLD_SCHEDULE_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL),new Request(new URL("/api/v1/gold/schedule",request.url)),headers,ctx,payload=>{
const rows=Array.isArray(payload.data)?payload.data:[];const row=rows.find(item=>item&&item.symbol===GOLD_SYMBOL);
if(!row)return {error:"gold_schedule_not_available",symbol:GOLD_SYMBOL};
if(!["open","close","pause"].includes(row.marketStatus))return {error:"invalid_gold_market_status",market_status:row.marketStatus??null};
return {source:"BingX public TradFi trading schedule",symbol:row.symbol,contract_type:row.contractType??null,market_status:row.marketStatus,time_zone:row.timeZone??null,update_time:row.updateTime??null,sessions:Array.isArray(row.sessions)?row.sessions:[]};
});
}
if(url.pathname==="/api/v1/gold/quote"){
// Verify the fixed contract against BingX metadata before exposing executable Bid/Ask.
const contractResponse=await cachedFetch(CONTRACTS_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL),new Request(new URL("/api/v1/gold/contract",request.url)),headers,ctx,payload=>{
const rows=Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]);
const row=rows.find(item=>item&&item.symbol===GOLD_SYMBOL);
if(!row)return {error:"gold_contract_not_listed",symbol:GOLD_SYMBOL};
if(Number(row.status)!==1)return {error:"gold_contract_not_active",symbol:GOLD_SYMBOL,status:row.status??null};
return {symbol:row.symbol,status:Number(row.status)};
});
if(!contractResponse.ok)return contractResponse;
const contract=await contractResponse.json();
if(contract.symbol!==GOLD_SYMBOL)return json({error:"gold_contract_not_verified"},503,headers);
const scheduleResponse=await cachedFetch(GOLD_SCHEDULE_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL),new Request(new URL("/api/v1/gold/schedule",request.url)),headers,ctx,payload=>{const rows=Array.isArray(payload.data)?payload.data:[];const row=rows.find(item=>item&&item.symbol===GOLD_SYMBOL);if(!row)return {error:"gold_schedule_not_available",symbol:GOLD_SYMBOL};if(!["open","close","pause"].includes(row.marketStatus))return {error:"invalid_gold_market_status",market_status:row.marketStatus??null};return {symbol:row.symbol,contract_type:row.contractType??null,market_status:row.marketStatus,time_zone:row.timeZone??null,update_time:row.updateTime??null,sessions:Array.isArray(row.sessions)?row.sessions:[]};});
if(!scheduleResponse.ok)return scheduleResponse;
const schedule=await scheduleResponse.json();if(schedule.market_status!=="open")return json({error:"gold_market_not_open",market_status:schedule.market_status,symbol:GOLD_SYMBOL},503,headers);
const key=new Request(new URL("/api/v1/gold/quote",request.url));
const cache=caches.default,cached=await cache.match(key);
if(cached){const payload=await cached.json();return json(payload,200,{...headers,"Cache-Control":"public, max-age=1, s-maxage=1","X-Data-Cache":"HIT"});}
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
try{
const upstream=await fetch(DEPTH_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL)+"&limit=5",{method:"GET",headers:{"Accept":"application/json"},signal:controller.signal});
if(!upstream.ok){if(upstream.status===418||upstream.status===429)return rateLimitCooldown(cache,key,headers,"http_"+upstream.status);return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);}
const payload=await upstream.json();
if(String(payload.code)==="100410")return rateLimitCooldown(cache,key,headers,"bingx_100410");
if(String(payload.code)!=="0"||!payload.data||!Array.isArray(payload.data.bids)||!Array.isArray(payload.data.asks))return json({error:"invalid_gold_quote_payload"},502,headers);
const clean=rows=>rows.map(level=>[Number(level[0]),Number(level[1])]).filter(x=>Number.isFinite(x[0])&&x[0]>0&&Number.isFinite(x[1])&&x[1]>0);
const bids=clean(payload.data.bids),asks=clean(payload.data.asks),observedMs=Number(payload.data.T);
if(!bids.length||!asks.length)return json({error:"missing_gold_best_bid_ask"},502,headers);
if(!Number.isFinite(observedMs)||observedMs<=0)return json({error:"missing_gold_quote_timestamp"},502,headers);
const quoteAgeMs=Date.now()-observedMs;
if(quoteAgeMs < -5000 || quoteAgeMs > 10000)return json({error:"stale_gold_quote",quote_age_ms:quoteAgeMs,max_age_ms:10000},502,headers);
const bestBid=Math.max(...bids.map(x=>x[0])),bestAsk=Math.min(...asks.map(x=>x[0]));
if(bestAsk<bestBid)return json({error:"crossed_gold_order_book"},502,headers);
const result={source:"BingX public GOLD(XAU) USDⓢ-M order book",symbol:GOLD_SYMBOL,bid:bestBid,ask:bestAsk,bid_size:bids.find(x=>x[0]===bestBid)[1],ask_size:asks.find(x=>x[0]===bestAsk)[1],exchange_timestamp:observedMs,quote_age_ms:quoteAgeMs,max_age_ms:10000,observed_at:new Date().toISOString(),timestamp_source:"bingx_exchange_event_time"};
ctx.waitUntil(cache.put(key,new Response(JSON.stringify(result),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=1, s-maxage=1"}})));
return json(result,200,{...headers,"Cache-Control":"public, max-age=1, s-maxage=1","X-Data-Cache":"MISS"});
}catch(error){return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);}finally{clearTimeout(timeout);}
}
if(url.pathname==="/api/v1/gold/depth"){
const limit=Number(url.searchParams.get("limit")||"20");
if(![5,10,20,50,100].includes(limit))return json({error:"invalid_gold_depth_parameters"},400,headers);
const keyUrl=new URL(request.url);keyUrl.search="?limit="+limit;const key=new Request(keyUrl.toString());
const cache=caches.default,cached=await cache.match(key);if(cached)return cachedResponse(cached,headers);
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
try{
const upstream=await fetch(DEPTH_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL)+"&limit="+limit,{headers:{"Accept":"application/json"},signal:controller.signal});
if(!upstream.ok){if(upstream.status===418||upstream.status===429)return rateLimitCooldown(cache,key,headers,"http_"+upstream.status);return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);}
const payload=await upstream.json();if(String(payload.code)==="100410")return rateLimitCooldown(cache,key,headers,"bingx_100410");
if(String(payload.code)!=="0"||!payload.data||!Array.isArray(payload.data.bids)||!Array.isArray(payload.data.asks))return json({error:"invalid_gold_depth_payload"},502,headers);
const clean=rows=>rows.map(level=>[Number(level[0]),Number(level[1])]).filter(x=>Number.isFinite(x[0])&&x[0]>0&&Number.isFinite(x[1])&&x[1]>0);
const bids=clean(payload.data.bids),asks=clean(payload.data.asks),observedMs=Number(payload.data.T);
if(bids.length<5||asks.length<5)return json({error:"insufficient_gold_depth_levels"},502,headers);
if(!Number.isFinite(observedMs)||observedMs<=0)return json({error:"missing_gold_depth_timestamp"},502,headers);
const result={source:"BingX public GOLD(XAU) USDⓢ-M order book",symbol:GOLD_SYMBOL,observed_at:new Date(observedMs).toISOString(),timestamp_source:"bingx_exchange_event_time",bids,asks};
ctx.waitUntil(cache.put(key,new Response(JSON.stringify(result),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=1, s-maxage=1"}})));
return json(result,200,{...headers,"Cache-Control":"public, max-age=1, s-maxage=1","X-Data-Cache":"MISS"});
}catch(error){return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);}finally{clearTimeout(timeout);}
}
if(url.pathname==="/api/v1/derivatives-context"){
const symbol=(url.searchParams.get("symbol")||"").trim().toUpperCase();
if(!ALLOWED.has(symbol))return json({error:"invalid_derivatives_symbol"},400,headers);
const key=new Request(new URL("/api/v1/derivatives-context?symbol="+encodeURIComponent(symbol),request.url));
const cache=caches.default,cached=await cache.match(key);
if(cached)return cachedResponse(cached,headers);
const premiumUrl="https://open-api.bingx.com/openApi/swap/v2/quote/premiumIndex?symbol="+encodeURIComponent(symbol);
const oiUrl="https://open-api.bingx.com/openApi/swap/v2/quote/openInterest?symbol="+encodeURIComponent(symbol);
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
const read=async upstreamUrl=>{try{const response=await fetch(upstreamUrl,{method:"GET",headers:{"Accept":"application/json"},signal:controller.signal});if(!response.ok)return {error:response.status===418||response.status===429?"rate_limited":"upstream_http_"+response.status};const payload=await response.json();if(String(payload.code)!=="0")return {error:String(payload.code)==="100410"?"rate_limited":"upstream_business_error"};return {data:payload.data};}catch(error){return {error:error&&error.name==="AbortError"?"timeout":"unavailable"};}};
try{
const [premiumResult,oiResult]=await Promise.all([read(premiumUrl),read(oiUrl)]);
if(premiumResult.error==="rate_limited"||oiResult.error==="rate_limited")return rateLimitCooldown(cache,key,headers,"derivatives_rate_limited");
const now=Date.now(),result={source:"BingX public derivatives context",symbol,observed_at:new Date(now).toISOString(),funding:null,open_interest:null,availability:{funding:"unavailable",open_interest:"unavailable"}};
const premiumRows=Array.isArray(premiumResult.data)?premiumResult.data:(premiumResult.data&&typeof premiumResult.data==="object"?[premiumResult.data]:[]);
const premium=premiumRows.find(row=>row&&row.symbol===symbol);
if(premium){
const mark=Number(premium.markPrice),index=Number(premium.indexPrice),rate=Number(premium.lastFundingRate),next=Number(premium.nextFundingTime),updated=Number(premium.updateTime),interval=Number(premium.fundingIntervalHours);
const age=now-updated;
if(Number.isFinite(mark)&&mark>0&&Number.isFinite(index)&&index>0&&Number.isFinite(rate)&&Number.isFinite(updated)&&updated>0&&age>=-5000&&age<=120000&&[1,2,4,8].includes(interval)){
result.funding={mark_price:mark,index_price:index,last_funding_rate:rate,next_funding_time:Number.isFinite(next)&&next>0?next:null,funding_interval_hours:interval,exchange_timestamp:updated,age_ms:age};
result.availability.funding="available";
}else result.availability.funding="stale_or_invalid";
}else result.availability.funding=premiumResult.error||"symbol_missing";
const oiRows=Array.isArray(oiResult.data)?oiResult.data:(oiResult.data&&typeof oiResult.data==="object"?[oiResult.data]:[]);
const oi=oiRows.find(row=>row&&row.symbol===symbol);
if(oi){
const value=Number(oi.openInterest),timestamp=Number(oi.time),age=now-timestamp;
if(Number.isFinite(value)&&value>=0&&Number.isFinite(timestamp)&&timestamp>0&&age>=-5000&&age<=120000){
result.open_interest={notional:value,unit:"USDT",exchange_timestamp:timestamp,age_ms:age};
result.availability.open_interest="available";
}else result.availability.open_interest="stale_or_invalid";
}else result.availability.open_interest=oiResult.error||"symbol_missing";
if(result.availability.funding!=="available"&&result.availability.open_interest!=="available")return json({error:"derivatives_context_unavailable",availability:result.availability},502,headers);
ctx.waitUntil(cache.put(key,new Response(JSON.stringify(result),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=15, s-maxage=15"}})));
return json(result,200,{...headers,"Cache-Control":"public, max-age=15, s-maxage=15","X-Data-Cache":"MISS"});
}finally{clearTimeout(timeout);}
}
if(url.pathname==="/api/v1/gold/trades"){
const limit=Number(url.searchParams.get("limit")||"100");
if(![50,100,250,500].includes(limit))return json({error:"invalid_trade_parameters"},400,headers);
const cacheUrl=new URL(request.url);cacheUrl.search="?limit="+limit;const key=new Request(cacheUrl.toString());
return cachedFetch(TRADES_UPSTREAM+"?symbol="+encodeURIComponent(GOLD_SYMBOL)+"&limit="+limit,key,headers,ctx,payload=>{
if(!Array.isArray(payload.data))return {error:"invalid_trade_payload"};
const items=payload.data.map(row=>{
if(!row||typeof row!=="object")return null;
const id=String(row.fillId??"").trim(),price=Number(row.price),qty=Number(row.qty),time=Number(row.time),rawBuyerMaker=row.isBuyerMaker,quoteQty=Number(row.quoteQty);
// GOLD CVD is reported only when BingX supplies explicit quote-currency notional.
// Do not infer USDT notional from price*contract quantity for this commodity contract.
if(!id||!Number.isFinite(price)||price<=0||!Number.isFinite(qty)||qty<=0||!Number.isFinite(time)||time<=0||typeof rawBuyerMaker!=="boolean"||!Number.isFinite(quoteQty)||quoteQty<=0)return null;
return {id,price,qty,quote_qty:quoteQty,time,aggressor_side:rawBuyerMaker?"SELL":"BUY"};
}).filter(Boolean);
if(!items.length)return {error:"no_valid_recent_trades"};
items.sort((a,b)=>a.time-b.time);
const recent=items.slice(-limit);
return {source:"BingX public USDⓢ-M recent trades with explicit quoteQty",symbol:GOLD_SYMBOL,quote_unit:"USDT",observed_at:new Date().toISOString(),latest_trade_at:recent[recent.length-1].time,items:recent};
});}
if(url.pathname==="/api/v1/trades"){
const symbol=(url.searchParams.get("symbol")||"").trim().toUpperCase(),limit=Number(url.searchParams.get("limit")||"100");
if(!ALLOWED.has(symbol)||![50,100,250,500].includes(limit))return json({error:"invalid_trade_parameters"},400,headers);
const cacheUrl=new URL(request.url);cacheUrl.search="?symbol="+symbol+"&limit="+limit;const key=new Request(cacheUrl.toString());
return cachedFetch(TRADES_UPSTREAM+"?symbol="+encodeURIComponent(symbol)+"&limit="+limit,key,headers,ctx,payload=>{
if(!Array.isArray(payload.data))return {error:"invalid_trade_payload"};
const items=payload.data.map(row=>{
if(!row||typeof row!=="object")return null;
const id=String(row.fillId??"").trim(),price=Number(row.price),qty=Number(row.qty),time=Number(row.time),rawBuyerMaker=row.isBuyerMaker;
if(!id||!Number.isFinite(price)||price<=0||!Number.isFinite(qty)||qty<=0||!Number.isFinite(time)||time<=0||typeof rawBuyerMaker!=="boolean")return null;
const rawQuoteQty=Number(row.quoteQty),quoteQty=Number.isFinite(rawQuoteQty)&&rawQuoteQty>0?rawQuoteQty:price*qty;
if(!Number.isFinite(quoteQty)||quoteQty<=0)return null;
return {id,price,qty,quote_qty:quoteQty,time,aggressor_side:rawBuyerMaker?"SELL":"BUY"};
}).filter(Boolean);
if(!items.length)return {error:"no_valid_recent_trades"};
items.sort((a,b)=>a.time-b.time);
const recent=items.slice(-limit);
return {source:"BingX public USDⓢ-M recent trades",symbol,observed_at:new Date().toISOString(),latest_trade_at:recent[recent.length-1].time,items:recent};
});}
if(url.pathname==="/api/v1/ticker"){const requested=(url.searchParams.get("symbols")||[...ALLOWED].join(",")).split(",").map(x=>x.trim().toUpperCase()).filter(Boolean),symbols=[...new Set(requested)];if(symbols.length!==ALLOWED.size||symbols.some(x=>!ALLOWED.has(x))||[...ALLOWED].some(x=>!symbols.includes(x)))return json({error:"invalid_symbols"},400,headers);const cacheUrl=new URL(request.url);cacheUrl.search="?symbols="+symbols.slice().sort().join(",");return cachedFetch(TICKER_UPSTREAM,new Request(cacheUrl.toString(),{method:"GET"}),headers,ctx,payload=>{const rows=Array.isArray(payload.data)?payload.data:(payload.data&&typeof payload.data==="object"?[payload.data]:[]),wanted=new Set(symbols),items=rows.filter(row=>row&&wanted.has(row.symbol)).map(row=>({symbol:row.symbol,last_price:Number(row.lastPrice),change_24h_pct:Number(row.priceChangePercent),bid_price:Number(row.bidPrice),ask_price:Number(row.askPrice)})).filter(row=>Number.isFinite(row.last_price)&&row.last_price>0&&Number.isFinite(row.change_24h_pct));if(items.length!==symbols.length)return {error:"incomplete_upstream_data",received:items.length,requested:symbols.length};return {source:"BingX public USDⓢ-M ticker",observed_at:new Date().toISOString(),items};});}
if(url.pathname==="/api/v1/depth"){
const symbol=(url.searchParams.get("symbol")||"").trim().toUpperCase(),limit=Number(url.searchParams.get("limit")||"20");
if(!ALLOWED.has(symbol)||![5,10,20,50,100].includes(limit))return json({error:"invalid_depth_parameters"},400,headers);
const keyUrl=new URL(request.url);keyUrl.search="?symbol="+symbol+"&limit="+limit;const key=new Request(keyUrl.toString());
const cache=caches.default,cached=await cache.match(key);if(cached)return cachedResponse(cached,headers);
const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
try{const upstream=await fetch(DEPTH_UPSTREAM+"?symbol="+encodeURIComponent(symbol)+"&limit="+limit,{headers:{"Accept":"application/json"},signal:controller.signal});
if(!upstream.ok){if(upstream.status===418||upstream.status===429)return rateLimitCooldown(cache,key,headers,"http_"+upstream.status);return json({error:"upstream_http_error",upstream_status:upstream.status},502,headers);}
const payload=await upstream.json();if(String(payload.code)==="100410")return rateLimitCooldown(cache,key,headers,"bingx_100410");if(String(payload.code)!=="0"||!payload.data||!Array.isArray(payload.data.bids)||!Array.isArray(payload.data.asks))return json({error:"invalid_depth_payload"},502,headers);
const clean=rows=>rows.map(level=>[Number(level[0]),Number(level[1])]).filter(x=>Number.isFinite(x[0])&&x[0]>0&&Number.isFinite(x[1])&&x[1]>0);
const bids=clean(payload.data.bids),asks=clean(payload.data.asks);if(bids.length<5||asks.length<5)return json({error:"insufficient_depth_levels"},502,headers);
const observedMs=Number(payload.data.T);if(!Number.isFinite(observedMs)||observedMs<=0)return json({error:"missing_depth_timestamp"},502,headers);const result={source:"BingX public USDⓢ-M order book",symbol,observed_at:new Date(observedMs).toISOString(),timestamp_source:"bingx_exchange_event_time",bids,asks};
ctx.waitUntil(caches.default.put(key,new Response(JSON.stringify(result),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=1, s-maxage=1"}})));
return json(result,200,{...headers,"Cache-Control":"public, max-age=1, s-maxage=1","X-Data-Cache":"MISS"});
}catch(error){return json({error:error&&error.name==="AbortError"?"upstream_timeout":"upstream_unavailable"},502,headers);}finally{clearTimeout(timeout);}
}
if(url.pathname==="/api/v1/klines"){const symbol=(url.searchParams.get("symbol")||"").trim().toUpperCase(),interval=(url.searchParams.get("interval")||"15m").trim(),limit=Number(url.searchParams.get("limit")||"120");if(!ALLOWED.has(symbol)||!INTERVALS.has(interval)||!Number.isInteger(limit)||limit<50||limit>200)return json({error:"invalid_kline_parameters"},400,headers);const cacheUrl=new URL(request.url);cacheUrl.search="?symbol="+symbol+"&interval="+interval+"&limit="+limit;const upstreamUrl=KLINES_UPSTREAM+"?symbol="+encodeURIComponent(symbol)+"&interval="+encodeURIComponent(interval)+"&limit="+limit;return cachedFetch(upstreamUrl,new Request(cacheUrl.toString(),{method:"GET"}),headers,ctx,payload=>{if(!Array.isArray(payload.data))return {error:"invalid_kline_payload"};const items=payload.data.map(row=>({time:Number(row.time),open:Number(row.open),high:Number(row.high),low:Number(row.low),close:Number(row.close),volume:Number(row.volume)})).filter(row=>Number.isFinite(row.time)&&Number.isFinite(row.open)&&Number.isFinite(row.high)&&Number.isFinite(row.low)&&Number.isFinite(row.close)&&Number.isFinite(row.volume)&&row.open>0&&row.high>=Math.max(row.open,row.close,row.low)&&row.low<=Math.min(row.open,row.close,row.high));if(items.length<50)return {error:"insufficient_valid_klines",received:items.length};items.sort((a,b)=>a.time-b.time);return {source:"BingX public USDⓢ-M klines",symbol,interval,observed_at:new Date().toISOString(),items};});}
return json({error:"not_found"},404,headers);}};
