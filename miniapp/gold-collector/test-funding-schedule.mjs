import assert from "node:assert/strict";
import {parseArgs,validateFundingRecord,reconcileFunding,validateScheduleData,fetchEvidence} from "./capture-funding-schedule.mjs";
const step=60000, now=Math.floor(Date.now()/step)*step-120000, from=now-24*step,to=now-step;
assert.deepEqual(parseArgs(["--from",String(from),"--to",String(to),"--output","evidence.json"]),{from,to,output:"evidence.json",fetch:false});
assert.equal(parseArgs(["--from",String(from),"--to",String(to),"--output","evidence.json","--fetch"]).fetch,true);
assert.throws(()=>parseArgs(["--from",String(from),"--to",String(to),"--output","x","--fetch","--fetch"]),/duplicate/);
assert.throws(()=>parseArgs(["--from",String(from),"--to",String(to),"--output","x","--oops"]),/unknown/);
assert.throws(()=>parseArgs(["--help","--fetch"]),/cannot be combined/);
assert.throws(()=>parseArgs(["--from","1","--to","2","--output","x"]),/minute boundaries/);
const row={symbol:"NCCOGOLD2USD-USDT",fundingTime:from+8*step,fundingRate:"0.0001",markPrice:"3600.5"};
assert.deepEqual(validateFundingRecord(row,from,to),{symbol:row.symbol,funding_time:from+8*step,funding_rate:0.0001,mark_price:3600.5});
assert.throws(()=>validateFundingRecord({...row,fundingRate:null},from,to),/fundingRate/);
assert.throws(()=>validateFundingRecord({...row,fundingTime:to},from,to),/outside/);
assert.throws(()=>reconcileFunding([row,row],from,to),/duplicate/);
const schedule={symbol:"NCCOGOLD2USD-USDT",contractType:"nonCryptoCommodity",marketStatus:"open",timeZone:"UTC+08:00",updateTime:123,sessions:[
 {startTime:from,endTime:from+10*step,type:"REGULAR"},
 {startTime:from+10*step,endTime:to,type:"NO_TRADING"}
]};
assert.equal(validateScheduleData([schedule]).status,"CONTRACT_RETURNED");
assert.equal(validateScheduleData([]).status,"CONTRACT_NOT_RETURNED");
assert.throws(()=>validateScheduleData([{...schedule,sessions:[...schedule.sessions,{startTime:from+9*step,endTime:to,type:"REGULAR"}]}]),/overlapping/);
assert.throws(()=>validateScheduleData([{...schedule,marketStatus:"unknown"}]),/marketStatus/);
let calls=0, slept=0;
const result=await fetchEvidence({from,to,now:()=>now,sleepImpl:async ms=>{slept+=ms;},fetchImpl:async url=>{
 calls++; const u=new URL(url);
 if(u.pathname.endsWith("/fundingRate")){
  assert.equal(u.searchParams.get("symbol"),row.symbol);
  assert.equal(u.searchParams.get("startTime"),String(from));
  assert.equal(u.searchParams.get("endTime"),String(to-1));
  return new Response(JSON.stringify({code:0,data:[row]}),{status:200});
 }
 assert.ok(u.pathname.endsWith("/tradingSchedule"));
 assert.equal(u.searchParams.get("symbol"),row.symbol);
 return new Response(JSON.stringify({code:0,data:[schedule]}),{status:200});
}});
assert.equal(calls,2); assert.equal(slept,1000);
assert.equal(result.funding.returned,1);
assert.equal(result.tradingSchedule.status,"CONTRACT_RETURNED");
assert.ok(result.limitations.some(x=>x.includes("rolling seven-calendar-day")));
await assert.rejects(()=>fetchEvidence({from,to,now:()=>now,sleepImpl:async()=>{},fetchImpl:async()=>new Response(JSON.stringify({code:100410,msg:"cooldown"}),{status:200})}),/stopped without retry/);
process.stdout.write("Funding and trading-schedule evidence tests passed\\n");
