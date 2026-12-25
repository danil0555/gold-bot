// Offline-only point-in-time technical feature extraction for GOLD ML research.
// Requires closed, provenance-carrying candles and a fresh captured quote.
// No Worker, D1, network, exchange, order or production dependencies.
import { GOLD_ML_DATASET_SCHEMA, validateGoldFeatureSnapshot } from "./ml-dataset-contract.mjs";

const MODEL_FEATURE_VERSION = "gold-ml-features-v1";
const MINUTE = 60_000;
const GOLD_SYMBOL = "NCCOGOLD2USD-USDT";
const finite = value => typeof value === "number" && Number.isFinite(value);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;
const median = values => {
  const sorted=[...values].sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
};

function validCandle(row, step, decisionAt, evaluatedAt) {
  return row && finite(row.open_time) && row.open_time % step === 0 &&
    row.open_time + step <= decisionAt &&
    finite(row.source_available_at) && row.source_available_at <= evaluatedAt &&
    Array.isArray(row.source_capture_times) && row.source_capture_times.length > 0 &&
    Array.isArray(row.source_capture_ids) && row.source_capture_ids.length === row.source_capture_times.length &&
    row.source_capture_times.every((x,i)=>nonBlank(x?.captureId)&&finite(x?.capturedAt)&&
      finite(x.sourceOpenTime)&&x.sourceOpenTime%MINUTE===0&&\n      x.capturedAt>=x.sourceOpenTime+MINUTE&&x.capturedAt<=evaluatedAt&&
      row.source_capture_ids[i]===x.captureId) &&
    row.source_available_at === Math.max(...row.source_capture_times.map(x=>x.capturedAt)) &&
    [row.open,row.high,row.low,row.close,row.volume].every(finite) &&
    row.open>0 && row.close>0 && row.volume>=0 &&
    row.high>=Math.max(row.open,row.close,row.low) &&
    row.low<=Math.min(row.open,row.close,row.high);
}

function contiguousTail(rows, step, minimum, decisionAt, evaluatedAt) {
  if(!Array.isArray(rows))return null;
  const closed=rows.filter(row=>finite(row?.open_time)&&row.open_time+step<=decisionAt&&
    finite(row?.source_available_at)&&row.source_available_at<=evaluatedAt)
    .sort((a,b)=>a.open_time-b.open_time);
  if(closed.length<minimum)return null;
  const tail=closed.slice(-minimum);
  for(let i=0;i<tail.length;i++){
    if(!validCandle(tail[i],step,decisionAt,evaluatedAt))return null;
    if(i>0&&tail[i].open_time-tail[i-1].open_time!==step)return null;
  }
  return tail;
}

function trueRanges(rows) {
  return rows.slice(1).map((row,i)=>Math.max(
    row.high-row.low,
    Math.abs(row.high-rows[i].close),
    Math.abs(row.low-rows[i].close)
  ));
}
function ema(values,period) {
  if(values.length<period)return null;
  const k=2/(period+1);
  let current=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
  const out=Array(period-1).fill(null);out.push(current);
  for(let i=period;i<values.length;i++){current=values[i]*k+current*(1-k);out.push(current);}
  return out;
}
function rsiWilder(values,period=14) {
  if(values.length<period+1)return null;
  let gain=0,loss=0;
  for(let i=1;i<=period;i++){const d=values[i]-values[i-1];gain+=Math.max(d,0);loss+=Math.max(-d,0);}
  let avgGain=gain/period,avgLoss=loss/period;
  for(let i=period+1;i<values.length;i++){
    const d=values[i]-values[i-1];
    avgGain=(avgGain*(period-1)+Math.max(d,0))/period;
    avgLoss=(avgLoss*(period-1)+Math.max(-d,0))/period;
  }
  if(avgLoss===0)return 100;
  return 100-100/(1+avgGain/avgLoss);
}
function adxWilder(rows,period=14) {
  if(rows.length<period*2+1)return null;
  const tr=[],plus=[],minus=[];
  for(let i=1;i<rows.length;i++){
    const up=rows[i].high-rows[i-1].high;
    const down=rows[i-1].low-rows[i].low;
    tr.push(Math.max(rows[i].high-rows[i].low,
      Math.abs(rows[i].high-rows[i-1].close),
      Math.abs(rows[i].low-rows[i-1].close)));
    plus.push(up>down&&up>0?up:0);
    minus.push(down>up&&down>0?down:0);
  }
  let st=tr.slice(0,period).reduce((a,b)=>a+b,0);
  let sp=plus.slice(0,period).reduce((a,b)=>a+b,0);
  let sm=minus.slice(0,period).reduce((a,b)=>a+b,0);
  const dx=[];
  const push=()=>{
    const pdi=st>0?100*sp/st:0,mdi=st>0?100*sm/st:0;
    dx.push({value:pdi+mdi>0?100*Math.abs(pdi-mdi)/(pdi+mdi):0,pdi,mdi});
  };
  push();
  for(let i=period;i<tr.length;i++){
    st=st-st/period+tr[i];sp=sp-sp/period+plus[i];sm=sm-sm/period+minus[i];push();
  }
  if(dx.length<period)return null;
  let adx=dx.slice(0,period).reduce((a,x)=>a+x.value,0)/period;
  for(let i=period;i<dx.length;i++)adx=(adx*(period-1)+dx[i].value)/period;
  return {adx,plusDi:dx.at(-1).pdi,minusDi:dx.at(-1).mdi};
}

function timeframeFeatures(rows,prefix,step,featureValues,featureAvailableAt) {
  const closes=rows.map(x=>x.close),volumes=rows.map(x=>x.volume);
  const tr=trueRanges(rows);
  const atr=tr.slice(-14).reduce((a,b)=>a+b,0)/14;
  const ema9=ema(closes,9),ema20=ema(closes,20),ema50=ema(closes,50);
  const rsi=rsiWilder(closes,14),adx=adxWilder(rows,14);
  const last=rows.at(-1),range=last.high-last.low;
  const priorVolume=median(volumes.slice(-21,-1));
  if(!atr||!ema9||!ema20||!ema50||!finite(rsi)||!adx||!range||!priorVolume||priorVolume<=0)return null;
  const index=closes.length-1;
  const bps=(a,b)=>(a/b-1)*10_000;
  const values={
    ret_1_bps:bps(closes[index],closes[index-1]),
    ret_3_bps:bps(closes[index],closes[index-3]),
    ret_5_bps:bps(closes[index],closes[index-5]),
    ret_15_bps:bps(closes[index],closes[index-15]),
    ema9_gap_atr:(last.close-ema9[index])/atr,
    ema20_gap_atr:(last.close-ema20[index])/atr,
    ema50_gap_atr:(last.close-ema50[index])/atr,
    ema9_20_spread_atr:(ema9[index]-ema20[index])/atr,
    ema20_slope5_atr:(ema20[index]-ema20[index-5])/atr,
    rsi14:rsi,
    adx14:adx.adx,
    di_spread14:adx.plusDi-adx.minusDi,
    atr_pct_bps:atr/last.close*10_000,
    volume_ratio20:last.volume/priorVolume,
    candle_body_ratio:Math.abs(last.close-last.open)/range,
    upper_wick_ratio:(last.high-Math.max(last.open,last.close))/range,
    lower_wick_ratio:(Math.min(last.open,last.close)-last.low)/range
  };
  const availableAt=rows.reduce((max,x)=>Math.max(max,x.source_available_at),0);
  for(const [name,value] of Object.entries(values)){
    if(!finite(value))return null;
    featureValues[`${prefix}_${name}`]=value;
    featureAvailableAt[`${prefix}_${name}`]=availableAt;
  }
  return {availableAt,trend:Math.sign(values.ema20_gap_atr),ema20GapAtr:values.ema20_gap_atr};
}

/**
 * Build a schema-validated feature snapshot from M1-derived M1/M5/M15/H1 candles.
 * Minimum warm-ups: 50 M1, 50 M5, 50 M15 and 60 H1 bars.
 */
export function buildGoldMlFeatureSnapshot(input) {
  const decisionAt=Number(input?.decisionAt),evaluatedAt=Number(input?.evaluatedAt);
  if(!nonBlank(input?.symbol)||!finite(decisionAt)||!finite(evaluatedAt)||decisionAt<=0||evaluatedAt<decisionAt)
    return {eligible:false,reason:"INVALID_SYMBOL_OR_DECISION_TIME"};
  if(input.symbol!==GOLD_SYMBOL)return {eligible:false,reason:"SYMBOL_MISMATCH"};
  if(decisionAt%(5*MINUTE)!==0)return {eligible:false,reason:"DECISION_BOUNDARY_NOT_5M_ALIGNED"};
  if(!nonBlank(input?.costModelVersion))return {eligible:false,reason:"COST_MODEL_VERSION_MISSING"};
  const specs=[
    ["m1",MINUTE,50],["m5",5*MINUTE,50],["m15",15*MINUTE,50],["h1",60*MINUTE,60]
  ];
  const tails={};
  for(const [name,step,min] of specs){
    tails[name]=contiguousTail(input?.candles?.[name],step,min,decisionAt,evaluatedAt);
    if(!tails[name])return {eligible:false,reason:`${name.toUpperCase()}_HISTORY_OR_PROVENANCE_INCOMPLETE`};
  }

  const quote=input.quote;
  if(!quote||!nonBlank(quote.captureId)||![quote.bid,quote.ask,quote.bidQty,quote.askQty,quote.observedAt,quote.capturedAt].every(finite)||
     quote.bid<=0||quote.ask<quote.bid||quote.bidQty<=0||quote.askQty<=0||
     quote.capturedAt>evaluatedAt||quote.capturedAt<quote.observedAt||
     evaluatedAt-quote.capturedAt>15_000||quote.capturedAt-quote.observedAt>15_000)
    return {eligible:false,reason:"QUOTE_MISSING_STALE_OR_INVALID"};

  const featureValues={},featureAvailableAt={},refs=new Map();
  const tfResults={};
  for(const [name,step] of specs){
    const rows=tails[name];
    for(const row of rows){
      for(const source of row.source_capture_times){
        const previous=refs.get(source.captureId);
        if(previous&&previous.receivedAt!==source.capturedAt)
          return {eligible:false,reason:"CONFLICTING_CAPTURE_RECEIPT_TIMES"};
        refs.set(source.captureId,{sourceId:source.captureId,sourceType:"BINGX_M1_CAPTURE",receivedAt:source.capturedAt});
      }
    }
    const result=timeframeFeatures(rows,name,step,featureValues,featureAvailableAt);
    if(!result)return {eligible:false,reason:`${name.toUpperCase()}_FEATURE_WARMUP_INSUFFICIENT`};
    tfResults[name]=result;
  }
  const mid=(quote.bid+quote.ask)/2;
  const quoteFeatures={
    quote_spread_bps:(quote.ask-quote.bid)/mid*10_000,
    quote_top_book_imbalance:(quote.bidQty-quote.askQty)/(quote.bidQty+quote.askQty),
    quote_mid_vs_m1_close_atr:(mid-tails.m1.at(-1).close)/
      (trueRanges(tails.m1).slice(-14).reduce((a,b)=>a+b,0)/14)
  };
  for(const [name,value] of Object.entries(quoteFeatures)){
    if(!finite(value))return {eligible:false,reason:"INVALID_QUOTE_FEATURE"};
    featureValues[name]=value;featureAvailableAt[name]=quote.capturedAt;
  }
  for(const [name,value] of Object.entries({
    m1_m5_trend_alignment:tfResults.m1.trend*tfResults.m5.trend,
    m5_m15_trend_alignment:tfResults.m5.trend*tfResults.m15.trend,
    m15_h1_trend_alignment:tfResults.m15.trend*tfResults.h1.trend
  })){
    featureValues[name]=value;
    featureAvailableAt[name]=Math.max(tfResults.m1.availableAt,tfResults.m5.availableAt,tfResults.m15.availableAt,tfResults.h1.availableAt);
  }
  refs.set(quote.captureId,{sourceId:quote.captureId,sourceType:"BINGX_QUOTE_CAPTURE",receivedAt:quote.capturedAt});
  const snapshot={
    schemaVersion:GOLD_ML_DATASET_SCHEMA,
    symbol:input.symbol,
    decisionAt,evaluatedAt,
    featureSchemaVersion:MODEL_FEATURE_VERSION,
    featureValues,featureAvailableAt,
    sourceRefs:[...refs.values()],
    dataQuality:"COMPLETE",
    costModelVersion:input.costModelVersion
  };
  const check=validateGoldFeatureSnapshot(snapshot);
  return {
    eligible:check.eligible,
    reason:check.eligible?null:"FEATURE_SNAPSHOT_VALIDATION_FAILED",
    errors:check.errors,
    featureCount:Object.keys(featureValues).length,
    sourceCaptureCount:refs.size,
    snapshot:check.eligible?snapshot:null,
    modelVersion:MODEL_FEATURE_VERSION
  };
}
export const GOLD_ML_FEATURE_VERSION=MODEL_FEATURE_VERSION;
