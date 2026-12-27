const marketRows=[['BTC','Bitcoin'],['ETH','Ethereum'],['BNB','BNB'],['SOL','Solana'],['XRP','XRP'],['DOGE','Dogecoin'],['ADA','Cardano'],['AVAX','Avalanche'],['LINK','Chainlink'],['LTC','Litecoin'],['TRX','TRON'],['DOT','Polkadot'],['BCH','Bitcoin Cash'],['SUI','Sui']];
const intervals=[['1m','1М'],['5m','5М'],['15m','15М'],['30m','30М'],['1h','1Ч'],['4h','4Ч'],['1d','1Д'],['1w','1Н']];
const money=new Intl.NumberFormat('en-US',{maximumFractionDigits:8});
const requestedMarket=new URLSearchParams(location.search).get('market');
let liveRows=new Map(),tickerRequestRunning=false,chartRequestRunning=false,chartReloadPending=false,lastLiveAt=null,lastDepthAt=null,lastApiOkAt=null,lastApiErrorAt=null,quoteWasFresh=false,activeInterval='15m',activeSymbol=marketRows.some(row=>row[0]+'-USDT'===requestedMarket)?requestedMarket:'BTC-USDT',lastCandles=[];
let depthRequestRunning=false,depthReloadPending=false,depthHistory=[];
let showChartLevels=true,showChartStructure=true;
function quoteIsFresh(){return quoteWasFresh&&lastLiveAt instanceof Date&&Number.isFinite(lastLiveAt.getTime())&&Date.now()-lastLiveAt.getTime()<=30000;}
const API_BASE=(document.querySelector('meta[name="gold-bot-market-api"]')?.content||'').trim().replace(/\/$/,'');
const APP_SCRIPT_URL=document.currentScript?.src||new URL('app.js',location.href).href;
const telegramApp=window.Telegram?.WebApp;
if(telegramApp){telegramApp.ready();telegramApp.expand();try{telegramApp.setHeaderColor('#090d14');telegramApp.setBackgroundColor('#090d14');}catch(_){}}
function apiUrl(path,params={}){const url=new URL(API_BASE+path);for(const [key,value] of Object.entries(params))url.searchParams.set(key,String(value));return url;}
async function getJson(url){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);try{const response=await fetch(url.toString(),{headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error('HTTP '+response.status);const payload=await response.json();if(payload.error)throw new Error(payload.error);lastApiOkAt=Date.now();recordEndpoint(url,true,null);updateDataQuality();return payload;}catch(error){lastApiErrorAt=Date.now();recordEndpoint(url,false,error);updateDataQuality();throw error;}finally{clearTimeout(timeout);}}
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
 renderSelectedMarket();
}
function renderTicker(){const fresh=quoteIsFresh();document.querySelectorAll('#ticker [data-symbol]').forEach(card=>{const live=fresh?liveRows.get(card.dataset.symbol):null;if(!live){card.querySelector('b').textContent='—';card.querySelector('em').textContent='КОТИРОВКА УСТАРЕЛА';card.querySelector('em').className='stale-text';return;}card.querySelector('b').textContent='
function unpackTicker(payload){const body=Array.isArray(payload?.items)?payload.items:(payload&&payload.data!==undefined?payload.data:payload);const rows=Array.isArray(body)?body:(body&&typeof body==='object'?[body]:[]),result=new Map();for(const row of rows){if(!row||typeof row.symbol!=='string')continue;const price=Number(row.last_price??row.lastPrice),change=Number(row.change_24h_pct??row.priceChangePercent);if(Number.isFinite(price)&&price>0&&Number.isFinite(change))result.set(row.symbol,{price,change});}return result;}
async function loadLiveMarket(){if(tickerRequestRunning)return;tickerRequestRunning=true;const status=document.querySelector('#data-status');try{if(!API_BASE)throw new Error('proxy_not_configured');const payload=await getJson(apiUrl('/api/v1/ticker',{symbols:marketRows.map(x=>x[0]+'-USDT').join(',')})),parsed=unpackTicker(payload);if(parsed.size!==marketRows.length||marketRows.some(row=>!parsed.has(row[0]+'-USDT')))throw new Error('incomplete_ticker');liveRows=parsed;lastLiveAt=payload.observed_at&&Number.isFinite(Date.parse(payload.observed_at))?new Date(payload.observed_at):new Date();quoteWasFresh=true;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);document.querySelector('#overview-feed-state').textContent='ДАННЫЕ · BINGX';status.textContent='● ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#market-updated').textContent='Котировки BingX · '+lastLiveAt.toLocaleTimeString('ru-RU')+' · обновление 15 сек.';renderSelectedMarket();}catch(error){recordEndpoint('/api/v1/ticker',false,error);document.querySelector('#overview-feed-state').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ДАННЫХ';status.textContent=lastLiveAt?'● STALE · НЕТ ОБНОВЛЕНИЯ':'● LIVE НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#price-source').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ЦЕНЫ';document.querySelector('#price-source').classList.add('stale-text');document.querySelector('#market-updated').textContent='Не удалось обновить котировки. Демо-значения не используются.';renderSelectedMarket();}finally{tickerRequestRunning=false;}}

function updateDataQuality(){
 const now=Date.now(),worker=document.querySelector('#quality-worker'),quote=document.querySelector('#quality-quote'),depth=document.querySelector('#quality-depth');if(!worker)return;
 const apiAge=lastApiOkAt?Math.max(0,now-lastApiOkAt)/1000:null,failedRecently=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);
 worker.textContent=!lastApiOkAt?'ПРОКСИ: ПРОВЕРКА':failedRecently&&apiAge>60?'ПРОКСИ: НЕТ СВЯЗИ':failedRecently?'ПРОКСИ: СБОЙ':'ПРОКСИ: РАБОТАЕТ';worker.className=failedRecently?'quality-bad':apiAge>60?'quality-warn':'quality-good';
 const quoteAge=lastLiveAt?Math.max(0,now-lastLiveAt.getTime())/1000:null;if(quoteAge!==null&&quoteAge>30&&quoteWasFresh){quoteWasFresh=false;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);}quote.textContent=quoteAge===null?'КОТИРОВКИ: НЕТ ДАННЫХ':quoteAge>30?'КОТИРОВКИ: УСТАРЕЛИ':('КОТИРОВКИ: '+Math.floor(quoteAge)+' С');quote.className=quoteAge===null||quoteAge>30?'quality-warn':'quality-good';
 const depthPanelActive=document.querySelector('#view-flow')?.classList.contains('active')===true;const depthAge=lastDepthAt===null?null:Math.max(0,now-lastDepthAt)/1000;if(!depthPanelActive){depth.textContent='СТАКАН: ПАУЗА · ВКЛАДКА ЗАКРЫТА';depth.className='quality-idle';}else{depth.textContent=depthAge===null?'СТАКАН: ЗАГРУЗКА':depthAge>10?'СТАКАН: УСТАРЕЛ':('СТАКАН: '+depthAge.toFixed(1)+' С');depth.className=depthAge===null||depthAge>10?'quality-warn':'quality-good';}
}
function endpointErrorLabel(error){const m=String(error?.message||error||'');if(error?.name==='AbortError'||m.includes('timeout'))return 'ТАЙМ-АУТ';if(/^HTTP \d+/.test(m))return m.slice(0,12).toUpperCase();if(m==='Failed to fetch'||m.includes('NetworkError'))return 'СЕТЬ / CORS';if(m.includes('invalid')||m.includes('incomplete')||m.includes('insufficient'))return 'НЕВЕРНЫЙ ОТВЕТ';return 'ОШИБКА ОТВЕТА';}
const endpointHealth=new Map();
function recordEndpoint(url,ok,error){let path;try{path=typeof url==='string'?url:new URL(url.toString()).pathname;}catch(_){return;}endpointHealth.set(path,{ok,at:Date.now(),error:ok?'':endpointErrorLabel(error)});renderEndpointDiagnostics();}
function renderEndpointDiagnostics(){
 const root=document.querySelector('#diagnostics-panel');if(!root)return;
 const now=Date.now();
 const show=(id,path,maxAge)=>{const el=document.querySelector('#'+id);if(!el)return;const item=endpointHealth.get(path);if(!item){el.textContent='ОЖИДАНИЕ';el.className='diag-state pending';return;}const age=Math.max(0,now-item.at)/1000;if(!item.ok){el.textContent='СБОЙ · '+item.error;el.className='diag-state bad';return;}if(age>maxAge){el.textContent='УСТАРЕЛО · '+Math.floor(age)+' С';el.className='diag-state warn';return;}el.textContent='РАБОТАЕТ · '+Math.floor(age)+' С НАЗАД';el.className='diag-state good';};
 const proxy=document.querySelector('#diag-proxy');if(proxy){const failed=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);proxy.textContent=!lastApiOkAt?'ОЖИДАНИЕ':failed?'ПОСЛЕДНИЙ ЗАПРОС НЕ УДАЛСЯ':'РАБОТАЕТ';proxy.className='diag-state '+(!lastApiOkAt?'pending':failed?'bad':'good');}
 show('diag-ticker','/api/v1/ticker',35);show('diag-klines','/api/v1/klines',150);if(document.querySelector('#view-flow')?.classList.contains('active'))show('diag-depth','/api/v1/depth',20);else{const depthDiag=document.querySelector('#diag-depth');if(depthDiag){depthDiag.textContent='ПАУЗА · ВКЛАДКА ЗАКРЫТА';depthDiag.className='diag-state pending';}}
 const signals=document.querySelector('#diag-signals');if(signals){
  const active=endpointHealth.get('/api/v1/me/signals/active'),history=endpointHealth.get('/api/v1/me/signals/history');
  const latest=[active,history].filter(Boolean).sort((a,b)=>b.at-a.at)[0];
  if(!latest){signals.textContent='ОТКРОЙТЕ ВКЛАДКУ «СИГНАЛЫ»';signals.className='diag-state pending';}
  else if(!latest.ok){signals.textContent='СБОЙ · '+latest.error;signals.className='diag-state bad';}
  else if(now-latest.at>90000){signals.textContent='УСТАРЕЛО · '+Math.floor((now-latest.at)/1000)+' С';signals.className='diag-state warn';}
  else{signals.textContent='ЗАЩИЩЁННЫЙ API · РАБОТАЕТ';signals.className='diag-state good';}
 }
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
const candles=items.map((c,i)=>{const x=pad.left+step*(i+.5),up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b',top=Math.min(y(c.open),y(c.close)),bodyHeight=Math.max(1,Math.abs(y(c.open)-y(c.close))),details=fmtTime(c.time,activeInterval)+' · Откр. '+money.format(c.open)+' · Макс. '+money.format(c.high)+' · Мин. '+money.format(c.low)+' · Закр. '+money.format(c.close)+' · Объём '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(c.volume);return '<line x1="'+x.toFixed(2)+'" y1="'+y(c.high).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(c.low).toFixed(2)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+bodyHeight.toFixed(2)+'" fill="'+color+'" rx="1"><title>'+details+'</title></rect>';}).join('');
const tagY=Math.max(3,Math.min(height-27,y(current)-12));
const currentLine='<path class="current-price-line" d="M0 '+y(current).toFixed(2)+'H'+plotWidth+'"/><rect class="current-price-tag" x="'+(plotWidth+3)+'" y="'+tagY.toFixed(2)+'" width="104" height="24" rx="5"/><text class="current-price-text" x="'+(plotWidth+55)+'" y="'+(tagY+16).toFixed(2)+'">'+money.format(current)+'</text>';
// Confirmed pivots use three candles on each side; the last three candles cannot repaint a pivot.
const pivots=[];
for(let i=3;i<items.length-3;i++){
 const c=items[i],left=items.slice(i-3,i),right=items.slice(i+1,i+4);
 if(left.every(x=>c.high>x.high)&&right.every(x=>c.high>x.high))pivots.push({kind:'R',price:c.high,index:i});
 if(left.every(x=>c.low<x.low)&&right.every(x=>c.low<x.low))pivots.push({kind:'S',price:c.low,index:i});
}
const mergeLevels=(kind)=>{const groups=[];for(const p of pivots.filter(x=>x.kind===kind).sort((a,b)=>a.price-b.price)){let g=groups.find(x=>Math.abs(x.price-p.price)/p.price<=0.0015);if(!g)groups.push(g={price:p.price,touches:0,lastIndex:-1});g.price=(g.price*g.touches+p.price)/(g.touches+1);g.touches++;g.lastIndex=Math.max(g.lastIndex,p.index);}return groups.map(g=>({...g,kind}));};
const levels=mergeLevels('S').concat(mergeLevels('R'));
const chosen=levels.filter(x=>x.kind==='S'?x.price<current:x.price>current).sort((a,b)=>Math.abs(a.price-current)-Math.abs(b.price-current)).slice(0,2);
const levelMarkup=chosen.map(level=>{const yy=y(level.price),color=level.kind==='S'?'#35d6a0':'#ffb45e',label=(level.kind==='S'?'ПОДДЕРЖКА':'СОПРОТИВЛЕНИЕ')+' · '+money.format(level.price)+' · '+level.touches+' кас.';return '<path d="M0 '+yy.toFixed(2)+'H'+plotWidth+'" stroke="'+color+'" stroke-width="1.2" stroke-dasharray="5 5" opacity=".8"/><text x="8" y="'+Math.max(12,yy-5).toFixed(2)+'" fill="'+color+'" font-size="12" font-weight="600">'+label+'</text>';}).join('');
const highs=pivots.filter(x=>x.kind==='R').slice(-2),lows=pivots.filter(x=>x.kind==='S').slice(-2);
const structure=highs.length===2&&lows.length===2?(highs[1].price>highs[0].price&&lows[1].price>lows[0].price?'ВОСХОДЯЩАЯ · HH / HL':highs[1].price<highs[0].price&&lows[1].price<lows[0].price?'НИСХОДЯЩАЯ · LH / LL':'СМЕШАННАЯ · БОКОВАЯ'):'НЕДОСТАТОЧНО ПОДТВЕРЖДЁННЫХ ЭКСТРЕМУМОВ';
const pivotLabels=[];
if(highs.length===2){highs.forEach((p,i)=>{const label=i===0?'H':(p.price>highs[0].price?'HH':'LH');pivotLabels.push({p,label,color:'#ffb45e'});});}
if(lows.length===2){lows.forEach((p,i)=>{const label=i===0?'L':(p.price>lows[0].price?'HL':'LL');pivotLabels.push({p,label,color:'#35d6a0'});});}
const pivotMarkup=pivotLabels.map(({p,label,color})=>{const x=pad.left+step*(p.index+.5),yy=y(p.price),ty=p.kind==='R'?Math.max(14,yy-9):Math.min(height-8,yy+17);return '<circle cx="'+x.toFixed(2)+'" cy="'+yy.toFixed(2)+'" r="3.2" fill="'+color+'" stroke="#101820" stroke-width="1.2"/><text x="'+x.toFixed(2)+'" y="'+ty.toFixed(2)+'" text-anchor="middle" fill="'+color+'" font-size="12" font-weight="700">'+label+'</text>';}).join('');
svg.setAttribute('viewBox','0 0 1000 340');svg.innerHTML=grid+(showChartLevels?levelMarkup:'')+candles+(showChartStructure?pivotMarkup:'')+currentLine;
renderVolumeChart(items);
const first=items[0],last=items[items.length-1],periodPct=(last.close/first.open-1)*100,priceEl=document.querySelector('#chart-price');
priceEl.firstChild.textContent='$'+money.format(current)+' ';
const change=document.querySelector('#chart-change');
change.textContent=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'% за 24ч':(periodPct>=0?'+':'')+periodPct.toFixed(2)+'% за период';
change.className=(live?live.change:periodPct)>=0?'up':'down';
document.querySelector('#price-source').textContent=live?'ДАННЫЕ · BINGX':'ПОСЛЕДНЯЯ СВЕЧА';
document.querySelector('#chart-axis').innerHTML='<span>'+fmtTime(first.time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length/3)].time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length*2/3)].time,activeInterval)+'</span><span>'+fmtTime(last.time,activeInterval)+'</span>';
document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · структура: '+structure+' · уровни: '+(chosen.length?chosen.map(x=>(x.kind==='S'?'поддержка ':'сопротивление ')+money.format(x.price)).join(' / '):'не определены')+' · уровни построены по подтверждённым локальным экстремумам; это не сигнал';
}
function renderVolumeChart(items){
const svg=document.querySelector('#volume-chart');if(!svg)return;
const latest=document.querySelector('#volume-latest');
const width=1000,height=86,left=10,right=112,top=5,bottom=5,plotWidth=width-left-right,plotHeight=height-top-bottom;
const values=items.map(c=>Number(c.volume)).filter(v=>Number.isFinite(v)&&v>=0),max=Math.max(0,...values);
if(!values.length||max<=0){svg.innerHTML='<text x="10" y="48" class="volume-empty">ОБЪЁМ НЕДОСТУПЕН</text>';svg.setAttribute('viewBox','0 0 1000 86');if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';latest.removeAttribute('title');}return;}
const step=plotWidth/items.length,barWidth=Math.max(1,Math.min(10,step*.68));
const bars=items.map((c,i)=>{const v=Number(c.volume);if(!Number.isFinite(v)||v<0)return '';const barHeight=Math.max(v>0?1:0,(v/max)*plotHeight),x=left+step*(i+.5)-barWidth/2,y=top+plotHeight-barHeight,up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b';return '<rect x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+barWidth.toFixed(2)+'" height="'+barHeight.toFixed(2)+'" fill="'+color+'" opacity=".78" rx="1"><title>'+new Date(c.time).toLocaleString('ru-RU')+' · Объём: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(v)+'</title></rect>';}).join('');
const last=Number(items[items.length-1].volume),compact=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:2}).format(last);
if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · '+compact;latest.title='Объём последней свечи: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(last);}
svg.setAttribute('viewBox','0 0 1000 86');svg.innerHTML='<path class="volume-baseline" d="M0 '+(top+plotHeight)+'H'+plotWidth+'"/>'+bars;
}

function chartErrorLabel(error){const message=String(error?.message||'');if(message.includes('HTTP 404'))return 'маршрут свечей не найден на прокси';if(message.includes('HTTP 503')||message.includes('upstream_rate_limited'))return 'BingX временно ограничил запросы';if(message.includes('HTTP 502')||message.includes('upstream_'))return 'прокси не получил корректные свечи от BingX';if(message.includes('AbortError'))return 'истекло время ожидания ответа';if(message==='Failed to fetch'||message.includes('NetworkError'))return 'сетевая ошибка или блокировка соединения';return 'ошибка ответа ('+message.slice(0,70)+')';}
async function loadLiveChart(){if(!document.querySelector('#view-chart').classList.contains('active'))return;if(chartRequestRunning){chartReloadPending=true;return;}chartRequestRunning=true;chartReloadPending=false;const requestedSymbol=activeSymbol,requestedInterval=activeInterval,status=document.querySelector('#chart-status');status.textContent='ЗАГРУЗКА';try{const payload=await getJson(apiUrl('/api/v1/klines',{symbol:requestedSymbol,interval:requestedInterval,limit:120}));if(payload.symbol!==requestedSymbol||payload.interval!==requestedInterval||!Array.isArray(payload.items)||payload.items.length<50)throw new Error('invalid_candle_response');const items=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:Number(c.volume)})).filter(c=>Object.values(c).every(Number.isFinite)&&c.open>0&&c.high>=Math.max(c.open,c.close,c.low)&&c.low<=Math.min(c.open,c.close,c.high));if(items.length<50)throw new Error('insufficient_valid_candles');if(requestedSymbol!==activeSymbol||requestedInterval!==activeInterval)return;lastCandles=items;renderCandles(items);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · данные '+new Date(payload.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · последняя свеча может формироваться';}catch(error){recordEndpoint('/api/v1/klines',false,error);if(requestedSymbol===activeSymbol&&requestedInterval===activeInterval){status.textContent='ГРАФИК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#chart-detail').textContent='Свечи не загружены: '+chartErrorLabel(error)+'. Нажмите «Повторить». Демо-график не показывается.';document.querySelector('#candle-chart').innerHTML='';const volumeSvg=document.querySelector('#volume-chart');if(volumeSvg)volumeSvg.innerHTML='';const volumeLatest=document.querySelector('#volume-latest');if(volumeLatest){volumeLatest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';volumeLatest.removeAttribute('title');}document.querySelector('#chart-price').firstChild.textContent='— ';document.querySelector('#chart-change').textContent='—';}}finally{chartRequestRunning=false;if(chartReloadPending||requestedSymbol!==activeSymbol||requestedInterval!==activeInterval){chartReloadPending=false;loadLiveChart();}}}
function selectSymbol(symbol,navigate=true){if(!marketRows.some(row=>row[0]+'-USDT'===symbol))return;activeSymbol=symbol;document.querySelector('#symbol-select').value=symbol;document.querySelector('#chart-title').textContent=symbol.replace('-',' / ');renderMarkets();syncAssetSwitcher();if(navigate)activateTab('chart');if(navigate||document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();if(navigate||document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();loadLiveMarket();}
document.querySelector('#symbol-select').innerHTML=marketRows.map(([symbol,name])=>'<option value="'+symbol+'-USDT">'+symbol+' / USDT · '+name+'</option>').join('');
document.querySelector('#symbol-select').value=activeSymbol;
document.querySelector('#chart-title').textContent=activeSymbol.replace('-',' / ');
document.querySelector('#symbol-select').addEventListener('change',event=>selectSymbol(event.target.value));
const chartRetryButton=document.querySelector('#chart-retry');if(chartRetryButton)chartRetryButton.addEventListener('click',()=>loadLiveChart());
for(const [id,key] of [['toggle-levels','levels'],['toggle-structure','structure']]){const button=document.querySelector('#'+id);if(!button)continue;button.addEventListener('click',()=>{if(key==='levels')showChartLevels=!showChartLevels;else showChartStructure=!showChartStructure;const enabled=key==='levels'?showChartLevels:showChartStructure;button.classList.toggle('active',enabled);button.setAttribute('aria-pressed',String(enabled));if(lastCandles.length)renderCandles(lastCandles);});}
document.querySelector('#timeframes').innerHTML=intervals.map(([value,label])=>'<button data-interval="'+value+'" class="'+(value===activeInterval?'active':'')+'">'+label+'</button>').join('');
document.querySelector('#timeframes').addEventListener('click',event=>{const button=event.target.closest('button[data-interval]');if(!button)return;activeInterval=button.dataset.interval;document.querySelectorAll('#timeframes button').forEach(b=>b.classList.toggle('active',b===button));loadLiveChart();});
const chartPanel=document.querySelector('#chart-panel');document.querySelector('#fullscreen-chart').addEventListener('click',async()=>{if(!document.fullscreenElement){try{await chartPanel.requestFullscreen();}catch(_){chartPanel.classList.add('fullscreen-fallback');}}else await document.exitFullscreen();});document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen-chart').textContent=document.fullscreenElement?'Свернуть':'На весь экран');document.querySelector('#fullscreen-close').addEventListener('click',()=>chartPanel.classList.remove('fullscreen-fallback'));
let signalState='active',signalBusy=false;
const knownSignalIds=new Set(),unreadSignalIds=new Set();
let signalBaselineReady=false;
function renderSignalUnread(){
 const badge=document.querySelector('#signals-unread');if(!badge)return;
 badge.textContent=String(unreadSignalIds.size);badge.hidden=unreadSignalIds.size===0;
}
function announceNewSignals(items){
 if(signalState!=='active'||!Array.isArray(items))return;
 const ids=items.map(x=>Number(x.id)).filter(x=>Number.isSafeInteger(x)&&x>0);
 if(!signalBaselineReady){ids.forEach(id=>knownSignalIds.add(id));signalBaselineReady=true;return;}
 const fresh=items.filter(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0&&!knownSignalIds.has(Number(x.id)));
 ids.forEach(id=>knownSignalIds.add(id));
 if(!fresh.length)return;
 fresh.forEach(x=>unreadSignalIds.add(Number(x.id)));renderSignalUnread();
 const first=fresh[0],toast=document.querySelector('#signal-toast');
 if(toast){toast.textContent='Новый сигнал: '+signalText(first.symbol,'монета')+' · '+signalSideLabel(first.side)+' · '+fresh.length+' новых';toast.hidden=false;}
}
function signalText(value,fallback='—'){return value===null||value===undefined||value===''?fallback:String(value);}
function normalizeSignalSide(value){const side=String(value??'').trim().toUpperCase().replace(/[\s-]+/g,'_');if(['LONG','BUY','PURCHASE','ПОКУПКА'].includes(side))return 'LONG';if(['SHORT','SELL','SALE','ПРОДАЖА'].includes(side))return 'SHORT';return null;}
function signalSideLabel(value){const side=normalizeSignalSide(value);return side==='LONG'?'LONG · ПОКУПКА':side==='SHORT'?'SHORT · ПРОДАЖА':'НАПРАВЛЕНИЕ НЕ УКАЗАНО';}
function signalNumber(value){if(value===null||value===undefined||value==='')return '—';const n=Number(value);return Number.isFinite(n)?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(n):'—';}
function renderBotSignals(items,append=false){
 const host=document.querySelector('#signals-list');if(!host)return;if(!append)host.replaceChildren();
 if(!items.length){if(append)return;const empty=document.createElement('article');empty.className='terminal-card';const title=document.createElement('b');title.textContent=signalState==='active'?'Активных сигналов нет':'История пока пуста';const note=document.createElement('p');note.textContent='API не вернул сигналов для выбранного раздела.';empty.append(title,note);host.append(empty);return;}
 for(const item of items){
  const card=document.createElement('article');card.className='terminal-card';
  const head=document.createElement('div');head.className='section-heading';
  const name=document.createElement('b');name.textContent=signalText(item.symbol,'Инструмент');
  const normalizedSide=normalizeSignalSide(item.side);const side=document.createElement('span');side.className='status-tag '+(normalizedSide==='LONG'?'signal-side-long':normalizedSide==='SHORT'?'signal-side-short':'neutral');side.textContent=signalSideLabel(item.side);
  head.append(name,side);card.append(head);
  const entryMode=String(item.entry_mode||'').trim().toLowerCase();
  const entryModeLabel=entryMode==='level'?'ПО УРОВНЮ':entryMode==='market'?'РЫНОЧНЫЙ':'НЕ УКАЗАН';
  const meta=document.createElement('p');const stateLabels={ACTIVE:'АКТИВЕН',WAITING_LEVEL:'ОЖИДАЕТ УРОВНЯ',NEW:'НОВЫЙ',CLOSED:'ЗАКРЫТ',CANCELLED:'ОТМЕНЁН',EXPIRED:'ИСТЁК'};meta.textContent='Стратегия: '+signalText(item.strategy_version)+' · Статус: '+signalText(stateLabels[String(item.status||'').toUpperCase()],signalText(item.status))+' · Режим входа: '+entryModeLabel+' · Доставлен: '+signalText(item.delivered_at||item.created_at);card.append(meta);
  if(entryMode==='level'){const confirmation=document.createElement('p');confirmation.className='data-note';confirmation.textContent='Подтверждение входа: '+signalText(item.confirmation_rule,'дождитесь подтверждения по правилам сигнала');card.append(confirmation);}
  const levels=document.createElement('div');levels.className='signal-levels';
  const rawLevel=value=>{if(value===null||value===undefined||value==='')return null;const raw=String(value).trim();return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?raw:null;};
  const copyButton=(value,label)=>{const button=document.createElement('button');button.type='button';button.className='copy-value';button.textContent='Копировать';button.disabled=!value;button.setAttribute('aria-label','Скопировать '+label);button.addEventListener('click',async()=>{if(!value)return;try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(value);else{const input=document.createElement('textarea');input.value=value;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const ok=document.execCommand('copy');input.remove();if(!ok)throw new Error('copy_failed');}button.textContent='Скопировано';setTimeout(()=>{button.textContent='Копировать';},1400);}catch(_){button.textContent='Не удалось';setTimeout(()=>{button.textContent='Копировать';},1800);}});return button;};
  const levelRows=[['Вход',item.entry],['Stop Loss',item.sl],['Take Profit',item.tp]];
  for(const [label,source] of levelRows){const raw=rawLevel(source),row=document.createElement('div');row.className='signal-level-row';const caption=document.createElement('span');caption.textContent=label;const value=document.createElement('strong');value.textContent=raw??'—';value.className='signal-level-number';row.append(caption,value,copyButton(raw,label));levels.append(row);}
  const rr=document.createElement('p');rr.className='signal-rr';rr.textContent='Risk / Reward: '+signalNumber(item.net_rr??item.rr);levels.append(rr);
  const allValues=[signalText(item.symbol,'Инструмент'),normalizedSide||'НАПРАВЛЕНИЕ НЕ УКАЗАНО','ID: '+signalText(item.id),...levelRows.map(([label,value])=>{const raw=rawLevel(value);return raw?label+': '+raw:null;}).filter(Boolean)];
  if(item.strategy_version)allValues.push('Стратегия: '+String(item.strategy_version));
  if(item.entry_mode)allValues.push('Режим входа: '+String(item.entry_mode));
  if(item.confirmation_rule)allValues.push('Подтверждение входа: '+String(item.confirmation_rule));
  if(item.status)allValues.push('Статус: '+String(item.status));
  if(item.delivered_at||item.created_at)allValues.push('Время: '+String(item.delivered_at||item.created_at));
  if(item.net_rr??item.rr)allValues.push('RR: '+String(item.net_rr??item.rr));
  const copyAll=copyButton(allValues.join('\n'),'весь сигнал');copyAll.textContent='Скопировать весь сигнал';copyAll.classList.add('copy-all');levels.append(copyAll);card.append(levels);
  if(Array.isArray(item.reasons)&&item.reasons.length){const reasons=document.createElement('p');reasons.textContent='Причины: '+item.reasons.slice(0,5).map(String).join(' · ');card.append(reasons);}
  const outcome=document.createElement('p');outcome.className='data-note';outcome.textContent='Результат: не отслеживается';card.append(outcome);
  host.append(card);
 }
}
let signalNextBeforeId=null,signalHasMore=false;
const signalMoreButton=document.querySelector('#signals-load-more');
async function loadBotSignals(reset=true){
 if(signalBusy)return;signalBusy=true;
 if(reset){signalNextBeforeId=null;signalHasMore=false;if(signalMoreButton)signalMoreButton.hidden=true;}
 const status=document.querySelector('#signals-status'),host=document.querySelector('#signals-list');
 try{
  const initData=window.Telegram?.WebApp?.initData||'';
  if(!initData){const error=new Error('Откройте Mini App через Telegram-бота. В обычном браузере персональные сигналы недоступны.');recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error.message;return;}
  if(!API_BASE)throw new Error('proxy_not_configured');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  let response;
  try{const query={limit:20};if(!reset&&signalNextBeforeId)query.before_id=signalNextBeforeId;response=await fetch(apiUrl('/api/v1/me/signals/'+signalState,query).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(response.status===401)throw new Error('Telegram-подпись устарела или не прошла проверку. Закройте Mini App и откройте его снова из бота.');
  if(response.status===403)throw new Error('Нет доступа: Telegram-пользователь не активен или не зарегистрирован в боте.');
  if(!response.ok)throw new Error('Сервер сигналов временно недоступен (HTTP '+response.status+').');
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('Сервер вернул неполный список сигналов.');
  recordEndpoint('/api/v1/me/signals/'+signalState,true,null);
  announceNewSignals(payload.items);renderBotSignals(payload.items,!reset);signalNextBeforeId=Number.isSafeInteger(Number(payload.next_before_id))?Number(payload.next_before_id):null;signalHasMore=payload.has_more===true&&signalNextBeforeId!==null;if(signalMoreButton)signalMoreButton.hidden=!signalHasMore;const shown=host?.querySelectorAll('.terminal-card').length||payload.items.length;status.textContent=(signalState==='active'?'Активные сигналы':'История сигналов')+' · показано '+shown+' · личный защищённый доступ';
 }catch(error){recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error?.name==='AbortError'?'Превышено время ожидания API сигналов.':String(error?.message||'Ошибка подключения');if(host&&!host.children.length){const empty=document.createElement('article');empty.className='terminal-card';const b=document.createElement('b');b.textContent='Сигналы не загружены';const p=document.createElement('p');p.textContent=status.textContent;empty.append(b,p);host.append(empty);}}
 finally{signalBusy=false;}
}
const signalRefresh=document.querySelector('#signals-refresh');if(signalRefresh)signalRefresh.addEventListener('click',()=>loadBotSignals(true));
if(signalMoreButton)signalMoreButton.addEventListener('click',()=>{if(signalHasMore)loadBotSignals(false);});
const signalToast=document.querySelector('#signal-toast');if(signalToast)signalToast.addEventListener('click',()=>{unreadSignalIds.clear();renderSignalUnread();signalToast.hidden=true;activateTab('journal');});
let signalNotificationBusy=false;
async function pollSignalNotifications(){
 if(document.visibilityState!=='visible'||signalNotificationBusy)return;
 const initData=window.Telegram?.WebApp?.initData||'';if(!initData||!API_BASE)return;
 signalNotificationBusy=true;
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);let response;
  try{response=await fetch(apiUrl('/api/v1/me/signals/active',{limit:20}).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(!response.ok)throw new Error(response.status===401?'Telegram-подпись устарела':'HTTP '+response.status);
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('invalid_signal_payload');
  recordEndpoint('/api/v1/me/signals/active',true,null);
  const previousState=signalState;signalState='active';try{announceNewSignals(payload.items);}finally{signalState=previousState;}
 }catch(error){recordEndpoint('/api/v1/me/signals/active',false,error);}
 finally{signalNotificationBusy=false;}
}
setInterval(()=>{if(document.visibilityState!=='visible')return;if(document.querySelector('#view-journal')?.classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();},15000);
for(const [id,state] of [['signals-active','active'],['signals-history','history']]){const button=document.querySelector('#'+id);if(button)button.addEventListener('click',()=>{signalState=state;document.querySelector('#signals-active')?.setAttribute('aria-pressed',String(state==='active'));document.querySelector('#signals-history')?.setAttribute('aria-pressed',String(state==='history'));loadBotSignals(true);});}
function activateTab(name){const allowed=['overview','chart','flow','strategy','journal','learning','demo','control','settings','more'];if(!allowed.includes(name))return;document.querySelectorAll('.tab-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));const primary=['overview','journal','chart','flow','more'].includes(name)?name:'more';document.querySelectorAll('.bottom-nav button').forEach(button=>button.classList.toggle('active',button.dataset.tab===primary));if(name==='chart')loadLiveChart();if(name==='flow')loadOrderBook();if(name==='strategy')initSessionStudy();if(name==='journal')loadBotSignals();if(name==='learning')loadLearningData();if(name==='control')loadExecutionReadiness();window.scrollTo({top:0,behavior:'auto'});}
document.querySelectorAll('.bottom-nav [data-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));
const requestedTab=new URLSearchParams(location.search).get('tab');if(['overview','journal','chart','flow','more'].includes(requestedTab))activateTab(requestedTab);
function syncAssetSwitcher(){document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.classList.toggle('active',button.dataset.market===activeSymbol.split('-')[0]));}
document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.addEventListener('click',()=>{const market=button.dataset.market;if(market==='GOLD'){window.location.href='gold/';return;}if(market==='ALL'){activateTab('overview');document.querySelector('#markets')?.scrollIntoView({behavior:'smooth',block:'start'});return;}selectSymbol(market+'-USDT',false);}));


renderMarkets();syncAssetSwitcher();updateDataQuality();loadLiveMarket();loadLiveChart();loadOrderBook();setInterval(loadLiveMarket,15000);setInterval(loadLiveChart,60000);setInterval(loadOrderBook,3000);setInterval(()=>{if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();},3000);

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
async function loadOrderBook(){if(!document.querySelector('#view-flow').classList.contains('active'))return;if(depthRequestRunning){depthReloadPending=true;return;}depthRequestRunning=true;depthReloadPending=false;const requestedSymbol=activeSymbol,status=document.querySelector('#depth-status');try{const data=await getJson(apiUrl('/api/v1/depth',{symbol:requestedSymbol,limit:20}));if(data.symbol!==requestedSymbol||!Array.isArray(data.bids)||!Array.isArray(data.asks))throw new Error('invalid_depth');if(requestedSymbol!==activeSymbol)return;renderDepth(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');}catch(error){recordEndpoint('/api/v1/depth',false,error);if(requestedSymbol===activeSymbol){status.textContent='СТАКАН НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#depth-bias').textContent='Нет достоверных данных';document.querySelector('#depth-history').textContent='Показатели не рассчитываются без актуального стакана.';document.querySelector('#depth-bids').innerHTML='';document.querySelector('#depth-asks').innerHTML='';}}finally{depthRequestRunning=false;if(depthReloadPending||requestedSymbol!==activeSymbol){depthReloadPending=false;loadOrderBook();}}}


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
function refreshAfterResume(){
 if(document.visibilityState==='hidden')return;
 const now=Date.now();if(now-lastResumeRefreshAt<5000)return;lastResumeRefreshAt=now;
 loadLiveMarket();
 if(document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();
 if(document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();
 if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();
 if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();
 if(document.querySelector('#view-journal').classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();
 updateDataQuality();
}
document.addEventListener('visibilitychange',refreshAfterResume);
window.addEventListener('pageshow',refreshAfterResume);
+money.format(live.price);const change=card.querySelector('em');change.textContent=(live.change>=0?'+':'')+live.change.toFixed(2)+'%';change.className=live.change>=0?'up':'down';});renderSelectedMarket();}
function renderSelectedMarket(){
 const symbol=document.querySelector('#overview-selected-symbol'),price=document.querySelector('#overview-selected-price'),change=document.querySelector('#overview-selected-change'),state=document.querySelector('#overview-market-state'),updated=document.querySelector('#overview-selected-updated');
 if(!symbol||!price||!change||!state||!updated)return;
 const ticker=liveRows.get(activeSymbol),fresh=quoteIsFresh();
 symbol.textContent=activeSymbol.replace('-',' / ');
 if(!ticker||!fresh){price.textContent='—';change.textContent='КОТИРОВКА УСТАРЕЛА';change.className='stale-text';state.textContent=lastLiveAt?'ДАННЫЕ УСТАРЕЛИ':'НЕТ ДАННЫХ';state.className='market-state stale';updated.textContent='Время снимка: '+(lastLiveAt?lastLiveAt.toLocaleTimeString('ru-RU'):'—');return;}
 price.textContent='
function unpackTicker(payload){const body=Array.isArray(payload?.items)?payload.items:(payload&&payload.data!==undefined?payload.data:payload);const rows=Array.isArray(body)?body:(body&&typeof body==='object'?[body]:[]),result=new Map();for(const row of rows){if(!row||typeof row.symbol!=='string')continue;const price=Number(row.last_price??row.lastPrice),change=Number(row.change_24h_pct??row.priceChangePercent);if(Number.isFinite(price)&&price>0&&Number.isFinite(change))result.set(row.symbol,{price,change});}return result;}
async function loadLiveMarket(){if(tickerRequestRunning)return;tickerRequestRunning=true;const status=document.querySelector('#data-status');try{if(!API_BASE)throw new Error('proxy_not_configured');const payload=await getJson(apiUrl('/api/v1/ticker',{symbols:marketRows.map(x=>x[0]+'-USDT').join(',')})),parsed=unpackTicker(payload);if(parsed.size!==marketRows.length||marketRows.some(row=>!parsed.has(row[0]+'-USDT')))throw new Error('incomplete_ticker');liveRows=parsed;lastLiveAt=payload.observed_at&&Number.isFinite(Date.parse(payload.observed_at))?new Date(payload.observed_at):new Date();quoteWasFresh=true;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);document.querySelector('#overview-feed-state').textContent='ДАННЫЕ · BINGX';status.textContent='● ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#market-updated').textContent='Котировки BingX · '+lastLiveAt.toLocaleTimeString('ru-RU')+' · обновление 15 сек.';}catch(error){recordEndpoint('/api/v1/ticker',false,error);document.querySelector('#overview-feed-state').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ДАННЫХ';status.textContent=lastLiveAt?'● STALE · НЕТ ОБНОВЛЕНИЯ':'● LIVE НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#price-source').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ЦЕНЫ';document.querySelector('#price-source').classList.add('stale-text');document.querySelector('#market-updated').textContent='Не удалось обновить котировки. Демо-значения не используются.';}finally{tickerRequestRunning=false;}}

function updateDataQuality(){
 const now=Date.now(),worker=document.querySelector('#quality-worker'),quote=document.querySelector('#quality-quote'),depth=document.querySelector('#quality-depth');if(!worker)return;
 const apiAge=lastApiOkAt?Math.max(0,now-lastApiOkAt)/1000:null,failedRecently=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);
 worker.textContent=!lastApiOkAt?'ПРОКСИ: ПРОВЕРКА':failedRecently&&apiAge>60?'ПРОКСИ: НЕТ СВЯЗИ':failedRecently?'ПРОКСИ: СБОЙ':'ПРОКСИ: РАБОТАЕТ';worker.className=failedRecently?'quality-bad':apiAge>60?'quality-warn':'quality-good';
 const quoteAge=lastLiveAt?Math.max(0,now-lastLiveAt.getTime())/1000:null;if(quoteAge!==null&&quoteAge>30&&quoteWasFresh){quoteWasFresh=false;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);}quote.textContent=quoteAge===null?'КОТИРОВКИ: НЕТ ДАННЫХ':quoteAge>30?'КОТИРОВКИ: УСТАРЕЛИ':('КОТИРОВКИ: '+Math.floor(quoteAge)+' С');quote.className=quoteAge===null||quoteAge>30?'quality-warn':'quality-good';
 const depthPanelActive=document.querySelector('#view-flow')?.classList.contains('active')===true;const depthAge=lastDepthAt===null?null:Math.max(0,now-lastDepthAt)/1000;if(!depthPanelActive){depth.textContent='СТАКАН: ПАУЗА · ВКЛАДКА ЗАКРЫТА';depth.className='quality-idle';}else{depth.textContent=depthAge===null?'СТАКАН: ЗАГРУЗКА':depthAge>10?'СТАКАН: УСТАРЕЛ':('СТАКАН: '+depthAge.toFixed(1)+' С');depth.className=depthAge===null||depthAge>10?'quality-warn':'quality-good';}
}
function endpointErrorLabel(error){const m=String(error?.message||error||'');if(error?.name==='AbortError'||m.includes('timeout'))return 'ТАЙМ-АУТ';if(/^HTTP \d+/.test(m))return m.slice(0,12).toUpperCase();if(m==='Failed to fetch'||m.includes('NetworkError'))return 'СЕТЬ / CORS';if(m.includes('invalid')||m.includes('incomplete')||m.includes('insufficient'))return 'НЕВЕРНЫЙ ОТВЕТ';return 'ОШИБКА ОТВЕТА';}
const endpointHealth=new Map();
function recordEndpoint(url,ok,error){let path;try{path=typeof url==='string'?url:new URL(url.toString()).pathname;}catch(_){return;}endpointHealth.set(path,{ok,at:Date.now(),error:ok?'':endpointErrorLabel(error)});renderEndpointDiagnostics();}
function renderEndpointDiagnostics(){
 const root=document.querySelector('#diagnostics-panel');if(!root)return;
 const now=Date.now();
 const show=(id,path,maxAge)=>{const el=document.querySelector('#'+id);if(!el)return;const item=endpointHealth.get(path);if(!item){el.textContent='ОЖИДАНИЕ';el.className='diag-state pending';return;}const age=Math.max(0,now-item.at)/1000;if(!item.ok){el.textContent='СБОЙ · '+item.error;el.className='diag-state bad';return;}if(age>maxAge){el.textContent='УСТАРЕЛО · '+Math.floor(age)+' С';el.className='diag-state warn';return;}el.textContent='РАБОТАЕТ · '+Math.floor(age)+' С НАЗАД';el.className='diag-state good';};
 const proxy=document.querySelector('#diag-proxy');if(proxy){const failed=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);proxy.textContent=!lastApiOkAt?'ОЖИДАНИЕ':failed?'ПОСЛЕДНИЙ ЗАПРОС НЕ УДАЛСЯ':'РАБОТАЕТ';proxy.className='diag-state '+(!lastApiOkAt?'pending':failed?'bad':'good');}
 show('diag-ticker','/api/v1/ticker',35);show('diag-klines','/api/v1/klines',150);if(document.querySelector('#view-flow')?.classList.contains('active'))show('diag-depth','/api/v1/depth',20);else{const depthDiag=document.querySelector('#diag-depth');if(depthDiag){depthDiag.textContent='ПАУЗА · ВКЛАДКА ЗАКРЫТА';depthDiag.className='diag-state pending';}}
 const signals=document.querySelector('#diag-signals');if(signals){
  const active=endpointHealth.get('/api/v1/me/signals/active'),history=endpointHealth.get('/api/v1/me/signals/history');
  const latest=[active,history].filter(Boolean).sort((a,b)=>b.at-a.at)[0];
  if(!latest){signals.textContent='ОТКРОЙТЕ ВКЛАДКУ «СИГНАЛЫ»';signals.className='diag-state pending';}
  else if(!latest.ok){signals.textContent='СБОЙ · '+latest.error;signals.className='diag-state bad';}
  else if(now-latest.at>90000){signals.textContent='УСТАРЕЛО · '+Math.floor((now-latest.at)/1000)+' С';signals.className='diag-state warn';}
  else{signals.textContent='ЗАЩИЩЁННЫЙ API · РАБОТАЕТ';signals.className='diag-state good';}
 }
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
const candles=items.map((c,i)=>{const x=pad.left+step*(i+.5),up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b',top=Math.min(y(c.open),y(c.close)),bodyHeight=Math.max(1,Math.abs(y(c.open)-y(c.close))),details=fmtTime(c.time,activeInterval)+' · Откр. '+money.format(c.open)+' · Макс. '+money.format(c.high)+' · Мин. '+money.format(c.low)+' · Закр. '+money.format(c.close)+' · Объём '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(c.volume);return '<line x1="'+x.toFixed(2)+'" y1="'+y(c.high).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(c.low).toFixed(2)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+bodyHeight.toFixed(2)+'" fill="'+color+'" rx="1"><title>'+details+'</title></rect>';}).join('');
const tagY=Math.max(3,Math.min(height-27,y(current)-12));
const currentLine='<path class="current-price-line" d="M0 '+y(current).toFixed(2)+'H'+plotWidth+'"/><rect class="current-price-tag" x="'+(plotWidth+3)+'" y="'+tagY.toFixed(2)+'" width="104" height="24" rx="5"/><text class="current-price-text" x="'+(plotWidth+55)+'" y="'+(tagY+16).toFixed(2)+'">'+money.format(current)+'</text>';
// Confirmed pivots use three candles on each side; the last three candles cannot repaint a pivot.
const pivots=[];
for(let i=3;i<items.length-3;i++){
 const c=items[i],left=items.slice(i-3,i),right=items.slice(i+1,i+4);
 if(left.every(x=>c.high>x.high)&&right.every(x=>c.high>x.high))pivots.push({kind:'R',price:c.high,index:i});
 if(left.every(x=>c.low<x.low)&&right.every(x=>c.low<x.low))pivots.push({kind:'S',price:c.low,index:i});
}
const mergeLevels=(kind)=>{const groups=[];for(const p of pivots.filter(x=>x.kind===kind).sort((a,b)=>a.price-b.price)){let g=groups.find(x=>Math.abs(x.price-p.price)/p.price<=0.0015);if(!g)groups.push(g={price:p.price,touches:0,lastIndex:-1});g.price=(g.price*g.touches+p.price)/(g.touches+1);g.touches++;g.lastIndex=Math.max(g.lastIndex,p.index);}return groups.map(g=>({...g,kind}));};
const levels=mergeLevels('S').concat(mergeLevels('R'));
const chosen=levels.filter(x=>x.kind==='S'?x.price<current:x.price>current).sort((a,b)=>Math.abs(a.price-current)-Math.abs(b.price-current)).slice(0,2);
const levelMarkup=chosen.map(level=>{const yy=y(level.price),color=level.kind==='S'?'#35d6a0':'#ffb45e',label=(level.kind==='S'?'ПОДДЕРЖКА':'СОПРОТИВЛЕНИЕ')+' · '+money.format(level.price)+' · '+level.touches+' кас.';return '<path d="M0 '+yy.toFixed(2)+'H'+plotWidth+'" stroke="'+color+'" stroke-width="1.2" stroke-dasharray="5 5" opacity=".8"/><text x="8" y="'+Math.max(12,yy-5).toFixed(2)+'" fill="'+color+'" font-size="12" font-weight="600">'+label+'</text>';}).join('');
const highs=pivots.filter(x=>x.kind==='R').slice(-2),lows=pivots.filter(x=>x.kind==='S').slice(-2);
const structure=highs.length===2&&lows.length===2?(highs[1].price>highs[0].price&&lows[1].price>lows[0].price?'ВОСХОДЯЩАЯ · HH / HL':highs[1].price<highs[0].price&&lows[1].price<lows[0].price?'НИСХОДЯЩАЯ · LH / LL':'СМЕШАННАЯ · БОКОВАЯ'):'НЕДОСТАТОЧНО ПОДТВЕРЖДЁННЫХ ЭКСТРЕМУМОВ';
const pivotLabels=[];
if(highs.length===2){highs.forEach((p,i)=>{const label=i===0?'H':(p.price>highs[0].price?'HH':'LH');pivotLabels.push({p,label,color:'#ffb45e'});});}
if(lows.length===2){lows.forEach((p,i)=>{const label=i===0?'L':(p.price>lows[0].price?'HL':'LL');pivotLabels.push({p,label,color:'#35d6a0'});});}
const pivotMarkup=pivotLabels.map(({p,label,color})=>{const x=pad.left+step*(p.index+.5),yy=y(p.price),ty=p.kind==='R'?Math.max(14,yy-9):Math.min(height-8,yy+17);return '<circle cx="'+x.toFixed(2)+'" cy="'+yy.toFixed(2)+'" r="3.2" fill="'+color+'" stroke="#101820" stroke-width="1.2"/><text x="'+x.toFixed(2)+'" y="'+ty.toFixed(2)+'" text-anchor="middle" fill="'+color+'" font-size="12" font-weight="700">'+label+'</text>';}).join('');
svg.setAttribute('viewBox','0 0 1000 340');svg.innerHTML=grid+(showChartLevels?levelMarkup:'')+candles+(showChartStructure?pivotMarkup:'')+currentLine;
renderVolumeChart(items);
const first=items[0],last=items[items.length-1],periodPct=(last.close/first.open-1)*100,priceEl=document.querySelector('#chart-price');
priceEl.firstChild.textContent='$'+money.format(current)+' ';
const change=document.querySelector('#chart-change');
change.textContent=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'% за 24ч':(periodPct>=0?'+':'')+periodPct.toFixed(2)+'% за период';
change.className=(live?live.change:periodPct)>=0?'up':'down';
document.querySelector('#price-source').textContent=live?'ДАННЫЕ · BINGX':'ПОСЛЕДНЯЯ СВЕЧА';
document.querySelector('#chart-axis').innerHTML='<span>'+fmtTime(first.time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length/3)].time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length*2/3)].time,activeInterval)+'</span><span>'+fmtTime(last.time,activeInterval)+'</span>';
document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · структура: '+structure+' · уровни: '+(chosen.length?chosen.map(x=>(x.kind==='S'?'поддержка ':'сопротивление ')+money.format(x.price)).join(' / '):'не определены')+' · уровни построены по подтверждённым локальным экстремумам; это не сигнал';
}
function renderVolumeChart(items){
const svg=document.querySelector('#volume-chart');if(!svg)return;
const latest=document.querySelector('#volume-latest');
const width=1000,height=86,left=10,right=112,top=5,bottom=5,plotWidth=width-left-right,plotHeight=height-top-bottom;
const values=items.map(c=>Number(c.volume)).filter(v=>Number.isFinite(v)&&v>=0),max=Math.max(0,...values);
if(!values.length||max<=0){svg.innerHTML='<text x="10" y="48" class="volume-empty">ОБЪЁМ НЕДОСТУПЕН</text>';svg.setAttribute('viewBox','0 0 1000 86');if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';latest.removeAttribute('title');}return;}
const step=plotWidth/items.length,barWidth=Math.max(1,Math.min(10,step*.68));
const bars=items.map((c,i)=>{const v=Number(c.volume);if(!Number.isFinite(v)||v<0)return '';const barHeight=Math.max(v>0?1:0,(v/max)*plotHeight),x=left+step*(i+.5)-barWidth/2,y=top+plotHeight-barHeight,up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b';return '<rect x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+barWidth.toFixed(2)+'" height="'+barHeight.toFixed(2)+'" fill="'+color+'" opacity=".78" rx="1"><title>'+new Date(c.time).toLocaleString('ru-RU')+' · Объём: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(v)+'</title></rect>';}).join('');
const last=Number(items[items.length-1].volume),compact=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:2}).format(last);
if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · '+compact;latest.title='Объём последней свечи: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(last);}
svg.setAttribute('viewBox','0 0 1000 86');svg.innerHTML='<path class="volume-baseline" d="M0 '+(top+plotHeight)+'H'+plotWidth+'"/>'+bars;
}

function chartErrorLabel(error){const message=String(error?.message||'');if(message.includes('HTTP 404'))return 'маршрут свечей не найден на прокси';if(message.includes('HTTP 503')||message.includes('upstream_rate_limited'))return 'BingX временно ограничил запросы';if(message.includes('HTTP 502')||message.includes('upstream_'))return 'прокси не получил корректные свечи от BingX';if(message.includes('AbortError'))return 'истекло время ожидания ответа';if(message==='Failed to fetch'||message.includes('NetworkError'))return 'сетевая ошибка или блокировка соединения';return 'ошибка ответа ('+message.slice(0,70)+')';}
async function loadLiveChart(){if(!document.querySelector('#view-chart').classList.contains('active'))return;if(chartRequestRunning){chartReloadPending=true;return;}chartRequestRunning=true;chartReloadPending=false;const requestedSymbol=activeSymbol,requestedInterval=activeInterval,status=document.querySelector('#chart-status');status.textContent='ЗАГРУЗКА';try{const payload=await getJson(apiUrl('/api/v1/klines',{symbol:requestedSymbol,interval:requestedInterval,limit:120}));if(payload.symbol!==requestedSymbol||payload.interval!==requestedInterval||!Array.isArray(payload.items)||payload.items.length<50)throw new Error('invalid_candle_response');const items=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:Number(c.volume)})).filter(c=>Object.values(c).every(Number.isFinite)&&c.open>0&&c.high>=Math.max(c.open,c.close,c.low)&&c.low<=Math.min(c.open,c.close,c.high));if(items.length<50)throw new Error('insufficient_valid_candles');if(requestedSymbol!==activeSymbol||requestedInterval!==activeInterval)return;lastCandles=items;renderCandles(items);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · данные '+new Date(payload.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · последняя свеча может формироваться';}catch(error){recordEndpoint('/api/v1/klines',false,error);if(requestedSymbol===activeSymbol&&requestedInterval===activeInterval){status.textContent='ГРАФИК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#chart-detail').textContent='Свечи не загружены: '+chartErrorLabel(error)+'. Нажмите «Повторить». Демо-график не показывается.';document.querySelector('#candle-chart').innerHTML='';const volumeSvg=document.querySelector('#volume-chart');if(volumeSvg)volumeSvg.innerHTML='';const volumeLatest=document.querySelector('#volume-latest');if(volumeLatest){volumeLatest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';volumeLatest.removeAttribute('title');}document.querySelector('#chart-price').firstChild.textContent='— ';document.querySelector('#chart-change').textContent='—';}}finally{chartRequestRunning=false;if(chartReloadPending||requestedSymbol!==activeSymbol||requestedInterval!==activeInterval){chartReloadPending=false;loadLiveChart();}}}
function selectSymbol(symbol,navigate=true){if(!marketRows.some(row=>row[0]+'-USDT'===symbol))return;activeSymbol=symbol;document.querySelector('#symbol-select').value=symbol;document.querySelector('#chart-title').textContent=symbol.replace('-',' / ');renderMarkets();syncAssetSwitcher();if(navigate)activateTab('chart');if(navigate||document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();if(navigate||document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();loadLiveMarket();}
document.querySelector('#symbol-select').innerHTML=marketRows.map(([symbol,name])=>'<option value="'+symbol+'-USDT">'+symbol+' / USDT · '+name+'</option>').join('');
document.querySelector('#symbol-select').value=activeSymbol;
document.querySelector('#chart-title').textContent=activeSymbol.replace('-',' / ');
document.querySelector('#symbol-select').addEventListener('change',event=>selectSymbol(event.target.value));
const chartRetryButton=document.querySelector('#chart-retry');if(chartRetryButton)chartRetryButton.addEventListener('click',()=>loadLiveChart());
for(const [id,key] of [['toggle-levels','levels'],['toggle-structure','structure']]){const button=document.querySelector('#'+id);if(!button)continue;button.addEventListener('click',()=>{if(key==='levels')showChartLevels=!showChartLevels;else showChartStructure=!showChartStructure;const enabled=key==='levels'?showChartLevels:showChartStructure;button.classList.toggle('active',enabled);button.setAttribute('aria-pressed',String(enabled));if(lastCandles.length)renderCandles(lastCandles);});}
document.querySelector('#timeframes').innerHTML=intervals.map(([value,label])=>'<button data-interval="'+value+'" class="'+(value===activeInterval?'active':'')+'">'+label+'</button>').join('');
document.querySelector('#timeframes').addEventListener('click',event=>{const button=event.target.closest('button[data-interval]');if(!button)return;activeInterval=button.dataset.interval;document.querySelectorAll('#timeframes button').forEach(b=>b.classList.toggle('active',b===button));loadLiveChart();});
const chartPanel=document.querySelector('#chart-panel');document.querySelector('#fullscreen-chart').addEventListener('click',async()=>{if(!document.fullscreenElement){try{await chartPanel.requestFullscreen();}catch(_){chartPanel.classList.add('fullscreen-fallback');}}else await document.exitFullscreen();});document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen-chart').textContent=document.fullscreenElement?'Свернуть':'На весь экран');document.querySelector('#fullscreen-close').addEventListener('click',()=>chartPanel.classList.remove('fullscreen-fallback'));
let signalState='active',signalBusy=false;
const knownSignalIds=new Set(),unreadSignalIds=new Set();
let signalBaselineReady=false;
function renderSignalUnread(){
 const badge=document.querySelector('#signals-unread');if(!badge)return;
 badge.textContent=String(unreadSignalIds.size);badge.hidden=unreadSignalIds.size===0;
}
function announceNewSignals(items){
 if(signalState!=='active'||!Array.isArray(items))return;
 const ids=items.map(x=>Number(x.id)).filter(x=>Number.isSafeInteger(x)&&x>0);
 if(!signalBaselineReady){ids.forEach(id=>knownSignalIds.add(id));signalBaselineReady=true;return;}
 const fresh=items.filter(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0&&!knownSignalIds.has(Number(x.id)));
 ids.forEach(id=>knownSignalIds.add(id));
 if(!fresh.length)return;
 fresh.forEach(x=>unreadSignalIds.add(Number(x.id)));renderSignalUnread();
 const first=fresh[0],toast=document.querySelector('#signal-toast');
 if(toast){toast.textContent='Новый сигнал: '+signalText(first.symbol,'монета')+' · '+signalSideLabel(first.side)+' · '+fresh.length+' новых';toast.hidden=false;}
}
function signalText(value,fallback='—'){return value===null||value===undefined||value===''?fallback:String(value);}
function normalizeSignalSide(value){const side=String(value??'').trim().toUpperCase().replace(/[\s-]+/g,'_');if(['LONG','BUY','PURCHASE','ПОКУПКА'].includes(side))return 'LONG';if(['SHORT','SELL','SALE','ПРОДАЖА'].includes(side))return 'SHORT';return null;}
function signalSideLabel(value){const side=normalizeSignalSide(value);return side==='LONG'?'LONG · ПОКУПКА':side==='SHORT'?'SHORT · ПРОДАЖА':'НАПРАВЛЕНИЕ НЕ УКАЗАНО';}
function signalNumber(value){if(value===null||value===undefined||value==='')return '—';const n=Number(value);return Number.isFinite(n)?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(n):'—';}
function renderBotSignals(items,append=false){
 const host=document.querySelector('#signals-list');if(!host)return;if(!append)host.replaceChildren();
 if(!items.length){if(append)return;const empty=document.createElement('article');empty.className='terminal-card';const title=document.createElement('b');title.textContent=signalState==='active'?'Активных сигналов нет':'История пока пуста';const note=document.createElement('p');note.textContent='API не вернул сигналов для выбранного раздела.';empty.append(title,note);host.append(empty);return;}
 for(const item of items){
  const card=document.createElement('article');card.className='terminal-card';
  const head=document.createElement('div');head.className='section-heading';
  const name=document.createElement('b');name.textContent=signalText(item.symbol,'Инструмент');
  const normalizedSide=normalizeSignalSide(item.side);const side=document.createElement('span');side.className='status-tag '+(normalizedSide==='LONG'?'signal-side-long':normalizedSide==='SHORT'?'signal-side-short':'neutral');side.textContent=signalSideLabel(item.side);
  head.append(name,side);card.append(head);
  const entryMode=String(item.entry_mode||'').trim().toLowerCase();
  const entryModeLabel=entryMode==='level'?'ПО УРОВНЮ':entryMode==='market'?'РЫНОЧНЫЙ':'НЕ УКАЗАН';
  const meta=document.createElement('p');const stateLabels={ACTIVE:'АКТИВЕН',WAITING_LEVEL:'ОЖИДАЕТ УРОВНЯ',NEW:'НОВЫЙ',CLOSED:'ЗАКРЫТ',CANCELLED:'ОТМЕНЁН',EXPIRED:'ИСТЁК'};meta.textContent='Стратегия: '+signalText(item.strategy_version)+' · Статус: '+signalText(stateLabels[String(item.status||'').toUpperCase()],signalText(item.status))+' · Режим входа: '+entryModeLabel+' · Доставлен: '+signalText(item.delivered_at||item.created_at);card.append(meta);
  if(entryMode==='level'){const confirmation=document.createElement('p');confirmation.className='data-note';confirmation.textContent='Подтверждение входа: '+signalText(item.confirmation_rule,'дождитесь подтверждения по правилам сигнала');card.append(confirmation);}
  const levels=document.createElement('div');levels.className='signal-levels';
  const rawLevel=value=>{if(value===null||value===undefined||value==='')return null;const raw=String(value).trim();return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?raw:null;};
  const copyButton=(value,label)=>{const button=document.createElement('button');button.type='button';button.className='copy-value';button.textContent='Копировать';button.disabled=!value;button.setAttribute('aria-label','Скопировать '+label);button.addEventListener('click',async()=>{if(!value)return;try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(value);else{const input=document.createElement('textarea');input.value=value;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const ok=document.execCommand('copy');input.remove();if(!ok)throw new Error('copy_failed');}button.textContent='Скопировано';setTimeout(()=>{button.textContent='Копировать';},1400);}catch(_){button.textContent='Не удалось';setTimeout(()=>{button.textContent='Копировать';},1800);}});return button;};
  const levelRows=[['Вход',item.entry],['Stop Loss',item.sl],['Take Profit',item.tp]];
  for(const [label,source] of levelRows){const raw=rawLevel(source),row=document.createElement('div');row.className='signal-level-row';const caption=document.createElement('span');caption.textContent=label;const value=document.createElement('strong');value.textContent=raw??'—';value.className='signal-level-number';row.append(caption,value,copyButton(raw,label));levels.append(row);}
  const rr=document.createElement('p');rr.className='signal-rr';rr.textContent='Risk / Reward: '+signalNumber(item.net_rr??item.rr);levels.append(rr);
  const allValues=[signalText(item.symbol,'Инструмент'),normalizedSide||'НАПРАВЛЕНИЕ НЕ УКАЗАНО','ID: '+signalText(item.id),...levelRows.map(([label,value])=>{const raw=rawLevel(value);return raw?label+': '+raw:null;}).filter(Boolean)];
  if(item.strategy_version)allValues.push('Стратегия: '+String(item.strategy_version));
  if(item.entry_mode)allValues.push('Режим входа: '+String(item.entry_mode));
  if(item.confirmation_rule)allValues.push('Подтверждение входа: '+String(item.confirmation_rule));
  if(item.status)allValues.push('Статус: '+String(item.status));
  if(item.delivered_at||item.created_at)allValues.push('Время: '+String(item.delivered_at||item.created_at));
  if(item.net_rr??item.rr)allValues.push('RR: '+String(item.net_rr??item.rr));
  const copyAll=copyButton(allValues.join('\n'),'весь сигнал');copyAll.textContent='Скопировать весь сигнал';copyAll.classList.add('copy-all');levels.append(copyAll);card.append(levels);
  if(Array.isArray(item.reasons)&&item.reasons.length){const reasons=document.createElement('p');reasons.textContent='Причины: '+item.reasons.slice(0,5).map(String).join(' · ');card.append(reasons);}
  const outcome=document.createElement('p');outcome.className='data-note';outcome.textContent='Результат: не отслеживается';card.append(outcome);
  host.append(card);
 }
}
let signalNextBeforeId=null,signalHasMore=false;
const signalMoreButton=document.querySelector('#signals-load-more');
async function loadBotSignals(reset=true){
 if(signalBusy)return;signalBusy=true;
 if(reset){signalNextBeforeId=null;signalHasMore=false;if(signalMoreButton)signalMoreButton.hidden=true;}
 const status=document.querySelector('#signals-status'),host=document.querySelector('#signals-list');
 try{
  const initData=window.Telegram?.WebApp?.initData||'';
  if(!initData){const error=new Error('Откройте Mini App через Telegram-бота. В обычном браузере персональные сигналы недоступны.');recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error.message;return;}
  if(!API_BASE)throw new Error('proxy_not_configured');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  let response;
  try{const query={limit:20};if(!reset&&signalNextBeforeId)query.before_id=signalNextBeforeId;response=await fetch(apiUrl('/api/v1/me/signals/'+signalState,query).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(response.status===401)throw new Error('Telegram-подпись устарела или не прошла проверку. Закройте Mini App и откройте его снова из бота.');
  if(response.status===403)throw new Error('Нет доступа: Telegram-пользователь не активен или не зарегистрирован в боте.');
  if(!response.ok)throw new Error('Сервер сигналов временно недоступен (HTTP '+response.status+').');
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('Сервер вернул неполный список сигналов.');
  recordEndpoint('/api/v1/me/signals/'+signalState,true,null);
  announceNewSignals(payload.items);renderBotSignals(payload.items,!reset);signalNextBeforeId=Number.isSafeInteger(Number(payload.next_before_id))?Number(payload.next_before_id):null;signalHasMore=payload.has_more===true&&signalNextBeforeId!==null;if(signalMoreButton)signalMoreButton.hidden=!signalHasMore;const shown=host?.querySelectorAll('.terminal-card').length||payload.items.length;status.textContent=(signalState==='active'?'Активные сигналы':'История сигналов')+' · показано '+shown+' · личный защищённый доступ';
 }catch(error){recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error?.name==='AbortError'?'Превышено время ожидания API сигналов.':String(error?.message||'Ошибка подключения');if(host&&!host.children.length){const empty=document.createElement('article');empty.className='terminal-card';const b=document.createElement('b');b.textContent='Сигналы не загружены';const p=document.createElement('p');p.textContent=status.textContent;empty.append(b,p);host.append(empty);}}
 finally{signalBusy=false;}
}
const signalRefresh=document.querySelector('#signals-refresh');if(signalRefresh)signalRefresh.addEventListener('click',()=>loadBotSignals(true));
if(signalMoreButton)signalMoreButton.addEventListener('click',()=>{if(signalHasMore)loadBotSignals(false);});
const signalToast=document.querySelector('#signal-toast');if(signalToast)signalToast.addEventListener('click',()=>{unreadSignalIds.clear();renderSignalUnread();signalToast.hidden=true;activateTab('journal');});
let signalNotificationBusy=false;
async function pollSignalNotifications(){
 if(document.visibilityState!=='visible'||signalNotificationBusy)return;
 const initData=window.Telegram?.WebApp?.initData||'';if(!initData||!API_BASE)return;
 signalNotificationBusy=true;
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);let response;
  try{response=await fetch(apiUrl('/api/v1/me/signals/active',{limit:20}).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(!response.ok)throw new Error(response.status===401?'Telegram-подпись устарела':'HTTP '+response.status);
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('invalid_signal_payload');
  recordEndpoint('/api/v1/me/signals/active',true,null);
  const previousState=signalState;signalState='active';try{announceNewSignals(payload.items);}finally{signalState=previousState;}
 }catch(error){recordEndpoint('/api/v1/me/signals/active',false,error);}
 finally{signalNotificationBusy=false;}
}
setInterval(()=>{if(document.visibilityState!=='visible')return;if(document.querySelector('#view-journal')?.classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();},15000);
for(const [id,state] of [['signals-active','active'],['signals-history','history']]){const button=document.querySelector('#'+id);if(button)button.addEventListener('click',()=>{signalState=state;document.querySelector('#signals-active')?.setAttribute('aria-pressed',String(state==='active'));document.querySelector('#signals-history')?.setAttribute('aria-pressed',String(state==='history'));loadBotSignals(true);});}
function activateTab(name){const allowed=['overview','chart','flow','strategy','journal','learning','demo','control','settings','more'];if(!allowed.includes(name))return;document.querySelectorAll('.tab-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));const primary=['overview','journal','chart','flow','more'].includes(name)?name:'more';document.querySelectorAll('.bottom-nav button').forEach(button=>button.classList.toggle('active',button.dataset.tab===primary));if(name==='chart')loadLiveChart();if(name==='flow')loadOrderBook();if(name==='strategy')initSessionStudy();if(name==='journal')loadBotSignals();if(name==='learning')loadLearningData();if(name==='control')loadExecutionReadiness();window.scrollTo({top:0,behavior:'auto'});}
document.querySelectorAll('.bottom-nav [data-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));
const requestedTab=new URLSearchParams(location.search).get('tab');if(['overview','journal','chart','flow','more'].includes(requestedTab))activateTab(requestedTab);
function syncAssetSwitcher(){document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.classList.toggle('active',button.dataset.market===activeSymbol.split('-')[0]));}
document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.addEventListener('click',()=>{const market=button.dataset.market;if(market==='GOLD'){window.location.href='gold/';return;}if(market==='ALL'){activateTab('overview');document.querySelector('#markets')?.scrollIntoView({behavior:'smooth',block:'start'});return;}selectSymbol(market+'-USDT',false);}));


renderMarkets();syncAssetSwitcher();updateDataQuality();loadLiveMarket();loadLiveChart();loadOrderBook();setInterval(loadLiveMarket,15000);setInterval(loadLiveChart,60000);setInterval(loadOrderBook,3000);setInterval(()=>{if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();},3000);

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
async function loadOrderBook(){if(!document.querySelector('#view-flow').classList.contains('active'))return;if(depthRequestRunning){depthReloadPending=true;return;}depthRequestRunning=true;depthReloadPending=false;const requestedSymbol=activeSymbol,status=document.querySelector('#depth-status');try{const data=await getJson(apiUrl('/api/v1/depth',{symbol:requestedSymbol,limit:20}));if(data.symbol!==requestedSymbol||!Array.isArray(data.bids)||!Array.isArray(data.asks))throw new Error('invalid_depth');if(requestedSymbol!==activeSymbol)return;renderDepth(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');}catch(error){recordEndpoint('/api/v1/depth',false,error);if(requestedSymbol===activeSymbol){status.textContent='СТАКАН НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#depth-bias').textContent='Нет достоверных данных';document.querySelector('#depth-history').textContent='Показатели не рассчитываются без актуального стакана.';document.querySelector('#depth-bids').innerHTML='';document.querySelector('#depth-asks').innerHTML='';}}finally{depthRequestRunning=false;if(depthReloadPending||requestedSymbol!==activeSymbol){depthReloadPending=false;loadOrderBook();}}}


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
function refreshAfterResume(){
 if(document.visibilityState==='hidden')return;
 const now=Date.now();if(now-lastResumeRefreshAt<5000)return;lastResumeRefreshAt=now;
 loadLiveMarket();
 if(document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();
 if(document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();
 if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();
 if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();
 if(document.querySelector('#view-journal').classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();
 updateDataQuality();
}
document.addEventListener('visibilitychange',refreshAfterResume);
window.addEventListener('pageshow',refreshAfterResume);
+money.format(ticker.price);
 change.textContent=(ticker.change>=0?'+':'')+ticker.change.toFixed(2)+'% за 24 ч.';
 change.className=ticker.change>=0?'up':'down';
 state.textContent='КОТИРОВКА АКТУАЛЬНА';state.className='market-state good';
 updated.textContent='Время снимка: '+lastLiveAt.toLocaleTimeString('ru-RU');
}
function unpackTicker(payload){const body=Array.isArray(payload?.items)?payload.items:(payload&&payload.data!==undefined?payload.data:payload);const rows=Array.isArray(body)?body:(body&&typeof body==='object'?[body]:[]),result=new Map();for(const row of rows){if(!row||typeof row.symbol!=='string')continue;const price=Number(row.last_price??row.lastPrice),change=Number(row.change_24h_pct??row.priceChangePercent);if(Number.isFinite(price)&&price>0&&Number.isFinite(change))result.set(row.symbol,{price,change});}return result;}
async function loadLiveMarket(){if(tickerRequestRunning)return;tickerRequestRunning=true;const status=document.querySelector('#data-status');try{if(!API_BASE)throw new Error('proxy_not_configured');const payload=await getJson(apiUrl('/api/v1/ticker',{symbols:marketRows.map(x=>x[0]+'-USDT').join(',')})),parsed=unpackTicker(payload);if(parsed.size!==marketRows.length||marketRows.some(row=>!parsed.has(row[0]+'-USDT')))throw new Error('incomplete_ticker');liveRows=parsed;lastLiveAt=payload.observed_at&&Number.isFinite(Date.parse(payload.observed_at))?new Date(payload.observed_at):new Date();quoteWasFresh=true;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);document.querySelector('#overview-feed-state').textContent='ДАННЫЕ · BINGX';status.textContent='● ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#market-updated').textContent='Котировки BingX · '+lastLiveAt.toLocaleTimeString('ru-RU')+' · обновление 15 сек.';}catch(error){recordEndpoint('/api/v1/ticker',false,error);document.querySelector('#overview-feed-state').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ДАННЫХ';status.textContent=lastLiveAt?'● STALE · НЕТ ОБНОВЛЕНИЯ':'● LIVE НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#price-source').textContent=lastLiveAt?'УСТАРЕЛИ · ПОСЛЕДНЯЯ ЦЕНА':'НЕТ ЦЕНЫ';document.querySelector('#price-source').classList.add('stale-text');document.querySelector('#market-updated').textContent='Не удалось обновить котировки. Демо-значения не используются.';}finally{tickerRequestRunning=false;}}

function updateDataQuality(){
 const now=Date.now(),worker=document.querySelector('#quality-worker'),quote=document.querySelector('#quality-quote'),depth=document.querySelector('#quality-depth');if(!worker)return;
 const apiAge=lastApiOkAt?Math.max(0,now-lastApiOkAt)/1000:null,failedRecently=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);
 worker.textContent=!lastApiOkAt?'ПРОКСИ: ПРОВЕРКА':failedRecently&&apiAge>60?'ПРОКСИ: НЕТ СВЯЗИ':failedRecently?'ПРОКСИ: СБОЙ':'ПРОКСИ: РАБОТАЕТ';worker.className=failedRecently?'quality-bad':apiAge>60?'quality-warn':'quality-good';
 const quoteAge=lastLiveAt?Math.max(0,now-lastLiveAt.getTime())/1000:null;if(quoteAge!==null&&quoteAge>30&&quoteWasFresh){quoteWasFresh=false;renderMarkets();renderTicker();if(lastCandles.length)renderCandles(lastCandles);}quote.textContent=quoteAge===null?'КОТИРОВКИ: НЕТ ДАННЫХ':quoteAge>30?'КОТИРОВКИ: УСТАРЕЛИ':('КОТИРОВКИ: '+Math.floor(quoteAge)+' С');quote.className=quoteAge===null||quoteAge>30?'quality-warn':'quality-good';
 const depthPanelActive=document.querySelector('#view-flow')?.classList.contains('active')===true;const depthAge=lastDepthAt===null?null:Math.max(0,now-lastDepthAt)/1000;if(!depthPanelActive){depth.textContent='СТАКАН: ПАУЗА · ВКЛАДКА ЗАКРЫТА';depth.className='quality-idle';}else{depth.textContent=depthAge===null?'СТАКАН: ЗАГРУЗКА':depthAge>10?'СТАКАН: УСТАРЕЛ':('СТАКАН: '+depthAge.toFixed(1)+' С');depth.className=depthAge===null||depthAge>10?'quality-warn':'quality-good';}
}
function endpointErrorLabel(error){const m=String(error?.message||error||'');if(error?.name==='AbortError'||m.includes('timeout'))return 'ТАЙМ-АУТ';if(/^HTTP \d+/.test(m))return m.slice(0,12).toUpperCase();if(m==='Failed to fetch'||m.includes('NetworkError'))return 'СЕТЬ / CORS';if(m.includes('invalid')||m.includes('incomplete')||m.includes('insufficient'))return 'НЕВЕРНЫЙ ОТВЕТ';return 'ОШИБКА ОТВЕТА';}
const endpointHealth=new Map();
function recordEndpoint(url,ok,error){let path;try{path=typeof url==='string'?url:new URL(url.toString()).pathname;}catch(_){return;}endpointHealth.set(path,{ok,at:Date.now(),error:ok?'':endpointErrorLabel(error)});renderEndpointDiagnostics();}
function renderEndpointDiagnostics(){
 const root=document.querySelector('#diagnostics-panel');if(!root)return;
 const now=Date.now();
 const show=(id,path,maxAge)=>{const el=document.querySelector('#'+id);if(!el)return;const item=endpointHealth.get(path);if(!item){el.textContent='ОЖИДАНИЕ';el.className='diag-state pending';return;}const age=Math.max(0,now-item.at)/1000;if(!item.ok){el.textContent='СБОЙ · '+item.error;el.className='diag-state bad';return;}if(age>maxAge){el.textContent='УСТАРЕЛО · '+Math.floor(age)+' С';el.className='diag-state warn';return;}el.textContent='РАБОТАЕТ · '+Math.floor(age)+' С НАЗАД';el.className='diag-state good';};
 const proxy=document.querySelector('#diag-proxy');if(proxy){const failed=lastApiErrorAt&&(!lastApiOkAt||lastApiErrorAt>lastApiOkAt);proxy.textContent=!lastApiOkAt?'ОЖИДАНИЕ':failed?'ПОСЛЕДНИЙ ЗАПРОС НЕ УДАЛСЯ':'РАБОТАЕТ';proxy.className='diag-state '+(!lastApiOkAt?'pending':failed?'bad':'good');}
 show('diag-ticker','/api/v1/ticker',35);show('diag-klines','/api/v1/klines',150);if(document.querySelector('#view-flow')?.classList.contains('active'))show('diag-depth','/api/v1/depth',20);else{const depthDiag=document.querySelector('#diag-depth');if(depthDiag){depthDiag.textContent='ПАУЗА · ВКЛАДКА ЗАКРЫТА';depthDiag.className='diag-state pending';}}
 const signals=document.querySelector('#diag-signals');if(signals){
  const active=endpointHealth.get('/api/v1/me/signals/active'),history=endpointHealth.get('/api/v1/me/signals/history');
  const latest=[active,history].filter(Boolean).sort((a,b)=>b.at-a.at)[0];
  if(!latest){signals.textContent='ОТКРОЙТЕ ВКЛАДКУ «СИГНАЛЫ»';signals.className='diag-state pending';}
  else if(!latest.ok){signals.textContent='СБОЙ · '+latest.error;signals.className='diag-state bad';}
  else if(now-latest.at>90000){signals.textContent='УСТАРЕЛО · '+Math.floor((now-latest.at)/1000)+' С';signals.className='diag-state warn';}
  else{signals.textContent='ЗАЩИЩЁННЫЙ API · РАБОТАЕТ';signals.className='diag-state good';}
 }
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
const candles=items.map((c,i)=>{const x=pad.left+step*(i+.5),up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b',top=Math.min(y(c.open),y(c.close)),bodyHeight=Math.max(1,Math.abs(y(c.open)-y(c.close))),details=fmtTime(c.time,activeInterval)+' · Откр. '+money.format(c.open)+' · Макс. '+money.format(c.high)+' · Мин. '+money.format(c.low)+' · Закр. '+money.format(c.close)+' · Объём '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(c.volume);return '<line x1="'+x.toFixed(2)+'" y1="'+y(c.high).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(c.low).toFixed(2)+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-bodyWidth/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+bodyHeight.toFixed(2)+'" fill="'+color+'" rx="1"><title>'+details+'</title></rect>';}).join('');
const tagY=Math.max(3,Math.min(height-27,y(current)-12));
const currentLine='<path class="current-price-line" d="M0 '+y(current).toFixed(2)+'H'+plotWidth+'"/><rect class="current-price-tag" x="'+(plotWidth+3)+'" y="'+tagY.toFixed(2)+'" width="104" height="24" rx="5"/><text class="current-price-text" x="'+(plotWidth+55)+'" y="'+(tagY+16).toFixed(2)+'">'+money.format(current)+'</text>';
// Confirmed pivots use three candles on each side; the last three candles cannot repaint a pivot.
const pivots=[];
for(let i=3;i<items.length-3;i++){
 const c=items[i],left=items.slice(i-3,i),right=items.slice(i+1,i+4);
 if(left.every(x=>c.high>x.high)&&right.every(x=>c.high>x.high))pivots.push({kind:'R',price:c.high,index:i});
 if(left.every(x=>c.low<x.low)&&right.every(x=>c.low<x.low))pivots.push({kind:'S',price:c.low,index:i});
}
const mergeLevels=(kind)=>{const groups=[];for(const p of pivots.filter(x=>x.kind===kind).sort((a,b)=>a.price-b.price)){let g=groups.find(x=>Math.abs(x.price-p.price)/p.price<=0.0015);if(!g)groups.push(g={price:p.price,touches:0,lastIndex:-1});g.price=(g.price*g.touches+p.price)/(g.touches+1);g.touches++;g.lastIndex=Math.max(g.lastIndex,p.index);}return groups.map(g=>({...g,kind}));};
const levels=mergeLevels('S').concat(mergeLevels('R'));
const chosen=levels.filter(x=>x.kind==='S'?x.price<current:x.price>current).sort((a,b)=>Math.abs(a.price-current)-Math.abs(b.price-current)).slice(0,2);
const levelMarkup=chosen.map(level=>{const yy=y(level.price),color=level.kind==='S'?'#35d6a0':'#ffb45e',label=(level.kind==='S'?'ПОДДЕРЖКА':'СОПРОТИВЛЕНИЕ')+' · '+money.format(level.price)+' · '+level.touches+' кас.';return '<path d="M0 '+yy.toFixed(2)+'H'+plotWidth+'" stroke="'+color+'" stroke-width="1.2" stroke-dasharray="5 5" opacity=".8"/><text x="8" y="'+Math.max(12,yy-5).toFixed(2)+'" fill="'+color+'" font-size="12" font-weight="600">'+label+'</text>';}).join('');
const highs=pivots.filter(x=>x.kind==='R').slice(-2),lows=pivots.filter(x=>x.kind==='S').slice(-2);
const structure=highs.length===2&&lows.length===2?(highs[1].price>highs[0].price&&lows[1].price>lows[0].price?'ВОСХОДЯЩАЯ · HH / HL':highs[1].price<highs[0].price&&lows[1].price<lows[0].price?'НИСХОДЯЩАЯ · LH / LL':'СМЕШАННАЯ · БОКОВАЯ'):'НЕДОСТАТОЧНО ПОДТВЕРЖДЁННЫХ ЭКСТРЕМУМОВ';
const pivotLabels=[];
if(highs.length===2){highs.forEach((p,i)=>{const label=i===0?'H':(p.price>highs[0].price?'HH':'LH');pivotLabels.push({p,label,color:'#ffb45e'});});}
if(lows.length===2){lows.forEach((p,i)=>{const label=i===0?'L':(p.price>lows[0].price?'HL':'LL');pivotLabels.push({p,label,color:'#35d6a0'});});}
const pivotMarkup=pivotLabels.map(({p,label,color})=>{const x=pad.left+step*(p.index+.5),yy=y(p.price),ty=p.kind==='R'?Math.max(14,yy-9):Math.min(height-8,yy+17);return '<circle cx="'+x.toFixed(2)+'" cy="'+yy.toFixed(2)+'" r="3.2" fill="'+color+'" stroke="#101820" stroke-width="1.2"/><text x="'+x.toFixed(2)+'" y="'+ty.toFixed(2)+'" text-anchor="middle" fill="'+color+'" font-size="12" font-weight="700">'+label+'</text>';}).join('');
svg.setAttribute('viewBox','0 0 1000 340');svg.innerHTML=grid+(showChartLevels?levelMarkup:'')+candles+(showChartStructure?pivotMarkup:'')+currentLine;
renderVolumeChart(items);
const first=items[0],last=items[items.length-1],periodPct=(last.close/first.open-1)*100,priceEl=document.querySelector('#chart-price');
priceEl.firstChild.textContent='$'+money.format(current)+' ';
const change=document.querySelector('#chart-change');
change.textContent=live?(live.change>=0?'+':'')+live.change.toFixed(2)+'% за 24ч':(periodPct>=0?'+':'')+periodPct.toFixed(2)+'% за период';
change.className=(live?live.change:periodPct)>=0?'up':'down';
document.querySelector('#price-source').textContent=live?'ДАННЫЕ · BINGX':'ПОСЛЕДНЯЯ СВЕЧА';
document.querySelector('#chart-axis').innerHTML='<span>'+fmtTime(first.time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length/3)].time,activeInterval)+'</span><span>'+fmtTime(items[Math.floor(items.length*2/3)].time,activeInterval)+'</span><span>'+fmtTime(last.time,activeInterval)+'</span>';
document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · структура: '+structure+' · уровни: '+(chosen.length?chosen.map(x=>(x.kind==='S'?'поддержка ':'сопротивление ')+money.format(x.price)).join(' / '):'не определены')+' · уровни построены по подтверждённым локальным экстремумам; это не сигнал';
}
function renderVolumeChart(items){
const svg=document.querySelector('#volume-chart');if(!svg)return;
const latest=document.querySelector('#volume-latest');
const width=1000,height=86,left=10,right=112,top=5,bottom=5,plotWidth=width-left-right,plotHeight=height-top-bottom;
const values=items.map(c=>Number(c.volume)).filter(v=>Number.isFinite(v)&&v>=0),max=Math.max(0,...values);
if(!values.length||max<=0){svg.innerHTML='<text x="10" y="48" class="volume-empty">ОБЪЁМ НЕДОСТУПЕН</text>';svg.setAttribute('viewBox','0 0 1000 86');if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';latest.removeAttribute('title');}return;}
const step=plotWidth/items.length,barWidth=Math.max(1,Math.min(10,step*.68));
const bars=items.map((c,i)=>{const v=Number(c.volume);if(!Number.isFinite(v)||v<0)return '';const barHeight=Math.max(v>0?1:0,(v/max)*plotHeight),x=left+step*(i+.5)-barWidth/2,y=top+plotHeight-barHeight,up=c.close>=c.open,color=up?'#35d6a0':'#ff6b7b';return '<rect x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+barWidth.toFixed(2)+'" height="'+barHeight.toFixed(2)+'" fill="'+color+'" opacity=".78" rx="1"><title>'+new Date(c.time).toLocaleString('ru-RU')+' · Объём: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(v)+'</title></rect>';}).join('');
const last=Number(items[items.length-1].volume),compact=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:2}).format(last);
if(latest){latest.textContent='ПОСЛЕДНЯЯ СВЕЧА · '+compact;latest.title='Объём последней свечи: '+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(last);}
svg.setAttribute('viewBox','0 0 1000 86');svg.innerHTML='<path class="volume-baseline" d="M0 '+(top+plotHeight)+'H'+plotWidth+'"/>'+bars;
}

function chartErrorLabel(error){const message=String(error?.message||'');if(message.includes('HTTP 404'))return 'маршрут свечей не найден на прокси';if(message.includes('HTTP 503')||message.includes('upstream_rate_limited'))return 'BingX временно ограничил запросы';if(message.includes('HTTP 502')||message.includes('upstream_'))return 'прокси не получил корректные свечи от BingX';if(message.includes('AbortError'))return 'истекло время ожидания ответа';if(message==='Failed to fetch'||message.includes('NetworkError'))return 'сетевая ошибка или блокировка соединения';return 'ошибка ответа ('+message.slice(0,70)+')';}
async function loadLiveChart(){if(!document.querySelector('#view-chart').classList.contains('active'))return;if(chartRequestRunning){chartReloadPending=true;return;}chartRequestRunning=true;chartReloadPending=false;const requestedSymbol=activeSymbol,requestedInterval=activeInterval,status=document.querySelector('#chart-status');status.textContent='ЗАГРУЗКА';try{const payload=await getJson(apiUrl('/api/v1/klines',{symbol:requestedSymbol,interval:requestedInterval,limit:120}));if(payload.symbol!==requestedSymbol||payload.interval!==requestedInterval||!Array.isArray(payload.items)||payload.items.length<50)throw new Error('invalid_candle_response');const items=payload.items.map(c=>({time:Number(c.time),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close),volume:Number(c.volume)})).filter(c=>Object.values(c).every(Number.isFinite)&&c.open>0&&c.high>=Math.max(c.open,c.close,c.low)&&c.low<=Math.min(c.open,c.close,c.high));if(items.length<50)throw new Error('insufficient_valid_candles');if(requestedSymbol!==activeSymbol||requestedInterval!==activeInterval)return;lastCandles=items;renderCandles(items);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');document.querySelector('#chart-detail').textContent='BingX OHLCV · '+items.length+' свечей · данные '+new Date(payload.observed_at||Date.now()).toLocaleTimeString('ru-RU')+' · последняя свеча может формироваться';}catch(error){recordEndpoint('/api/v1/klines',false,error);if(requestedSymbol===activeSymbol&&requestedInterval===activeInterval){status.textContent='ГРАФИК НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#chart-detail').textContent='Свечи не загружены: '+chartErrorLabel(error)+'. Нажмите «Повторить». Демо-график не показывается.';document.querySelector('#candle-chart').innerHTML='';const volumeSvg=document.querySelector('#volume-chart');if(volumeSvg)volumeSvg.innerHTML='';const volumeLatest=document.querySelector('#volume-latest');if(volumeLatest){volumeLatest.textContent='ПОСЛЕДНЯЯ СВЕЧА · НЕТ ДАННЫХ';volumeLatest.removeAttribute('title');}document.querySelector('#chart-price').firstChild.textContent='— ';document.querySelector('#chart-change').textContent='—';}}finally{chartRequestRunning=false;if(chartReloadPending||requestedSymbol!==activeSymbol||requestedInterval!==activeInterval){chartReloadPending=false;loadLiveChart();}}}
function selectSymbol(symbol,navigate=true){if(!marketRows.some(row=>row[0]+'-USDT'===symbol))return;activeSymbol=symbol;document.querySelector('#symbol-select').value=symbol;document.querySelector('#chart-title').textContent=symbol.replace('-',' / ');renderMarkets();syncAssetSwitcher();if(navigate)activateTab('chart');if(navigate||document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();if(navigate||document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();loadLiveMarket();}
document.querySelector('#symbol-select').innerHTML=marketRows.map(([symbol,name])=>'<option value="'+symbol+'-USDT">'+symbol+' / USDT · '+name+'</option>').join('');
document.querySelector('#symbol-select').value=activeSymbol;
document.querySelector('#chart-title').textContent=activeSymbol.replace('-',' / ');
document.querySelector('#symbol-select').addEventListener('change',event=>selectSymbol(event.target.value));
const chartRetryButton=document.querySelector('#chart-retry');if(chartRetryButton)chartRetryButton.addEventListener('click',()=>loadLiveChart());
for(const [id,key] of [['toggle-levels','levels'],['toggle-structure','structure']]){const button=document.querySelector('#'+id);if(!button)continue;button.addEventListener('click',()=>{if(key==='levels')showChartLevels=!showChartLevels;else showChartStructure=!showChartStructure;const enabled=key==='levels'?showChartLevels:showChartStructure;button.classList.toggle('active',enabled);button.setAttribute('aria-pressed',String(enabled));if(lastCandles.length)renderCandles(lastCandles);});}
document.querySelector('#timeframes').innerHTML=intervals.map(([value,label])=>'<button data-interval="'+value+'" class="'+(value===activeInterval?'active':'')+'">'+label+'</button>').join('');
document.querySelector('#timeframes').addEventListener('click',event=>{const button=event.target.closest('button[data-interval]');if(!button)return;activeInterval=button.dataset.interval;document.querySelectorAll('#timeframes button').forEach(b=>b.classList.toggle('active',b===button));loadLiveChart();});
const chartPanel=document.querySelector('#chart-panel');document.querySelector('#fullscreen-chart').addEventListener('click',async()=>{if(!document.fullscreenElement){try{await chartPanel.requestFullscreen();}catch(_){chartPanel.classList.add('fullscreen-fallback');}}else await document.exitFullscreen();});document.addEventListener('fullscreenchange',()=>document.querySelector('#fullscreen-chart').textContent=document.fullscreenElement?'Свернуть':'На весь экран');document.querySelector('#fullscreen-close').addEventListener('click',()=>chartPanel.classList.remove('fullscreen-fallback'));
let signalState='active',signalBusy=false;
const knownSignalIds=new Set(),unreadSignalIds=new Set();
let signalBaselineReady=false;
function renderSignalUnread(){
 const badge=document.querySelector('#signals-unread');if(!badge)return;
 badge.textContent=String(unreadSignalIds.size);badge.hidden=unreadSignalIds.size===0;
}
function announceNewSignals(items){
 if(signalState!=='active'||!Array.isArray(items))return;
 const ids=items.map(x=>Number(x.id)).filter(x=>Number.isSafeInteger(x)&&x>0);
 if(!signalBaselineReady){ids.forEach(id=>knownSignalIds.add(id));signalBaselineReady=true;return;}
 const fresh=items.filter(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0&&!knownSignalIds.has(Number(x.id)));
 ids.forEach(id=>knownSignalIds.add(id));
 if(!fresh.length)return;
 fresh.forEach(x=>unreadSignalIds.add(Number(x.id)));renderSignalUnread();
 const first=fresh[0],toast=document.querySelector('#signal-toast');
 if(toast){toast.textContent='Новый сигнал: '+signalText(first.symbol,'монета')+' · '+signalSideLabel(first.side)+' · '+fresh.length+' новых';toast.hidden=false;}
}
function signalText(value,fallback='—'){return value===null||value===undefined||value===''?fallback:String(value);}
function normalizeSignalSide(value){const side=String(value??'').trim().toUpperCase().replace(/[\s-]+/g,'_');if(['LONG','BUY','PURCHASE','ПОКУПКА'].includes(side))return 'LONG';if(['SHORT','SELL','SALE','ПРОДАЖА'].includes(side))return 'SHORT';return null;}
function signalSideLabel(value){const side=normalizeSignalSide(value);return side==='LONG'?'LONG · ПОКУПКА':side==='SHORT'?'SHORT · ПРОДАЖА':'НАПРАВЛЕНИЕ НЕ УКАЗАНО';}
function signalNumber(value){if(value===null||value===undefined||value==='')return '—';const n=Number(value);return Number.isFinite(n)?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:8}).format(n):'—';}
function renderBotSignals(items,append=false){
 const host=document.querySelector('#signals-list');if(!host)return;if(!append)host.replaceChildren();
 if(!items.length){if(append)return;const empty=document.createElement('article');empty.className='terminal-card';const title=document.createElement('b');title.textContent=signalState==='active'?'Активных сигналов нет':'История пока пуста';const note=document.createElement('p');note.textContent='API не вернул сигналов для выбранного раздела.';empty.append(title,note);host.append(empty);return;}
 for(const item of items){
  const card=document.createElement('article');card.className='terminal-card';
  const head=document.createElement('div');head.className='section-heading';
  const name=document.createElement('b');name.textContent=signalText(item.symbol,'Инструмент');
  const normalizedSide=normalizeSignalSide(item.side);const side=document.createElement('span');side.className='status-tag '+(normalizedSide==='LONG'?'signal-side-long':normalizedSide==='SHORT'?'signal-side-short':'neutral');side.textContent=signalSideLabel(item.side);
  head.append(name,side);card.append(head);
  const entryMode=String(item.entry_mode||'').trim().toLowerCase();
  const entryModeLabel=entryMode==='level'?'ПО УРОВНЮ':entryMode==='market'?'РЫНОЧНЫЙ':'НЕ УКАЗАН';
  const meta=document.createElement('p');const stateLabels={ACTIVE:'АКТИВЕН',WAITING_LEVEL:'ОЖИДАЕТ УРОВНЯ',NEW:'НОВЫЙ',CLOSED:'ЗАКРЫТ',CANCELLED:'ОТМЕНЁН',EXPIRED:'ИСТЁК'};meta.textContent='Стратегия: '+signalText(item.strategy_version)+' · Статус: '+signalText(stateLabels[String(item.status||'').toUpperCase()],signalText(item.status))+' · Режим входа: '+entryModeLabel+' · Доставлен: '+signalText(item.delivered_at||item.created_at);card.append(meta);
  if(entryMode==='level'){const confirmation=document.createElement('p');confirmation.className='data-note';confirmation.textContent='Подтверждение входа: '+signalText(item.confirmation_rule,'дождитесь подтверждения по правилам сигнала');card.append(confirmation);}
  const levels=document.createElement('div');levels.className='signal-levels';
  const rawLevel=value=>{if(value===null||value===undefined||value==='')return null;const raw=String(value).trim();return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?raw:null;};
  const copyButton=(value,label)=>{const button=document.createElement('button');button.type='button';button.className='copy-value';button.textContent='Копировать';button.disabled=!value;button.setAttribute('aria-label','Скопировать '+label);button.addEventListener('click',async()=>{if(!value)return;try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(value);else{const input=document.createElement('textarea');input.value=value;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const ok=document.execCommand('copy');input.remove();if(!ok)throw new Error('copy_failed');}button.textContent='Скопировано';setTimeout(()=>{button.textContent='Копировать';},1400);}catch(_){button.textContent='Не удалось';setTimeout(()=>{button.textContent='Копировать';},1800);}});return button;};
  const levelRows=[['Вход',item.entry],['Stop Loss',item.sl],['Take Profit',item.tp]];
  for(const [label,source] of levelRows){const raw=rawLevel(source),row=document.createElement('div');row.className='signal-level-row';const caption=document.createElement('span');caption.textContent=label;const value=document.createElement('strong');value.textContent=raw??'—';value.className='signal-level-number';row.append(caption,value,copyButton(raw,label));levels.append(row);}
  const rr=document.createElement('p');rr.className='signal-rr';rr.textContent='Risk / Reward: '+signalNumber(item.net_rr??item.rr);levels.append(rr);
  const allValues=[signalText(item.symbol,'Инструмент'),normalizedSide||'НАПРАВЛЕНИЕ НЕ УКАЗАНО','ID: '+signalText(item.id),...levelRows.map(([label,value])=>{const raw=rawLevel(value);return raw?label+': '+raw:null;}).filter(Boolean)];
  if(item.strategy_version)allValues.push('Стратегия: '+String(item.strategy_version));
  if(item.entry_mode)allValues.push('Режим входа: '+String(item.entry_mode));
  if(item.confirmation_rule)allValues.push('Подтверждение входа: '+String(item.confirmation_rule));
  if(item.status)allValues.push('Статус: '+String(item.status));
  if(item.delivered_at||item.created_at)allValues.push('Время: '+String(item.delivered_at||item.created_at));
  if(item.net_rr??item.rr)allValues.push('RR: '+String(item.net_rr??item.rr));
  const copyAll=copyButton(allValues.join('\n'),'весь сигнал');copyAll.textContent='Скопировать весь сигнал';copyAll.classList.add('copy-all');levels.append(copyAll);card.append(levels);
  if(Array.isArray(item.reasons)&&item.reasons.length){const reasons=document.createElement('p');reasons.textContent='Причины: '+item.reasons.slice(0,5).map(String).join(' · ');card.append(reasons);}
  const outcome=document.createElement('p');outcome.className='data-note';outcome.textContent='Результат: не отслеживается';card.append(outcome);
  host.append(card);
 }
}
let signalNextBeforeId=null,signalHasMore=false;
const signalMoreButton=document.querySelector('#signals-load-more');
async function loadBotSignals(reset=true){
 if(signalBusy)return;signalBusy=true;
 if(reset){signalNextBeforeId=null;signalHasMore=false;if(signalMoreButton)signalMoreButton.hidden=true;}
 const status=document.querySelector('#signals-status'),host=document.querySelector('#signals-list');
 try{
  const initData=window.Telegram?.WebApp?.initData||'';
  if(!initData){const error=new Error('Откройте Mini App через Telegram-бота. В обычном браузере персональные сигналы недоступны.');recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error.message;return;}
  if(!API_BASE)throw new Error('proxy_not_configured');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  let response;
  try{const query={limit:20};if(!reset&&signalNextBeforeId)query.before_id=signalNextBeforeId;response=await fetch(apiUrl('/api/v1/me/signals/'+signalState,query).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(response.status===401)throw new Error('Telegram-подпись устарела или не прошла проверку. Закройте Mini App и откройте его снова из бота.');
  if(response.status===403)throw new Error('Нет доступа: Telegram-пользователь не активен или не зарегистрирован в боте.');
  if(!response.ok)throw new Error('Сервер сигналов временно недоступен (HTTP '+response.status+').');
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('Сервер вернул неполный список сигналов.');
  recordEndpoint('/api/v1/me/signals/'+signalState,true,null);
  announceNewSignals(payload.items);renderBotSignals(payload.items,!reset);signalNextBeforeId=Number.isSafeInteger(Number(payload.next_before_id))?Number(payload.next_before_id):null;signalHasMore=payload.has_more===true&&signalNextBeforeId!==null;if(signalMoreButton)signalMoreButton.hidden=!signalHasMore;const shown=host?.querySelectorAll('.terminal-card').length||payload.items.length;status.textContent=(signalState==='active'?'Активные сигналы':'История сигналов')+' · показано '+shown+' · личный защищённый доступ';
 }catch(error){recordEndpoint('/api/v1/me/signals/'+signalState,false,error);status.textContent=error?.name==='AbortError'?'Превышено время ожидания API сигналов.':String(error?.message||'Ошибка подключения');if(host&&!host.children.length){const empty=document.createElement('article');empty.className='terminal-card';const b=document.createElement('b');b.textContent='Сигналы не загружены';const p=document.createElement('p');p.textContent=status.textContent;empty.append(b,p);host.append(empty);}}
 finally{signalBusy=false;}
}
const signalRefresh=document.querySelector('#signals-refresh');if(signalRefresh)signalRefresh.addEventListener('click',()=>loadBotSignals(true));
if(signalMoreButton)signalMoreButton.addEventListener('click',()=>{if(signalHasMore)loadBotSignals(false);});
const signalToast=document.querySelector('#signal-toast');if(signalToast)signalToast.addEventListener('click',()=>{unreadSignalIds.clear();renderSignalUnread();signalToast.hidden=true;activateTab('journal');});
let signalNotificationBusy=false;
async function pollSignalNotifications(){
 if(document.visibilityState!=='visible'||signalNotificationBusy)return;
 const initData=window.Telegram?.WebApp?.initData||'';if(!initData||!API_BASE)return;
 signalNotificationBusy=true;
 try{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);let response;
  try{response=await fetch(apiUrl('/api/v1/me/signals/active',{limit:20}).toString(),{method:'GET',headers:{Accept:'application/json','X-Telegram-Init-Data':initData},cache:'no-store',signal:controller.signal});}
  finally{clearTimeout(timeout);}
  if(!response.ok)throw new Error(response.status===401?'Telegram-подпись устарела':'HTTP '+response.status);
  const payload=await response.json();if(!payload||!Array.isArray(payload.items))throw new Error('invalid_signal_payload');
  recordEndpoint('/api/v1/me/signals/active',true,null);
  const previousState=signalState;signalState='active';try{announceNewSignals(payload.items);}finally{signalState=previousState;}
 }catch(error){recordEndpoint('/api/v1/me/signals/active',false,error);}
 finally{signalNotificationBusy=false;}
}
setInterval(()=>{if(document.visibilityState!=='visible')return;if(document.querySelector('#view-journal')?.classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();},15000);
for(const [id,state] of [['signals-active','active'],['signals-history','history']]){const button=document.querySelector('#'+id);if(button)button.addEventListener('click',()=>{signalState=state;document.querySelector('#signals-active')?.setAttribute('aria-pressed',String(state==='active'));document.querySelector('#signals-history')?.setAttribute('aria-pressed',String(state==='history'));loadBotSignals(true);});}
function activateTab(name){const allowed=['overview','chart','flow','strategy','journal','learning','demo','control','settings','more'];if(!allowed.includes(name))return;document.querySelectorAll('.tab-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));const primary=['overview','journal','chart','flow','more'].includes(name)?name:'more';document.querySelectorAll('.bottom-nav button').forEach(button=>button.classList.toggle('active',button.dataset.tab===primary));if(name==='chart')loadLiveChart();if(name==='flow')loadOrderBook();if(name==='strategy')initSessionStudy();if(name==='journal')loadBotSignals();if(name==='learning')loadLearningData();if(name==='control')loadExecutionReadiness();window.scrollTo({top:0,behavior:'auto'});}
document.querySelectorAll('.bottom-nav [data-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));
const requestedTab=new URLSearchParams(location.search).get('tab');if(['overview','journal','chart','flow','more'].includes(requestedTab))activateTab(requestedTab);
function syncAssetSwitcher(){document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.classList.toggle('active',button.dataset.market===activeSymbol.split('-')[0]));}
document.querySelectorAll('.asset-switcher [data-market]').forEach(button=>button.addEventListener('click',()=>{const market=button.dataset.market;if(market==='GOLD'){window.location.href='gold/';return;}if(market==='ALL'){activateTab('overview');document.querySelector('#markets')?.scrollIntoView({behavior:'smooth',block:'start'});return;}selectSymbol(market+'-USDT',false);}));


renderMarkets();syncAssetSwitcher();updateDataQuality();loadLiveMarket();loadLiveChart();loadOrderBook();setInterval(loadLiveMarket,15000);setInterval(loadLiveChart,60000);setInterval(loadOrderBook,3000);setInterval(()=>{if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();},3000);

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
async function loadOrderBook(){if(!document.querySelector('#view-flow').classList.contains('active'))return;if(depthRequestRunning){depthReloadPending=true;return;}depthRequestRunning=true;depthReloadPending=false;const requestedSymbol=activeSymbol,status=document.querySelector('#depth-status');try{const data=await getJson(apiUrl('/api/v1/depth',{symbol:requestedSymbol,limit:20}));if(data.symbol!==requestedSymbol||!Array.isArray(data.bids)||!Array.isArray(data.asks))throw new Error('invalid_depth');if(requestedSymbol!==activeSymbol)return;renderDepth(data);status.textContent='ДАННЫЕ · BINGX';status.classList.add('live');status.classList.remove('stale');}catch(error){recordEndpoint('/api/v1/depth',false,error);if(requestedSymbol===activeSymbol){status.textContent='СТАКАН НЕДОСТУПЕН';status.classList.remove('live');status.classList.add('stale');document.querySelector('#depth-bias').textContent='Нет достоверных данных';document.querySelector('#depth-history').textContent='Показатели не рассчитываются без актуального стакана.';document.querySelector('#depth-bids').innerHTML='';document.querySelector('#depth-asks').innerHTML='';}}finally{depthRequestRunning=false;if(depthReloadPending||requestedSymbol!==activeSymbol){depthReloadPending=false;loadOrderBook();}}}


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
function refreshAfterResume(){
 if(document.visibilityState==='hidden')return;
 const now=Date.now();if(now-lastResumeRefreshAt<5000)return;lastResumeRefreshAt=now;
 loadLiveMarket();
 if(document.querySelector('#view-chart').classList.contains('active'))loadLiveChart();
 if(document.querySelector('#view-flow').classList.contains('active'))loadOrderBook();
 if(document.querySelector('#view-learning').classList.contains('active'))loadLearningData();
 if(document.querySelector('#view-control').classList.contains('active'))loadExecutionReadiness();
 if(document.querySelector('#view-journal').classList.contains('active')&&signalState==='active')loadBotSignals();else pollSignalNotifications();
 updateDataQuality();
}
document.addEventListener('visibilitychange',refreshAfterResume);
window.addEventListener('pageshow',refreshAfterResume);
