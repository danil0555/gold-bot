const marketRows=[['BTC','Bitcoin'],['ETH','Ethereum'],['BNB','BNB'],['SOL','Solana'],['XRP','XRP'],['DOGE','Dogecoin'],['ADA','Cardano'],['AVAX','Avalanche'],['LINK','Chainlink'],['LTC','Litecoin'],['TRX','TRON'],['DOT','Polkadot'],['BCH','Bitcoin Cash'],['SUI','Sui']];
const intervals=[['1m','1М'],['5m','5М'],['15m','15М'],['30m','30М'],['1h','1Ч'],['4h','4Ч'],['1d','1Д'],['1w','1Н']];
const money=new Intl.NumberFormat('en-US',{maximumFractionDigits:8});
let liveRows=new Map(),tickerRequestRunning=false,chartRequestRunning=false,chartReloadPending=false,lastLiveAt=null,lastDepthAt=null,lastApiOkAt=null,lastApiErrorAt=null,quoteWasFresh=false,activeInterval='15m',activeSymbol='BTC-USDT',lastCandles=[];
const API_BASE=(document.querySelector('meta[name="gold-bot-market-api"]')?.content||'').trim().replace(/\/$/,'');
const telegramApp=window.Telegram?.WebApp;
if(telegramApp){telegramApp.ready();telegramApp.expand();try{telegramApp.setHeaderColor('#090d14');telegramApp.setBackgroundColor('#090d14');}catch(_){}}
function apiUrl(path,params={}){const url=new URL(API_BASE+path);for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value));return url;}
async function getJson(url){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);try{const response=await fetch(url.toString(),{headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error('HTTP '+response.status);const payload=await response.json();if(payload.error)throw new Error(payload.error);lastApiOkAt=Date.now();updateDataQuality();return payload;}catch(error){lastApiErrorAt=Date.now();updateDataQuality();throw error;}finally{clearTimeout(timeout);}}
function renderMarkets(){
 const fresh=quoteIsFresh();
 document.querySelector('#markets').innerHTML=marketRows.map(([symbol,name])=>{
  const live=fresh?liveRows.get(symbol+'-USDT'):null;
  const price=live?'$'+money.format(live.price):'—';
  const change=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'%':'КОТИРОВКА УСТАРЕЛА';
  const cls=live?(live.change>=0?'up':'down'):'stale-text';
  return '<button class="market '+(activeSymbol===symbol+'-USDT'?'selected':'')+'" data-symbol="'+symbol+'-USDT"><span><b>'+symbol+'/USDT</b><small>'+name+'</small></span><strong>'+price+'</strong><em class="'+cls+'">'+change+'</em></button>';
 }).join('');
 document.querySelectorAll('.market').forEach(button=>button.addEventListener('click',()=>selectSymbol(button.dataset.symbol)));
}
function renderMarkets(){const fresh=quoteIsFresh();document.querySelector('#markets').innerHTML=marketRows.map(([symbol,name])=>{const live=fresh?liveRows.get(symbol+'-USDT'):null;return '<button class="market '+(activeSymbol===symbol+'-USDT'?'selected':'')+'" data-symbol="'+symbol+'-USDT"><span><b>'+symbol+'/USDT</b><small>'+name+'</small></span><strong>'+(live?'
function renderTicker(){const fresh=quoteIsFresh();document.querySelectorAll('#ticker [data-symbol]').forEach(card=>{const live=fresh?liveRows.get(card.dataset.symbol):null;if(!live){card.querySelector('b').textContent='—';card.querySelector('em').textContent='КОТИРОВКА УСТАРЕЛА';card.querySelector('em').className='stale-text';return;}card.querySelector('b').textContent='$'+money.format(live.price);const change=card.querySelector('em');change.textContent=(live.change>=0?'+':'')+live.change.toFixed(2)+'%';change.className=live.change>=0?'up':'down';});}
function unpackTicker(payload){const body=Array.isArray(payload?.items)?payload.items:(payload&&payload.data!==undefined?payload.data:payload);const rows=Array.isArray(body)?body:(body&&typeof body==='object'?[body]:[]),result=new Map();for(const row of rows){if(!row||typeof row.symbol!=='string')continue;const price=Number(row.last_price??row.lastPrice),change=Number(row.change_24h_pct??row.priceChangePercent);if(Number.isFinite(price)&&price>0&&Number.isFinite(change))result.set(row.symbol,{price,change});}return result;}
async function loadLiveMarket(){if(tickerRequestRunning)return;tickerRequestRunning=true;const status=document.querySelector('#data-status');try{if(!API_BASE)throw new Error('proxy_not_configured');const payload=await getJson(apiUrl('/api/v1/ticker',{symbols:marketRows.map(x=>x[0]+'-USDT').join(',')})),parsed=unpackTicker(payload);if(parsed.size!==marketRows.length||marketRows.some(row=>!parsed.has(row[0]+'-USDT')))throw new Error('incomplete_ticker');liveRows=parsed;lastLiveAt=payload.observed_at&&Number.isFinite(Date.parse(payload.observed_at))?new Date(payload.observed_at):new Date();quoteWasFresh=true;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);document.querySelector('#overview-feed-state').textContent='ДАННЫЕ · BINGX';status.textContent='● ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#market-updated').textContent='Котировки BingX · '+lastLiveAt.toLocaleTimeString('ru-RU')+' · обновление 15 сек.';}catch(error){document.querySelector('#overview-feed-state').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ДАННЫХ';status.textContent=lastLiveAt?'● STALE · НЕТ ОБНОВЛЕНИЯ':'● LIVE НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#price-source').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ЦЕНЫ';document.querySelector('#price-source').classList.add('stale-text');document.querySelector('#market-updated').textContent='Не удалось обновить котировки. Демо-значения не используются.';}finally{tickerRequestRunning=false;}}

function updateDataQuality(){
 const now=Date.now(),worker=document.querySelector('#quality-worker'),quote=document.querySelector('#quality-quote'),depth=document.querySelector('#quality-depth');if(!worker)return;
 const apiAge=lastApiOkAt?Math.max(0,now-lastApiOkAt)/1000:null,failedRecently=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);
 worker.textContent=!lastApiOkAt?'ПРОКСИ: ПРОВЕРКА':failedRecently&&apiAge>60?'ПРОКСИ: НЕТ СВЯЗИ':failedRecently?'ПРОКСИ: СБОЙ':'ПРОКСИ: РАБОТАЕТ';worker.className=failedRecently?'quality-bad':apiAge>60?'quality-warn':'quality-good';
 const quoteAge=lastLiveAt?Math.max(0,now-lastLiveAt.getTime())/1000:null;if(quoteAge!==null&&quoteAge>30&&quoteWasFresh){quoteWasFresh=false;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);}quote.textContent=quoteAge===null?'КОТИРОВКИ: НЕТ ДАННЫХ':quoteAge>30?'КОТИРОВКИ: УСТАРЕЛИ':('КОТИРОВКИ: '+Math.floor(quoteAge)+' С');quote.className=quoteAge===null||quoteAge>30?'quality-warn':'quality-good';
 const depthAge=lastDepthAt===null?null:Math.max(0,now-lastDepthAt)/1000;depth.textContent=depthAge===null?'СТАКАН: НЕТ СНИМКА':depthAge>10?'СТАКАН: УСТАРЕЛ':('СТАКАН: '+depthAge.toFixed(1)+' С');depth.className=depthAge===null||depthAge>10?'quality-warn':'quality-good';
}
setInterval(updateDataQuality,1000);

function fmtTime(ms,interval){return new Date(ms).toLocaleString('ru-RU',interval==='1d'||interval==='1w'?{day:'2-digit',month:'2-digit'}:{hour:'2-digit',minute:'2-digit'});}
function renderCandles(items){
const svg=document.querySelector('#candle-chart');if(!items.length){svg.innerHTML='';return;}
const live=quoteIsFresh()?liveRows.get(activeSymbol):null,current=live?.price??items[items.length-1].close;
const width=1000,height=340,pad={left:10,right:112,top:18,bottom:18},plotWidth=width-pad.left-pad.right;
const lo=Math.min(...items.map(x=>x.low),current),hi=Math.max(...items.map(x=>x.high),current),spread=Math.max(hi-lo,hi*.0001),min=lo-spread*.07,max=hi+spread*.07;
const y=value=>pad.top+(max-value)/(max-min)*(height-pad.top-pad.bottom),step=plotWidth/items.length,bodyWidth=Math.max(2,Math.min(10,step*.65));
const ticks=Array.from({length:5},(_,i)=>max-(max-min)*i/4);
const grid=ticks.map(v=>{const yy=y(v);return '<path class="grid" d="M0 '+yy.toFixed(2)+'H'+plotWidth+'"/><text class="price-axis-label" x="'+(plotWidth+10)+'" y="'+(yy+3).toFixed(2)+'">'+money.format(v)+'</text>';}).join('');
const candles=items.map((c,i)=>{const x=pad.left+step*(i+.5),up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b',top=Math.min(y(c.open),y(c.close)),bodyHeight=Math.max(1,Math.abs(y(c.open)-y(c.close)));return '<line x1="'+x.toFixed(2)+'" y1="'+y(c.high).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(c.low).toFixed(2)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+bodyHeight.toFixed(2)+'" fill="'+color+'" rx="1"/>';}).join('');
const tagY=Math.max(3,Math.min(height-27,y(current)-12));
const currentLine='<path class="current-price-line" d="M0 '+y(current).toFixed(2)+'H'+plotWidth+'"/><rect class="current-price-tag" x="'+(plotWidth+3)+'" y="'+tagY.toFixed(2)+'" width="104" height="24" rx="5"/><text class="current-price-text" x="'+(plotWidth+55)+'" y="'+(tagY+16).toFixed(2)+'">'+money.format(current)+'</text>';
svg.setAttribute('viewBox','0 0 1000 340');svg.innerHTML=grid+candles+currentLine;
const first=items[0],last=items[items.length-1],periodPct=(last.close/first.open-1)*100,priceEl=document.querySelector('#chart-price');
priceEl.firstChild.textContent='$'+money.format(current)+' ';
const change=document.querySelector('#chart-change');
change.textContent=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'% за 24ч':(periodPct>=0?'+':'')+periodPct.toFixed(2)+'% за период';
change.className=(live?live.change:periodPct)>=0?'up':'down';
document.querySelector('#price-source').textContent=live?'ДАННЫЕ · BINGX':'ПОСЛЕДНЯЯ СВЕЧА';
document.querySelector('#chart-axis').innerHTML='<span>'+fmtTime(first.time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length/3)].time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length*2/3)].time,activeInterval)+'</span><span>'+fmtTime(last.time,activeInterval)+'</span>';
document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · O '+money.format(last.open)+' H '+money.format(last.high)+' L '+money.format(last.low)+' C '+money.format(last.close)+' · линия показывает текущую цену рынка';
}
async function loadLiveChart(){if(!document.querySelector('#view-chart').classList.contains('active'))return;if(chartRequestRunning){chartReloadPending=true;return;}chartRequestRunning=true;chartReloadPending=false;const requestedSymbol=activeSymbol,requestedInterval=activeInterval,status=document.querySelector('#chart-status');status.textContent='ЗАГРУЗКА';try{const payload=await getJson(apiUrl('/api/v1/klines',{symbol:requestedSymbol,interval:requestedInterval,limit:120}));if(payload.symbol!==requestedSymbol||payload.interval!==requestedInterval||!Array.isArray(payload.items)||payload.items.length<50)throw new Error('invalid_candle_response');const items=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:Number(c.volume)})).filter(c=>Object.values(c).every(Number.isFinite)&&c.open>0&&c.high>=Math.max(c.open,c.close,c.low)&&c.low<=Math.min(c.open,c.close,c.high));if(items.length<50)throw new Error('insufficient_valid_candles');if(requestedSymbol!==activeSymbol||requestedInterval!==activeInterval)return;lastCandles=items;renderCandles(items);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · данные '+new Date(payload.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · последняя свеча может формироваться';}catch(error){if(requestedSymbol===activeSymbol&&requestedInterval===activeInterval){status.textContent='ГРАФИК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#chart-detail').textContent='Свечи не загружены. Демо-график не показывается.';document.querySelector('#candle-chart').innerHTML='';document.querySelector('#chart-price').firstChild.textContent='— ';document.querySelector('#chart-change').textContent='—';}}finally{chartRequestRunning=false;if(chartReloadPending||requestedSymbol!==activeSymbol||requestedInterval!==activeInterval){chartReloadPending=false;loadLiveChart();}}}
function selectSymbol(symbol){if(!marketRows.some(row=>row[0]+'-USDT'===symbol))return;activeSymbol=symbol;document.querySelector('#symbol-select').value=symbol;document.querySelector('#chart-title').textContent=symbol.replace('-',' / ');renderMarkets();activateTab('chart');loadLiveChart();loadOrderBook();}
document.querySelector('#symbol-select').innerHTML=marketRows.map(([symbol,name])=>'<option value="'+symbol+'-USDT">'+symbol+' / USDT · '+name+'</option>').join('');
document.querySelector('#symbol-select').addEventListener('change',event=>selectSymbol(event.target.value));
document.querySelector('#timeframes').innerHTML=intervals.map(([value,label])=>'<button data-interval="'+value+'" class="'+(value===activeInterval?'active':'')+'">'+label+'</button>').join('');
document.querySelector('#timeframes').addEventListener('click',event=>{const button=event.target.closest('button[data-interval]');if(!button)return;activeInterval=button.dataset.interval;document.querySelectorAll('#timeframes button').forEach(b=>b.classList.toggle('active',b===button));loadLiveChart();});
const chartPanel=document.querySelector('#chart-panel');document.querySelector('#fullscreen-chart').addEventListener('click',async()=>{if(!document.fullscreenElement){try{await chartPanel.requestFullscreen();}catch(_){chartPanel.classList.add('fullscreen-fallback');}}else await document.exitFullscreen();});document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen-chart').textContent=document.fullscreenElement?'Свернуть':'На весь экран');document.querySelector('#fullscreen-close').addEventListener('click',()=>chartPanel.classList.remove('fullscreen-fallback'));
function activateTab(name){const allowed=['overview','chart','flow','strategy','journal','learning','control','settings'];if(!allowed.includes(name))return;document.querySelectorAll('.tab-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));document.querySelectorAll('.bottom-nav button').forEach(button=>button.classList.toggle('active',button.dataset.tab===name));if(name==='chart')loadLiveChart();if(name==='flow')loadOrderBook();if(name==='learning')loadLearningData();if(name==='control')loadExecutionReadiness();window.scrollTo({top:0,behavior:'auto'});}
document.querySelectorAll('.bottom-nav [data-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));

renderMarkets();updateDataQuality();loadLiveMarket();loadLiveChart();loadOrderBook();setInterval(loadLiveMarket,15000);setInterval(loadLiveChart,60000);setInterval(loadOrderBook,3000);setInterval(()=>{if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();},3000);

let depthRequestRunning=false,depthReloadPending=false,depthHistory=[];
function renderDepth(data){
lastDepthAt=Number.isFinite(Date.parse(data.observed_at))?Date.parse(data.observed_at):null;updateDataQuality();
const parse=rows=>rows.map(([p,q])=>({price:Number(p),qty:Number(q),usd:Number(p)*Number(q)})).filter(x=>Number.isFinite(x.price)&&x.price>0&&Number.isFinite(x.qty)&&x.qty>0);
const bids=parse(data.bids),asks=parse(data.asks),bidUsd=bids.reduce((s,x)=>s+x.usd,0),askUsd=asks.reduce((s,x)=>s+x.usd,0),total=bidUsd+askUsd,pct=total?bidUsd/total*100:50,max=Math.max(1,...bids.concat(asks).map(x=>x.usd));
const side=(items,cls)=>items.slice(0,10).map(x=>'<div class="depth-row '+cls+'"><span>'+money.format(x.price)+'</span><span class="depth-bar"><i style="width:'+Math.max(2,x.usd/max*100).toFixed(1)+'%"></i></span><b>'+money.format(x.usd)+'</b></div>').join('');
document.querySelector('#depth-bids').innerHTML=side(bids,'bid');document.querySelector('#depth-asks').innerHTML=side(asks,'ask');
document.querySelector('#depth-bid-total').textContent='$'+money.format(bidUsd);document.querySelector('#depth-ask-total').textContent='$'+money.format(askUsd);
document.querySelector('#depth-meter-bid').style.width=pct+'%';document.querySelector('#depth-meter-ask').style.width=(100-pct)+'%';
document.querySelector('#depth-bid-pct').textContent=pct.toFixed(1)+'%';document.querySelector('#depth-ask-pct').textContent=(100-pct).toFixed(1)+'%';
const delta=pct-50,label=delta>5?'Перевес заявок покупателей':delta< -5?'Перевес заявок продавцов':'Баланс близок к нейтральному',bias=document.querySelector('#depth-bias');bias.textContent=label;bias.className=delta>5?'up':delta< -5?'down':'';
document.querySelector('#depth-updated').textContent='BingX · '+new Date(data.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · расчёт по 20 уровням, показаны 10';
depthHistory.push({at:Date.now(),pct});depthHistory=depthHistory.filter(x=>Date.now()-x.at<60000).slice(-20);
document.querySelector('#depth-history').textContent=depthHistory.length>1?'Снимков за минуту: '+depthHistory.length+' · изменение доли покупателей: '+(pct-depthHistory[0].pct>=0?'+':'')+(pct-depthHistory[0].pct).toFixed(1)+' п.п.':'Собираем историю снимков стакана…';
}
async function loadOrderBook(){if(!document.querySelector('#view-flow').classList.contains('active'))return;if(depthRequestRunning){depthReloadPending=true;return;}depthRequestRunning=true;depthReloadPending=false;const requestedSymbol=activeSymbol,status=document.querySelector('#depth-status');try{const data=await getJson(apiUrl('/api/v1/depth',{symbol:requestedSymbol,limit:20}));if(data.symbol!==requestedSymbol||!Array.isArray(data.bids)||!Array.isArray(data.asks))throw new Error('invalid_depth');if(requestedSymbol!==activeSymbol)return;renderDepth(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');}catch(error){if(requestedSymbol===activeSymbol){status.textContent='СТАКАН НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#depth-bias').textContent='Нет достоверных данных';document.querySelector('#depth-history').textContent='Показатели не рассчитываются без актуального стакана.';document.querySelector('#depth-bids').innerHTML='';document.querySelector('#depth-asks').innerHTML='';}}finally{depthRequestRunning=false;if(depthReloadPending||requestedSymbol!==activeSymbol){depthReloadPending=false;loadOrderBook();}}}


let executionRiskBusy=false;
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
 if(executionRiskBusy||!document.querySelector('#view-control').classList.contains('active'))return;
 executionRiskBusy=true;const symbol=activeSymbol;
 try{
  const data=await getJson(apiUrl('/api/v1/depth',{symbol,limit:20}));
  if(symbol!==activeSymbol)return;
  if(data.symbol!==symbol||!Array.isArray(data.bids)||!Array.isArray(data.asks)||data.bids.length<5||data.asks.length<5)throw new Error('invalid_book_snapshot');
  const observedAt=Date.parse(data.observed_at),now=Date.now();
  if(!Number.isFinite(observedAt))throw new Error('missing_exchange_timestamp');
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
  document.querySelector('#execution-book-age').textContent=ageSec.toFixed(1)+' s';
  document.querySelector('#execution-spread').textContent=spreadBps.toFixed(2);
  document.querySelector('#execution-imbalance').textContent=(imbalancePct>=0?'+':'')+imbalancePct.toFixed(1)+'%';
  const detail=symbol+' · снимок стакана BingX · время снимка '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · не является ценой исполнения';
  if(ageSec<=5)setExecutionRiskState('ready','АКТУАЛЬНО · ПРОСМОТР',detail);
  else setExecutionRiskState('degraded','УХУДШЕНИЕ',detail+' · возраст снимка выше целевого порога 5 секунд.');
 }catch(error){
  if(symbol===activeSymbol){clearExecutionRisk();setExecutionRiskState('unreliable','НЕНАДЁЖНО','Нет валидного актуального стакана для '+symbol+'. Диагностика не использует последнее известное значение.');}
 }finally{executionRiskBusy=false;}
}

const LEARN_KEY='goldbot.forecast-ledger.v1';
let learningBusy=false;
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
 if(learningBusy||!document.querySelector('#view-learning').classList.contains('active'))return;
 learningBusy=true;const status=document.querySelector('#learn-status');
 try{
  const payload=await getJson(apiUrl('/api/v1/klines',{symbol:activeSymbol,interval:'1h',limit:120}));
  if(payload.symbol!==activeSymbol||payload.interval!=='1h'||!Array.isArray(payload.items)||payload.items.length<30)throw new Error('invalid_hourly_data');
  const observedAt=Date.parse(payload.observed_at);
  if(!Number.isFinite(observedAt))throw new Error('missing_observation_time');
  const hour=3600000;
  const candles=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)})).filter(c=>Number.isFinite(c.time)&&Number.isFinite(c.close)&&c.close>0).sort((a,b)=>a.time-b.time);
  // Only score candles whose full one-hour interval ended at least 60 seconds before the API observation.
  const closedCandles=candles.filter(c=>c.time+hour<=observedAt-60000);
  if(closedCandles.length<26)throw new Error('insufficient_closed_candles');
  const rows=readLearning(),quote=liveRows.get(activeSymbol);
  // Resolution uses the first fully closed hourly candle whose close is at/after forecast expiry.
  for(const row of rows){
   if(row.status!=='pending'||row.symbol!==activeSymbol)continue;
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
   const key=activeSymbol+'|'+h+'|'+Math.floor(createdAt/hour);
   if(!rows.some(x=>x.key===key))rows.push({key,symbol:activeSymbol,horizon:h,createdAt,expiresAt,referencePrice:quote.price,lookbackReturnPct:move,direction,model:'hourly_momentum_baseline_v1',status:'pending',targetRule:'first_completed_1h_close_at_or_after_expiry_v1'});
  }
  if(!writeLearning(rows))throw new Error('local_storage_unavailable');
  document.querySelector('#learn-symbol').textContent=activeSymbol+' · 1H';
  document.querySelector('#learn-updated').textContent='BingX OHLCV · '+closedCandles.length+' закрытых часовых свечей · обновлено '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · журнал на этом устройстве';
  status.textContent='СБОР АКТИВЕН';status.classList.add('live');status.classList.remove('stale');renderLearning();
 }catch(error){status.textContent='НЕТ ДАННЫХ';status.classList.remove('live');status.classList.add('stale');document.querySelector('#learn-updated').textContent='Нет проверяемой пары закрытых свечей и актуальной цены. Новые прогнозы не создавались.';renderLearning();}
 finally{learningBusy=false;}
}
function downloadLearningExport(kind){const rows=readLearning(),stamp=new Date().toISOString().replace(/[:.]/g,'-');let body,type,name;if(kind==='json'){body=JSON.stringify({schema:'goldbot-local-hourly-momentum-v1',exported_at:new Date().toISOString(),mode:'SIM',model:'hourly_momentum_baseline_v1',note:'Не является Стратегией Б; точность не является win rate стратегии или вероятностью прибыли.',records:rows},null,2);type='application/json;charset=utf-8';name='goldbot-learning-'+stamp+'.json';}else{const cols=['key','symbol','horizon','createdAt','expiresAt','referencePrice','exitPrice','lookbackReturnPct','realizedPct','direction','status','hit','model','resolutionRule'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';body=[cols.join(','),...rows.map(row=>cols.map(key=>quote(row[key])).join(','))].join('\r\n');type='text/csv;charset=utf-8';name='goldbot-learning-'+stamp+'.csv';}const blob=new Blob(['\ufeff',body],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.querySelector('#learn-export-json').addEventListener('click',()=>downloadLearningExport('json'));
document.querySelector('#learn-export-csv').addEventListener('click',()=>downloadLearningExport('csv'));
document.querySelector('#learn-refresh').addEventListener('click',loadLearningData);
renderLearning();
setInterval(()=>{if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();},60000);

/* Read-only Tokyo / Shanghai / US session event-study report. */
(function initSessionStudy(){
 const root=document.querySelector('#session-study');
 if(!root)return;
 const status=root.querySelector('#session-study-status'),content=root.querySelector('#session-study-content');
 const period=root.querySelector('#session-period'),cost=root.querySelector('#session-cost');
 const reportUrl=new URL('session_open_event_study.json',document.currentScript.src);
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
    return '<div class="session-horizon"><div class="session-horizon-head"><span>'+esc(h)+'</span><span>'+esc(s.observations||0)+' событий</span></div><div class="session-direction-pair"><div class="session-direction"><small>ПОКУПКА · чист.</small><b class="'+(Number(long)>0?'session-positive':Number(long)<0?'session-negative':'')+'">'+(long==null?'—':signed(long)+' б.п.')+'</b><span>попадания '+fmt(longWin)+'% · П/У @'+baseCost+' б.п. '+fmt(s.profit_factor,2)+'</span></div><div class="session-direction"><small>ПРОДАЖА · чист.</small><b class="'+(Number(short)>0?'session-positive':Number(short)<0?'session-negative':'')+'">'+(short==null?'—':signed(short)+' б.п.')+'</b><span>попадания '+fmt(shortWin)+'% · П/У @'+baseCost+' б.п. '+fmt(s.short_profit_factor,2)+'</span></div></div><div class="session-subline">95% CI LONG: '+(Array.isArray(ci)?signed(ci[0])+'…'+signed(ci[1])+' б.п.':'не рассчитан')+' · издержки '+esc(cost.value)+' bps · независимых дат '+esc(s.uncertainty?.cluster_count??0)+'</div><div class="session-subline">Разница с placebo: до '+signed(before)+' bps'+placeboCi(beforeCi)+' · после '+signed(after)+' bps'+placeboCi(afterCi)+'</div></div>';
   }).join('');
   const symbols=Object.entries(market.per_symbol||{}).map(([symbol,hs])=>({symbol,metric:hs['60m']||hs['4h']||{}}));
   symbols.sort((a,b)=>(Number(longNet(b.metric)??-Infinity))-(Number(longNet(a.metric)??-Infinity)));
   const symbolRows=symbols.map(x=>{
    const l=longNet(x.metric),s=shortNet(x.metric);
    return '<div class="session-symbol-row"><span>'+esc(x.symbol)+'</span><b><i class="'+(Number(l)>0?'session-positive':Number(l)<0?'session-negative':'')+'" >ПОК '+(l==null?'—':signed(l))+'</i> · <i class="'+(Number(s)>0?'session-positive':Number(s)<0?'session-negative':'')+'">ПР '+(s==null?'—':signed(s))+'</i> bps</b></div>';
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
 fetch(reportUrl,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('report_not_published');return r.json();}).then(data=>{if(!data||data.period_days_requested!==365||data.secondary_period_days!==180||data.candle_interval!=='30m'||data.research_eligible!==true||!data.market_sessions||!data.secondary_market_sessions||!data.data_quality)throw new Error('invalid_or_incomplete_session_report');report=data;render();}).catch(()=>{status.textContent='ОТЧЁТ НЕ ПРОШЁЛ ПРОВЕРКУ';content.innerHTML='<article class="session-study-empty"><b>Исследование пока нельзя показывать</b><p>Нет подтверждённого полного 365-дневного набора 30-минутных свечей для всех инструментов. Публикация метрик заблокирована до успешной проверки данных.</p></article>';});
})();
+money.format(live.price):'—')+'</strong><em class="'+(live?(live.change>=0?'up':'down'):'stale-text')+'">'+(live?(live.change>=0?'+':'')+live.change.toFixed(2)+'%':'КОТИРОВКА УСТАРЕЛА')+'</em></button>';}).join('');document.querySelectorAll('.market').forEach(button=>button.addEventListener('click',()=>selectSymbol(button.dataset.symbol)));}
function renderTicker(){const fresh=quoteIsFresh();document.querySelectorAll('#ticker [data-symbol]').forEach(card=>{const live=fresh?liveRows.get(card.dataset.symbol):null;if(!live){card.querySelector('b').textContent='—';card.querySelector('em').textContent='КОТИРОВКА УСТАРЕЛА';card.querySelector('em').className='stale-text';return;}card.querySelector('b').textContent='$'+money.format(live.price);const change=card.querySelector('em');change.textContent=(live.change>=0?'+':'')+live.change.toFixed(2)+'%';change.className=live.change>=0?'up':'down';});}
function unpackTicker(payload){const body=Array.isArray(payload?.items)?payload.items:(payload&&payload.data!==undefined?payload.data:payload);const rows=Array.isArray(body)?body:(body&&typeof body==='object'?[body]:[]),result=new Map();for(const row of rows){if(!row||typeof row.symbol!=='string')continue;const price=Number(row.last_price??row.lastPrice),change=Number(row.change_24h_pct??row.priceChangePercent);if(Number.isFinite(price)&&price>0&&Number.isFinite(change))result.set(row.symbol,{price,change});}return result;}
async function loadLiveMarket(){if(tickerRequestRunning)return;tickerRequestRunning=true;const status=document.querySelector('#data-status');try{if(!API_BASE)throw new Error('proxy_not_configured');const payload=await getJson(apiUrl('/api/v1/ticker',{symbols:marketRows.map(x=>x[0]+'-USDT').join(',')})),parsed=unpackTicker(payload);if(parsed.size!==marketRows.length||marketRows.some(row=>!parsed.has(row[0]+'-USDT')))throw new Error('incomplete_ticker');liveRows=parsed;lastLiveAt=payload.observed_at&&Number.isFinite(Date.parse(payload.observed_at))?new Date(payload.observed_at):new Date();renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);document.querySelector('#overview-feed-state').textContent='ДАННЫЕ · BINGX';status.textContent='● ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#market-updated').textContent='Котировки BingX · '+lastLiveAt.toLocaleTimeString('ru-RU')+' · обновление 15 сек.';}catch(error){document.querySelector('#overview-feed-state').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ДАННЫХ';status.textContent=lastLiveAt?'● STALE · НЕТ ОБНОВЛЕНИЯ':'● LIVE НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#price-source').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ЦЕНЫ';document.querySelector('#price-source').classList.add('stale-text');document.querySelector('#market-updated').textContent='Не удалось обновить котировки. Демо-значения не используются.';}finally{tickerRequestRunning=false;}}

function updateDataQuality(){
 const now=Date.now(),worker=document.querySelector('#quality-worker'),quote=document.querySelector('#quality-quote'),depth=document.querySelector('#quality-depth');if(!worker)return;
 const apiAge=lastApiOkAt?Math.max(0,now-lastApiOkAt)/1000:null,failedRecently=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);
 worker.textContent=!lastApiOkAt?'ПРОКСИ: ПРОВЕРКА':failedRecently&&apiAge>60?'ПРОКСИ: НЕТ СВЯЗИ':failedRecently?'ПРОКСИ: СБОЙ':'ПРОКСИ: РАБОТАЕТ';worker.className=failedRecently?'quality-bad':apiAge>60?'quality-warn':'quality-good';
 const quoteAge=lastLiveAt?Math.max(0,now-lastLiveAt.getTime())/1000:null;quote.textContent=quoteAge===null?'КОТИРОВКИ: НЕТ ДАННЫХ':quoteAge>30?'КОТИРОВКИ: УСТАРЕЛИ':('КОТИРОВКИ: '+Math.floor(quoteAge)+' С');quote.className=quoteAge===null||quoteAge>30?'quality-warn':'quality-good';
 const depthAge=lastDepthAt===null?null:Math.max(0,now-lastDepthAt)/1000;depth.textContent=depthAge===null?'СТАКАН: НЕТ СНИМКА':depthAge>10?'СТАКАН: УСТАРЕЛ':('СТАКАН: '+depthAge.toFixed(1)+' С');depth.className=depthAge===null||depthAge>10?'quality-warn':'quality-good';
}
setInterval(updateDataQuality,1000);

function fmtTime(ms,interval){return new Date(ms).toLocaleString('ru-RU',interval==='1d'||interval==='1w'?{day:'2-digit',month:'2-digit'}:{hour:'2-digit',minute:'2-digit'});}
function renderCandles(items){
const svg=document.querySelector('#candle-chart');if(!items.length){svg.innerHTML='';return;}
const live=quoteIsFresh()?liveRows.get(activeSymbol):null,current=live?.price??items[items.length-1].close;
const width=1000,height=340,pad={left:10,right:112,top:18,bottom:18},plotWidth=width-pad.left-pad.right;
const lo=Math.min(...items.map(x=>x.low),current),hi=Math.max(...items.map(x=>x.high),current),spread=Math.max(hi-lo,hi*.0001),min=lo-spread*.07,max=hi+spread*.07;
const y=value=>pad.top+(max-value)/(max-min)*(height-pad.top-pad.bottom),step=plotWidth/items.length,bodyWidth=Math.max(2,Math.min(10,step*.65));
const ticks=Array.from({length:5},(_,i)=>max-(max-min)*i/4);
const grid=ticks.map(v=>{const yy=y(v);return '<path class="grid" d="M0 '+yy.toFixed(2)+'H'+plotWidth+'"/><text class="price-axis-label" x="'+(plotWidth+10)+'" y="'+(yy+3).toFixed(2)+'">'+money.format(v)+'</text>';}).join('');
const candles=items.map((c,i)=>{const x=pad.left+step*(i+.5),up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b',top=Math.min(y(c.open),y(c.close)),bodyHeight=Math.max(1,Math.abs(y(c.open)-y(c.close)));return '<line x1="'+x.toFixed(2)+'" y1="'+y(c.high).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(c.low).toFixed(2)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+bodyHeight.toFixed(2)+'" fill="'+color+'" rx="1"/>';}).join('');
const tagY=Math.max(3,Math.min(height-27,y(current)-12));
const currentLine='<path class="current-price-line" d="M0 '+y(current).toFixed(2)+'H'+plotWidth+'"/><rect class="current-price-tag" x="'+(plotWidth+3)+'" y="'+tagY.toFixed(2)+'" width="104" height="24" rx="5"/><text class="current-price-text" x="'+(plotWidth+55)+'" y="'+(tagY+16).toFixed(2)+'">'+money.format(current)+'</text>';
svg.setAttribute('viewBox','0 0 1000 340');svg.innerHTML=grid+candles+currentLine;
const first=items[0],last=items[items.length-1],periodPct=(last.close/first.open-1)*100,priceEl=document.querySelector('#chart-price');
priceEl.firstChild.textContent='$'+money.format(current)+' ';
const change=document.querySelector('#chart-change');
change.textContent=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'% за 24ч':(periodPct>=0?'+':'')+periodPct.toFixed(2)+'% за период';
change.className=(live?live.change:periodPct)>=0?'up':'down';
document.querySelector('#price-source').textContent=live?'ДАННЫЕ · BINGX':'ПОСЛЕДНЯЯ СВЕЧА';
document.querySelector('#chart-axis').innerHTML='<span>'+fmtTime(first.time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length/3)].time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length*2/3)].time,activeInterval)+'</span><span>'+fmtTime(last.time,activeInterval)+'</span>';
document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · O '+money.format(last.open)+' H '+money.format(last.high)+' L '+money.format(last.low)+' C '+money.format(last.close)+' · линия показывает текущую цену рынка';
}
async function loadLiveChart(){if(!document.querySelector('#view-chart').classList.contains('active'))return;if(chartRequestRunning){chartReloadPending=true;return;}chartRequestRunning=true;chartReloadPending=false;const requestedSymbol=activeSymbol,requestedInterval=activeInterval,status=document.querySelector('#chart-status');status.textContent='ЗАГРУЗКА';try{const payload=await getJson(apiUrl('/api/v1/klines',{symbol:requestedSymbol,interval:requestedInterval,limit:120}));if(payload.symbol!==requestedSymbol||payload.interval!==requestedInterval||!Array.isArray(payload.items)||payload.items.length<50)throw new Error('invalid_candle_response');const items=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:Number(c.volume)})).filter(c=>Object.values(c).every(Number.isFinite)&&c.open>0&&c.high>=Math.max(c.open,c.close,c.low)&&c.low<=Math.min(c.open,c.close,c.high));if(items.length<50)throw new Error('insufficient_valid_candles');if(requestedSymbol!==activeSymbol||requestedInterval!==activeInterval)return;lastCandles=items;renderCandles(items);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · данные '+new Date(payload.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · последняя свеча может формироваться';}catch(error){if(requestedSymbol===activeSymbol&&requestedInterval===activeInterval){status.textContent='ГРАФИК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#chart-detail').textContent='Свечи не загружены. Демо-график не показывается.';document.querySelector('#candle-chart').innerHTML='';document.querySelector('#chart-price').firstChild.textContent='— ';document.querySelector('#chart-change').textContent='—';}}finally{chartRequestRunning=false;if(chartReloadPending||requestedSymbol!==activeSymbol||requestedInterval!==activeInterval){chartReloadPending=false;loadLiveChart();}}}
function selectSymbol(symbol){if(!marketRows.some(row=>row[0]+'-USDT'===symbol))return;activeSymbol=symbol;document.querySelector('#symbol-select').value=symbol;document.querySelector('#chart-title').textContent=symbol.replace('-',' / ');renderMarkets();activateTab('chart');loadLiveChart();loadOrderBook();}
document.querySelector('#symbol-select').innerHTML=marketRows.map(([symbol,name])=>'<option value="'+symbol+'-USDT">'+symbol+' / USDT · '+name+'</option>').join('');
document.querySelector('#symbol-select').addEventListener('change',event=>selectSymbol(event.target.value));
document.querySelector('#timeframes').innerHTML=intervals.map(([value,label])=>'<button data-interval="'+value+'" class="'+(value===activeInterval?'active':'')+'">'+label+'</button>').join('');
document.querySelector('#timeframes').addEventListener('click',event=>{const button=event.target.closest('button[data-interval]');if(!button)return;activeInterval=button.dataset.interval;document.querySelectorAll('#timeframes button').forEach(b=>b.classList.toggle('active',b===button));loadLiveChart();});
const chartPanel=document.querySelector('#chart-panel');document.querySelector('#fullscreen-chart').addEventListener('click',async()=>{if(!document.fullscreenElement){try{await chartPanel.requestFullscreen();}catch(_){chartPanel.classList.add('fullscreen-fallback');}}else await document.exitFullscreen();});document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen-chart').textContent=document.fullscreenElement?'Свернуть':'На весь экран');document.querySelector('#fullscreen-close').addEventListener('click',()=>chartPanel.classList.remove('fullscreen-fallback'));
function activateTab(name){const allowed=['overview','chart','flow','strategy','journal','learning','control','settings'];if(!allowed.includes(name))return;document.querySelectorAll('.tab-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));document.querySelectorAll('.bottom-nav button').forEach(button=>button.classList.toggle('active',button.dataset.tab===name));if(name==='chart')loadLiveChart();if(name==='flow')loadOrderBook();if(name==='learning')loadLearningData();if(name==='control')loadExecutionReadiness();window.scrollTo({top:0,behavior:'auto'});}
document.querySelectorAll('.bottom-nav [data-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));

renderMarkets();updateDataQuality();loadLiveMarket();loadLiveChart();loadOrderBook();setInterval(loadLiveMarket,15000);setInterval(loadLiveChart,60000);setInterval(loadOrderBook,3000);setInterval(()=>{if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();},3000);

let depthRequestRunning=false,depthReloadPending=false,depthHistory=[];
function renderDepth(data){
lastDepthAt=Number.isFinite(Date.parse(data.observed_at))?Date.parse(data.observed_at):null;updateDataQuality();
const parse=rows=>rows.map(([p,q])=>({price:Number(p),qty:Number(q),usd:Number(p)*Number(q)})).filter(x=>Number.isFinite(x.price)&&x.price>0&&Number.isFinite(x.qty)&&x.qty>0);
const bids=parse(data.bids),asks=parse(data.asks),bidUsd=bids.reduce((s,x)=>s+x.usd,0),askUsd=asks.reduce((s,x)=>s+x.usd,0),total=bidUsd+askUsd,pct=total?bidUsd/total*100:50,max=Math.max(1,...bids.concat(asks).map(x=>x.usd));
const side=(items,cls)=>items.slice(0,10).map(x=>'<div class="depth-row '+cls+'"><span>'+money.format(x.price)+'</span><span class="depth-bar"><i style="width:'+Math.max(2,x.usd/max*100).toFixed(1)+'%"></i></span><b>'+money.format(x.usd)+'</b></div>').join('');
document.querySelector('#depth-bids').innerHTML=side(bids,'bid');document.querySelector('#depth-asks').innerHTML=side(asks,'ask');
document.querySelector('#depth-bid-total').textContent='$'+money.format(bidUsd);document.querySelector('#depth-ask-total').textContent='$'+money.format(askUsd);
document.querySelector('#depth-meter-bid').style.width=pct+'%';document.querySelector('#depth-meter-ask').style.width=(100-pct)+'%';
document.querySelector('#depth-bid-pct').textContent=pct.toFixed(1)+'%';document.querySelector('#depth-ask-pct').textContent=(100-pct).toFixed(1)+'%';
const delta=pct-50,label=delta>5?'Перевес заявок покупателей':delta< -5?'Перевес заявок продавцов':'Баланс близок к нейтральному',bias=document.querySelector('#depth-bias');bias.textContent=label;bias.className=delta>5?'up':delta< -5?'down':'';
document.querySelector('#depth-updated').textContent='BingX · '+new Date(data.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · расчёт по 20 уровням, показаны 10';
depthHistory.push({at:Date.now(),pct});depthHistory=depthHistory.filter(x=>Date.now()-x.at<60000).slice(-20);
document.querySelector('#depth-history').textContent=depthHistory.length>1?'Снимков за минуту: '+depthHistory.length+' · изменение доли покупателей: '+(pct-depthHistory[0].pct>=0?'+':'')+(pct-depthHistory[0].pct).toFixed(1)+' п.п.':'Собираем историю снимков стакана…';
}
async function loadOrderBook(){if(!document.querySelector('#view-flow').classList.contains('active'))return;if(depthRequestRunning){depthReloadPending=true;return;}depthRequestRunning=true;depthReloadPending=false;const requestedSymbol=activeSymbol,status=document.querySelector('#depth-status');try{const data=await getJson(apiUrl('/api/v1/depth',{symbol:requestedSymbol,limit:20}));if(data.symbol!==requestedSymbol||!Array.isArray(data.bids)||!Array.isArray(data.asks))throw new Error('invalid_depth');if(requestedSymbol!==activeSymbol)return;renderDepth(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');}catch(error){if(requestedSymbol===activeSymbol){status.textContent='СТАКАН НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#depth-bias').textContent='Нет достоверных данных';document.querySelector('#depth-history').textContent='Показатели не рассчитываются без актуального стакана.';document.querySelector('#depth-bids').innerHTML='';document.querySelector('#depth-asks').innerHTML='';}}finally{depthRequestRunning=false;if(depthReloadPending||requestedSymbol!==activeSymbol){depthReloadPending=false;loadOrderBook();}}}


let executionRiskBusy=false;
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
 if(executionRiskBusy||!document.querySelector('#view-control').classList.contains('active'))return;
 executionRiskBusy=true;const symbol=activeSymbol;
 try{
  const data=await getJson(apiUrl('/api/v1/depth',{symbol,limit:20}));
  if(symbol!==activeSymbol)return;
  if(data.symbol!==symbol||!Array.isArray(data.bids)||!Array.isArray(data.asks)||data.bids.length<5||data.asks.length<5)throw new Error('invalid_book_snapshot');
  const observedAt=Date.parse(data.observed_at),now=Date.now();
  if(!Number.isFinite(observedAt))throw new Error('missing_exchange_timestamp');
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
  document.querySelector('#execution-book-age').textContent=ageSec.toFixed(1)+' s';
  document.querySelector('#execution-spread').textContent=spreadBps.toFixed(2);
  document.querySelector('#execution-imbalance').textContent=(imbalancePct>=0?'+':'')+imbalancePct.toFixed(1)+'%';
  const detail=symbol+' · снимок стакана BingX · время снимка '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · не является ценой исполнения';
  if(ageSec<=5)setExecutionRiskState('ready','АКТУАЛЬНО · ПРОСМОТР',detail);
  else setExecutionRiskState('degraded','УХУДШЕНИЕ',detail+' · возраст снимка выше целевого порога 5 секунд.');
 }catch(error){
  if(symbol===activeSymbol){clearExecutionRisk();setExecutionRiskState('unreliable','НЕНАДЁЖНО','Нет валидного актуального стакана для '+symbol+'. Диагностика не использует последнее известное значение.');}
 }finally{executionRiskBusy=false;}
}

const LEARN_KEY='goldbot.forecast-ledger.v1';
let learningBusy=false;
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
 if(learningBusy||!document.querySelector('#view-learning').classList.contains('active'))return;
 learningBusy=true;const status=document.querySelector('#learn-status');
 try{
  const payload=await getJson(apiUrl('/api/v1/klines',{symbol:activeSymbol,interval:'1h',limit:120}));
  if(payload.symbol!==activeSymbol||payload.interval!=='1h'||!Array.isArray(payload.items)||payload.items.length<30)throw new Error('invalid_hourly_data');
  const observedAt=Date.parse(payload.observed_at);
  if(!Number.isFinite(observedAt))throw new Error('missing_observation_time');
  const hour=3600000;
  const candles=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)})).filter(c=>Number.isFinite(c.time)&&Number.isFinite(c.close)&&c.close>0).sort((a,b)=>a.time-b.time);
  // Only score candles whose full one-hour interval ended at least 60 seconds before the API observation.
  const closedCandles=candles.filter(c=>c.time+hour<=observedAt-60000);
  if(closedCandles.length<26)throw new Error('insufficient_closed_candles');
  const rows=readLearning(),quote=liveRows.get(activeSymbol);
  // Resolution uses the first fully closed hourly candle whose close is at/after forecast expiry.
  for(const row of rows){
   if(row.status!=='pending'||row.symbol!==activeSymbol)continue;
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
   const key=activeSymbol+'|'+h+'|'+Math.floor(createdAt/hour);
   if(!rows.some(x=>x.key===key))rows.push({key,symbol:activeSymbol,horizon:h,createdAt,expiresAt,referencePrice:quote.price,lookbackReturnPct:move,direction,model:'hourly_momentum_baseline_v1',status:'pending',targetRule:'first_completed_1h_close_at_or_after_expiry_v1'});
  }
  if(!writeLearning(rows))throw new Error('local_storage_unavailable');
  document.querySelector('#learn-symbol').textContent=activeSymbol+' · 1H';
  document.querySelector('#learn-updated').textContent='BingX OHLCV · '+closedCandles.length+' закрытых часовых свечей · обновлено '+new Date(observedAt).toLocaleTimeString('ru-RU')+' · журнал на этом устройстве';
  status.textContent='СБОР АКТИВЕН';status.classList.add('live');status.classList.remove('stale');renderLearning();
 }catch(error){status.textContent='НЕТ ДАННЫХ';status.classList.remove('live');status.classList.add('stale');document.querySelector('#learn-updated').textContent='Нет проверяемой пары закрытых свечей и актуальной цены. Новые прогнозы не создавались.';renderLearning();}
 finally{learningBusy=false;}
}
function downloadLearningExport(kind){const rows=readLearning(),stamp=new Date().toISOString().replace(/[:.]/g,'-');let body,type,name;if(kind==='json'){body=JSON.stringify({schema:'goldbot-local-hourly-momentum-v1',exported_at:new Date().toISOString(),mode:'SIM',model:'hourly_momentum_baseline_v1',note:'Не является Стратегией Б; точность не является win rate стратегии или вероятностью прибыли.',records:rows},null,2);type='application/json;charset=utf-8';name='goldbot-learning-'+stamp+'.json';}else{const cols=['key','symbol','horizon','createdAt','expiresAt','referencePrice','exitPrice','lookbackReturnPct','realizedPct','direction','status','hit','model','resolutionRule'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';body=[cols.join(','),...rows.map(row=>cols.map(key=>quote(row[key])).join(','))].join('\r\n');type='text/csv;charset=utf-8';name='goldbot-learning-'+stamp+'.csv';}const blob=new Blob(['\\ufeff',body],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.querySelector('#learn-export-json').addEventListener('click',()=>downloadLearningExport('json'));
document.querySelector('#learn-export-csv').addEventListener('click',()=>downloadLearningExport('csv'));
document.querySelector('#learn-refresh').addEventListener('click',loadLearningData);
renderLearning();
setInterval(()=>{if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();},60000);

/* Read-only Tokyo / Shanghai / US session event-study report. */
(function initSessionStudy(){
 const root=document.querySelector('#session-study');
 if(!root)return;
 const status=root.querySelector('#session-study-status'),content=root.querySelector('#session-study-content');
 const period=root.querySelector('#session-period'),cost=root.querySelector('#session-cost');
 const reportUrl=new URL('session_open_event_study.json',document.currentScript.src);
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
    return '<div class="session-horizon"><div class="session-horizon-head"><span>'+esc(h)+'</span><span>'+esc(s.observations||0)+' событий</span></div><div class="session-direction-pair"><div class="session-direction"><small>LONG · net</small><b class="'+(Number(long)>0?'session-positive':Number(long)<0?'session-negative':'')+'">'+(long==null?'—':signed(long)+' bps')+'</b><span>win '+fmt(longWin)+'% · PF @'+baseCost+'bps '+fmt(s.profit_factor,2)+'</span></div><div class="session-direction"><small>SHORT · net</small><b class="'+(Number(short)>0?'session-positive':Number(short)<0?'session-negative':'')+'">'+(short==null?'—':signed(short)+' bps')+'</b><span>win '+fmt(shortWin)+'% · PF @'+baseCost+'bps '+fmt(s.short_profit_factor,2)+'</span></div></div><div class="session-subline">95% CI LONG: '+(Array.isArray(ci)?signed(ci[0])+'…'+signed(ci[1])+' bps':'не рассчитан')+' · издержки '+esc(cost.value)+' bps · независимых дат '+esc(s.uncertainty?.cluster_count??0)+'</div><div class="session-subline">Разница с placebo: до '+signed(before)+' bps'+placeboCi(beforeCi)+' · после '+signed(after)+' bps'+placeboCi(afterCi)+'</div></div>';
   }).join('');
   const symbols=Object.entries(market.per_symbol||{}).map(([symbol,hs])=>({symbol,metric:hs['60m']||hs['4h']||{}}));
   symbols.sort((a,b)=>(Number(longNet(b.metric)??-Infinity))-(Number(longNet(a.metric)??-Infinity)));
   const symbolRows=symbols.map(x=>{
    const l=longNet(x.metric),s=shortNet(x.metric);
    return '<div class="session-symbol-row"><span>'+esc(x.symbol)+'</span><b><i class="'+(Number(l)>0?'session-positive':Number(l)<0?'session-negative':'')+'">L '+(l==null?'—':signed(l))+'</i> · <i class="'+(Number(s)>0?'session-positive':Number(s)<0?'session-negative':'')+'">S '+(s==null?'—':signed(s))+'</i> bps</b></div>';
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
 fetch(reportUrl,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('report_not_published');return r.json();}).then(data=>{if(!data||data.period_days_requested!==365||data.secondary_period_days!==180||data.candle_interval!=='30m'||data.research_eligible!==true||!data.market_sessions||!data.secondary_market_sessions||!data.data_quality)throw new Error('invalid_or_incomplete_session_report');report=data;render();}).catch(()=>{status.textContent='ОТЧЁТ НЕ ПРОШЁЛ ПРОВЕРКУ';content.innerHTML='<article class="session-study-empty"><b>Исследование пока нельзя показывать</b><p>Нет подтверждённого полного 365-дневного набора 30-минутных свечей для всех инструментов. Публикация метрик заблокирована до успешной проверки данных.</p></article>';});
})();
