// Offline-only historical candidate coverage replay.
// This archive has LAST_PRICE OHLCV bars but no collector receipt timestamps,
// executable Bid/Ask, fees, funding or fill evidence. Results are descriptive
// bar-close proxies only; never trade PnL or a profitability estimate.
import { readFile, writeFile } from "node:fs/promises";
import { classifyGoldMarketRegime } from "../market-regime.mjs";
import { evaluateGoldStrategyCandidates } from "../strategy-candidates.mjs";

const M1=60_000,M5=300_000,M15=900_000,H1=3_600_000;
const SOURCE="HISTORICAL_LAST_PRICE_BAR_CLOSE_PROXY_NO_RECEIPT_LINEAGE";
const inputPath=process.argv[2];
if(!inputPath)throw new Error("USAGE: node replay-strategy-candidates-archive.mjs <history.json> [output.json]");
const history=JSON.parse(await readFile(inputPath,"utf8"));
if(history.symbol!=="NCCOGOLD2USD-USDT"||history.interval!=="1m"||
   history.candlePriceType!=="LAST_PRICE"||!Array.isArray(history.candles))
  throw new TypeError("UNEXPECTED_OR_UNSUPPORTED_GOLD_ARCHIVE");
const rows=history.candles.map(c=>({
  open_time:Number(c.openTime),open:Number(c.open),high:Number(c.high),
  low:Number(c.low),close:Number(c.close),volume:Number(c.volume)
})).sort((a,b)=>a.open_time-b.open_time);
for(let i=0;i<rows.length;i++){
  const c=rows[i];
  if(!Number.isSafeInteger(c.open_time)||c.open_time%M1!==0||
     ![c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite)||
     c.open<=0||c.close<=0||c.high<Math.max(c.open,c.close,c.low)||
     c.low>Math.min(c.open,c.close,c.high)||c.volume<0||
     (i>0&&c.open_time<=rows[i-1].open_time))
    throw new TypeError("INVALID_OR_DUPLICATE_ARCHIVE_CANDLE_AT_"+i);
}
function resample(minutes){
  const step=minutes*M1,buckets=new Map();
  for(const c of rows){
    const open=Math.floor(c.open_time/step)*step;
    const bucket=buckets.get(open)??[];
    bucket.push(c);buckets.set(open,bucket);
  }
  const out=[];
  for(const [open_time,bucket] of buckets){
    if(bucket.length!==minutes)continue;
    if(bucket.some((c,i)=>c.open_time!==open_time+i*M1))continue;
    out.push({open_time,open:bucket[0].open,high:Math.max(...bucket.map(x=>x.high)),
      low:Math.min(...bucket.map(x=>x.low)),close:bucket.at(-1).close,
      volume:bucket.reduce((sum,x)=>sum+x.volume,0)});
  }
  out.sort((a,b)=>a.open_time-b.open_time);
  return out;
}
const m5=resample(5),m15=resample(15),h1=resample(60);
const indexes=arr=>new Map(arr.map((c,i)=>[c.open_time,i]));
const ix1=indexes(rows),ix5=indexes(m5),ix15=indexes(m15),ix60=indexes(h1);
const counts={decisionBoundaries:0,eligibleRegimeBoundaries:0,uncertainOrInvalidRegime:0,
  highVolatilityBoundaries:0,eligibleCandidateBoundaries:0,candidateRows:0,
  unresolvedFiveMinuteExcursions:0,resolvedFiveMinuteExcursions:0};
const regimeCounts={},regimeRejections={},regimeConflictMatrix={},regimeConflictChronological={},familySide={},familySideRegime={},excursions={},candidateEvents=[];
const decisionTimes=new Set();
function bucketFor(key){return excursions[key]??(excursions[key]={n:0,mfe5:0,mfe10:0,mae5:0,mae10:0,bothMfe10Mae5:0,mfeSum:0,maeSum:0});}
function hasContinuousTail(arr,endIndex,n,step){
  if(endIndex==null||endIndex<n-1)return false;
  for(let i=endIndex-n+1;i<=endIndex;i++)if(i> endIndex-n+1&&arr[i].open_time-arr[i-1].open_time!==step)return false;
  return true;
}
const start=Math.ceil((rows[0].open_time+220*H1)/M5)*M5;
const end=Math.floor((rows.at(-1).open_time+M1)/M5)*M5;
const started=Date.now();
for(let decisionAt=start;decisionAt<=end;decisionAt+=M5){
  counts.decisionBoundaries++;
  const i1=ix1.get(decisionAt-M1),i5=ix5.get(decisionAt-M5);
  const i15=ix15.get(Math.floor(decisionAt/M15)*M15-M15);
  const i60=ix60.get(Math.floor(decisionAt/H1)*H1-H1);
  if(!hasContinuousTail(rows,i1,55,M1)){counts.uncertainOrInvalidRegime++;regimeRejections.M1_HISTORY_INCOMPLETE_OR_GAPPED=(regimeRejections.M1_HISTORY_INCOMPLETE_OR_GAPPED??0)+1;continue;}
  if(!hasContinuousTail(m5,i5,55,M5)){counts.uncertainOrInvalidRegime++;regimeRejections.M5_HISTORY_INCOMPLETE_OR_GAPPED=(regimeRejections.M5_HISTORY_INCOMPLETE_OR_GAPPED??0)+1;continue;}
  if(!hasContinuousTail(m15,i15,120,M15)){counts.uncertainOrInvalidRegime++;regimeRejections.M15_HISTORY_INCOMPLETE_OR_STALE=(regimeRejections.M15_HISTORY_INCOMPLETE_OR_STALE??0)+1;continue;}
  if(!hasContinuousTail(h1,i60,220,H1)){counts.uncertainOrInvalidRegime++;regimeRejections.H1_HISTORY_INCOMPLETE_OR_STALE=(regimeRejections.H1_HISTORY_INCOMPLETE_OR_STALE??0)+1;continue;}
  const regime=classifyGoldMarketRegime({
    decisionAt,candlesH1:h1.slice(i60-219,i60+1),candlesM15:m15.slice(i15-119,i15+1)
  });
  if(!regime.eligible){
    counts.uncertainOrInvalidRegime++;regimeRejections[regime.reason]=(regimeRejections[regime.reason]??0)+1;
    if(regime.reason==="TIMEFRAME_CONFLICT_OR_NO_CLEAR_REGIME"&&regime.diagnostics){
      const d=regime.diagnostics,key=(d.h1||"UNKNOWN")+"|"+(d.m15||"UNKNOWN");
      regimeConflictMatrix[key]=(regimeConflictMatrix[key]??0)+1;
      const fraction=(decisionAt-start)/Math.max(1,end-start),block=fraction<1/3?"EARLY_33":fraction<2/3?"MIDDLE_33":"LATE_33";
      const byBlock=regimeConflictChronological[block]??(regimeConflictChronological[block]={});
      byBlock[key]=(byBlock[key]??0)+1;
    }
    continue;
  }
  counts.eligibleRegimeBoundaries++;
  regimeCounts[regime.regime]=(regimeCounts[regime.regime]??0)+1;
  if(regime.regime==="HIGH_VOLATILITY"){counts.highVolatilityBoundaries++;continue;}
  const evaluated=evaluateGoldStrategyCandidates({
    decisionAt,regime,candlesM1:rows.slice(i1-54,i1+1),candlesM5:m5.slice(i5-54,i5+1)
  });
  if(!evaluated.ok)continue;
  if(evaluated.candidates.length)counts.eligibleCandidateBoundaries++;
  for(const c of evaluated.candidates){
    counts.candidateRows++;decisionTimes.add(decisionAt);
    const key=c.family+"|"+c.side,regimeKey=key+"|"+regime.regime;
    familySide[key]=(familySide[key]??0)+1;
    familySideRegime[regimeKey]=(familySideRegime[regimeKey]??0)+1;
    const future=rows.slice(i1+1,i1+6);
    const complete=future.length===5&&future.every((bar,i)=>bar.open_time===decisionAt+i*M1);
    const event={decisionAt,family:c.family,side:c.side,regime:regime.regime,referencePrice:c.referencePrice};
    if(!complete){counts.unresolvedFiveMinuteExcursions++;candidateEvents.push({...event,excursionStatus:"UNRESOLVED"});continue;}
    const reference=c.referencePrice;
    const favorable=c.side==="LONG"
      ?Math.max(0,Math.max(...future.map(x=>x.high))/reference-1)
      :Math.max(0,1-Math.min(...future.map(x=>x.low))/reference);
    const adverse=c.side==="LONG"
      ?Math.max(0,1-Math.min(...future.map(x=>x.low))/reference)
      :Math.max(0,Math.max(...future.map(x=>x.high))/reference-1);
    const mfe=favorable*10_000,mae=adverse*10_000,summary=bucketFor(key);
    summary.n++;summary.mfeSum+=mfe;summary.maeSum+=mae;
    if(mfe>=5)summary.mfe5++;if(mfe>=10)summary.mfe10++;
    if(mae>=5)summary.mae5++;if(mae>=10)summary.mae10++;
    if(mfe>=10&&mae>=5)summary.bothMfe10Mae5++;
    counts.resolvedFiveMinuteExcursions++;
    candidateEvents.push({...event,excursionStatus:"RESOLVED",mfeBps:mfe,maeBps:mae});
  }
}
const gaps=[];
for(let i=1;i<rows.length;i++)if(rows[i].open_time-rows[i-1].open_time>M1)
  gaps.push({from:rows[i-1].open_time,to:rows[i].open_time,missingMinutes:(rows[i].open_time-rows[i-1].open_time)/M1-1});
for(const v of Object.values(excursions)){
  v.meanMfeBps=v.n?v.mfeSum/v.n:null;v.meanMaeBps=v.n?v.maeSum/v.n:null;
  for(const k of ["mfe5","mfe10","mae5","mae10","bothMfe10Mae5"])
    v[k+"Pct"]=v.n?v[k]/v.n*100:null;
  delete v.mfeSum;delete v.maeSum;
}
const output={
  schemaVersion:"gold-strategy-candidate-archive-replay-v1",
  modelVersion:"gold-strategy-candidates-v1",
  regimeModelVersion:"gold-market-regime-v1",
  source:{symbol:history.symbol,interval:history.interval,priceBasis:history.candlePriceType,
    generatedAt:history.generatedAt,rows:rows.length,oldestOpenTime:rows[0].open_time,
    newestOpenTime:rows.at(-1).open_time,archiveGapCount:gaps.length,
    archiveMissingMinutes:gaps.reduce((sum,g)=>sum+g.missingMinutes,0),
    resampledBars:{m5:m5.length,m15:m15.length,h1:h1.length},
    evidence:SOURCE,receiptTimestampsAvailable:false,executableBidAskAvailable:false,
    historicalFeesAndFundingComplete:false},
  coverage:{...counts,uniqueCandidateDecisionTimes:decisionTimes.size,
    observedHours:rows.length/60,
    calendarSpanHours:(rows.at(-1).open_time-rows[0].open_time)/3_600_000,
    candidateRowsPerObservedHour:counts.candidateRows/(rows.length/60),
    candidateDecisionTimesPerObservedHour:decisionTimes.size/(rows.length/60),
    runtimeMs:Date.now()-started},
  regimes:regimeCounts,regimeRejections,regimeConflictMatrix,regimeConflictChronological,candidatesByFamilyAndSide:familySide,
  candidatesByFamilySideAndRegime:familySideRegime,
  candidateEvents,
  fiveMinuteLastPriceExcursions:excursions,
  metricLimitations:[
    "This is a historical bar-close proxy; source collector receipt timestamps are absent, so exact as-of availability is not proven.",
    "MFE/MAE use the next five closed M1 LAST_PRICE candles and overlap across candidate families and nearby decision boundaries.",
    "MFE/MAE are not executable fills, net returns, TP/SL outcomes, win rate, portfolio PnL, drawdown or profit factor.",
    "No Bid/Ask, queue, depth-at-entry, latency, market impact, historical fee or funding evidence is joined.",
    "No thresholds were optimized; this replay measures candidate coverage and descriptive excursions only.",
    "The independent high-recall opportunity detector is not replaced or filtered by these strategy candidates."
  ]
};
const outputPath=process.argv[3];
const json=JSON.stringify(output,null,2)+"\n";
if(outputPath)await writeFile(outputPath,json);
process.stdout.write(json);
