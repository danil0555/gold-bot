// Offline coverage audit: how often does the event detector flag large subsequent M1 moves?
// This is a candle-path diagnostic, not executable PnL or a tradable-fill simulation.
import { detectMovementCandidates } from "./movement-event-detector.mjs";

const MINUTE=60_000;
const finite=value=>Number.isFinite(Number(value));

function validate(rows){
  if(!Array.isArray(rows)||rows.length<30)throw new TypeError("coverage_audit_requires_at_least_30_m1_candles");
  for(let i=0;i<rows.length;i++){
    const c=rows[i];
    if(!c||![c.open_time,c.open,c.high,c.low,c.close,c.volume].every(finite)||
      !Number.isSafeInteger(Number(c.open_time))||Number(c.open_time)%MINUTE!==0||
      [c.open,c.high,c.low,c.close].some(v=>Number(v)<=0)||Number(c.volume)<0||
      Number(c.high)<Math.max(Number(c.open),Number(c.close),Number(c.low))||
      Number(c.low)>Math.min(Number(c.open),Number(c.close),Number(c.high)))
      throw new TypeError("coverage_audit_invalid_candle_at_"+i);
    if(i&&Number(c.open_time)-Number(rows[i-1].open_time)!==MINUTE)
      throw new TypeError("coverage_audit_m1_gap_or_duplicate_at_"+i);
  }
}

/**
 * Large-move episode audit. At each eligible closed M1 close, inspect the next
 * horizon bars and locate the first threshold crossing on each side. Overlapping
 * episodes on the same side are merged by advancing past the prior horizon.
 * Candidate events are EARLY only if detectedAt is strictly before the first crossing close; equal timestamps are ambiguous.
 * Uses LAST_PRICE OHLC and deliberately makes no spread/fill/PnL claim.
 */
export function auditMovementCoverage(candles,options={}){
  validate(candles);
  const thresholdBps=Number(options.thresholdBps??10);
  const horizonMinutes=Number(options.horizonMinutes??5);
  const mergeMinutes=Number(options.mergeMinutes??horizonMinutes);
  if(!finite(thresholdBps)||thresholdBps<=0||thresholdBps>1000)throw new TypeError("coverage_audit_invalid_threshold_bps");
  if(!Number.isInteger(horizonMinutes)||horizonMinutes<1||horizonMinutes>60)throw new TypeError("coverage_audit_invalid_horizon");
  if(!Number.isInteger(mergeMinutes)||mergeMinutes<1||mergeMinutes>240)throw new TypeError("coverage_audit_invalid_merge_window");
  const events=detectMovementCandidates(candles,options.detectorThresholds);
  const bySide={LONG:events.filter(e=>e.side==="LONG"),SHORT:events.filter(e=>e.side==="SHORT")};
  const episodes=[];
  const lastStart=candles.length-horizonMinutes-1;
  for(const side of ["LONG","SHORT"]){
    let nextAllowed=0;
    for(let i=0;i<=lastStart;i++){
      if(i<nextAllowed)continue;
      const anchor=candles[i], base=Number(anchor.close);
      let crossingIndex=-1, extreme=base;
      for(let j=i+1;j<=i+horizonMinutes;j++){
        const value=side==="LONG"?Number(candles[j].high):Number(candles[j].low);
        if(side==="LONG")extreme=Math.max(extreme,value);else extreme=Math.min(extreme,value);
        const moveBps=(extreme/base-1)*10_000*(side==="LONG"?1:-1);
        if(moveBps>=thresholdBps){crossingIndex=j;break;}
      }
      if(crossingIndex<0)continue;
      const crossingAt=Number(candles[crossingIndex].open_time)+MINUTE;
      const horizonEnd=Number(candles[i+horizonMinutes].open_time)+MINUTE;
      const candidates=bySide[side].filter(e=>e.detectedAt>=Number(anchor.open_time)+MINUTE&&e.detectedAt<=horizonEnd);
      const early=candidates.filter(e=>e.detectedAt<crossingAt);
      const atCrossing=candidates.filter(e=>e.detectedAt===crossingAt);
      const late=candidates.filter(e=>e.detectedAt>crossingAt);
      const first=early.sort((a,b)=>a.detectedAt-b.detectedAt)[0]??null;
      const simultaneous=atCrossing.sort((a,b)=>a.detectedAt-b.detectedAt)[0]??null;
      episodes.push({
        side,anchorAt:Number(anchor.open_time)+MINUTE,crossingAt,horizonEnd,
        thresholdBps,observedMaxFavorableBps:Math.max(0,(extreme/base-1)*10_000*(side==="LONG"?1:-1)),
        classification:first?"DETECTED_BEFORE_CROSSING":simultaneous?"DETECTION_AT_CROSSING_AMBIGUOUS":late.length?"DETECTED_AFTER_MOVE":"MISSED",
        firstCandidateAt:first?.detectedAt??simultaneous?.detectedAt??late.sort((a,b)=>a.detectedAt-b.detectedAt)[0]?.detectedAt??null,
        candidateFamilies:[...new Set(candidates.map(e=>e.family))],
        candidateCount:candidates.length
      });
      nextAllowed=crossingIndex+mergeMinutes;
    }
  }
  const summarize=side=>{
    const rows=episodes.filter(e=>e.side===side);
    const early=rows.filter(e=>e.classification==="DETECTED_BEFORE_CROSSING").length;
    const atCrossing=rows.filter(e=>e.classification==="DETECTION_AT_CROSSING_AMBIGUOUS").length;
    const late=rows.filter(e=>e.classification==="DETECTED_AFTER_MOVE").length;
    const missed=rows.filter(e=>e.classification==="MISSED").length;
    return {episodes:rows.length,detectedBeforeCrossing:early,atCrossingAmbiguous:atCrossing,detectedLate:late,missed,
      earlyRecall:rows.length?early/rows.length:null,
      anyDetectionRate:rows.length?(early+atCrossing+late)/rows.length:null};
  };
  return {
    schemaVersion:1,method:"M1_LAST_PRICE_OHLC_FORWARD_EPISODE_COVERAGE_NOT_EXECUTABLE_PNL",
    thresholdBps,horizonMinutes,mergeMinutes,inputCandles:candles.length,
    detectorEvents:events.length,eventsByFamily:Object.fromEntries([...new Set(events.map(e=>e.family))].map(f=>[f,events.filter(e=>e.family===f).length])),
    long:summarize("LONG"),short:summarize("SHORT"),episodes
  };
}
