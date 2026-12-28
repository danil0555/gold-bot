function clearTradeFlowForSelection(nextSymbol){
 tradeRequestId++;const panel=document.querySelector('#trade-flow .trade-flow-panel');if(panel)panel.dataset.symbol='';
 const status=document.querySelector('#trade-flow-status');status.textContent='ОЖИДАНИЕ НОВОГО РЫНКА';status.classList.remove('live');status.classList.add('stale');
 for(const id of ['trade-flow-buy','trade-flow-sell'])document.querySelector('#'+id).textContent='—';
 document.querySelector('#trade-flow-meter-buy').style.width='50%';document.querySelector('#trade-flow-meter-sell').style.width='50%';
 document.querySelector('#trade-flow-net').textContent='Загружаем '+nextSymbol;
 document.querySelector('#trade-flow-count').textContent='— сделок';
 document.querySelector('#trade-tape').replaceChildren();
 const empty=document.createElement('p');empty.className='trade-tape-empty';empty.textContent='Данные предыдущего рынка очищены.';document.querySelector('#trade-tape').append(empty);
 document.querySelector('#trade-flow-updated').textContent='Ожидаем свежие сделки '+nextSymbol+'.';
}
function renderRecentTrades(data){
 const panel=document.querySelector('#trade-flow .trade-flow-panel');
 const items=data.items.map(row=>({id:String(row.id??''),price:Number(row.price),qty:Number(row.qty),quoteQty:Number(row.quote_qty),time:Number(row.time),side:row.aggressor_side}));
 if(!items.length||items.some(row=>!Number.isFinite(row.price)||row.price<=0||!Number.isFinite(row.qty)||row.qty<=0||!Number.isFinite(row.quoteQty)||row.quoteQty<=0||!Number.isFinite(row.time)||!['BUY','SELL'].includes(row.side)))throw new Error('invalid_recent_trades');
 items.sort((a,b)=>a.time-b.time);
 const latest=Number(data.latest_trade_at??items[items.length-1].time),age=Date.now()-latest;
 if(!Number.isFinite(latest)||age< -5000||age>60_000)throw new Error('stale_recent_trades');
 const buy=items.filter(row=>row.side==='BUY').reduce((sum,row)=>sum+row.quoteQty,0),sell=items.filter(row=>row.side==='SELL').reduce((sum,row)=>sum+row.quoteQty,0),total=buy+sell;
 if(!Number.isFinite(total)||total<=0)throw new Error('empty_recent_trade_notional');
 const buyPct=buy/total*100,net=buy-sell;
 document.querySelector('#trade-flow-buy').textContent=money.format(buy)+' USDT';
 document.querySelector('#trade-flow-sell').textContent=money.format(sell)+' USDT';
 document.querySelector('#trade-flow-meter-buy').style.width=buyPct.toFixed(2)+'%';
 document.querySelector('#trade-flow-meter-sell').style.width=(100-buyPct).toFixed(2)+'%';
 document.querySelector('#trade-flow-net').textContent=(net>=0?'Преобладают агрессивные покупки: +':'Преобладают агрессивные продажи: −')+money.format(Math.abs(net))+' USDT';
 document.querySelector('#trade-flow-count').textContent=items.length+' сделок · окно последних записей';
 const tape=document.querySelector('#trade-tape');tape.replaceChildren();
 for(const row of items.slice(-8).reverse()){
  const line=document.createElement('div');line.className='trade-row';
  const time=document.createElement('small');time.textContent=new Date(row.time).toLocaleTimeString('ru-RU');
  const side=document.createElement('span');side.className=row.side==='BUY'?'trade-buy':'trade-sell';side.textContent=row.side==='BUY'?'ПОКУПКА':'ПРОДАЖА';
  const price=document.createElement('b');price.textContent=money.format(row.price);
  const notional=document.createElement('b');notional.textContent=money.format(row.quoteQty)+' USDT';
  line.append(time,side,price,notional);tape.append(line);
 }
 panel.dataset.symbol=data.symbol;
 document.querySelector('#trade-flow-updated').textContent='BingX · '+data.symbol+' · последняя сделка '+new Date(latest).toLocaleTimeString('ru-RU')+' · снимок '+new Date(data.observed_at).toLocaleTimeString('ru-RU');
}
async function loadRecentTrades(){
 if(document.visibilityState!=='visible'||navigator.onLine===false||!document.querySelector('#view-flow').classList.contains('active'))return;
 if(tradeRequestRunning){tradeReloadPending=true;return;}
 tradeRequestRunning=true;tradeReloadPending=false;
 const requestId=++tradeRequestId,requestedSymbol=activeSymbol,status=document.querySelector('#trade-flow-status');
 try{
  const data=await getJson(apiUrl('/api/v1/trades',{symbol:requestedSymbol,limit:100}));
  if(requestId!==tradeRequestId||document.visibilityState!=='visible'||navigator.onLine===false||requestedSymbol!==activeSymbol)return;
  if(data.symbol!==requestedSymbol||!Number.isFinite(Date.parse(data.observed_at||'')))throw new Error('invalid_recent_trade_snapshot');
  renderRecentTrades(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');
 }catch(error){
  if(requestId!==tradeRequestId||document.visibilityState!=='visible'||navigator.onLine===false||requestedSymbol!==activeSymbol)return;
  recordEndpoint('/api/v1/trades',false,error);status.textContent='ПОТОК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');
  const panel=document.querySelector('#trade-flow .trade-flow-panel');if(panel)panel.dataset.symbol='';
  for(const id of ['trade-flow-buy','trade-flow-sell'])document.querySelector('#'+id).textContent='—';
  document.querySelector('#trade-flow-meter-buy').style.width='50%';document.querySelector('#trade-flow-meter-sell').style.width='50%';
  document.querySelector('#trade-flow-net').textContent='Нет свежих достоверных данных';document.querySelector('#trade-flow-count').textContent='— сделок';
  document.querySelector('#trade-tape').replaceChildren();const empty=document.createElement('p');empty.className='trade-tape-empty';empty.textContent='Поток не рассчитывается без проверенных сделок.';document.querySelector('#trade-tape').append(empty);
  document.querySelector('#trade-flow-updated').textContent='Источник временно недоступен или последняя сделка устарела.';
 }finally{
  tradeRequestRunning=false;
  if(tradeReloadPending||requestedSymbol!==activeSymbol){const retry=tradeReloadPending||requestedSymbol!==activeSymbol;tradeReloadPending=false;if(retry&&document.visibilityState==='visible'&&navigator.onLine!==false&&document.querySelector('#view-flow').classList.contains('active'))loadRecentTrades();}
 }
}

const MARKET_CONTEXT_SPECS=[
 {key:"m1",interval:"1m",intervalMs:60_000,lookback:60,limit:100},
 {key:"m5",interval:"5m",intervalMs:300_000,lookback:24,limit:50},
 {key:"m15",interval:"15m",intervalMs:900_000,lookback:16,limit:50},
 {key:"h1",interval:"1h",intervalMs:3_600_000,lookback:12,limit:50}
];
function medianNumber(values){
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!sorted.length)return null;
 const middle=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
}
function describeClosedInterval(payload,spec,decisionAt){
 const observedAt=Date.parse(payload.observed_at||"");
 if(!Number.isFinite(observedAt)||Date.now()-observedAt>90_000||observedAt>Date.now()+5_000)
  return {status:"STALE",availableBars:0,requiredBars:spec.lookback};
 if(!Array.isArray(payload.items))return {status:"INVALID_DATA",availableBars:0,requiredBars:spec.lookback};
 const rows=payload.items.map(row=>({time:Number(row.time),open:Number(row.open),high:Number(row.high),low:Number(row.low),close:Number(row.close),volume:Number(row.volume)}));
 if(rows.some(c=>!Object.values(c).every(Number.isFinite)||!Number.isSafeInteger(c.time)||c.time%spec.intervalMs!==0||
   c.open<=0||c.high<Math.max(c.open,c.close,c.low)||c.low>Math.min(c.open,c.close,c.high)||c.close<=0||c.volume<0))
  return {status:"INVALID_DATA",availableBars:0,requiredBars:spec.lookback};
 for(let i=1;i<rows.length;i++)if(rows[i].time<=rows[i-1].time)return {status:"UNSORTED_OR_DUPLICATE_CANDLES",availableBars:0,requiredBars:spec.lookback};
 const closed=rows.filter(c=>c.time+spec.intervalMs<=decisionAt);
 if(closed.length<spec.lookback)return {status:"INSUFFICIENT_HISTORY",availableBars:closed.length,requiredBars:spec.lookback};
 const window=closed.slice(-spec.lookback);
 for(let i=1;i<window.length;i++)if(window[i].time-window[i-1].time!==spec.intervalMs)
  return {status:"GAPPED_HISTORY",availableBars:closed.length,requiredBars:spec.lookback};
 const ranges=window.map((c,i)=>{
  if(i===0)return c.high-c.low;
  const previous=window[i-1];
  return Math.max(c.high-c.low,Math.abs(c.high-previous.close),Math.abs(c.low-previous.close));
 });
 const priorRanges=window.slice(0,-1).map(c=>(c.high-c.low)/c.close*10_000).filter(v=>v>0);
 const typical=medianNumber(priorRanges);
 const first=window[0],last=window.at(-1);
 const lastRangeBps=(last.high-last.low)/last.close*10_000;
 const netMoveBps=(last.close-first.open)/first.open*10_000;
 const travel=ranges.reduce((a,b)=>a+b,0);
 const pathEfficiency=travel>0?Math.abs(last.close-first.open)/travel:null;
 const highest=Math.max(...window.map(c=>c.high)),lowest=Math.min(...window.map(c=>c.low));
 const channelPosition=highest>lowest?(last.close-lowest)/(highest-lowest):null;
 const rangeRatio=typical>0?lastRangeBps/typical:null;
 const lastClosedAt=last.time+spec.intervalMs;
 if(observedAt-lastClosedAt>spec.intervalMs*2+30_000)return {status:"STALE",availableBars:closed.length,requiredBars:spec.lookback};
 return {status:"AVAILABLE",availableBars:closed.length,requiredBars:spec.lookback,
  lastClosedAt,observedAt,netMoveBps,
   direction:netMoveBps>0?"UP":netMoveBps<0?"DOWN":"FLAT",
  pathEfficiency,channelPosition,rangeRatio,lastRangeBps,
  location:channelPosition==null?"—":channelPosition<1/3?"НИЖНЯЯ ЧАСТЬ":channelPosition>2/3?"ВЕРХНЯЯ ЧАСТЬ":"СЕРЕДИНА",
  rangeState:rangeRatio==null?"—":rangeRatio>=1.8?"РАСШИРЕНИЕ":rangeRatio<=.65?"СЖАТИЕ":"ОБЫЧНЫЙ ДИАПАЗОН"};
}
function clearMarketContextForSelection(nextSymbol){
 marketContextState=null;
 const panel=document.querySelector("#market-context");
 if(panel)panel.dataset.decisionAt="";
 const status=document.querySelector("#context-status");
 if(status){status.textContent="ОБНОВЛЕНИЕ";status.classList.remove("good");status.classList.add("stale");}
 for(const spec of MARKET_CONTEXT_SPECS){
  const direction=document.querySelector("#context-"+spec.key+"-direction");
  const detail=document.querySelector("#context-"+spec.key+"-detail");
  if(direction){direction.textContent="ОЖИДАНИЕ";direction.className="context-stale";}
  if(detail)detail.textContent="Контекст предыдущей монеты скрыт.";
  const card=direction?.closest(".context-horizon");
  if(card){card.dataset.status="PENDING";card.dataset.lastClosedAt="";}
 }
 document.querySelector("#context-summary").textContent="Данные предыдущей монеты скрыты. Загружаем контекст для "+nextSymbol+".";
 document.querySelector("#context-updated").textContent="Ожидаем новые закрытые свечи для "+nextSymbol+".";
}
function renderMarketContext(context,decisionAt){
 marketContextState=context;
 document.querySelector("#market-context").dataset.decisionAt=String(decisionAt);
 let available=0;
 for(const spec of MARKET_CONTEXT_SPECS){
  const value=context[spec.key],direction=document.querySelector("#context-"+spec.key+"-direction"),detail=document.querySelector("#context-"+spec.key+"-detail");
  if(!direction||!detail)continue;
  const card=direction.closest(".context-horizon");
  if(card){card.dataset.status=value?.status??"UNAVAILABLE";card.dataset.lastClosedAt=Number.isFinite(value?.lastClosedAt)?String(value.lastClosedAt):"";}
  if(value?.status==="AVAILABLE"){
   available++;
   direction.textContent=value.direction==="UP"?"ВВЕРХ":value.direction==="DOWN"?"ВНИЗ":"БОКОВО";
   direction.className=value.direction==="UP"?"context-up":value.direction==="DOWN"?"context-down":"context-flat";
   const movePercent=value.netMoveBps/100;
   const signed=(movePercent>=0?"+":"")+movePercent.toFixed(3)+"%";
   const efficiency=value.pathEfficiency==null?"—":Math.round(value.pathEfficiency*100)+"%";
   const channel=value.channelPosition==null?"—":Math.round(value.channelPosition*100)+"%";
   const range=value.rangeRatio==null?"—":value.rangeRatio.toFixed(2)+"×";
   const closedAt=new Date(value.lastClosedAt).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
   detail.textContent="ход "+signed+" · прямота "+efficiency+" · позиция "+channel+" · диапазон "+range+" · свеча до "+closedAt;
  }else{
   direction.textContent=value?.status==="INSUFFICIENT_HISTORY"?"МАЛО ДАННЫХ":"НЕТ ДАННЫХ";
   direction.className="context-stale";
   detail.textContent=value?.status==="GAPPED_HISTORY"?"Разрыв в последних свечах":value?.status==="STALE"?"Снимок устарел":value?.status==="INSUFFICIENT_HISTORY"?"Доступно "+(value.availableBars??0)+" из "+spec.lookback:"Источник недоступен";
  }
 }
 const status=document.querySelector("#context-status");
 status.textContent=available===4?"СВЕЧИ АКТУАЛЬНЫ":"ЧАСТИЧНЫЕ ДАННЫЕ";
 status.classList.toggle("good",available===4);status.classList.toggle("stale",available!==4);
 const m1=context.m1,m5=context.m5,m15=context.m15,h1=context.h1;
 const long=[m15,h1].filter(v=>v?.status==="AVAILABLE");
 let summary="Направления разных горизонтов смешанные или данных недостаточно. Это только описание закрытых свечей.";
 if(long.length===2&&long[0].direction===long[1].direction&&long[0].direction!=="FLAT"){
  const short=[m1,m5].filter(v=>v?.status==="AVAILABLE");
  const opposite=short.filter(v=>v.direction!=="FLAT"&&v.direction!==long[0].direction);
  const same=short.filter(v=>v.direction===long[0].direction);
  if(short.length&&opposite.length===short.length)
   summary="Короткие M1/M5 направлены против M15/H1. Зафиксировано расхождение горизонтов; это не прогноз разворота.";
  else if(opposite.length&&same.length)
   summary="M1/M5 не согласованы между собой относительно направления M15/H1. Контекст смешанный, это не прогноз.";
  else if(short.length&&same.length===short.length)
   summary="M1/M5/M15/H1 показывают одинаковое направление последних закрытых свечей: "+(long[0].direction==="UP"?"вверх":"вниз")+". Это описание прошлого движения, не прогноз.";
  else summary="M15 и H1 показывают одинаковое направление, но короткие горизонты нейтральны или недоступны.";
 }else if(long.length===2)summary="M15 и H1 не согласованы по направлению. Единого направления по старшим горизонтам сейчас нет.";
 document.querySelector("#context-summary").textContent=summary;
 const times=MARKET_CONTEXT_SPECS.map(spec=>context[spec.key]?.lastClosedAt).filter(Number.isFinite);
 const latest=times.length?Math.max(...times):null;
 document.querySelector("#context-updated").textContent=latest
  ?"Рынок "+activeSymbol+" · последний закрытый интервал: "+new Date(latest).toLocaleString("ru-RU")+" · обновлено "+new Date().toLocaleTimeString("ru-RU")
  :"Рынок "+activeSymbol+" · нет подтверждённых закрытых свечей.";
}
async function loadMarketContext(){
 if(document.visibilityState!=='visible'||!document.querySelector("#view-flow")?.classList.contains("active"))return;
 if(contextRequestRunning){contextReloadPending=true;return;}
 contextRequestRunning=true;contextReloadPending=false;
 const requestId=++contextRequestId,requestedSymbol=activeSymbol;
 try{
  const responses=await Promise.allSettled(MARKET_CONTEXT_SPECS.map(spec=>getJson(apiUrl("/api/v1/klines",{symbol:requestedSymbol,interval:spec.interval,limit:spec.limit}))));
  if(requestId!==contextRequestId||document.visibilityState!=='visible'||navigator.onLine===false||requestedSymbol!==activeSymbol)return;
  const observed=responses.filter(r=>r.status==="fulfilled").map(r=>Date.parse(r.value.observed_at||"")).filter(Number.isFinite);
  const decisionAt=observed.length?Math.floor(Math.min(...observed)/60_000)*60_000:Math.floor(Date.now()/60_000)*60_000;
  const context={};
  MARKET_CONTEXT_SPECS.forEach((spec,index)=>{
   const response=responses[index];
   if(response.status!=="fulfilled"){context[spec.key]={status:"SOURCE_UNAVAILABLE",availableBars:0,requiredBars:spec.lookback};return;}
   const payload=response.value;
   if(payload.symbol!==requestedSymbol||payload.interval!==spec.interval){context[spec.key]={status:"INVALID_DATA",availableBars:0,requiredBars:spec.lookback};return;}
   context[spec.key]=describeClosedInterval(payload,spec,decisionAt);
  });
  renderMarketContext(context,decisionAt);
 }catch(error){
  if(requestId===contextRequestId&&document.visibilityState==='visible'&&navigator.onLine!==false&&requestedSymbol===activeSymbol){
   document.querySelector("#context-status").textContent="КОНТЕКСТ НЕДОСТУПЕН";
   document.querySelector("#context-status").classList.add("stale");
   document.querySelector("#context-summary").textContent="Не удалось получить публичные свечи. Контекст не рассчитывается без проверенных данных.";
  }
 }finally{
  contextRequestRunning=false;
  if(contextReloadPending||requestedSymbol!==activeSymbol){const retry=contextReloadPending||requestedSymbol!==activeSymbol;contextReloadPending=false;if(retry&&document.visibilityState==='visible'&&navigator.onLine!==false)loadMarketContext();}
 }
}

let executionRiskBusy=false,executionRiskRequestId=0,executionRiskReloadPending=false;
const lastExecutionRiskObservedAtBySymbol=new Map();
function setExecutionRiskState(state,label,detail){
 const badge=document.querySelector('#execution-risk-status');
 badge.textContent=label;badge.classList.remove('planned','ready','degraded','unreliable');badge.classList.add(state);
 document.querySelector('#execution-risk-updated').textContent=detail;
}
function clearExecutionRisk(){
 document.querySelector('#execution-book-age').textContent='—';
 document.querySelector('#execution-spread').textContent='—';
 document.querySelector('#execution-imbalance').textContent='—';
}
async function loadExecutionReadiness(){
 if(document.visibilityState!=='visible'||navigator.onLine===false||!document.querySelector('#view-control').classList.contains('active'))return;
 if(executionRiskBusy){executionRiskReloadPending=true;return;}
 executionRiskBusy=true;executionRiskReloadPending=false;const requestId=++executionRiskRequestId,symbol=activeSymbol;
 try{
  const data=await getJson(apiUrl('/api/v1/depth',{symbol,limit:20}));
  if(requestId!==executionRiskRequestId||document.visibilityState!=='visible'||navigator.onLine===false||symbol!==activeSymbol)return;
  if(data.symbol!==symbol||!Array.isArray(data.bids)||!Array.isArray(data.asks)||data.bids.length<5||data.asks.length<5)throw new Error('invalid_book_snapshot');
  const observedAt=Date.parse(data.observed_at),now=Date.now();
  if(!Number.isFinite(observedAt))throw new Error('missing_exchange_timestamp');
  const lastObservedAt=lastExecutionRiskObservedAtBySymbol.get(symbol)||0;
  if(observedAt<=lastObservedAt)return;
  const ageMs=now-observedAt;
  if(ageMs< -2000)throw new Error('future_exchange_timestamp');
  if(ageMs>10000){
   clearExecutionRisk();
   setExecutionRiskState('unreliable','НЕНАДЁЖНО',symbol+' · снимок стакана старше 10 секунд. Последние значения не используются.');
   return;
  }
  const parse=rows=>rows.map(level=>({price:Number(level[0]),qty:Number(level[1])})).filter(x=>Number.isFinite(x.price)&&x.price>0&&Number.isFinite(x.qty)&&x.qty>0).sort((a,b)=>a.price-b.price);
  const bids=parse(data.bids).sort((a,b)=>b.price-a.price),asks=parse(data.asks);
  if(bids.length<5||asks.length<5||bids[0].price>=asks[0].price)throw new Error('invalid_or_crossed_book');
  const mid=(bids[0].price+asks[0].price)/2,spreadBps=(asks[0].price-bids[0].price)/mid*10000;
  const bidUsd=bids.slice(0,20).reduce((sum,x)=>sum+x.price*x.qty,0),askUsd=asks.slice(0,20).reduce((sum,x)=>sum+x.price*x.qty,0),total=bidUsd+askUsd;
  if(!Number.isFinite(spreadBps)||spreadBps<0||!Number.isFinite(total)||total<=0)throw new Error('invalid_book_metrics');
  const imbalancePct=(bidUsd-askUsd)/total*100,ageSec=Math.max(0,ageMs)/1000;
  lastExecutionRiskObservedAtBySymbol.set(symbol,observedAt);
  document.querySelector('#execution-book-age').textContent=ageSec.toFixed(1)+' s';
  document.querySelector('#execution-spread').textContent=spreadBps.toFixed(2);
  document.querySelector('#execution-imbalance').textContent=(imbalancePct>=0?'+':'')+imbalancePct.toFixed(1)+'%';
  const detail=symbol+' · снимок стакана BingX · время снимка '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · не является ценой исполнения';
  if(ageSec<=5)setExecutionRiskState('ready','АКТУАЛЬНО · ПРОСМОТР',detail);
  else setExecutionRiskState('degraded','УХУДШЕНИЕ',detail+' · возраст снимка выше целевого порога 5 секунд.');
 }catch(error){
  if(requestId===executionRiskRequestId&&document.visibilityState==='visible'&&navigator.onLine!==false&&symbol===activeSymbol){clearExecutionRisk();setExecutionRiskState('unreliable','НЕНАДЁЖНО','Нет валидного актуального стакана для '+symbol+'. Диагностика не использует последнее известное значение.');}
 }finally{executionRiskBusy=false;if(executionRiskReloadPending||symbol!==activeSymbol){const retry=executionRiskReloadPending||symbol!==activeSymbol;executionRiskReloadPending=false;if(retry&&document.visibilityState==='visible'&&navigator.onLine!==false&&document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();}}
}

const LEARN_KEY='goldbot.forecast-ledger.v1';
let learningBusy=false,learningRequestId=0,learningReloadPending=false;
function readLearning(){try{const rows=JSON.parse(localStorage.getItem(LEARN_KEY)||'[]');return Array.isArray(rows)?rows:[];}catch(_){return[];}}
function writeLearning(rows){try{localStorage.setItem(LEARN_KEY,JSON.stringify(rows.slice(-1000)));return true;}catch(_){return false;}}
function renderLearning(){
 const rows=readLearning(),done=rows.filter(x=>x.status==='resolved'&&x.direction!=='ABSTAIN'),pending=rows.filter(x=>x.status==='pending'),hits=done.filter(x=>x.hit===true).length;
 document.querySelector('#learn-resolved').textContent=String(done.length);
 document.querySelector('#learn-pending').textContent=String(pending.length);
 document.querySelector('#learn-accuracy').textContent=done.length?(hits/done.length*100).toFixed(1)+'%':'—';
 const host=document.querySelector('#learn-ledger');
 host.innerHTML=rows.slice().reverse().slice(0,40).map(x=>'<div class="learn-row"><div><b>'+x.symbol+'</b><small>'+x.horizon+'ч · '+new Date(x.createdAt).toLocaleString('ru-RU')+'</small></div><strong class="'+(x.direction==='LONG'?'up':x.direction==='SHORT'?'down':'')+'">'+(x.direction==='LONG'?'ПОКУПКА':x.direction==='SHORT'?'ПРОДАЖА':'ПРОПУСК')+'</strong><span class="learn-state">'+(x.status==='resolved'?(x.direction==='ABSTAIN'?'ПРОПУСК':x.hit?'ПОПАДАНИЕ':'ОШИБКА'):'ОЖИДАЕТ')+'</span><small>'+(x.status==='resolved'?(x.realizedPct>=0?'+':'')+x.realizedPct.toFixed(3)+'%':'до '+new Date(x.expiresAt).toLocaleString('ru-RU'))+'</small></div>').join('')||'<p class="data-note">Пока нет прогнозов. Откройте вкладку «Обучение» — начнём сбор контрольных прогнозов.</p>';
}
async function loadLearningData(){
 if(document.visibilityState!=='visible'||navigator.onLine===false||!document.querySelector('#view-learning').classList.contains('active'))return;
 if(learningBusy){learningReloadPending=true;return;}
 learningBusy=true;learningReloadPending=false;const requestId=++learningRequestId,symbol=activeSymbol,status=document.querySelector('#learn-status');
 try{
  const payload=await getJson(apiUrl('/api/v1/klines',{symbol,interval:'1h',limit:120}));
  if(requestId!==learningRequestId||document.visibilityState!=='visible'||navigator.onLine===false||symbol!==activeSymbol)return;
  if(payload.symbol!==symbol||payload.interval!=='1h'||!Array.isArray(payload.items)||payload.items.length<30)throw new Error('invalid_hourly_data');
  const observedAt=Date.parse(payload.observed_at);
  if(!Number.isFinite(observedAt))throw new Error('missing_observation_time');
  const hour=3600000;
  const candles=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)})).filter(c=>Number.isFinite(c.time)&&Number.isFinite(c.close)&&c.close>0).sort((a,b)=>a.time-b.time);
  // Only score candles whose full one-hour interval ended at least 60 seconds before the API observation.
  const closedCandles=candles.filter(c=>c.time+hour<=observedAt-60000);
  if(closedCandles.length<26)throw new Error('insufficient_closed_candles');
  const rows=readLearning(),quote=liveRows.get(symbol);
  // Resolution uses the first fully closed hourly candle whose close is at/after forecast expiry.
  for(const row of rows){
   if(row.status!=='pending'||row.symbol!==symbol)continue;
   const targetOpen=Math.floor(row.expiresAt/hour)*hour;
   const outcome=closedCandles.find(c=>c.time===targetOpen);
   if(outcome){
    row.resolvedAt=outcome.time+hour;row.exitPrice=outcome.close;
    row.realizedPct=(outcome.close/row.referencePrice-1)*100;
    row.hit=row.direction==='LONG'?row.realizedPct>0:row.direction==='SHORT'?row.realizedPct<0:null;
    row.status='resolved';row.resolutionRule='first_completed_1h_close_at_or_after_expiry_v1';
   }
  }
  // Benchmark forecast: closed-candle momentum; entry reference is the latest live public ticker quote.
  if(!quote||!Number.isFinite(quote.price)||quote.price<=0)throw new Error('live_reference_quote_unavailable');
  const latest=closedCandles[closedCandles.length-1];
  for(const h of [1,4,24]){
   const prior=closedCandles[closedCandles.length-1-h];
   if(!prior||latest.time-prior.time!==h*hour)continue;
   const move=(latest.close/prior.close-1)*100;
   const direction=move>0.15?'LONG':move< -0.15?'SHORT':'ABSTAIN';
   const createdAt=observedAt,expiresAt=createdAt+h*hour;
   const key=symbol+'|'+h+'|'+Math.floor(createdAt/hour);
   if(!rows.some(x=>x.key===key))rows.push({key,symbol,horizon:h,createdAt,expiresAt,referencePrice:quote.price,lookbackReturnPct:move,direction,model:'hourly_momentum_baseline_v1',status:'pending',targetRule:'first_completed_1h_close_at_or_after_expiry_v1'});
  }
  if(!writeLearning(rows))throw new Error('local_storage_unavailable');
  document.querySelector('#learn-symbol').textContent=symbol+' · 1H';
  document.querySelector('#learn-updated').textContent='BingX OHLCV · '+closedCandles.length+' закрытых часовых свечей · обновлено '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · журнал на этом устройстве';
  status.textContent='СБОР АКТИВЕН';status.classList.add('live');status.classList.remove('stale');renderLearning();
 }catch(error){if(requestId===learningRequestId&&document.visibilityState==='visible'&&navigator.onLine!==false&&symbol===activeSymbol){status.textContent='НЕТ ДАННЫХ';status.classList.remove('live');status.classList.add('stale');document.querySelector('#learn-updated').textContent='Нет проверяемой пары закрытых свечей и актуальной цены. Новые прогнозы не создавались.';renderLearning();}}
 finally{learningBusy=false;if(learningReloadPending||symbol!==activeSymbol){const retry=learningReloadPending||symbol!==activeSymbol;learningReloadPending=false;if(retry&&document.visibilityState==='visible'&&navigator.onLine!==false&&document.querySelector('#view-learning').classList.contains('active'))loadLearningData();}}
}
function downloadLearningExport(kind){const rows=readLearning(),stamp=new Date().toISOString().replace(/[:.]/g,'-');let body,type,name;if(kind==='json'){body=JSON.stringify({schema:'goldbot-local-hourly-momentum-v1',exported_at:new Date().toISOString(),mode:'SIM',model:'hourly_momentum_baseline_v1',note:'Не является Стратегией Б; точность не является win rate стратегии или вероятностью прибыли.',records:rows},null,2);type='application/json;charset=utf-8';name='goldbot-learning-'+stamp+'.json';}else{const cols=['key','symbol','horizon','createdAt','expiresAt','referencePrice','exitPrice','lookbackReturnPct','realizedPct','direction','status','hit','model','resolutionRule'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';body=[cols.join(','),...rows.map(row=>cols.map(key=>quote(row[key])).join(','))].join('\r\n');type='text/csv;charset=utf-8';name='goldbot-learning-'+stamp+'.csv';}const blob=new Blob(['\ufeff',body],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.querySelector('#learn-export-json').addEventListener('click',()=>downloadLearningExport('json'));
document.querySelector('#learn-export-csv').addEventListener('click',()=>downloadLearningExport('csv'));
document.querySelector('#learn-refresh').addEventListener('click',loadLearningData);
renderLearning();
setInterval(()=>{if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();},60000);

/* Read-only Tokyo / Shanghai / US session event-study report. Load its 384 KB JSON only when the Strategy tab is opened. */
let sessionStudyLoading=false,sessionStudyLoaded=false;
function initSessionStudy(){
 if(sessionStudyLoading||sessionStudyLoaded)return;
 sessionStudyLoading=true;
 const root=document.querySelector('#session-study');
 if(!root){sessionStudyLoading=false;return;}
 const status=root.querySelector('#session-study-status'),content=root.querySelector('#session-study-content');
 const period=root.querySelector('#session-period'),cost=root.querySelector('#session-cost');
 const reportUrl=new URL('session_open_event_study.json',APP_SCRIPT_URL);
 const markets=[['tokyo','Токио','Asia/Tokyo'],['shanghai','Шанхай','Asia/Shanghai'],['us','США · NYSE','America/New_York']];
 let report=null;
 const fmt=(v,d=1)=>v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v).toFixed(d):'—';
 const signed=(v,d=1)=>(Number(v)>0?'+':'')+fmt(v,d);
 const esc=v=>String(v??'—').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const selected=s=>s?.cost_sensitivity?.[cost.value]||null;
 const longNet=s=>selected(s)?.long_mean_net_bps??s?.mean_net_bps;
 const shortNet=s=>selected(s)?.short_mean_net_bps??s?.short_mean_net_bps;
 function render(){
  if(!report||report.status==='pending'){
   status.textContent='ОЖИДАНИЕ ОТЧЁТА';
   content.innerHTML='<article class="session-study-empty"><b>Отчёт ещё собирается</b><p>Числа появятся после завершения загрузки и проверки исторических свечей. Никаких демонстрационных значений.</p></article>';
   return;
  }
  const dataset=Number(period.value)===180?report.secondary_market_sessions:report.market_sessions;
  if(!dataset){
   status.textContent='ОТЧЁТ НЕПОЛНЫЙ';
   content.innerHTML='<article class="session-study-empty"><b>Нет данных за выбранный период</b><p>Отчёт не содержит нужного раздела. Показ метрик остановлен.</p></article>';
   return;
  }
  const baseCost=Number(report.cost_bps_round_trip??12);
  const cards=markets.map(([key,label,tz])=>{
   const market=dataset[key];
   if(!market)return '';
   const horizonHtml=Object.entries(market.horizons||{}).map(([h,item])=>{
    const s=item.session_open_return||{},long=longNet(s),short=shortNet(s),costRow=selected(s);
    const ciBase=s.uncertainty?.ci95_bps;
    const ci=Array.isArray(ciBase)?ciBase.map(v=>Number(v)+baseCost-Number(cost.value)):null;
    const longWin=costRow?.long_positive_pct??s.positive_pct,shortWin=costRow?.short_positive_pct??s.short_positive_pct;
    const before=item.vs_placebo_before?.mean_gross_bps,after=item.vs_placebo_after?.mean_gross_bps,beforeCi=item.vs_placebo_before?.uncertainty?.ci95_bps,afterCi=item.vs_placebo_after?.uncertainty?.ci95_bps;
    const placeboCi=(x)=>Array.isArray(x)?' ['+signed(x[0])+'…'+signed(x[1])+']':'';
    return '<div class="session-horizon"><div class="session-horizon-head"><span>'+esc(h)+'</span><span>'+esc(s.observations||0)+' событий</span></div><div class="session-direction-pair"><div class="session-direction"><small>ПОКУПКА · чист.</small><b class="'+(Number(long)>0?'session-positive':Number(long)<0?'session-negative':'')+'">'+(long==null?'—':signed(long)+' б.п.')+'</b><span>попадания '+fmt(longWin)+'% · П/У @'+baseCost+' б.п. '+fmt(s.profit_factor,2)+'</span></div><div class="session-direction"><small>ПРОДАЖА · чист.</small><b class="'+(Number(short)>0?'session-positive':Number(short)<0?'session-negative':'')+'">'+(short==null?'—':signed(short)+' б.п.')+'</b><span>попадания '+fmt(shortWin)+'% · П/У @'+baseCost+' б.п. '+fmt(s.short_profit_factor,2)+'</span></div></div><div class="session-subline">95% интервал ПОКУПКА: '+(Array.isArray(ci)?signed(ci[0])+'…'+signed(ci[1])+' б.п.':'не рассчитан')+' · издержки '+esc(cost.value)+' б.п. · независимых дат '+esc(s.uncertainty?.cluster_count??0)+'</div><div class="session-subline">Разница с контрольным окном: до '+signed(before)+' б.п.'+placeboCi(beforeCi)+' · после '+signed(after)+' б.п.'+placeboCi(afterCi)+'</div></div>';
   }).join('');
   const symbols=Object.entries(market.per_symbol||{}).map(([symbol,hs])=>({symbol,metric:hs['60m']||hs['4h']||{}}));
   symbols.sort((a,b)=>(Number(longNet(b.metric)??-Infinity))-(Number(longNet(a.metric)??-Infinity)));
   const symbolRows=symbols.map(x=>{
    const l=longNet(x.metric),s=shortNet(x.metric);
    return '<div class="session-symbol-row"><span>'+esc(x.symbol)+'</span><b><i class="'+(Number(l)>0?'session-positive':Number(l)<0?'session-negative':'')+'" >ПОК '+(l==null?'—':signed(l))+'</i> · <i class="'+(Number(s)>0?'session-positive':Number(s)<0?'session-negative':'')+'">ПР '+(s==null?'—':signed(s))+'</i> б.п.</b></div>';
   }).join('');
   return '<article class="session-market-card"><h3>'+label+'</h3><div class="session-local">Официальное открытие · '+tz+' · '+esc(market.session_count||0)+' сессий</div>'+horizonHtml+'<details class="session-symbols"><summary>Результаты по инструментам · 60 минут</summary>'+symbolRows+'</details></article>';
  }).join('');
  content.innerHTML='<div class="session-market-grid">'+cards+'</div>';
  status.textContent='ОТЧЁТ · '+esc(period.value)+' ДНЕЙ';
  const quality=report.data_quality||{},failed=Object.keys(report.fetch_failures||{});
  const q=Object.entries(quality).map(([symbol,v])=>'<span>'+esc(symbol)+' '+fmt(v.coverage_pct)+'%</span>').join('');
  const lowCoverage=Object.entries(quality).filter(([,v])=>Number(v.coverage_pct)<90).map(([symbol])=>symbol);root.querySelector('#session-study-quality').textContent='Таймфрейм '+esc(report.candle_interval||'неизвестен')+'. Покрытие 365-дневной выгрузки: '+Object.keys(quality).length+'/'+(report.symbols_requested||[]).length+' символов · ошибок загрузки: '+failed.length+'. '+(lowCoverage.length?'ВНИМАНИЕ: покрытие ниже 90% у '+lowCoverage.map(esc).join(', ')+'.':'Покрытие всех загруженных инструментов не ниже 90%.')+' Отчёт собран '+esc(report.generated_utc||'время неизвестно')+'. Метрики остаются исследовательскими.';
  root.querySelector('#session-study-coverage').innerHTML=q;
 }
 period.addEventListener('change',render);
 cost.addEventListener('change',render);
 fetch(reportUrl,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('report_not_published');return r.json();}).then(data=>{if(!data||data.period_days_requested!==365||data.secondary_period_days!==180||data.candle_interval!=='30m'||data.research_eligible!==true||!data.market_sessions||!data.secondary_market_sessions||!data.data_quality)throw new Error('invalid_or_incomplete_session_report');report=data;sessionStudyLoaded=true;render();}).catch(()=>{sessionStudyLoading=false;status.textContent='ОТЧЁТ НЕ ПРОШЁЛ ПРОВЕРКУ';content.innerHTML='<article class="session-study-empty"><b>Исследование пока нельзя показывать</b><p>Нет подтверждённого полного 365-дневного набора 30-минутных свечей для всех инструментов. Публикация метрик заблокирована до успешной проверки данных. Откройте вкладку повторно, чтобы повторить загрузку.</p></article>';}).finally(()=>{sessionStudyLoading=false;});
}
/* Refresh public read-only panels after Telegram/iOS WebView returns to foreground. */
let lastResumeRefreshAt=0;
function refreshAfterResume(force=false){
 if(document.visibilityState==='hidden')return;
 const now=Date.now();if(!force&&now-lastResumeRefreshAt<5000)return;lastResumeRefreshAt=now;
 loadLiveMarket();
 if(document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();
 if(document.querySelector('#view-flow').classList.contains('active')){loadOrderBook();loadMarketContext();}
 if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();
 if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();
 if(document.querySelector('#view-journal').classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();
 updateDataQuality();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){tickerRequestId++;tickerReloadPending=false;chartRequestId++;chartReloadPending=false;depthRequestId++;depthReloadPending=false;contextRequestId++;contextReloadPending=false;executionRiskRequestId++;executionRiskReloadPending=false;learningRequestId++;learningReloadPending=false;return;}refreshAfterResume();});
window.addEventListener('pageshow',refreshAfterResume);
window.addEventListener('online',()=>refreshAfterResume(true));
window.addEventListener('offline',()=>{
 tickerRequestId++;tickerReloadPending=false;chartRequestId++;chartReloadPending=false;depthRequestId++;depthReloadPending=false;contextRequestId++;contextReloadPending=false;executionRiskRequestId++;executionRiskReloadPending=false;learningRequestId++;learningReloadPending=false;
 quoteWasFresh=false;
 renderMarkets();renderTicker();
 const status=document.querySelector('#data-status');if(status){status.textContent='● НЕТ СЕТИ · КОТИРОВКИ СКРЫТЫ';status.classList.remove('live');status.classList.add('stale');}
 document.querySelector('#overview-feed-state').textContent='НЕТ СЕТИ · ДАННЫЕ НЕ ОБНОВЛЯЮТСЯ';
 document.querySelector('#price-source').textContent='НЕТ СЕТИ · ПОСЛЕДНЯЯ ЦЕНА СКРЫТА';
 document.querySelector('#price-source').classList.add('stale-text');
 renderSelectedMarket();updateDataQuality();
});
function renderSelectedMarket(){
 const symbol=document.querySelector('#overview-selected-symbol'),price=document.querySelector('#overview-selected-price'),change=document.querySelector('#overview-selected-change'),state=document.querySelector('#overview-market-state'),updated=document.querySelector('#overview-selected-updated');
 if(!symbol||!price||!change||!state||!updated)return;
 const ticker=liveRows.get(activeSymbol),fresh=quoteIsFresh();
 symbol.textContent=activeSymbol.replace('-',' / ');
 if(!ticker||!fresh){price.textContent='—';change.textContent='КОТИРОВКА УСТАРЕЛА';change.className='stale-text';state.textContent=lastLiveAt?'ДАННЫЕ УСТАРЕЛИ':'НЕТ ДАННЫХ';state.className='market-state stale';updated.textContent='Время снимка: '+(lastLiveAt?lastLiveAt.toLocaleTimeString('ru-RU'):'—');return;}
 price.textContent='$'+money.format(ticker.price);
 change.textContent=(ticker.change>=0?'+':'')+ticker.change.toFixed(2)+'%';change.className=ticker.change>=0?'up':'down';
 state.textContent='КОТИРОВКА АКТУАЛЬНА';state.className='market-state good';
 updated.textContent='Время снимка: '+(lastLiveAt?lastLiveAt.toLocaleTimeString('ru-RU'):'—');
}
