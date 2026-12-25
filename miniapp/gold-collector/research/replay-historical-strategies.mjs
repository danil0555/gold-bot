import fs from "node:fs";
import { createHash } from "node:crypto";

const input = process.argv[2] || "artifacts/gold-historical-api-probe/history.json";
const output = process.argv[3] || "artifacts/gold-historical-replay";
const source = JSON.parse(fs.readFileSync(input, "utf8"));
const step = { "1m": 60_000, "5m": 300_000, "15m": 900_000, "1h": 3_600_000 };
const data = Object.fromEntries(Object.entries(source.intervals).map(([k,v]) => [k,v.candles]));
const [m1,m5,m15,h1] = [data["1m"],data["5m"],data["15m"],data["1h"]];
const strategies = ["A","B","C","D","E","F","G","H"];
const trades = Object.fromEntries(strategies.map(s => [s,[]]));
const ema = (a,n) => { if(a.length<n)return null; let x=a.slice(0,n).reduce((p,c)=>p+c,0)/n,k=2/(n+1); for(let i=n;i<a.length;i++)x=a[i]*k+x*(1-k); return x; };
const atr = (a,n=14) => { if(a.length<n+1)return null; const r=a.slice(1).map((c,i)=>Math.max(c.high-c.low,Math.abs(c.high-a[i].close),Math.abs(c.low-a[i].close))); let value=r.slice(0,n).reduce((p,c)=>p+c,0)/n; for(let i=n;i<r.length;i++)value=(value*(n-1)+r[i])/n; return value; };
const median = a => { if(!a.length)return null; const b=[...a].sort((x,y)=>x-y),m=b.length>>1; return b.length%2?b[m]:(b[m-1]+b[m])/2; };
const percentile = (a,x) => a.length?a.filter(v=>v<=x).length/a.length:null;
const rsi = a => { if(a.length<15)return null; let u=0,d=0; for(let i=a.length-14;i<a.length;i++){const z=a[i]-a[i-1];if(z>0)u+=z;else d-=z;}return d===0?100:100-100/(1+u/d); };
function closedIndex(a,t,s){let l=0,r=a.length;while(l<r){const m=(l+r)>>1;if(a[m].openTime+s<=t)l=m+1;else r=m;}return l;}
function metrics(x){const c=x.filter(z=>z.outcome!=="EXPIRED"),v=c.map(z=>z.grossBps),gp=v.filter(z=>z>0).reduce((a,b)=>a+b,0),gl=-v.filter(z=>z<0).reduce((a,b)=>a+b,0);let eq=0,peak=0,dd=0;for(const z of x){eq+=z.grossBps;peak=Math.max(peak,eq);dd=Math.max(dd,peak-eq);}return {candidates:x.length,closed:c.length,expired:x.length-c.length,tp:x.filter(z=>z.outcome==="TP").length,sl:x.filter(z=>z.outcome==="SL").length,ambiguous:x.filter(z=>z.ambiguous).length,winRate:c.length?c.filter(z=>z.grossBps>0).length/c.length:null,meanGrossBps:v.length?v.reduce((a,b)=>a+b,0)/v.length:null,profitFactor:gl?gp/gl:null,candidateSequenceDrawdownBps:dd,illustrative10BpsRoundTripMeanNet:v.length?v.reduce((a,b)=>a+b-10,0)/v.length:null};}
function split(x){const t=x.map(z=>z.decisionAt).sort((a,b)=>a-b);if(!t.length)return {};const a=t[Math.floor(t.length*.6)],b=t[Math.floor(t.length*.8)],e=15*step["1m"];return {train:metrics(x.filter(z=>z.decisionAt<a-e)),validation:metrics(x.filter(z=>z.decisionAt>=a+e&&z.decisionAt<b-e)),test:metrics(x.filter(z=>z.decisionAt>=b+e))};}
function onePosition(x){let busy=-Infinity,accepted=0;const kept=[];for(const z of [...x].sort((a,b)=>a.entryAt-b.entryAt)){if(z.entryAt<busy)continue;kept.push(z);accepted++;busy=(z.exitAt??z.entryAt+z.horizonMinutes*step["1m"])+step["1m"];}return {acceptedCandidates:accepted,rejectedWhileOccupied:x.length-accepted,metrics:metrics(kept),chronologicalSplits:split(kept),bySide:Object.fromEntries(["LONG","SHORT"].map(side=>{const z=kept.filter(v=>v.side===side);return [side,{metrics:metrics(z),chronologicalSplits:split(z)}];}))};}

for(let t=m1[180].openTime+181*step["1m"];t<=m1.at(-1).openTime-16*step["1m"];t+=5*step["1m"]){
 const i=closedIndex(m1,t,step["1m"]),a=m1.slice(Math.max(0,i-180),i);
 if(a.length<60||a.at(-1).openTime+step["1m"]!==t)continue;
 const c=a.at(-1),cl=a.map(z=>z.close),av=atr(a),e9=ema(cl,9),e21=ema(cl,21),e50=ema(cl,50);
 if(!av||!e9||!e21||!e50)continue;
 const score=.55*Math.sign(e9-e21)*Math.min(1,Math.abs(e9-e21)/av)+.30*Math.sign(c.close-e50)+.15*(c.close>Math.max(...a.slice(-31,-1).map(z=>z.high))?1:c.close<Math.min(...a.slice(-31,-1).map(z=>z.low))?-1:0);
 const side=score>0?"LONG":score<0?"SHORT":null;if(!side||Math.abs(score)<.30)continue;
 const b=m5.slice(Math.max(0,closedIndex(m5,t,step["5m"])-40),closedIndex(m5,t,step["5m"])),bcl=b.map(z=>z.close);
 const dir5=ema(bcl,9)>ema(bcl,21)?"LONG":ema(bcl,9)<ema(bcl,21)?"SHORT":null;
 const q=m15.slice(Math.max(0,closedIndex(m15,t,step["15m"])-40),closedIndex(m15,t,step["15m"])),qcl=q.map(z=>z.close);
 const dir15=ema(qcl,9)>ema(qcl,21)?"LONG":ema(qcl,9)<ema(qcl,21)?"SHORT":null;
 const h=h1.slice(Math.max(0,closedIndex(h1,t,step["1h"])-60),closedIndex(h1,t,step["1h"])),hcl=h.map(z=>z.close);
 const dir1h=ema(hcl,9)>ema(hcl,21)?"LONG":ema(hcl,9)<ema(hcl,21)?"SHORT":null;
 const rv=c.volume/(median(a.slice(-21,-1).map(z=>z.volume))||Infinity),atrPct=av/c.close;
 const ranges=a.slice(-61).map(z=>z.high-z.low),priorRanges=ranges.slice(-21,-1),rangePct=percentile(ranges.slice(0,-1),median(priorRanges)),curRange=ranges.at(-1);
 const prev=a.at(-2),prior=a.slice(-22,-2),hi=Math.max(...prior.map(z=>z.high)),lo=Math.min(...prior.map(z=>z.low));
 const sweepUp=prev.high>hi&&prev.close<hi&&c.close<prev.close,sweepDn=prev.low<lo&&prev.close>lo&&c.close>prev.close;
 const signals={
  A:side,
  B:dir5===side&&rv>=.8&&atrPct<=.004?side:null,
  C:rangePct!==null&&rangePct<=.2&&curRange>=median(priorRanges)*1.5?(c.close>prev.high?"LONG":c.close<prev.low?"SHORT":null):null,
  D:dir15===side&&((side==="LONG"&&c.low<=ema(cl,21)*1.001&&c.close>prev.close)||(side==="SHORT"&&c.high>=ema(cl,21)*.999&&c.close<prev.close))?side:null,
  E:sweepUp?"SHORT":sweepDn?"LONG":null,
  F:dir15===side&&dir1h===side&&((side==="LONG"&&c.low<=e21+av*.25&&c.close>prev.close)||(side==="SHORT"&&c.high>=e21-av*.25&&c.close<prev.close))?side:null,
  G:rsi(cl)<=30?"LONG":rsi(cl)>=70?"SHORT":null,
  H:dir15===side&&dir1h===side?side:null
 };
 for(const s of strategies){const sd=signals[s];if(!sd)continue;const entry=m1[i]?.open;if(!(entry>0))continue;const sign=sd==="LONG"?1:-1,tp=entry+sign*av*1.25,sl=entry-sign*av*.8,horizon=Math.abs(score)>=.65?5:Math.abs(score)>=.5?7:Math.abs(score)>=.4?10:15;
  let outcome="EXPIRED",exit=entry,exitAt=m1[Math.min(m1.length-1,i+horizon)]?.openTime??null,ambiguous=false;
  for(let k=i;k<Math.min(m1.length,i+horizon);k++){const z=m1[k],stop=sd==="LONG"?z.low<=sl:z.high>=sl,target=sd==="LONG"?z.high>=tp:z.low<=tp;if(stop){outcome=target?"AMBIGUOUS_SL_FIRST":"SL";exit=sl;exitAt=z.openTime;ambiguous=target;break;}if(target){outcome="TP";exit=tp;exitAt=z.openTime;break;}}
  trades[s].push({strategy:s,decisionAt:t,side:sd,entryAt:m1[i].openTime,entryProxy:entry,atr:av,tp,sl,horizonMinutes:horizon,outcome,exitAt,exitProxy:exit,grossBps:sign*(exit-entry)/entry*10000,ambiguous,features:{incumbentScore:score,relativeVolume:rv,atrPct,m5Direction:dir5,m15Direction:dir15,h1Direction:dir1h,rsi14:rsi(cl),rangePercentile:rangePct}});
 }
}
const incumbentPath="miniapp/gold-collector/src/paper-cycle.js";
const incumbentSourceSha256=fs.existsSync(incumbentPath)?createHash("sha256").update(fs.readFileSync(incumbentPath)).digest("hex"):null;
const result={generatedAt:new Date().toISOString(),symbol:source.symbol,dataSource:"BingX historical LAST_PRICE OHLCV",sourceTier:"EXPLORATORY_NON_EXECUTABLE_NEXT_M1_OPEN_PROXY",incumbentSourceSha256,coverage:Object.fromEntries(Object.entries(source.intervals).map(([k,v])=>[k,{targetDays:v.targetDays,rows:v.validUniqueClosedRows,oldestOpenTime:v.oldestOpenTime,newestOpenTime:v.newestOpenTime,gaps:v.gapCount}])),protocol:{decision:"5m boundary; features use only fully closed candles",entry:"next M1 open proxy, not executable fill",tp:"1.25 x M1 ATR14",sl:"0.80 x M1 ATR14",horizon:"5/7/10/15m from incumbent score",sameCandle:"SL-first; ambiguous flag if TP also touched",feeSensitivity:"10 bps round trip illustration only; excludes spread/slippage/funding",splits:"chronological 60/20/20 with 15m embargo",overlap:"candidate diagnostics overlap; separate one-position filter",limitations:"no historical bid/ask, depth, fills, funding or account-specific fees"},strategies:Object.fromEntries(strategies.map(s=>[s,{metrics:metrics(trades[s]),chronologicalSplits:split(trades[s]),singlePosition:onePosition(trades[s]),bySide:Object.fromEntries(["LONG","SHORT"].map(side=>{const z=trades[s].filter(v=>v.side===side);return [side,{metrics:metrics(z),chronologicalSplits:split(z)}];}))}])),trades:Object.values(trades).flat()};
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(output+"/replay-report.json",JSON.stringify(result));fs.writeFileSync(output+"/replay-summary.md","# GOLD historical exploratory replay\n\n"+Object.entries(result.strategies).map(([s,v])=>`## ${s}\n\n- Candidates: ${v.metrics.candidates}; gross expectancy: ${v.metrics.meanGrossBps?.toFixed(4)??"n/a"} bps; PF: ${v.metrics.profitFactor?.toFixed(3)??"n/a"}\n- One-position candidates: ${v.singlePosition.acceptedCandidates}; rejected while occupied: ${v.singlePosition.rejectedWhileOccupied}\n- Chronological train / validation / test mean gross bps: ${["train","validation","test"].map(k=>`${k}=${v.chronologicalSplits[k]?.meanGrossBps?.toFixed(4)??"n/a"} (n=${v.chronologicalSplits[k]?.candidates??0})`).join("; ")}\n- Illustrative 10 bps round-trip mean net: ${v.metrics.illustrative10BpsRoundTripMeanNet?.toFixed(4)??"n/a"} bps`).join("\n\n")+"\n\n**Research only, not executable PnL.** Next M1 open proxy; no historical Bid/Ask, depth, funding or actual fills. The fee figure is sensitivity only. Candidates overlap; one-position filter is separate. No live model or trading setting is changed.\n");
console.log(JSON.stringify({symbol:result.symbol,incumbentSourceSha256,strategies:Object.fromEntries(Object.entries(result.strategies).map(([s,v])=>[s,v.metrics]))},null,2));
