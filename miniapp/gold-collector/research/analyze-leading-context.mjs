#!/usr/bin/env node
// Descriptive, past-only momentum-context audit. LAST_PRICE OHLC excursions only.
import fs from "node:fs";

const file = process.argv[2];
if (!file) throw new Error("usage: node analyze-leading-context.mjs /path/to/history.json");
const artifact = JSON.parse(fs.readFileSync(file, "utf8"));
const source = artifact?.intervals?.["1m"]?.candles;
if (!Array.isArray(source) || source.length < 100) throw new TypeError("leading_context_requires_m1_history");
const rows = source.map((row, i) => {
  const c = { t:Number(row.openTime), open:Number(row.open), high:Number(row.high), low:Number(row.low), close:Number(row.close), volume:Number(row.volume) };
  if (!Object.values(c).every(Number.isFinite) || c.t % 60_000 || c.close <= 0 ||
      c.high < Math.max(c.open,c.close,c.low) || c.low > Math.min(c.open,c.close,c.high) ||
      (i && c.t - Number(source[i-1].openTime) !== 60_000)) throw new TypeError("invalid_or_gapped_m1_at_"+i);
  return c;
});
const quantile = (values, q) => {
  const a=[...values].sort((x,y)=>x-y);
  return a.length ? a[Math.floor((a.length-1)*q)] : null;
};
const boundaries = [-Infinity,-1,0,1,2,Infinity];
const labels = ["<=-1","(-1,0]","(0,1]","(1,2]",">2"];
const results = {};
for (const side of ["LONG","SHORT"]) {
  const samples=[];
  for (let i=3;i<rows.length-5;i++) {
    const c=rows[i], momentum=(c.close/rows[i-3].close-1)*10_000*(side==="LONG"?1:-1);
    const future=rows.slice(i+1,i+6);
    const favorable=side==="LONG"
      ? (Math.max(...future.map(x=>x.high))/c.close-1)*10_000
      : (1-Math.min(...future.map(x=>x.low))/c.close)*10_000;
    const adverse=side==="LONG"
      ? (c.close-Math.min(...future.map(x=>x.low)))/c.close*10_000
      : (Math.max(...future.map(x=>x.high))-c.close)/c.close*10_000;
    samples.push({momentum,favorable,adverse,period:i<Math.floor(rows.length*0.7)?"FIRST_70_PERCENT":"LAST_30_PERCENT"});
  }
  const summarize = subset => ({
    n:subset.length,
    favorable10Rate:subset.length?subset.filter(x=>x.favorable>=10).length/subset.length:null,
    favorable5Rate:subset.length?subset.filter(x=>x.favorable>=5).length/subset.length:null,
    adverse5Rate:subset.length?subset.filter(x=>x.adverse>=5).length/subset.length:null,
    bothFavorable10AndAdverse5Rate:subset.length?subset.filter(x=>x.favorable>=10&&x.adverse>=5).length/subset.length:null,
    medianFavorableBps:quantile(subset.map(x=>x.favorable),0.5),
    medianAdverseBps:quantile(subset.map(x=>x.adverse),0.5)
  });
  const bins=[];
  for(let b=0;b<labels.length;b++) {
    const subset=samples.filter(x=>x.momentum>boundaries[b]&&x.momentum<=boundaries[b+1]);
    bins.push({alignedThreeMinuteMomentumBps:labels[b],all:summarize(subset),
      first70:summarize(subset.filter(x=>x.period==="FIRST_70_PERCENT")),
      last30:summarize(subset.filter(x=>x.period==="LAST_30_PERCENT"))});
  }
  results[side]={all:summarize(samples),bins};
}
console.log(JSON.stringify({
  symbol:artifact.symbol, candlePriceType:artifact.candlePriceType, generatedAt:artifact.generatedAt,
  candles:rows.length, target:"maximum favorable/adverse LAST_PRICE excursion over next five complete M1 candles",
  split:"chronological first 70% versus last 30%; descriptive only, not a clean holdout",
  results,
  limitations:[
    "Uses future candle highs/lows, not executable Ask/Bid fills or intrabar ordering.",
    "Does not include fees, spread, slippage, funding or entry availability.",
    "Momentum bins are descriptive and were not selected on an independent holdout."
  ]
},null,2));
