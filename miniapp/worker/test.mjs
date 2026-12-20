import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./src/index.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const cacheEntries = new Map();
globalThis.caches = { default: {
  async match(key) { const item = cacheEntries.get(key.url); return item ? item.clone() : undefined; },
  async put(key, value) { cacheEntries.set(key.url, value.clone()); }
} };
const origin = "https://miniapp.example";
const symbols = ["BTC","ETH","BNB","SOL","XRP","DOGE","ADA","AVAX","LINK","LTC","TRX","DOT","BCH","SUI"].map(x=>x+"-USDT");
let upstreamCalls = 0;
globalThis.fetch = async (url) => {
  upstreamCalls++;
  if (String(url).includes("/klines")) {
    const data=Array.from({length:100},(_,i)=>({time:1700000000000+i*14400000,open:String(100+i),high:String(103+i),low:String(99+i),close:String(102+i),volume:"1234"}));
    return new Response(JSON.stringify({code:0,data}),{status:200,headers:{"Content-Type":"application/json"}});
  }
  return new Response(JSON.stringify({code:0,data:symbols.map((symbol,i)=>({
    symbol,lastPrice:String(100+i),priceChangePercent:String(i-5),bidPrice:String(99+i),askPrice:String(101+i)
  }))}),{status:200,headers:{"Content-Type":"application/json"}});
};
const env={APP_ORIGIN:origin};
const ctx={waitUntil(promise){promise.catch(()=>{});}};
const makeRequest=(path,requestOrigin=origin,method="GET")=>new Request("https://worker.example"+path,{method,headers:{Origin:requestOrigin}});
let response=await worker.fetch(makeRequest("/api/v1/ticker?symbols="+symbols.join(",")),env,ctx);
assert.equal(response.status,200);
assert.equal(response.headers.get("Access-Control-Allow-Origin"),origin);
let body=await response.json();
assert.equal(body.items.length,14);
assert.equal(body.items[0].symbol,"BTC-USDT");
assert.equal(upstreamCalls,1);
response=await worker.fetch(makeRequest("/api/v1/ticker?symbols="+symbols.slice().reverse().join(",")),env,ctx);
assert.equal(response.status,200);
assert.equal(response.headers.get("X-Data-Cache"),"HIT");
assert.equal(upstreamCalls,1);

response=await worker.fetch(makeRequest("/api/v1/klines?symbol=BTC-USDT&interval=4h&limit=100"),env,ctx);
assert.equal(response.status,200);
body=await response.json();
assert.equal(body.items.length,100);
assert.equal(body.items[0].open,100);
assert.equal(body.items[0].close,102);
assert.equal(body.source,"BingX public USDⓢ-M klines");
response=await worker.fetch(makeRequest("/api/v1/klines?symbol=BTC-USDT&interval=4h&limit=100"),env,ctx);
assert.equal(response.status,200);
assert.equal(response.headers.get("X-Data-Cache"),"HIT");
assert.equal(upstreamCalls,2);
response=await worker.fetch(makeRequest("/api/v1/klines?symbol=BTC-USDT&interval=2m&limit=100"),env,ctx);
assert.equal(response.status,400);
response=await worker.fetch(makeRequest("/api/v1/klines?symbol=UNKNOWN-USDT&interval=4h&limit=100"),env,ctx);
assert.equal(response.status,400);
response=await worker.fetch(makeRequest("/api/v1/klines?symbol=BTC-USDT&interval=4h&limit=10"),env,ctx);
assert.equal(response.status,400);

response=await worker.fetch(makeRequest("/api/v1/ticker","https://evil.example"),env,ctx);
assert.equal(response.status,403);
response=await worker.fetch(makeRequest("/api/v1/ticker?symbols=BTC-USDT,UNKNOWN-USDT"),env,ctx);
assert.equal(response.status,400);
cacheEntries.clear();
globalThis.fetch=async()=>new Response("blocked",{status:403});
response=await worker.fetch(makeRequest("/api/v1/ticker?symbols="+symbols.join(",")),env,ctx);
assert.equal(response.status,502);
body=await response.json();
assert.equal(body.upstream_status,403);
response=await worker.fetch(makeRequest("/api/v1/ticker?symbols=BTC-USDT"),env,ctx);
assert.equal(response.status,400);
response=await worker.fetch(makeRequest("/api/v1/ticker",origin,"POST"),env,ctx);
assert.equal(response.status,404);
response=await worker.fetch(makeRequest("/api/v1/ticker",""),env,ctx);
assert.equal(response.status,403);
response=await worker.fetch(makeRequest("/api/v1/ticker",origin,"OPTIONS"),env,ctx);
assert.equal(response.status,204);
assert.equal(response.headers.get("Access-Control-Allow-Methods"),"GET, OPTIONS");
console.log("Worker tests passed: ticker, validated OHLCV klines, cache, CORS allowlist, fixed symbols, invalid parameter rejection and upstream errors.");
