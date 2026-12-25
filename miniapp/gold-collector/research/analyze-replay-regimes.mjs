import fs from 'node:fs';

const input = process.argv[2] || 'artifacts/gold-historical-replay/replay-report.json';
const output = process.argv[3] || 'artifacts/gold-historical-replay/regime-analysis';
const report = JSON.parse(fs.readFileSync(input, 'utf8'));
const strategies = Object.keys(report.strategies || {});
const EMBARGO_MS = 15 * 60_000;
const MIN_N = 30;

function onePosition(trades) {
  let busyUntil = -Infinity;
  const kept = [];
  for (const t of [...trades].sort((a,b) => a.entryAt-b.entryAt || a.decisionAt-b.decisionAt)) {
    if (t.entryAt < busyUntil) continue;
    kept.push(t);
    busyUntil = (t.exitAt ?? t.entryAt+t.horizonMinutes*60_000)+60_000;
  }
  return kept;
}
function splitBounds(rows) {
  const times = rows.map(t=>t.decisionAt).sort((a,b)=>a-b);
  return times.length ? {a:times[Math.floor(times.length*.6)],b:times[Math.floor(times.length*.8)]} : null;
}
function splitOf(t,b) {
  if (!b) return 'unassigned';
  if (t.decisionAt < b.a-EMBARGO_MS) return 'train';
  if (t.decisionAt >= b.a+EMBARGO_MS && t.decisionAt < b.b-EMBARGO_MS) return 'validation';
  if (t.decisionAt >= b.b+EMBARGO_MS) return 'test';
  return 'embargo';
}
function quantile(values,q) {
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
  if (!a.length) return null;
  const p=(a.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);
  return a[lo]+(a[hi]-a[lo])*(p-lo);
}
function quartile(x,c) {
  if (!Number.isFinite(x)||c.some(v=>v===null)) return 'missing';
  return x<=c[0]?'Q1':x<=c[1]?'Q2':x<=c[2]?'Q3':'Q4';
}
function alignment(t) {
  const d=[t.features?.m15Direction,t.features?.h1Direction], side=t.side;
  const yes=d.filter(x=>x===side).length, no=d.filter(x=>x&&x!==side).length;
  if (yes===2) return 'both_align';
  if (no===2) return 'both_oppose';
  if (yes===1) return 'one_align';
  return 'missing_or_mixed';
}
function session(t) {
  const h=new Date(t.decisionAt).getUTCHours();
  return h<7?'Asia_00-07_UTC':h<13?'Europe_07-13_UTC':h<21?'US_13-21_UTC':'Rollover_21-24_UTC';
}
function stats(rows) {
  const closed=rows.filter(t=>t.outcome!=='EXPIRED'), v=closed.map(t=>t.grossBps).filter(Number.isFinite);
  const win=v.filter(x=>x>0).reduce((a,b)=>a+b,0), loss=-v.filter(x=>x<0).reduce((a,b)=>a+b,0);
  return {candidates:rows.length,closed:closed.length,expired:rows.length-closed.length,
    tp:rows.filter(t=>t.outcome==='TP').length,sl:rows.filter(t=>t.outcome==='SL').length,
    ambiguousSlFirst:rows.filter(t=>t.outcome==='AMBIGUOUS_SL_FIRST').length,
    meanGrossBps:v.length?v.reduce((a,b)=>a+b,0)/v.length:null,
    profitFactor:loss?win/loss:null,belowMinimumSample:rows.length<MIN_N};
}
function table(rows,key) {
  return Object.fromEntries([...new Set(rows.map(key))].sort().map(k=>[k,stats(rows.filter(t=>key(t)===k))]));
}
const result={generatedAt:new Date().toISOString(),sourceGeneratedAt:report.generatedAt,symbol:report.symbol,
  incumbentSourceSha256:report.incumbentSourceSha256,
  method:{population:'one-position-filtered candidates per strategy',
    splits:'same chronological 60/20/20 decision-time split and 15-minute embargo as replay',
    quartiles:'ATR%, relative volume and range percentile cutoffs learned on train only, then frozen for validation/test',
    buckets:['M15/H1 alignment relative to trade side','UTC session','ATR14/close quartile','relative-volume quartile','range-percentile quartile'],
    minimumBucketCandidates:MIN_N,
    interpretation:'descriptive only; no significance claims, no tuning, no costs or executable fills',
    limitations:'LAST_PRICE OHLCV and next-M1-open proxy; no historical bid/ask, depth, funding, actual fills or account-specific fees'},
  strategies:{}};
for (const s of strategies) {
  const source=(report.trades||[]).filter(t=>t.strategy===s), kept=onePosition(source), b=splitBounds(kept);
  const tagged=kept.map(t=>({...t,split:splitOf(t,b)})), train=tagged.filter(t=>t.split==='train');
  const cuts={atrPct:[.25,.5,.75].map(q=>quantile(train.map(t=>t.features?.atrPct),q)),
    relativeVolume:[.25,.5,.75].map(q=>quantile(train.map(t=>t.features?.relativeVolume),q)),
    rangePercentile:[.25,.5,.75].map(q=>quantile(train.map(t=>t.features?.rangePercentile),q))};
  const rows=tagged.map(t=>({...t,alignment:alignment(t),session:session(t),
    atrQuartile:quartile(t.features?.atrPct,cuts.atrPct),
    relativeVolumeQuartile:quartile(t.features?.relativeVolume,cuts.relativeVolume),
    rangePercentileQuartile:quartile(t.features?.rangePercentile,cuts.rangePercentile)}));
  result.strategies[s]={candidateCount:source.length,onePositionCount:kept.length,
    splitCounts:Object.fromEntries(['train','validation','test','embargo'].map(k=>[k,rows.filter(t=>t.split===k).length])),
    trainDerivedQuartileCuts:cuts,
    bySplit:Object.fromEntries(['train','validation','test'].map(k=>{const x=rows.filter(t=>t.split===k);
      return [k,{overall:stats(x),byMtfAlignment:table(x,t=>t.alignment),byUtcSession:table(x,t=>t.session),
        byAtrQuartile:table(x,t=>t.atrQuartile),byRelativeVolumeQuartile:table(x,t=>t.relativeVolumeQuartile),
        byRangePercentileQuartile:table(x,t=>t.rangePercentileQuartile)}];}))};
}
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(output+'/regime-analysis.json',JSON.stringify(result,null,2));
const lines=['# GOLD replay regime diagnostics','',`Source replay generated: ${result.sourceGeneratedAt}`,
  `Symbol: ${result.symbol}`,'',
  'Descriptive only. Quartile cutoffs are learned from train only and frozen for validation/test. Buckets under 30 candidates are flagged. No strategy tuning or promotion is implied.',''];
for (const [s,v] of Object.entries(result.strategies)) {
  lines.push(`## Strategy ${s}`,'',`One-position candidates: ${v.onePositionCount}; splits: ${JSON.stringify(v.splitCounts)}`,'',
    `Train-only cuts: ${JSON.stringify(v.trainDerivedQuartileCuts)}`,'');
  for (const [split,d] of Object.entries(v.bySplit)) {
    lines.push(`### ${split}`,'',`Overall: ${JSON.stringify(d.overall)}`,'');
    for (const [label,key] of [['MTF alignment','byMtfAlignment'],['UTC session','byUtcSession'],['ATR quartile','byAtrQuartile'],['Relative-volume quartile','byRelativeVolumeQuartile'],['Range-percentile quartile','byRangePercentileQuartile']]) {
      lines.push(`**${label}**`,'','| Bucket | N | Closed | Mean gross bps | PF | Flag |','|---|---:|---:|---:|---:|---|');
      for (const [bucket,m] of Object.entries(d[key])) lines.push(`| ${bucket} | ${m.candidates} | ${m.closed} | ${m.meanGrossBps===null?'n/a':m.meanGrossBps.toFixed(4)} | ${m.profitFactor===null?'n/a':m.profitFactor.toFixed(3)} | ${m.belowMinimumSample?'LOW_N':'n>=30'} |`);
      lines.push('');
    }
  }
}
lines.push('## Guardrails','','- Positive results that reverse between train, validation and test are not stable regime evidence.',
  '- The 30-candidate marker is a display floor, not statistical power.',
  '- Multiple comparisons and regime overlap create selection-bias risk.',
  '- Gross OHLCV proxy labels omit spread, executable quotes, depth, fees, funding and fills.',
  '- Do not tune against test buckets or promote strategies from this report.','');
fs.writeFileSync(output+'/regime-analysis.md',lines.join('\n'));
console.log(JSON.stringify({strategies:Object.fromEntries(Object.entries(result.strategies).map(([s,v])=>[s,{onePositionCount:v.onePositionCount,splitCounts:v.splitCounts}]))},null,2));
