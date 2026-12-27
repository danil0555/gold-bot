// Offline-only GOLD strategy candidate evaluators.
// These detect defined setups; they do not authorize an entry, create TP/SL orders,
// estimate profitability, connect to Worker/D1, or execute exchange operations.

export const GOLD_STRATEGY_CANDIDATE_VERSION = "gold-strategy-candidates-v1";
const M1 = 60_000;
const M5 = 300_000;

export const DEFAULT_GOLD_CANDIDATE_RULES = Object.freeze({
  pullbackTouchAtr: 0.20,
  minPullbackBodyFraction: 0.35,
  minTriggerBodyFraction: 0.40,
  minTriggerCloseLocation: 0.65,
  breakoutBodyFraction: 0.45,
  breakoutCloseLocation: 0.65,
  retestToleranceAtr: 0.20,
  rejectionWickFraction: 0.45,
  rangeEdgeFraction: 0.15
});

function reject(reason, details = {}) {
  return { ok: false, reason, candidates: [], ...details };
}

function normalizeClosed(rows, step, decisionAt, minimum, label) {
  if (!Array.isArray(rows) || !Number.isSafeInteger(decisionAt) || decisionAt <= 0) {
    return { ok: false, reason: label + "_INVALID_INPUT" };
  }
  const closed = rows.filter(row => Number.isSafeInteger(Number(row?.open_time)) &&
    Number(row.open_time) + step <= decisionAt)
    .map(row => ({
      open_time: Number(row.open_time),
      open: Number(row.open), high: Number(row.high), low: Number(row.low),
      close: Number(row.close), volume: Number(row.volume)
    }))
    .sort((a,b) => a.open_time - b.open_time);
  if (closed.length < minimum) return { ok: false, reason: label + "_INSUFFICIENT_CLOSED_HISTORY" };
  const tail = closed.slice(-minimum);
  for (let i=0;i<tail.length;i++) {
    const c=tail[i];
    if (!Number.isSafeInteger(c.open_time) || c.open_time <= 0 || c.open_time % step !== 0 ||
        ![c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite) ||
        c.open<=0 || c.high<Math.max(c.open,c.close,c.low) ||
        c.low>Math.min(c.open,c.close,c.high) || c.volume<0) {
      return { ok:false, reason:label+"_INVALID_CANDLE" };
    }
    if (i>0 && c.open_time-tail[i-1].open_time!==step) {
      return { ok:false, reason:label+"_GAPPED_OR_DUPLICATE_HISTORY" };
    }
  }
  const expectedLast = Math.floor(decisionAt/step)*step-step;
  if (tail.at(-1).open_time !== expectedLast) {
    return { ok:false, reason:label+"_LATEST_CLOSED_CANDLE_MISSING" };
  }
  return { ok:true, rows:tail };
}

function ema(values, period) {
  if (values.length < period) return null;
  const k=2/(period+1);
  let value=values.slice(0,period).reduce((a,b)=>a+b,0)/period;
  for(let i=period;i<values.length;i++) value=values[i]*k+value*(1-k);
  return value;
}

function atr(rows, period=14) {
  if(rows.length<period+1)return null;
  const ranges=rows.slice(1).map((c,i)=>Math.max(
    c.high-c.low,Math.abs(c.high-rows[i].close),Math.abs(c.low-rows[i].close)
  ));
  return ranges.slice(-period).reduce((a,b)=>a+b,0)/period;
}

function median(values){
  const sorted=[...values].filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}

function volumeContext(m1,m5){
  const m1Baseline=median(m1.slice(-21,-1).map(c=>c.volume).filter(v=>v>0));
  const m5Baseline=median(m5.slice(-21,-1).map(c=>c.volume).filter(v=>v>0));
  return {
    m1RelativeVolume:m1Baseline>0?m1.at(-1).volume/m1Baseline:null,
    m5RelativeVolume:m5Baseline>0?m5.at(-1).volume/m5Baseline:null,
    m1BaselineVolume:m1Baseline,
    m5BaselineVolume:m5Baseline,
    volumeRole:"DIAGNOSTIC_ONLY_NEVER_A_HARD_FILTER"
  };
}

function shape(c) {
  const range=c.high-c.low;
  if(!(range>0))return {range:0,bodyFraction:0,closeLocation:0,upperWickFraction:0,lowerWickFraction:0};
  return {
    range,
    bodyFraction:Math.abs(c.close-c.open)/range,
    closeLocation:(c.close-c.low)/range,
    upperWickFraction:(c.high-Math.max(c.open,c.close))/range,
    lowerWickFraction:(Math.min(c.open,c.close)-c.low)/range
  };
}

function candidate(family, side, decisionAt, m1, m5, reason, features) {
  return {
    id:[decisionAt,family,side].join(":"),
    family, side, reason, decisionAt,
    referencePrice:m1.at(-1).close,
    sourceM1OpenTime:m1.at(-1).open_time,
    sourceM5OpenTime:m5.at(-1).open_time,
    modelVersion:GOLD_STRATEGY_CANDIDATE_VERSION,
    mode:"RESEARCH_CANDIDATE_ONLY",
    features,
    volumeContext:volumeContext(m1,m5)
  };
}

function m1Trigger(m1, side, rules) {
  const last=m1.at(-1), previous=m1.at(-2), metrics=shape(last);
  const directional=side==="LONG"
    ? last.close>last.open && last.close>previous.high &&
      metrics.closeLocation>=rules.minTriggerCloseLocation
    : last.close<last.open && last.close<previous.low &&
      metrics.closeLocation<=1-rules.minTriggerCloseLocation;
  return directional && metrics.bodyFraction>=rules.minTriggerBodyFraction
    ? { candle:last, metrics } : null;
}

function trendPullback(m1,m5,regime,decisionAt,rules) {
  const side=regime.regime==="TREND_UP"?"LONG":regime.regime==="TREND_DOWN"?"SHORT":null;
  if(!side)return null;
  const closes=m5.map(c=>c.close),fast=ema(closes,20),slow=ema(closes,50),volatility=atr(m5);
  if(![fast,slow,volatility].every(Number.isFinite)||volatility<=0)return null;
  const last=m5.at(-1),metrics=shape(last),trigger=m1Trigger(m1,side,rules);
  if(!trigger||metrics.bodyFraction<rules.minPullbackBodyFraction)return null;
  const tolerance=volatility*rules.pullbackTouchAtr;
  const aligned=side==="LONG"?fast>slow&&last.close>=fast&&last.low<=fast+tolerance&&last.low>=fast-tolerance:
    fast<slow&&last.close<=fast&&last.high>=fast-tolerance&&last.high<=fast+tolerance;
  if(!aligned)return null;
  return candidate("TREND_PULLBACK",side,decisionAt,m1,m5,
    side==="LONG"?"M5_PULLBACK_HELD_EMA20_M1_RESUMPTION":"M5_PULLBACK_REJECTED_EMA20_M1_RESUMPTION",
    {m5Ema20:fast,m5Ema50:slow,m5Atr:volatility,pullback:metrics,m1Trigger:trigger.metrics});
}

function breakoutRetest(m1,m5,regime,decisionAt,rules) {
  if(!["TREND_UP","TREND_DOWN","RANGE"].includes(regime.regime))return null;
  const prior=m5.slice(-22,-2),breakBar=m5.at(-2),retest=m5.at(-1);
  if(prior.length!==20)return null;
  const high=Math.max(...prior.map(c=>c.high)),low=Math.min(...prior.map(c=>c.low));
  const volatility=atr(m5);
  if(!(high>low)||!Number.isFinite(volatility)||volatility<=0)return null;
  const breakShape=shape(breakBar),retestShape=shape(retest);
  let side=null,level=null;
  if(breakBar.close>high&&breakShape.bodyFraction>=rules.breakoutBodyFraction&&
     breakShape.closeLocation>=rules.breakoutCloseLocation&&
     retest.low<=high+volatility*rules.retestToleranceAtr&&
     retest.low>=high-volatility*rules.retestToleranceAtr&&retest.close>=high&&
     retest.close>retest.open) { side="LONG";level=high; }
  else if(breakBar.close<low&&breakShape.bodyFraction>=rules.breakoutBodyFraction&&
     breakShape.closeLocation<=1-rules.breakoutCloseLocation&&
     retest.high>=low-volatility*rules.retestToleranceAtr&&
     retest.high<=low+volatility*rules.retestToleranceAtr&&retest.close<=low&&
     retest.close<retest.open) { side="SHORT";level=low; }
  if(!side)return null;
  const trigger=m1Trigger(m1,side,rules);
  if(!trigger)return null;
  return candidate("BREAKOUT_RETEST",side,decisionAt,m1,m5,
    side==="LONG"?"CLOSED_BREAKOUT_RETEST_HELD_ABOVE_RANGE":"CLOSED_BREAKDOWN_RETEST_HELD_BELOW_RANGE",
    {rangeHigh:high,rangeLow:low,retestLevel:level,m5Atr:volatility,
      breakout:breakShape,retest:retestShape,m1Trigger:trigger.metrics});
}

function rangeMeanReversion(m1,m5,regime,decisionAt,rules) {
  if(regime.regime!=="RANGE")return null;
  const prior=m5.slice(-21,-1),last=m5.at(-1);
  if(prior.length!==20)return null;
  const high=Math.max(...prior.map(c=>c.high)),low=Math.min(...prior.map(c=>c.low)),width=high-low;
  if(!(width>0))return null;
  const metrics=shape(last);
  let side=null;
  if(last.low<=low+width*rules.rangeEdgeFraction&&last.close>low&&last.close>last.open&&
     metrics.lowerWickFraction>=rules.rejectionWickFraction&&
     metrics.closeLocation>=rules.minTriggerCloseLocation)side="LONG";
  else if(last.high>=high-width*rules.rangeEdgeFraction&&last.close<high&&last.close<last.open&&
     metrics.upperWickFraction>=rules.rejectionWickFraction&&
     metrics.closeLocation<=1-rules.minTriggerCloseLocation)side="SHORT";
  if(!side)return null;
  const trigger=m1Trigger(m1,side,rules);
  if(!trigger)return null;
  return candidate("RANGE_MEAN_REVERSION",side,decisionAt,m1,m5,
    side==="LONG"?"RANGE_LOW_REJECTION_M1_CONFIRMED":"RANGE_HIGH_REJECTION_M1_CONFIRMED",
    {rangeHigh:high,rangeLow:low,rangeWidth:width,m5Rejection:metrics,m1Trigger:trigger.metrics});
}

/**
 * Evaluate independent strategy setup families at one five-minute decision time.
 * Returns candidates only. Entry band, TP/SL, costs, probability and manual-entry
 * permission are deliberately separate downstream decisions.
 */
export function evaluateGoldStrategyCandidates(input, overrides={}) {
  const decisionAt=Number(input?.decisionAt),regime=input?.regime;
  if(!Number.isSafeInteger(decisionAt)||decisionAt<=0||decisionAt%M5!==0)
    return reject("INVALID_DECISION_BOUNDARY");
  const h1=regime?.features?.h1,m15=regime?.features?.m15;
  const regimeFeatures=[h1?.emaFast,h1?.emaSlow,h1?.ema200,h1?.adx,h1?.plusDi,h1?.minusDi,
    m15?.emaFast,m15?.emaSlow,m15?.adx,m15?.plusDi,m15?.minusDi];
  if(!regime||regime.modelVersion!=="gold-market-regime-v1"||regime.decisionAt!==decisionAt||
     regime.eligible!==true||!["TREND_UP","TREND_DOWN","RANGE","HIGH_VOLATILITY"].includes(regime.regime)||
     !regimeFeatures.every(Number.isFinite))
    return reject("REGIME_NOT_ELIGIBLE_OR_NOT_POINT_IN_TIME",{regime:regime?.regime??"UNCERTAIN"});
  const rules={...DEFAULT_GOLD_CANDIDATE_RULES,...overrides};
  for(const [key,value] of Object.entries(rules)){
    if(!Number.isFinite(value)||value<=0||value>=1)throw new TypeError("invalid_candidate_rule_"+key);
  }
  const m1=normalizeClosed(input.candlesM1,M1,decisionAt,55,"M1");
  if(!m1.ok)return reject(m1.reason,{regime:regime.regime});
  const m5=normalizeClosed(input.candlesM5,M5,decisionAt,55,"M5");
  if(!m5.ok)return reject(m5.reason,{regime:regime.regime});
  if(regime.regime==="HIGH_VOLATILITY")return {ok:true,decisionAt,regime:regime.regime,candidates:[],reason:"HIGH_VOLATILITY_STRATEGY_CANDIDATES_PAUSED"};
  const candidates=[
    trendPullback(m1.rows,m5.rows,regime,decisionAt,rules),
    breakoutRetest(m1.rows,m5.rows,regime,decisionAt,rules),
    rangeMeanReversion(m1.rows,m5.rows,regime,decisionAt,rules)
  ].filter(Boolean);
  return {ok:true,decisionAt,regime:regime.regime,candidates,reason:candidates.length?null:"NO_DEFINED_SETUP_AT_DECISION_TIME"};
}
