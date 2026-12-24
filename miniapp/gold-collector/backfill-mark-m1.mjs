#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SYMBOL = "NCCOGOLD2USD-USDT";
const INTERVAL = "1m";
const STEP_MS = 60_000;
const MAX_RANGE_MS = 7 * 24 * 60 * 60_000;
const PAGE_BARS = 300;
const MIN_REQUEST_GAP_MS = 1_500;
const API_URL = "https://open-api.bingx.com/openApi/swap/v1/market/markPriceKlines";

function positiveInteger(value, name) {
  if (!/^\d+$/.test(String(value ?? ""))) throw new TypeError(name + " must be a positive integer");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new TypeError(name + " must be a positive safe integer");
  return n;
}
export function parseArgs(argv) {
  const values = {};
  for (let i=0;i<argv.length;i++) {
    const key=argv[i];
    if (!key.startsWith("--")) throw new TypeError("unexpected argument: "+key);
    if (key==="--fetch") { if(values.fetch) throw new TypeError("duplicate --fetch"); values.fetch=true; continue; }
    if (key==="--help") { if(argv.length!==1) throw new TypeError("--help cannot be combined"); values.help=true; continue; }
    if (!["--from","--to","--output"].includes(key)) throw new TypeError("unknown argument: "+key);
    if (Object.hasOwn(values,key)) throw new TypeError("duplicate argument: "+key);
    values[key]=argv[++i];
    if (!values[key] || values[key].startsWith("--")) throw new TypeError("missing value for "+key);
  }
  if(values.help) return {help:true};
  const from=positiveInteger(values["--from"],"--from"), to=positiveInteger(values["--to"],"--to");
  if(!values["--output"]) throw new TypeError("--output is required");
  if(from%STEP_MS || to%STEP_MS || to<=from) throw new TypeError("from/to must be increasing UTC minute boundaries");
  if(to-from>MAX_RANGE_MS) throw new TypeError("range cannot exceed seven days");
  if(to>Math.floor(Date.now()/STEP_MS)*STEP_MS-STEP_MS) throw new TypeError("to must end at least one fully closed minute before current time");
  return {from,to,output:values["--output"],fetch:values.fetch===true};
}
function numeric(v,name) {
  if(v===null || v===undefined || (typeof v==="string" && !v.trim())) throw new TypeError("missing "+name);
  const n=Number(v);
  if(!Number.isFinite(n)) throw new TypeError("non-finite "+name);
  return n;
}
export function validateMarkCandle(row, now=Date.now()) {
  if(!row || typeof row!=="object" || Array.isArray(row)) throw new TypeError("mark candle must be an object");
  const time=numeric(row.openTime,"openTime");
  const open=numeric(row.open,"open"), high=numeric(row.high,"high");
  const low=numeric(row.low,"low"), close=numeric(row.close,"close");
  const volume=numeric(row.volume,"volume");
  if(!Number.isSafeInteger(time) || time<=0 || time%STEP_MS || time+STEP_MS>now) throw new TypeError("invalid, unaligned, or unclosed mark timestamp");
  if(open<=0 || high<=0 || low<=0 || close<=0 || volume<0 ||
     low>Math.min(open,close) || high<Math.max(open,close)) throw new TypeError("invalid mark OHLCV envelope");
  if(row.closeTime!==undefined && numeric(row.closeTime,"closeTime")!==time+STEP_MS-1) throw new TypeError("unexpected mark closeTime");
  return {open_time:time,open,high,low,close,volume,close_time:row.closeTime===undefined?time+STEP_MS-1:Number(row.closeTime)};
}
export function reconcileMarkRows(rows,from,to,now=Date.now()) {
  if(!Array.isArray(rows)) throw new TypeError("BingX mark data must be an array");
  const byTime=new Map();
  for(const row of rows) {
    const c=validateMarkCandle(row,now);
    if(c.open_time<from || c.open_time>=to) continue;
    if(byTime.has(c.open_time)) throw new TypeError("duplicate mark timestamp "+c.open_time);
    byTime.set(c.open_time,c);
  }
  const candles=[...byTime.values()].sort((a,b)=>a.open_time-b.open_time), missing=[];
  for(let t=from;t<to;t+=STEP_MS) if(!byTime.has(t)) missing.push(t);
  return {candles,missing};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function fetchMarkRange({from,to,fetchImpl=fetch,sleepImpl=sleep,now=Date.now}) {
  const rows=[], requests=[]; let previous=0;
  for(let start=from;start<to;start+=PAGE_BARS*STEP_MS) {
    if(previous) await sleepImpl(Math.max(0,MIN_REQUEST_GAP_MS-(now()-previous)));
    const end=Math.min(to,start+PAGE_BARS*STEP_MS), url=new URL(API_URL);
    url.searchParams.set("symbol",SYMBOL); url.searchParams.set("interval",INTERVAL);
    url.searchParams.set("startTime",String(start)); url.searchParams.set("endTime",String(end-1));
    url.searchParams.set("limit",String(Math.ceil((end-start)/STEP_MS)));
    previous=now();
    const response=await fetchImpl(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(10000)});
    let body; try {body=await response.json();} catch {throw new Error("BingX invalid JSON; stopped without retry");}
    if(!response.ok || Number(body?.code)!==0 || !Array.isArray(body?.data))
      throw new Error("BingX Mark Price request failed (HTTP "+response.status+", code "+String(body?.code)+"); stopped without retry");
    requests.push({from:start,to:end,returned:body.data.length}); rows.push(...body.data);
  }
  return {rows,requests};
}
export async function buildMarkCandidate({from,to,fetchImpl,sleepImpl,now=Date.now}) {
  const fetched=await fetchMarkRange({from,to,fetchImpl,sleepImpl,now});
  const checkedAt=now(), result=reconcileMarkRows(fetched.rows,from,to,checkedAt);
  return {
    schema:"gold-scalper-mark-m1-backfill-candidate-v1",symbol:SYMBOL,interval:INTERVAL,priceType:"MARK_PRICE",
    range:{from,to,toExclusive:true},generatedAt:checkedAt,
    source:{exchange:"BingX",endpoint:API_URL,requestCount:fetched.requests.length,requests:fetched.requests},
    counts:{expected:(to-from)/STEP_MS,returned:result.candles.length,missing:result.missing.length},
    missingOpenTimes:result.missing,candles:result.candles,
    limitations:["Research candidate only; no database or D1 writes.","Mark-price OHLC is not bid/ask or executable fill history.",
      "Reported volume is retained as returned and is not interpreted as executable liquidity.","No original collector run provenance, fees, funding, contract specification, or liquidation history is included."]
  };
}
async function main() {
  const args=parseArgs(process.argv.slice(2));
  if(args.help) {process.stdout.write("Usage: node miniapp/gold-collector/backfill-mark-m1.mjs --from EPOCH_MS --to EPOCH_MS --output FILE [--fetch]\n");return;}
  if(!args.fetch) {process.stdout.write(JSON.stringify({mode:"plan-only",symbol:SYMBOL,interval:INTERVAL,priceType:"MARK_PRICE",from:args.from,to:args.to,expectedBars:(args.to-args.from)/STEP_MS,pageBars:PAGE_BARS,minimumRequestGapMs:MIN_REQUEST_GAP_MS,databaseWrites:false})+"\n");return;}
  const candidate=await buildMarkCandidate(args);
  await writeFile(args.output,JSON.stringify(candidate,null,2)+"\n",{encoding:"utf8",flag:"wx"});
  process.stdout.write(JSON.stringify({output:args.output,counts:candidate.counts,requestCount:candidate.source.requestCount,databaseWrites:false})+"\n");
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{process.stderr.write(String(e?.message||e)+"\n");process.exitCode=1;});
