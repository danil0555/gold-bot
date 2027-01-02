import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("./src/index.js",import.meta.url),"utf8");
const wrangler=await readFile(new URL("./wrangler.toml",import.meta.url),"utf8");
assert.doesNotMatch(wrangler,/^\\s*FADEHOST_API_ORIGIN\\s*=/m,"protected FadeHost origin must remain unset by default");
const {default:worker}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const cacheEntries=new Map();
globalThis.caches={default:{async match(key){const item=cacheEntries.get(key.url);return item?item.clone():undefined;},async put(key,value){cacheEntries.set(key.url,value.clone());}}};
const origin="https://miniapp.example",symbols=["BTC","ETH","BNB","SOL","XRP","DOGE","ADA","AVAX","LINK","LTC","TRX","DOT","BCH","SUI"].map(x=>x+"-USDT");
let upstreamCalls=0;
globalThis.fetch=async url=>{upstreamCalls++;if(String(url).includes("/depth"))return new Response(JSON.stringify({code:0,data:{T:1700000000000,bids:Array.from({length:20},(_,i)=>[String(100-i),String(i+1)]),asks:Array.from({length:20},(_,i)=>[String(101+i),String(i+2)])}}),{status:200});if(String(url).includes("/klines")){const data=Array.from({length:120},(_,i)=>({time:1700000000000+i*60000,open:String(100+i),high:String(103+i),low:String(99+i),close:String(102+i),volume:"1234"}));return new Response(JSON.stringify({code:0,data}),{status:200});}return new Response(JSON.stringify({code:0,data:symbols.map((symbol,i)=>({symbol,lastPrice:String(100+i),priceChangePercent:String(i-5),bidPrice:String(99+i),askPrice:String(101+i)}))}),{status:200});};
const successfulFetch=globalThis.fetch;
let goldExchangeTime=Date.now();
const env={APP_ORIGIN:origin},ctx={waitUntil(p){p.catch(()=>{});}},req=(path,o=origin,m="GET")=>new Request("https://worker.example"+path,{method:m,headers:{Origin:o}});
let response=await worker.fetch(req("/api/v1/ticker?symbols="+symbols.join(",")),env,ctx);
assert.equal(response.status,200);assert.equal(response.headers.get("Access-Control-Allow-Origin"),origin);
let body=await response.json();assert.equal(body.items.length,14);assert.equal(upstreamCalls,1);
for(const interval of ["1m","5m","15m","30m","1h","4h","1d","1w"]){response=await worker.fetch(req("/api/v1/klines?symbol=BTC-USDT&interval="+interval+"&limit=120"),env,ctx);assert.equal(response.status,200,"interval "+interval);body=await response.json();assert.equal(body.items.length,120);assert.equal(body.interval,interval);assert.equal(body.symbol,"BTC-USDT");}
response=await worker.fetch(req("/api/v1/depth?symbol=BTC-USDT&limit=20"),env,ctx);
assert.equal(response.status,200);body=await response.json();assert.equal(body.bids.length,20);assert.equal(body.asks.length,20);assert.equal(body.symbol,"BTC-USDT");

// Public recent trades: allowlisted symbol, bounded limit, normalized aggressor side and cache.
cacheEntries.clear();let tradeCalls=0;
globalThis.fetch=async url=>{
  tradeCalls++;const parsed=new URL(String(url));
  assert.equal(parsed.pathname,"/openApi/swap/v2/quote/trades");
  assert.equal(parsed.searchParams.get("symbol"),"BTC-USDT");
  assert.equal(parsed.searchParams.get("limit"),"100");
  const base=Date.now();
  return new Response(JSON.stringify({code:0,data:[
    {fillId:"3",price:"102",qty:"2",quoteQty:"204",time:base,isBuyerMaker:false},
    {fillId:"1",price:"100",qty:"1",quoteQty:"100",time:base-2000,isBuyerMaker:true},
    {fillId:"2",price:"101",qty:"1.5",quoteQty:"151.5",time:base-1000,isBuyerMaker:false},
    {id:"bad",price:"0",qty:"1",quoteQty:"0",time:base,isBuyerMaker:false}
  ]}),{status:200});
};
response=await worker.fetch(req("/api/v1/trades?symbol=BTC-USDT&limit=100"),env,ctx);
assert.equal(response.status,200);body=await response.json();
assert.equal(body.symbol,"BTC-USDT");assert.equal(body.items.length,3);
assert.deepEqual(body.items.map(x=>x.id),["1","2","3"]);
assert.deepEqual(body.items.map(x=>x.aggressor_side),["SELL","BUY","BUY"]);
assert.equal(body.items[0].quote_qty,100);assert.equal(body.items[0].id,"1");
assert.equal(body.latest_trade_at,body.items[2].time);
response=await worker.fetch(req("/api/v1/trades?symbol=BTC-USDT&limit=100"),env,ctx);
assert.equal(response.status,200);assert.equal(tradeCalls,1,"recent-trades cache should suppress duplicate upstream calls");
response=await worker.fetch(req("/api/v1/trades?symbol=UNKNOWN-USDT&limit=100"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/trades?symbol=BTC-USDT&limit=999"),env,ctx);assert.equal(response.status,400);
cacheEntries.clear();
globalThis.fetch=async()=>new Response(JSON.stringify({code:0,data:[{fillId:"bad",price:"100",qty:"1",time:Date.now(),isBuyerMaker:"false"},
    {price:"103",qty:"1",quoteQty:"103",time:Date.now(),isBuyerMaker:false}]}),{status:200});
response=await worker.fetch(req("/api/v1/trades?symbol=BTC-USDT&limit=100"),env,ctx);
assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"no_valid_recent_trades");
globalThis.fetch=successfulFetch;



// GOLD recent trades: fixed contract route and explicit quoteQty only (no price*qty fallback).
cacheEntries.clear();let goldTradeCalls=0;
globalThis.fetch=async url=>{
  goldTradeCalls++;const parsed=new URL(String(url));
  assert.equal(parsed.pathname,"/openApi/swap/v2/quote/trades");
  assert.equal(parsed.searchParams.get("symbol"),"NCCOGOLD2USD-USDT");
  assert.equal(parsed.searchParams.get("limit"),"100");
  const base=Date.now();
  return new Response(JSON.stringify({code:0,data:[
    {fillId:"g3",price:"3580",qty:"2",quoteQty:"7160",time:base,isBuyerMaker:false},
    {fillId:"g1",price:"3579",qty:"1",quoteQty:"3579",time:base-2000,isBuyerMaker:true},
    {fillId:"g2",price:"3579.5",qty:"1.5",quoteQty:"5369.25",time:base-1000,isBuyerMaker:false},
    {fillId:"g4",price:"3580",qty:"2",time:base,isBuyerMaker:true}
  ]}),{status:200});
};
response=await worker.fetch(req("/api/v1/gold/trades?limit=100"),env,ctx);
assert.equal(response.status,200);body=await response.json();
assert.equal(body.symbol,"NCCOGOLD2USD-USDT");assert.equal(body.quote_unit,"USDT");assert.equal(body.items.length,3);
assert.deepEqual(body.items.map(x=>x.id),["g1","g2","g3"]);
assert.deepEqual(body.items.map(x=>x.aggressor_side),["SELL","BUY","BUY"]);
assert.equal(body.items[0].quote_qty,3579);
response=await worker.fetch(req("/api/v1/gold/trades?limit=100"),env,ctx);
assert.equal(response.status,200);assert.equal(goldTradeCalls,1,"GOLD recent-trades cache should suppress duplicate upstream calls");
response=await worker.fetch(req("/api/v1/gold/trades?limit=999"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/trades?symbol=NCCOGOLD2USD-USDT&limit=100"),env,ctx);assert.equal(response.status,400,"GOLD must not enter the generic multi-symbol route");
cacheEntries.clear();globalThis.fetch=async()=>new Response(JSON.stringify({code:0,data:[{fillId:"g5",price:"3580",qty:"2",time:Date.now(),isBuyerMaker:false}]}),{status:200});
response=await worker.fetch(req("/api/v1/gold/trades?limit=100"),env,ctx);
assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"no_valid_recent_trades","GOLD must fail closed when explicit quoteQty is absent");
globalThis.fetch=successfulFetch;

// Public derivatives context: current funding/mark/index and quote-notional OI, independently validated.
cacheEntries.clear();let derivativesCalls=[];
globalThis.fetch=async url=>{
 const parsed=new URL(String(url));derivativesCalls.push(parsed.pathname);
 if(parsed.pathname.endsWith("/premiumIndex"))return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",markPrice:"100.5",indexPrice:"100.4",lastFundingRate:"0.0001",nextFundingTime:Date.now()+3600000,fundingIntervalHours:8,updateTime:Date.now()}}),{status:200});
 if(parsed.pathname.endsWith("/openInterest"))return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",openInterest:"1234567.89",time:Date.now()}}),{status:200});
 throw new Error("unexpected derivatives endpoint");
};
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);
assert.equal(response.status,200);body=await response.json();
assert.equal(body.symbol,"BTC-USDT");assert.equal(body.availability.funding,"available");assert.equal(body.availability.open_interest,"available");
assert.equal(body.funding.last_funding_rate,0.0001);assert.equal(body.open_interest.notional,1234567.89);assert.equal(body.open_interest.unit,"USDT");
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);
assert.equal(response.status,200);assert.equal(derivativesCalls.length,2,"derivatives context cache should suppress duplicate upstream calls");
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=UNKNOWN-USDT"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=btc-usdt"),env,ctx);assert.equal(response.status,200,"lowercase symbol input should normalize to the allowlisted market");body=await response.json();assert.equal(body.symbol,"BTC-USDT");
cacheEntries.clear();let partialCalls=0;
globalThis.fetch=async url=>{partialCalls++;const parsed=new URL(String(url));if(parsed.pathname.endsWith("/premiumIndex"))return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",markPrice:"100",indexPrice:"99.9",lastFundingRate:"-0.0002",nextFundingTime:Date.now()+1000,fundingIntervalHours:8,updateTime:Date.now()}}),{status:200});return new Response(JSON.stringify({code:1,data:null}),{status:200});};
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);assert.equal(response.status,200);body=await response.json();
assert.equal(body.availability.funding,"available");assert.notEqual(body.availability.open_interest,"available");assert.equal(body.open_interest,null);
cacheEntries.clear();globalThis.fetch=async url=>{const parsed=new URL(String(url));if(parsed.pathname.endsWith("/premiumIndex"))return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",markPrice:"100",indexPrice:"99",lastFundingRate:"NaN",nextFundingTime:Date.now(),fundingIntervalHours:3,updateTime:Date.now()-500000}}),{status:200});return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",openInterest:"-10",time:Date.now()}}),{status:200});};
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"derivatives_context_unavailable");
globalThis.fetch=successfulFetch;

// A BingX rate limit must activate the shared 30-second cooldown.
cacheEntries.clear();let derivativesRateLimitCalls=0;
globalThis.fetch=async()=>{derivativesRateLimitCalls++;return new Response(JSON.stringify({code:100410}),{status:200});};
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);assert.equal(response.status,503);assert.equal(response.headers.get("Retry-After"),"30");
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);assert.equal(response.status,503);assert.equal(derivativesRateLimitCalls,2,"both upstream resources are fetched in parallel before cooldown is cached");
globalThis.fetch=successfulFetch;

// Independently reject stale funding while preserving a fresh OI snapshot.
cacheEntries.clear();globalThis.fetch=async url=>{
 const parsed=new URL(String(url));
 if(parsed.pathname.endsWith("/premiumIndex"))return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",markPrice:"100",indexPrice:"99",lastFundingRate:"0.0001",nextFundingTime:Date.now()+1000,fundingIntervalHours:8,updateTime:Date.now()-300000}}),{status:200});
 return new Response(JSON.stringify({code:0,data:{symbol:"BTC-USDT",openInterest:"1000",time:Date.now()}}),{status:200});
};
response=await worker.fetch(req("/api/v1/derivatives-context?symbol=BTC-USDT"),env,ctx);assert.equal(response.status,200);body=await response.json();
assert.equal(body.availability.funding,"stale_or_invalid");assert.equal(body.availability.open_interest,"available");assert.equal(body.funding,null);assert.equal(body.open_interest.notional,1000);
globalThis.fetch=successfulFetch;

// GOLD research API: fixed contract only, no user-supplied symbol or arbitrary URL.
cacheEntries.clear();let goldCalls=[];let goldContractStatus="1";let goldMarketStatus="open";
globalThis.fetch=async url=>{
  const u=String(url);goldCalls.push(u);
  if(u.includes("/contracts"))return new Response(JSON.stringify({code:0,data:[{symbol:"NCCOGOLD2USD-USDT",displayName:"GOLD(XAU)-USDT",status:goldContractStatus,size:"1",quantityPrecision:4,pricePrecision:2,makerFeeRate:"0.0002",takerFeeRate:"0.0005",tradeMinQuantity:"0.0006",tradeMinUSDT:"2"}]}),{status:200});
  if(u.includes("tradingSchedule"))return new Response(JSON.stringify({code:0,data:[{symbol:"NCCOGOLD2USD-USDT",contractType:"nonCryptoCommodity",marketStatus:goldMarketStatus,timeZone:"UTC+08:00",sessions:[]}]}),{status:200});
  if(u.includes("/depth"))return new Response(JSON.stringify({code:0,data:{T:goldExchangeTime,bids:Array.from({length:20},(_,i)=>[String(4000-i),String(i+1)]),asks:Array.from({length:20},(_,i)=>[String(4001+i),String(i+2)])}}),{status:200});
  const data=Array.from({length:120},(_,i)=>({time:1700000000000+i*60000,open:String(4000+i),high:String(4003+i),low:String(3999+i),close:String(4002+i),volume:"42"}));
  return new Response(JSON.stringify({code:0,data}),{status:200});
};
response=await worker.fetch(req("/api/v1/gold/contract"),env,ctx);assert.equal(response.status,200);body=await response.json();assert.equal(body.symbol,"NCCOGOLD2USD-USDT");assert.equal(body.display_name,"GOLD(XAU)-USDT");assert.equal(body.contract_size,1);assert.equal(body.quantity_precision,4);assert.equal(body.maker_fee_rate,0.0002);assert.equal(body.taker_fee_rate,0.0005);assert.equal(body.min_quantity,0.0006);assert.equal(body.min_notional_usdt,2);assert.equal(body.execution_metadata_ready,true);
response=await worker.fetch(req("/api/v1/gold/klines?interval=1m&limit=120"),env,ctx);assert.equal(response.status,200);body=await response.json();assert.equal(body.symbol,"NCCOGOLD2USD-USDT");assert.equal(body.items.length,120);
response=await worker.fetch(req("/api/v1/gold/depth?limit=20"),env,ctx);assert.equal(response.status,200);body=await response.json();assert.equal(body.symbol,"NCCOGOLD2USD-USDT");assert.equal(body.bids.length,20);assert.equal(Date.parse(body.observed_at),goldExchangeTime);
response=await worker.fetch(req("/api/v1/gold/quote"),env,ctx);assert.equal(response.status,200);body=await response.json();assert.equal(body.symbol,"NCCOGOLD2USD-USDT");assert.equal(body.bid,4000);assert.equal(body.ask,4001);assert.equal(body.bid_size,1);assert.equal(body.ask_size,2);assert.equal(body.exchange_timestamp,goldExchangeTime);assert.equal(body.timestamp_source,"bingx_exchange_event_time");
response=await worker.fetch(req("/api/v1/gold/schedule"),env,ctx);assert.equal(response.status,200);body=await response.json();assert.equal(body.market_status,"open");assert.equal(body.contract_type,"nonCryptoCommodity");
// Closed/paused TradFi sessions must block the executable quote, even when contract status is active.
goldMarketStatus="close";cacheEntries.clear();response=await worker.fetch(req("/api/v1/gold/quote"),env,ctx);assert.equal(response.status,503);body=await response.json();assert.equal(body.error,"gold_market_not_open");assert.equal(body.market_status,"close");
goldMarketStatus="pause";cacheEntries.clear();response=await worker.fetch(req("/api/v1/gold/quote"),env,ctx);assert.equal(response.status,503);body=await response.json();assert.equal(body.error,"gold_market_not_open");assert.equal(body.market_status,"pause");
goldMarketStatus="open";cacheEntries.clear();
// Inactive/offline contracts must fail closed for metadata, candles and executable quotes.
goldContractStatus="0";cacheEntries.clear();response=await worker.fetch(req("/api/v1/gold/contract"),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"gold_contract_not_active");
cacheEntries.clear();response=await worker.fetch(req("/api/v1/gold/klines?interval=1m&limit=120"),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"gold_contract_not_active");
cacheEntries.clear();response=await worker.fetch(req("/api/v1/gold/quote"),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"gold_contract_not_active");
goldContractStatus="1";cacheEntries.clear();
cacheEntries.clear();goldExchangeTime=Date.now()-20000;response=await worker.fetch(req("/api/v1/gold/quote"),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"stale_gold_quote");goldExchangeTime=Date.now();cacheEntries.clear();

response=await worker.fetch(req("/api/v1/gold/klines?interval=2m&limit=120"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/gold/klines?interval=1m&limit=10"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/gold/depth?limit=999"),env,ctx);assert.equal(response.status,400);
assert.ok(goldCalls.some(x=>x.includes("NCCOGOLD2USD-USDT")));
globalThis.fetch=successfulFetch;

// Private signal API proxy forwards Telegram initData and never caches personal responses.
let signalForwarded=null,signalCalls=0;
globalThis.fetch=async (url,options)=>{signalCalls++;signalForwarded={url:String(url),options};return new Response(JSON.stringify({items:[{id:7}],outcome_tracking:"not_implemented"}),{status:200,headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=60"}});};
const signalEnv={...env,FADEHOST_API_ORIGIN:"https://gold-bot.fadehost.app"};
response=await worker.fetch(new Request("https://worker.example/api/v1/me/signals/history?limit=10",{headers:{Origin:origin,"X-Telegram-Init-Data":"signed-init-data"}}),signalEnv,ctx);
assert.equal(response.status,200);assert.equal(response.headers.get("Cache-Control"),"no-store, private");assert.equal(response.headers.get("Pragma"),"no-cache");
assert.equal(signalForwarded.url,"https://gold-bot.fadehost.app/api/v1/me/signals/history?limit=10");
assert.equal(signalForwarded.options.headers.get("X-Telegram-Init-Data"),"signed-init-data");assert.equal(signalForwarded.options.redirect,"manual");assert.ok(signalForwarded.options.signal instanceof AbortSignal);assert.equal(signalCalls,1);
response=await worker.fetch(new Request("https://worker.example/api/v1/me/signals/7",{headers:{Origin:origin}}),signalEnv,ctx);
assert.equal(response.status,200);assert.equal(signalForwarded.options.headers.has("X-Telegram-Init-Data"),false);
response=await worker.fetch(new Request("https://worker.example/api/v1/me/signals/7/extra",{headers:{Origin:origin}}),signalEnv,ctx);assert.equal(response.status,404);
response=await worker.fetch(new Request("https://worker.example/api/v1/me/signals/history",{method:"POST",headers:{Origin:origin}}),signalEnv,ctx);assert.equal(response.status,404);
response=await worker.fetch(new Request("https://worker.example/api/v1/me/signals/history",{headers:{Origin:origin}}),env,ctx);assert.equal(response.status,503);
globalThis.fetch=successfulFetch;

// BingX business rate-limit code must trigger a cached cooldown, not repeated upstream requests.
cacheEntries.clear();let rateLimitCalls=0;
globalThis.fetch=async()=>{rateLimitCalls++;return new Response(JSON.stringify({code:100410}),{status:200});};
const limitedKlines="/api/v1/klines?symbol=BTC-USDT&interval=15m&limit=120";
response=await worker.fetch(req(limitedKlines),env,ctx);assert.equal(response.status,503);assert.equal(response.headers.get("Retry-After"),"30");
body=await response.json();assert.equal(body.error,"upstream_rate_limited");assert.equal(body.source,"bingx_100410");
response=await worker.fetch(req(limitedKlines),env,ctx);assert.equal(response.status,503);assert.equal(rateLimitCalls,1);

// HTTP 429 on depth must also enter a per-key cooldown.
cacheEntries.clear();let depthLimitCalls=0;
globalThis.fetch=async()=>{depthLimitCalls++;return new Response("rate limited",{status:429});};
const limitedDepth="/api/v1/depth?symbol=BTC-USDT&limit=20";
response=await worker.fetch(req(limitedDepth),env,ctx);assert.equal(response.status,503);assert.equal(response.headers.get("Retry-After"),"30");
response=await worker.fetch(req(limitedDepth),env,ctx);assert.equal(response.status,503);assert.equal(depthLimitCalls,1);

// A missing exchange timestamp must fail closed instead of substituting the Worker clock.
cacheEntries.clear();
globalThis.fetch=async()=>new Response(JSON.stringify({code:0,data:{bids:Array.from({length:20},(_,i)=>[String(100-i),String(i+1)]),asks:Array.from({length:20},(_,i)=>[String(101+i),String(i+2)])}}),{status:200});
response=await worker.fetch(req("/api/v1/depth?symbol=BTC-USDT&limit=20"),env,ctx);
assert.equal(response.status,502);body=await response.json();assert.equal(body.error,"missing_depth_timestamp");
globalThis.fetch=successfulFetch;
response=await worker.fetch(req("/api/v1/depth?symbol=UNKNOWN-USDT&limit=20"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/depth?symbol=BTC-USDT&limit=999"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/klines?symbol=BTC-USDT&interval=2m&limit=100"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/klines?symbol=UNKNOWN-USDT&interval=4h&limit=100"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/klines?symbol=BTC-USDT&interval=4h&limit=10"),env,ctx);assert.equal(response.status,400);
response=await worker.fetch(req("/api/v1/ticker","https://evil.example"),env,ctx);assert.equal(response.status,403);
response=await worker.fetch(req("/api/v1/ticker?symbols=BTC-USDT,UNKNOWN-USDT"),env,ctx);assert.equal(response.status,400);
cacheEntries.clear();globalThis.fetch=async()=>new Response("blocked",{status:403});
response=await worker.fetch(req("/api/v1/ticker?symbols="+symbols.join(",")),env,ctx);assert.equal(response.status,502);body=await response.json();assert.equal(body.upstream_status,403);
response=await worker.fetch(req("/api/v1/ticker",origin,"POST"),env,ctx);assert.equal(response.status,404);
response=await worker.fetch(req("/api/v1/ticker",origin,"OPTIONS"),env,ctx);assert.equal(response.status,204);assert.equal(response.headers.get("Access-Control-Allow-Methods"),"GET, OPTIONS");const allowedHeaders=response.headers.get("Access-Control-Allow-Headers").toLowerCase();assert(allowedHeaders.includes("cache-control"));assert(allowedHeaders.includes("pragma"));assert(allowedHeaders.includes("x-telegram-init-data"));
console.log("Worker tests passed: ticker, OHLCV intervals, depth timestamps, fixed-symbol GOLD contract/klines/depth, 100410/418/429 cooldown, cache, CORS and validation.");
