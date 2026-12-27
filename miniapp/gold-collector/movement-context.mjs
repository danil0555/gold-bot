// Offline, asset-agnostic M1 price-action context. Describes observable evidence only.
// No future candles, network, Worker/D1, account data, signals, entries or PnL.
export const MOVEMENT_CONTEXT_VERSION = "asset-neutral-m1-context-v1";
const MINUTE = 60_000;

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const m = Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[m] : (sorted[m-1]+sorted[m])/2;
}
function tr(c,p) {
  return Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close));
}
function normalize(rows) {
  if(!Array.isArray(rows)||rows.length<32) throw new TypeError("context_requires_at_least_32_m1_candles");
  return rows.map((r,i)=>{
    const c={open_time:Number(r?.open_time),open:Number(r?.open),high:Number(r?.high),
      low:Number(r?.low),close:Number(r?.close),volume:Number(r?.volume)};
    if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||
      c.open_time<=0||c.open_time%MINUTE!==0||c.open<=0||c.close<=0||
      c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||c.volume<0)
      throw new TypeError("context_invalid_candle_"+i);
    if(i&&c.open_time-Number(rows[i-1].open_time)!==MINUTE)
      throw new TypeError("context_gapped_or_unsorted_history");
    return c;
  });
}
function bps(delta,base){return base>0?delta/base*10_000:null;}

/**
 * Returns one point-in-time interpretation for the latest closed candle.
 * All baselines end before the current candle. Labels are descriptive heuristics,
 * not causal explanations, predictions, probabilities or trade instructions.
 */
export function interpretM1PriceAction(input) {
  const rows=normalize(input?.candles);
  const asset=String(input?.asset??"UNKNOWN").toUpperCase();
  const decisionAt=Number(input?.decisionAt);
  const current=rows.at(-1);
  if(!Number.isSafeInteger(decisionAt)||decisionAt!==current.open_time+MINUTE)
    throw new TypeError("context_decision_time_must_equal_latest_closed_candle_close");
  const prior=rows.slice(-31,-1), priorTr=prior.slice(1).map((c,i)=>tr(c,prior[i]));
  const typicalRange=median(priorTr.filter(x=>x>0));
  const recentTr=rows.slice(-6,-1).slice(1).map((c,i)=>tr(c,rows.slice(-6,-1)[i]));
  const recentRange=median(recentTr.filter(x=>x>0));
  const range=current.high-current.low;
  if(!(typicalRange>0)||!(range>0)) throw new TypeError("context_zero_range_baseline");
  const body=Math.abs(current.close-current.open);
  const bodyFraction=body/range;
  const closeLocation=(current.close-current.low)/range;
  const channel=rows.slice(-31,-1);
  const channelHigh=Math.max(...channel.map(c=>c.high));
  const channelLow=Math.min(...channel.map(c=>c.low));
  const channelWidth=channelHigh-channelLow;
  const channelPosition=channelWidth>0?(current.close-channelLow)/channelWidth:null;
  const closes=rows.map(c=>c.close);
  const momentum3=bps(current.close-closes.at(-4),closes.at(-4));
  const momentum5=bps(current.close-closes.at(-6),closes.at(-6));
  const previousMomentum3=bps(closes.at(-4)-closes.at(-7),closes.at(-7));
  const accelerationBps=momentum3!=null&&previousMomentum3!=null?momentum3-previousMomentum3:null;
  const pathRange=rows.slice(-30).slice(1).reduce((sum,c,i)=>sum+tr(c,rows.slice(-30)[i]),0);
  const netMove=rows.at(-1).close-rows.at(-30).close;
  const efficiency=pathRange>0?Math.abs(netMove)/pathRange:null;
  const trendFloor=0.32;
  let regime="RANGE";
  if(efficiency>=trendFloor) regime=netMove>0?"TREND_UP":"TREND_DOWN";
  const recentHighs=rows.slice(-11,-6).map(c=>c.high), latestHighs=rows.slice(-5).map(c=>c.high);
  const recentLows=rows.slice(-11,-6).map(c=>c.low), latestLows=rows.slice(-5).map(c=>c.low);
  const structureUp=Math.min(...latestHighs)>Math.min(...recentHighs)&&Math.min(...latestLows)>Math.min(...recentLows);
  const structureDown=Math.max(...latestHighs)<Math.max(...recentHighs)&&Math.max(...latestLows)<Math.max(...recentLows);
  const upperWick=(current.high-Math.max(current.open,current.close))/range;
  const lowerWick=(Math.min(current.open,current.close)-current.low)/range;
  const priorVolumes=rows.slice(-21,-1).map(c=>c.volume).filter(v=>v>0);
  const typicalVolume=median(priorVolumes);
  const relativeVolume=typicalVolume>0?current.volume/typicalVolume:null;
  const expansionRatio=range/typicalRange;
  const compressionRatio=recentRange!=null?recentRange/typicalRange:null;
  const evidence=[];
  const contradictions=[];
  if(regime==="TREND_UP") evidence.push("RECENT_PATH_TILTS_UP");
  if(regime==="TREND_DOWN") evidence.push("RECENT_PATH_TILTS_DOWN");
  if(regime==="RANGE") evidence.push("DIRECTIONAL_EFFICIENCY_LOW_RANGE_LIKELY");
  if(structureUp) evidence.push("RECENT_SWING_STRUCTURE_HIGHER");
  if(structureDown) evidence.push("RECENT_SWING_STRUCTURE_LOWER");
  if(expansionRatio>=1.8) evidence.push("CURRENT_RANGE_EXPANSION");
  if(compressionRatio!=null&&compressionRatio<=0.65) evidence.push("RECENT_RANGE_COMPRESSION");
  if(momentum3>0) evidence.push("SHORT_HORIZON_PRESSURE_UP");
  if(momentum3<0) evidence.push("SHORT_HORIZON_PRESSURE_DOWN");
  if(accelerationBps>0.5) evidence.push("UPWARD_PRESSURE_ACCELERATING");
  if(accelerationBps< -0.5) evidence.push("UPWARD_PRESSURE_WEAKENING_OR_DOWNWARD_ACCELERATING");
  if(relativeVolume==null) evidence.push("VOLUME_UNAVAILABLE");
  else if(relativeVolume>=1.5) evidence.push("ABOVE_BASELINE_VOLUME_DIAGNOSTIC");
  if(upperWick>=0.45&&closeLocation<0.6) contradictions.push("UPPER_REJECTION_WICK");
  if(lowerWick>=0.45&&closeLocation>0.4) contradictions.push("LOWER_REJECTION_WICK");
  if(regime==="TREND_UP"&&momentum3<0) contradictions.push("SHORT_PRESSURE_AGAINST_UPWARD_PATH");
  if(regime==="TREND_DOWN"&&momentum3>0) contradictions.push("LONG_PRESSURE_AGAINST_DOWNWARD_PATH");
  if(structureUp&&momentum3<0) contradictions.push("LOWER_SHORT_TERM_PRESSURE_AGAINST_HIGHER_SWINGS");
  if(structureDown&&momentum3>0) contradictions.push("HIGHER_SHORT_TERM_PRESSURE_AGAINST_LOWER_SWINGS");
  return {
    asset,decisionAt,sourceCandleOpenTime:current.open_time,modelVersion:MOVEMENT_CONTEXT_VERSION,
    mode:"OBSERVATION_ONLY",regime,
    structure:{channelHigh,channelLow,channelPosition,structureUp,structureDown},
    volatility:{currentRange:range,typicalPriorRange:typicalRange,expansionRatio,compressionRatio,
      currentRangeBps:bps(range,current.close)},
    pressure:{momentum3Bps:momentum3,momentum5Bps:momentum5,accelerationBps,bodyFraction,closeLocation},
    participation:{relativeVolume,availability:relativeVolume==null?"UNAVAILABLE":"OBSERVED_DIAGNOSTIC_ONLY"},
    evidence,contradictions,
    interpretationStatus:"DESCRIPTIVE_NOT_CAUSAL_NOT_PREDICTIVE"
  };
}
