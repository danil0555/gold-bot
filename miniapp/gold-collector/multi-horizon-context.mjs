// Past-only M1 -> M5/M15/H1 context. No regime classification, future data or trading outputs.
const MINUTE=60_000;
const SPECS=[
  {name:"M1",interval:1,lookback:60},
  {name:"M5",interval:5,lookback:24},
  {name:"M15",interval:15,lookback:16},
  {name:"H1",interval:60,lookback:12}
];
function median(values){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
  if(!a.length)return null;
  const m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function validate(candles,decisionAt){
  if(!Array.isArray(candles)||candles.length<1)throw new TypeError("multi_horizon_requires_m1_candles");
  if(!Number.isSafeInteger(decisionAt)||decisionAt<=0||decisionAt%MINUTE!==0)
    throw new TypeError("multi_horizon_decision_at_must_be_minute_boundary");
  let previousOpenTime=null;
  const rows=candles.map((r,i)=>{
    const c={open_time:Number(r?.open_time),open:Number(r?.open),high:Number(r?.high),
      low:Number(r?.low),close:Number(r?.close),volume:Number(r?.volume)};
    if(!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.open_time)||
      c.open_time<=0||c.open_time%MINUTE!==0||c.open<=0||c.close<=0||
      c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||c.volume<0)
      throw new TypeError("multi_horizon_invalid_m1_"+i);
    if(previousOpenTime!==null&&c.open_time-previousOpenTime!==MINUTE)
      throw new TypeError("multi_horizon_gapped_or_unsorted_m1");
    previousOpenTime=c.open_time;
    return c;
  });
  if(rows.at(-1).open_time+MINUTE!==decisionAt)
    throw new TypeError("multi_horizon_decision_must_equal_latest_m1_close");
  return rows;
}
function aggregateClosed(rows,intervalMinutes,decisionAt){
  if(intervalMinutes===1)return rows.filter(c=>c.open_time+MINUTE<=decisionAt);
  const interval=intervalMinutes*MINUTE;
  const groups=new Map();
  for(const c of rows){
    const bucket=Math.floor(c.open_time/interval)*interval;
    if(bucket+interval>decisionAt)continue;
    let group=groups.get(bucket);
    if(!group)groups.set(bucket,group=[]);
    group.push(c);
  }
  const output=[];
  for(const [openTime,group] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){
    if(group.length!==intervalMinutes)continue;
    let complete=true;
    for(let i=0;i<group.length;i++){
      if(group[i].open_time!==openTime+i*MINUTE){complete=false;break;}
    }
    if(!complete)continue;
    output.push({
      open_time:openTime,close_time:openTime+interval,
      open:group[0].open,high:Math.max(...group.map(c=>c.high)),
      low:Math.min(...group.map(c=>c.low)),close:group.at(-1).close,
      volume:group.reduce((sum,c)=>sum+c.volume,0)
    });
  }
  return output;
}
function describe(bars,lookback){
  if(bars.length<lookback)return {status:"INSUFFICIENT_HISTORY",availableBars:bars.length,requiredBars:lookback};
  const window=bars.slice(-lookback);
  let travel=window[0].high-window[0].low;
  for(let i=1;i<window.length;i++){
    const c=window[i],p=window[i-1];
    travel+=Math.max(c.high-c.low,Math.abs(c.high-p.close),Math.abs(c.low-p.close));
  }
  const net=window.at(-1).close-window[0].open;
  const netBps=net/window[0].open*10_000;
  const efficiency=travel>0?Math.abs(net)/travel:null;
  const high=Math.max(...window.map(c=>c.high));
  const low=Math.min(...window.map(c=>c.low));
  const width=high-low;
  const position=width>0?(window.at(-1).close-low)/width:null;
  const priorRanges=window.slice(0,-1).map(c=>(c.high-c.low)/c.close*10_000);
  const baseline=median(priorRanges.filter(x=>x>0));
  const lastRange=(window.at(-1).high-window.at(-1).low)/window.at(-1).close*10_000;
  return {
    status:"AVAILABLE",availableBars:bars.length,lookbackBars:lookback,
    lastClosedAt:bars.at(-1).close_time??bars.at(-1).open_time+MINUTE,
    netMoveBps:netBps,netDirection:netBps>0?"UP":netBps<0?"DOWN":"FLAT",
    pathEfficiency:efficiency,channelPosition:position,
    lastRangeBps:lastRange,medianPriorRangeBps:baseline,
    lastRangeVsMedian:baseline>0?lastRange/baseline:null
  };
}
export function buildMultiHorizonContext({candles,decisionAt}){
  const rows=validate(candles,Number(decisionAt));
  const horizons={};
  for(const spec of SPECS){
    const aggregated=aggregateClosed(rows,spec.interval,Number(decisionAt));
    // M1 shows the configured 60-bar local window; higher horizons retain all
    // complete bars available in the M1 source so their own lookbacks stay visible.
    const bars=spec.interval===1?aggregated.slice(-spec.lookback):aggregated;
    horizons[spec.name]=describe(bars,spec.lookback);
  }
  return {
    decisionAt:Number(decisionAt),mode:"OBSERVATION_ONLY",
    horizons,interpretationStatus:"DESCRIPTIVE_PAST_ONLY_NOT_CAUSAL_NOT_PREDICTIVE"
  };
}
