#!/usr/bin/env node
// Exploratory interaction audit: compression x signed momentum x prior-channel proximity.
// Past-only features; future LAST_PRICE OHLC excursions are diagnostics, not executable returns.
import fs from 'node:fs';
const path=process.argv[2];
if(!path) throw new Error('usage: node analyze-opportunity-interactions.mjs history.json');
const artifact=JSON.parse(fs.readFileSync(path,'utf8'));
const src=artifact?.intervals?.['1m']?.candles;
if(!Array.isArray(src)||src.length<100) throw new TypeError('missing_m1_history');
const rows=src.map((r,i)=>{const c={t:Number(r.openTime),open:Number(r.open),high:Number(r.high),low:Number(r.low),close:Number(r.close)};if(!Object.values(c).every(Number.isFinite)||c.t%60000||c.close<=0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||(i&&c.t-Number(src[i-1].openTime)!==60000))throw new TypeError('invalid_or_gapped_m1_'+i);return c;});
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const q=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.floor((s.length-1)*p)];};
const tr=(c,p)=>Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close));
const samples={LONG:[],SHORT:[]};
for(let i=21;i<rows.length-5;i++){
 const c=rows[i],base=rows.slice(i-20,i),prior=rows.slice(i-15,i),recent=rows.slice(i-5,i);
 const baseline=median(base.slice(1).map((x,j)=>tr(x,base[j])).filter(x=>x>0));
 const recentRange=median(recent.slice(1).map((x,j)=>tr(x,recent[j])).filter(x=>x>0));
 const compression=baseline>0&&recentRange!=null?recentRange/baseline:null;
 const hi=Math.max(...prior.map(x=>x.high)),lo=Math.min(...prior.map(x=>x.low)),width=hi-lo;
 if(!(width>0))continue;
 const upper=(hi-c.close)/width,lower=(c.close-lo)/width,mom=(c.close/rows[i-3].close-1)*10000;
 const future=rows.slice(i+1,i+6);
 for(const side of ['LONG','SHORT']){
  const signed=side==='LONG'?mom:-mom,edge=side==='LONG'?upper:lower;
  const mfe=side==='LONG'?(Math.max(...future.map(x=>x.high))/c.close-1)*10000:(1-Math.min(...future.map(x=>x.low))/c.close)*10000;
  const mae=side==='LONG'?(c.close-Math.min(...future.map(x=>x.low)))/c.close*10000:(Math.max(...future.map(x=>x.high))-c.close)/c.close*10000;
  samples[side].push({signed,edge,compression,mfe,mae,period:i<Math.floor(rows.length*.7)?'first70':'last30'});
 }
}
const summarize=a=>({n:a.length,mfe5:a.length?a.filter(x=>x.mfe>=5).length/a.length:null,mfe10:a.length?a.filter(x=>x.mfe>=10).length/a.length:null,mae5:a.length?a.filter(x=>x.mae>=5).length/a.length:null,bothMfe10Mae5:a.length?a.filter(x=>x.mfe>=10&&x.mae>=5).length/a.length:null,medianMfeBps:q(a.map(x=>x.mfe),.5),medianMaeBps:q(a.map(x=>x.mae),.5)});
const output={symbol:artifact.symbol,candlePriceType:artifact.candlePriceType,generatedAt:artifact.generatedAt,candles:rows.length,features:{signedMomentum:'3m close-to-close, aligned to side',compression:'median TR of prior 4 transitions / median TR of prior 19 transitions; <=0.65 descriptive cut',channelEdge:'distance from close to prior 15-bar channel edge / channel width; <=0.20 descriptive cut',periodSplit:'first 70% vs last 30%, not independent holdout'},sides:{}};
for(const side of ['LONG','SHORT']){
 const a=samples[side],sets={all:a,compressionEdge:a.filter(x=>x.compression!=null&&x.compression<=.65&&x.edge>=0&&x.edge<=.20),momentum2:a.filter(x=>x.signed>2),compressionEdgeMomentum2:a.filter(x=>x.compression!=null&&x.compression<=.65&&x.edge>=0&&x.edge<=.20&&x.signed>2),edgeMomentum2:a.filter(x=>x.edge>=0&&x.edge<=.20&&x.signed>2),compressionMomentum2:a.filter(x=>x.compression!=null&&x.compression<=.65&&x.signed>2)};
 output.sides[side]={groups:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,{all:summarize(v),first70:summarize(v.filter(x=>x.period==='first70')),last30:summarize(v.filter(x=>x.period==='last30'))}]))};
}
output.limitations=['LAST_PRICE OHLC only; not historical Bid/Ask, spread, depth, fills, fees, slippage or funding.','MFE and MAE are both maxima over the same next-five-minute window; OHLC does not reveal which happened first.','Thresholds are inherited descriptive cuts from prior exploratory work, not optimized or independently validated.','Overlapping five-minute windows are not independent observations; group counts are not trade counts.'];
console.log(JSON.stringify(output,null,2));
