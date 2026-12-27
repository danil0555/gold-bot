#!/usr/bin/env node
// Offline replay of two already captured SOL/SUI/ETH public market microstructure tapes.
// Reuses the checked-in trade-flow endpoint analyzer. No new capture or network access.
import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { analyzeEndpointReturnCaptures } from "./analyze-trade-flow-endpoints.mjs";

const HORIZONS=[1,5];
const BPS=10_000;
const ASSETS=["SOL-USDT","SUI-USDT","ETH-USDT"];

function loadSession(directory) {
  const summary=JSON.parse(fs.readFileSync(path.join(directory,"summary.json"),"utf8"));
  const tape=JSON.parse(gunzipSync(fs.readFileSync(path.join(directory,"market-tape.json.gz"))).toString("utf8"));
  return {summary,tape};
}
function upperBound(rows,time,key="eventTime") {
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(rows[mid][key]<=time)lo=mid+1;else hi=mid;}
  return lo;
}
function pearson(xs,ys) {
  if(xs.length<3||xs.length!==ys.length)return null;
  const mx=xs.reduce((a,b)=>a+b,0)/xs.length,my=ys.reduce((a,b)=>a+b,0)/ys.length;
  let cov=0,vx=0,vy=0;
  for(let i=0;i<xs.length;i++){const dx=xs[i]-mx,dy=ys[i]-my;cov+=dx*dy;vx+=dx*dx;vy+=dy*dy;}
  return vx&&vy?cov/Math.sqrt(vx*vy):null;
}
function averageRanks(values) {
  const sorted=values.map((value,index)=>({value,index})).sort((a,b)=>a.value-b.value);
  const ranks=new Array(values.length);
  for(let i=0;i<sorted.length;){
    let j=i+1;while(j<sorted.length&&sorted[j].value===sorted[i].value)j++;
    const rank=(i+1+j)/2;for(let k=i;k<j;k++)ranks[sorted[k].index]=rank;i=j;
  }
  return ranks;
}
function correlationSummary(pairs,feature,horizon) {
  const usable=pairs.filter(p=>Number.isFinite(p[feature])&&Number.isFinite(p["return"+horizon]));
  const x=usable.map(p=>p[feature]),y=usable.map(p=>p["return"+horizon]);
  const nonzero=usable.filter(p=>p[feature]!==0&&p["return"+horizon]!==0);
  const matches=nonzero.filter(p=>Math.sign(p[feature])===Math.sign(p["return"+horizon])).length;
  return {n:usable.length,pearson:pearson(x,y),spearman:pearson(averageRanks(x),averageRanks(y)),
    nonzeroSignAgreement:{n:nonzero.length,matches,rate:nonzero.length?matches/nonzero.length:null},
    zeroForwardReturns:usable.filter(p=>p["return"+horizon]===0).length,
    pearsonAbsReturn:pearson(x,usable.map(p=>Math.abs(p["return"+horizon])))};
}
function quoteRows(capture) {
  const trades=[...capture.trades].sort((a,b)=>a.eventTime-b.eventTime);
  const books=[...capture.bookSnapshots].sort((a,b)=>a.eventTime-b.eventTime);
  const rows=[];
  for(let i=0;i<capture.flowSamples.length;i++){
    const sample=capture.flowSamples[i],at=sample.anchorAt,base=sample.lastPriceAtAnchor;
    const bookIndex=upperBound(books,at)-1;
    if(bookIndex<0)continue;
    const book=books[bookIndex],mid=(book.bid+book.ask)/2;
    const row={anchorAt:at,quoteAgeMs:at-book.eventTime,
      spreadBps:(book.ask-book.bid)/mid*BPS,
      bestQuoteSizeImbalance:(book.bidQty-book.askQty)/(book.bidQty+book.askQty)};
    for(const horizon of HORIZONS){
      const end=upperBound(trades,at+horizon*60_000)-1;
      const start=upperBound(trades,at);
      row["return"+horizon]=end>=start?(trades[end].price/base-1)*BPS:null;
    }
    rows.push(row);
  }
  return rows;
}
function summarizeQuoteRows(rows) {
  const fresh=rows.filter(r=>r.quoteAgeMs>=0&&r.quoteAgeMs<=5_000);
  const out={sampleCount:rows.length,freshWithin5s:fresh.length,
    quoteAgeP95Ms:rows.length?[...rows].map(r=>r.quoteAgeMs).sort((a,b)=>a-b)[Math.floor((rows.length-1)*.95)]:null,
    horizons:{}};
  for(const h of HORIZONS){
    const pairs=fresh.filter(r=>Number.isFinite(r["return"+h]));
    out.horizons[h+"m"]={
      spreadVsSignedEndpoint:correlationSummary(pairs,"spreadBps",h),
      spreadVsAbsoluteEndpoint:pearson(pairs.map(r=>r.spreadBps),pairs.map(r=>Math.abs(r["return"+h]))),
      bestQuoteSizeImbalanceVsEndpoint:correlationSummary(pairs,"bestQuoteSizeImbalance",h)
    };
  }
  return out;
}

export function replayExistingFlowCaptures(sessionDirectories) {
  if(!Array.isArray(sessionDirectories)||sessionDirectories.length!==2)
    throw new TypeError("exactly_two_existing_session_directories_required");
  const sessions=sessionDirectories.map(loadSession);
  const output={method:"past-only trade aggressor flow and latest prior public bookTicker vs later LAST_PRICE trade endpoints",
    sessions:sessions.map(s=>({sessionId:s.summary.sessionId,startedAt:s.summary.startedAt,endedAt:s.summary.endedAt,
      durationMs:s.summary.durationMs,symbols:s.summary.symbols})),assets:{}};
  for(const asset of ASSETS){
    const captures=sessions.map(s=>{
      const tape=s.tape[asset];if(!tape)throw new TypeError("missing_asset_"+asset);
      return {id:s.summary.sessionId+":"+asset,trades:tape.trades,flowSamples:tape.flowSamples,anchorStepMs:15_000};
    });
    const flow=analyzeEndpointReturnCaptures(captures);
    const quotePerCapture=captures.map((capture,index)=>{
      const rows=quoteRows({...capture,bookSnapshots:sessions[index].tape[asset].bookSnapshots});
      return {id:capture.id,...summarizeQuoteRows(rows)};
    });
    const quotePooledRows=captures.flatMap((capture,index)=>
      quoteRows({...capture,bookSnapshots:sessions[index].tape[asset].bookSnapshots}));
    output.assets[asset]={
      flowEndpointAnalysis:flow,
      quoteContext:{perCapture:quotePerCapture,pooled:summarizeQuoteRows(quotePooledRows)},
      captureQuality:sessions.map(s=>({sessionId:s.summary.sessionId,...s.summary.perSymbol[asset].tape}))
    };
  }
  return output;
}
function main(argv){
  const [session01,session02,outputPath]=argv;
  if(!session01||!session02)throw new Error("usage: node replay-existing-multiasset-flow-captures.mjs <session01-dir> <session02-dir> [output.json]");
  const result=replayExistingFlowCaptures([session01,session02]);
  const json=JSON.stringify(result,null,2)+"\n";
  if(outputPath)fs.writeFileSync(path.resolve(outputPath),json);else process.stdout.write(json);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{main(process.argv.slice(2));}catch(error){process.stderr.write(String(error?.stack??error)+"\n");process.exitCode=1;}
}
