// Past-only ranking for research discovery candidates. Not an entry gate.
export const COUNTERTREND_RANKER_VERSION = "gold-countertrend-ranker-v1";

function clamp(value,min,max){return Math.max(min,Math.min(max,value));}

/**
 * Score an already detected event using only values known at its close.
 * Score range 0..100. No future candle, price excursion or episode label is accepted.
 */
export function rankCountertrendCandidate(event){
  if(!event||!["LONG","SHORT"].includes(event.side))throw new TypeError("ranker_invalid_event");
  const drift=Math.abs(Number(event.priorReturnBps));
  const body=Number(event.bodyFraction),location=Number(event.closeLocation),rangeRatio=Number(event.rangeRatio);
  if(![drift,body,location,rangeRatio].every(Number.isFinite)||drift<0||body<0||body>1||location<0||location>1||rangeRatio<=0)
    throw new TypeError("ranker_invalid_features");
  const directionalLocation=event.side==="LONG"?location:1-location;
  const driftScore=clamp(drift/12,0,1)*30;
  const bodyScore=clamp((body-.35)/.5,0,1)*25;
  const locationScore=clamp((directionalLocation-.62)/.38,0,1)*25;
  // Prefer orderly reclaim/rejection candles; penalize unusually wide bars.
  const rangeScore=clamp(1-Math.max(0,rangeRatio-1)/1.6,0,1)*20;
  const score=Number((driftScore+bodyScore+locationScore+rangeScore).toFixed(2));
  return {...event,rankerVersion:COUNTERTREND_RANKER_VERSION,discoveryScore:score,
    scoreComponents:{countertrendDrift: Number(driftScore.toFixed(2)),body: Number(bodyScore.toFixed(2)),
      closeLocation:Number(locationScore.toFixed(2)),rangeQuality:Number(rangeScore.toFixed(2))}};
}

/** Keep one candidate per side per fixed time bucket; strongest known score wins. */
export function deduplicateRankedCandidates(events,{bucketMinutes=5}={}){
  if(!Array.isArray(events)||!Number.isInteger(bucketMinutes)||bucketMinutes<1||bucketMinutes>60)
    throw new TypeError("ranker_invalid_dedup_input");
  const best=new Map();
  for(const raw of events){
    const event=raw.discoveryScore===undefined?rankCountertrendCandidate(raw):raw;
    if(!Number.isFinite(event.detectedAt)||!["LONG","SHORT"].includes(event.side))
      throw new TypeError("ranker_invalid_candidate");
    const bucket=Math.floor(event.detectedAt/(bucketMinutes*60_000));
    const key=event.side+":"+bucket;
    const prior=best.get(key);
    if(!prior||event.discoveryScore>prior.discoveryScore||
      (event.discoveryScore===prior.discoveryScore&&event.detectedAt<prior.detectedAt))best.set(key,event);
  }
  return [...best.values()].sort((a,b)=>a.detectedAt-b.detectedAt||a.side.localeCompare(b.side));
}
