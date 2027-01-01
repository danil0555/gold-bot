import {analyze} from "./engine.js";
import {createDirectionalForecast,resolveDirectionalForecasts,summarizeForecasts} from "./forecast-stream.js";
import {detectMovementCandidates} from "./movement-detector.mjs";
import {calculateBookPressure,calculateTradeFlow,detectLiquiditySweep} from "./market-behavior.mjs";
const API=(document.querySelector('meta[name="gold-api"]')?.content||"").replace(/\/$/,"");
const IS_LOCAL_PREVIEW=["localhost","127.0.0.1"].includes(location.hostname);
const PAPER_API=IS_LOCAL_PREVIEW?(window.__GOLD_TEST_PAPER_API||""):(document.querySelector('meta[name="gold-paper-api"]')?.content||"").replace(/\/$/,"");
const CONTRACT_SYMBOL="NCCOGOLD2USD-USDT";
const MARKET_OPTIONS=[{symbol:CONTRACT_SYMBOL,label:"GOLD (XAU) · контроль"},{symbol:"SOL-USDT",label:"SOL · кандидат"},{symbol:"SUI-USDT",label:"SUI · кандидат"},{symbol:"ETH-USDT",label:"ETH · контроль"}];
let activeSymbol=CONTRACT_SYMBOL;
const isGoldMarket=()=>activeSymbol===CONTRACT_SYMBOL;
const $=s=>document.querySelector(s),canvas=$("#chart"),ctx=canvas.getContext("2d");
let candles=[],interval="1m",displayedInterval="1m",candleRequestId=0,marketRequestId=0,depthRequestId=0,quoteRequestId=0,tradeRequestId=0,analysis=null,contractVerified=false,fullscreen=false,show={ema9:true,ema21:true,ema50:false,vwap:true,levels:true,structure:true,volume:true},lastDepth=null,lastTrades=null,visibleCandleCount=150,pinchStart=null,chartForecast=null;
const fmt=n=>Number.isFinite(n)?new Intl.NumberFormat("en-US",{maximumFractionDigits:3}).format(n):"—";
async function get(path){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(API+path,{headers:{Accept:"application/json"},cache:"no-store",signal:controller.signal});const j=await r.json();if(!r.ok||j.error)throw new Error(j.error||"HTTP "+r.status);return j;}finally{clearTimeout(timeout);}}
function setQuality(name,state){const el=[...$(".quality").children].find(x=>x.textContent.startsWith(name));if(!el)return;el.className=state==="OK"?"good":state==="ОШИБКА"?"bad":"warn";el.textContent=name+": "+state;}
async function loadCandles(){
 if(!contractVerified||document.visibilityState!=="visible")return;
 const marketId=marketRequestId,requestedSymbol=activeSymbol,isGold=requestedSymbol===CONTRACT_SYMBOL,requestedInterval=interval,requestId=++candleRequestId;
 try{
  const path=isGold?"/api/v1/gold/klines?interval="+encodeURIComponent(requestedInterval)+"&limit=240":"/api/v1/klines?symbol="+encodeURIComponent(requestedSymbol)+"&interval="+encodeURIComponent(requestedInterval)+"&limit=200";
  const data=await get(path);
  if(requestId!==candleRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol||requestedInterval!==interval||document.visibilityState!=="visible")return;
  const observedAt=Date.parse(data.observed_at),now=Date.now(),intervalMs=({"1m":60000,"5m":300000,"15m":900000,"4h":14400000})[requestedInterval];
  if(data.symbol!==requestedSymbol||data.interval!==requestedInterval||!Array.isArray(data.items)||data.items.length<55||!intervalMs)throw new Error("invalid_candle_response");
  if(!Number.isFinite(observedAt)||observedAt>now+5000||now-observedAt>60000)throw new Error("stale_candle_snapshot");
  const nextCandles=data.items.map(x=>({time:Number(x.time),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)}));
  if(nextCandles.some(x=>![x.time,x.open,x.high,x.low,x.close,x.volume].every(Number.isFinite)||!Number.isSafeInteger(x.time)||x.time<=0||x.open<=0||x.close<=0||x.low<=0||x.high<Math.max(x.open,x.close,x.low)||x.low>Math.min(x.open,x.close,x.high)||x.volume<0))throw new Error("invalid_candle_values");
  for(let i=1;i<nextCandles.length;i++){const delta=nextCandles[i].time-nextCandles[i-1].time;if(delta<=0||delta%intervalMs!==0)throw new Error("invalid_candle_timestamps");}
  const latest=nextCandles[nextCandles.length-1];
  if(latest.time>observedAt+5000||observedAt-latest.time>intervalMs*2+30000)throw new Error("stale_latest_candle");
  const closed=nextCandles.filter(x=>x.time+intervalMs<=observedAt);
  if(closed.length<50)throw new Error("insufficient_closed_candles");
  candles=nextCandles;displayedInterval=requestedInterval;contractVerified=true;renderMarketBehavior();
  $("#contract-status").textContent="Данные подтверждены для "+requestedSymbol+" · BingX API";
  $("#last-price").textContent=fmt(candles.at(-1).close);
  $("#price-stamp").textContent="СВЕЧА "+new Date(candles.at(-1).time).toLocaleTimeString("ru-RU");
  setQuality("СВЕЧИ","OK");$("#chart-empty").hidden=true;
  analysis=analyze(candles);renderAnalysis();renderMovementEvents();
  if(displayedInterval==="1m")renderForecastStream();draw();
  $("#chart-meta").textContent=candles.length+" свечей · "+displayedInterval+" · обновлено "+new Date(observedAt).toLocaleTimeString("ru-RU")+" · закрыто "+closed.length;
 }catch(e){
  if(requestId!==candleRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol||requestedInterval!==interval)return;
  setQuality("СВЕЧИ","НЕТ ДАННЫХ");
  const invalidSnapshot=["stale_candle_snapshot","invalid_candle_response","invalid_candle_values","invalid_candle_timestamps","stale_latest_candle","insufficient_closed_candles"].includes(e.message);
  if(invalidSnapshot){candles=[];analysis=null;chartForecast=null;$("#last-price").textContent="—";$("#price-stamp").textContent="НЕТ АКТУАЛЬНОЙ СВЕЧИ";$("#chart-empty").hidden=false;$("#chart-empty").textContent="Свечи скрыты: "+e.message+". Требуется новый проверенный снимок.";draw();renderMovementEvents();}
  else if(candles.length){$("#chart-empty").hidden=true;$("#chart-meta").textContent=candles.length+" свечей · последний успешный снимок "+displayedInterval+" · "+requestedInterval+" временно недоступен (повтор через 15 с)";}
  else{$("#chart-empty").hidden=false;$("#chart-empty").textContent="Свежие свечи "+requestedInterval+" временно недоступны: "+e.message;}
  $("#contract-status").textContent="Контракт подтверждён; свечи недоступны или устарели";
 }
}
function renderMarketBehavior(){
 const status=$("#behavior-status"),tradeStatus=$("#behavior-trade-status"),sweepStatus=$("#behavior-sweep-status"),sweep=$("#behavior-sweep");
 if(!status||!tradeStatus||!sweepStatus||!sweep)return;
 const pressure=calculateBookPressure(lastDepth,{now:Date.now(),maxAgeMs:10000});
 if(pressure.available){
  const pct=value=>(value*100).toFixed(1)+"%";
  $("#behavior-imbalance5").textContent=pct(pressure.imbalance5);
  $("#behavior-imbalance20").textContent=pct(pressure.imbalance20);
  $("#behavior-microprice").textContent=(pressure.micropriceOffsetBps>=0?"+":"")+pressure.micropriceOffsetBps.toFixed(2)+" bps";
  $("#behavior-spread").textContent=pressure.spreadBps.toFixed(2);
  status.textContent="СТАКАН АКТУАЛЕН · "+Math.max(0,Math.round(pressure.ageMs))+" мс";
  status.className="tag good";
 }else{
  for(const id of ["behavior-imbalance5","behavior-imbalance20","behavior-microprice","behavior-spread"])$("#"+id).textContent="—";
  status.textContent="НЕТ СВЕЖЕГО СТАКАНА";
  status.className="tag warn";
 }
 if(isGoldMarket()){
  tradeStatus.textContent="GOLD TAPE НЕ ПОДКЛЮЧЁН";tradeStatus.className="tag warn";
  $("#behavior-cvd").textContent=$("#behavior-buy-share").textContent=$("#behavior-trade-age").textContent="—";
 }else{
  const flow=calculateTradeFlow(lastTrades,{now:Date.now(),maxLatestAgeMs:30000});
  if(flow.available){
   $("#behavior-cvd").textContent=(flow.cvd>=0?"+":"")+new Intl.NumberFormat("en-US",{maximumFractionDigits:0}).format(flow.cvd)+" USDT";
   $("#behavior-buy-share").textContent=(flow.buyShare*100).toFixed(1)+"%";
   $("#behavior-trade-age").textContent=Math.max(0,Math.round(flow.ageMs/1000))+"с / "+flow.sampleSize;
   tradeStatus.textContent="ЛЕНТА АКТУАЛЬНА";tradeStatus.className="tag good";
  }else{
   $("#behavior-cvd").textContent=$("#behavior-buy-share").textContent=$("#behavior-trade-age").textContent="—";
   tradeStatus.textContent="НЕТ СВЕЖЕЙ ЛЕНТЫ";tradeStatus.className="tag warn";
  }
 }
 if(interval!=="1m"){
  sweepStatus.textContent="НУЖЕН ТАЙМФРЕЙМ 1М";sweepStatus.className="tag warn";
  sweep.textContent="Выбери таймфрейм 1М: sweep-кандидаты рассчитываются только по закрытым минутным свечам.";
  return;
 }
 const result=detectLiquiditySweep(candles,{now:Date.now(),intervalMs:60000,lookback:20,maxLatestAgeMs:120000});
 if(!result.available){
  sweepStatus.textContent="НЕДОСТАТОЧНО ДАННЫХ";sweepStatus.className="tag warn";
  sweep.textContent="Sweep-анализ недоступен: "+result.reason+".";
 }else if(!result.candidates.length){
  sweepStatus.textContent="НЕТ КАНДИДАТА";sweepStatus.className="tag neutral";
  sweep.textContent="На последней закрытой M1 свече вынос локального экстремума с возвратом не обнаружен.";
 }else{
  sweep.replaceChildren();
  for(const candidate of result.candidates){
   const line=document.createElement("div");
   const side=candidate.side==="LONG"?"нижний вынос → возврат вверх (LONG-кандидат)":"верхний вынос → возврат вниз (SHORT-кандидат)";
   line.textContent=side+" · уровень "+fmt(candidate.level)+" · вынос "+candidate.overshootBps.toFixed(2)+" bps / "+candidate.overshootAtr.toFixed(2)+" ATR";
   sweep.append(line);
  }
  sweepStatus.textContent="КАНДИДАТ ОБНАРУЖЕН";
  sweepStatus.className="tag warn";
 }
}
async function loadQuote(){if(!contractVerified||document.visibilityState!=="visible")return;const marketId=marketRequestId,requestedSymbol=activeSymbol,isGold=requestedSymbol===CONTRACT_SYMBOL,requestId=++quoteRequestId;try{let q,bid,ask,age;if(isGold){q=await get("/api/v1/gold/quote");bid=Number(q.bid);ask=Number(q.ask);age=Number(q.quote_age_ms);}else{q=await get("/api/v1/depth?symbol="+encodeURIComponent(requestedSymbol)+"&limit=5");bid=Number(q.bids?.[0]?.[0]);ask=Number(q.asks?.[0]?.[0]);age=Date.now()-Date.parse(q.observed_at);}if(requestId!==quoteRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol||document.visibilityState!=="visible")return;if(q.symbol!==requestedSymbol||!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<bid||!Number.isFinite(age)||age< -5000||age>10000)throw new Error("Некорректная или устаревшая котировка");$("#quote-bid").textContent=fmt(bid);$("#quote-ask").textContent=fmt(ask);$("#quote-spread").textContent=fmt(ask-bid);$("#quote-age").textContent=Math.max(0,age)+" мс";$("#quote-status").textContent="LIVE · СВЕЖАЯ";$("#quote-status").className="tag good";$("#quote-note").textContent="Источник: публичный стакан BingX · "+new Date(q.exchange_timestamp||q.observed_at).toLocaleTimeString("ru-RU")+" · снимок не подтверждает исполнение сделки.";}catch(e){if(requestId!==quoteRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol)return;const marketClosed=e.message==="gold_market_not_open";$("#quote-status").textContent=marketClosed?"РЫНОК ЗАКРЫТ / ПАУЗА":"НЕТ СВЕЖИХ ДАННЫХ";$("#quote-status").className="tag warn";$("#quote-note").textContent=marketClosed?"Расписание BingX не разрешает торговлю сейчас. Bid/Ask для виртуального исполнения заблокированы.":"Котировка заблокирована: "+e.message;$("#quote-bid").textContent=$("#quote-ask").textContent=$("#quote-spread").textContent=$("#quote-age").textContent="—";}}
async function loadDepth(){
 if(document.visibilityState!=="visible")return;
 const marketId=marketRequestId,requestedSymbol=activeSymbol,isGold=requestedSymbol===CONTRACT_SYMBOL,requestId=++depthRequestId;
 try{
  const d=await get(isGold?"/api/v1/gold/depth?limit=20":"/api/v1/depth?symbol="+encodeURIComponent(requestedSymbol)+"&limit=20");
  if(requestId!==depthRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol||document.visibilityState!=="visible")return;
  const observedAt=Date.parse(d.observed_at),age=Date.now()-observedAt;
  const parse=rows=>Array.isArray(rows)?rows.map(level=>[Number(level?.[0]),Number(level?.[1])]):[];
  const bids=parse(d.bids),asks=parse(d.asks);
  if(d.symbol!==requestedSymbol||!Number.isFinite(observedAt)||age< -5000||age>10000||bids.length<5||asks.length<5||bids.concat(asks).some(([price,qty])=>!Number.isFinite(price)||price<=0||!Number.isFinite(qty)||qty<=0)||bids[0][0]>=asks[0][0])throw new Error("stale_or_invalid_depth");
  lastDepth=d;
  renderMarketBehavior();
  $("#spread").textContent=fmt(asks[0][0]-bids[0][0]);
  setQuality("СТАКАН","OK");
 }catch(_){
  if(requestId!==depthRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol)return;
  lastDepth=null;renderMarketBehavior();$("#spread").textContent="—";setQuality("СТАКАН","НЕТ ДАННЫХ");
 }
}
async function loadTrades(){
 if(!contractVerified||document.visibilityState!=="visible")return;
 const marketId=marketRequestId,requestedSymbol=activeSymbol,requestId=++tradeRequestId;
 if(requestedSymbol===CONTRACT_SYMBOL){lastTrades=null;renderMarketBehavior();return;}
 try{
  const data=await get("/api/v1/trades?symbol="+encodeURIComponent(requestedSymbol)+"&limit=100");
  if(requestId!==tradeRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol||document.visibilityState!=="visible")return;
  if(data.symbol!==requestedSymbol||!Array.isArray(data.items)||!Number.isFinite(Number(data.latest_trade_at)))throw new Error("invalid_trade_tape");
  lastTrades=data;renderMarketBehavior();
 }catch(_){
  if(requestId!==tradeRequestId||marketId!==marketRequestId||requestedSymbol!==activeSymbol)return;
  lastTrades=null;renderMarketBehavior();
 }
}
function renderForecastStream(){
  const status=$("#forecast-status"),current=$("#forecast-current"),history=$("#forecast-history");
  if(!isGoldMarket()){chartForecast=null;status.textContent="ТОЛЬКО GOLD · КРИПТО НАБЛЮДЕНИЕ";status.className="tag warn";current.textContent="Для SOL, SUI и ETH пока доступны только рыночные данные и описательная аналитика. GOLD-модель и её прогнозы на крипторынки не переносятся.";history.replaceChildren();history.textContent="Криптопрогнозы не выпускаются: перенос модели GOLD не подтверждён независимым тестом.";for(const id of ["forecast-total","forecast-resolved","forecast-pending","forecast-gaps","forecast-correct","forecast-incorrect","forecast-flat","forecast-tp","forecast-sl","forecast-horizon","forecast-neutral"])$("#"+id).textContent="—";for(const id of ["forecast-hit-rate","forecast-long-rate","forecast-short-rate"])$("#"+id).textContent="—";$("#forecast-hit-sample").textContent="нет крипто-выборки";$("#forecast-long-count").textContent=$("#forecast-short-count").textContent="не рассчитывается";return;}
  try{
    const storage=window.localStorage;
    const resolved=resolveDirectionalForecasts({candles,now:Date.now(),storage});
    const created=interval==="1m"?createDirectionalForecast({candles,analysis,now:Date.now(),storage}):{ok:false,reason:"SELECT_1M_TIMEFRAME"};
    const rows=(created.rows||resolved.rows||[]).slice().sort((a,b)=>b.createdAt-a.createdAt);
    chartForecast=rows.find(f=>f.status==="PENDING"&&f.side!=="NEUTRAL"&&Number(f.expiresAt)>Date.now()&&[f.referencePrice,f.takeProfit,f.stopLoss].every(Number.isFinite))||null;
    const stats=summarizeForecasts(rows);
    const pct=value=>value===null?"—":value.toFixed(1)+"%";
    $("#forecast-total").textContent=String(stats.total);
    $("#forecast-resolved").textContent=String(stats.closedTotal);
    $("#forecast-pending").textContent=String(stats.pending);
    $("#forecast-gaps").textContent=String(stats.unresolvedDataGaps);
    $("#forecast-hit-rate").textContent=pct(stats.hitRatePct);
    $("#forecast-hit-sample").textContent=stats.accuracySampleSize+" исходов в расчёте";
    $("#forecast-long-rate").textContent=pct(stats.long.hitRatePct);
    $("#forecast-long-count").textContent=stats.long.correct+" верно / "+stats.long.incorrect+" неверно · "+stats.long.total+" всего";
    $("#forecast-short-rate").textContent=pct(stats.short.hitRatePct);
    $("#forecast-short-count").textContent=stats.short.correct+" верно / "+stats.short.incorrect+" неверно · "+stats.short.total+" всего";
    $("#forecast-correct").textContent=String(stats.correct);
    $("#forecast-incorrect").textContent=String(stats.incorrect);
    $("#forecast-flat").textContent=String(stats.flat);
    $("#forecast-tp").textContent=String(stats.tpHits);
    $("#forecast-sl").textContent=String(stats.slHits);
    $("#forecast-horizon").textContent=String(stats.horizonCloses);
    $("#forecast-neutral").textContent=String(stats.neutral);
    status.textContent=interval==="1m"?"ЛОКАЛЬНЫЙ SHADOW":"ВЫБЕРИ 1М";
    status.className="tag "+(interval==="1m"?"good":"warn");
    if(created.ok&&created.forecast){
      const f=created.forecast;
      const sideLabel=f.side==="LONG"?"LONG / ВВЕРХ":f.side==="SHORT"?"SHORT / ВНИЗ":"NEUTRAL / НЕТ УКЛОНА";
      current.textContent="Последний интервал: "+sideLabel+" · опорная цена "+fmt(f.referencePrice)+" · TP "+fmt(f.takeProfit)+" · SL "+fmt(f.stopLoss)+" · до "+new Date(f.expiresAt).toLocaleTimeString("ru-RU");
      current.className="forecast-current "+f.side.toLowerCase();
    }else if(created.reason==="SELECT_1M_TIMEFRAME"){
      current.textContent="Для выпуска нового прогноза выбери таймфрейм 1М. Старые прогнозы сохраняются.";
    }else if(created.reason){
      const nextSlot=new Date(Math.floor(Date.now()/300000)*300000+300000);
      const reasons={
        MISSED_FORECAST_BOUNDARY:"Текущая пятиминутная граница уже прошла. Следующий выпуск: "+nextSlot.toLocaleTimeString("ru-RU",{timeZone:"UTC"})+" UTC.",
        LATEST_CANDLE_TOO_OLD:"Минутные данные запаздывают. Прогноз не создаём до восстановления свежести.",
        INSUFFICIENT_CLOSED_1M_CANDLES:"Нужно не менее 55 закрытых минутных свечей.",
        CLOSED_CANDLE_ANALYSIS_NOT_READY:"Закрытых данных пока недостаточно для расчёта."
      };
      current.textContent=reasons[created.reason]||("Новый прогноз пропущен: "+created.reason);
    }
    history.replaceChildren();
    for(const f of rows.slice(0,8)){
      const row=document.createElement("div");row.className="forecast-row";
      const left=document.createElement("div"),right=document.createElement("div");
      const title=document.createElement("b"),detail=document.createElement("small"),result=document.createElement("b");
      title.textContent=(f.side==="LONG"?"LONG":f.side==="SHORT"?"SHORT":"NEUTRAL")+" · "+fmt(f.referencePrice);
      detail.textContent=new Date(f.createdAt).toLocaleString("ru-RU")+" · "+f.modelVersion+" · score "+Number(f.score).toFixed(2);
      result.textContent=f.status==="RESOLVED"?(f.outcomeReason+" · "+(f.outcome>0?"верно":f.outcome<0?"неверно":"без изменения")):f.status==="UNRESOLVED"?"DATA GAP · исключён":"ОЖИДАНИЕ";
      left.append(title,detail);
      right.append(result);
      row.append(left,right);history.append(row);
    }
    if(!rows.length)history.textContent="История прогнозов появится после первой пятиминутной границы.";
    if(!created.ok&&created.reason==="LOCAL_STORAGE_UNAVAILABLE")status.textContent="НЕТ ЛОКАЛЬНОГО ХРАНИЛИЩА";
  }catch(error){status.textContent="ОШИБКА ЖУРНАЛА";status.className="tag warn";current.textContent="Локальная история недоступна: "+error.message;}
}
function renderAnalysis(){if(!analysis?.ready)return;$("#regime").textContent=analysis.regime;$("#regime-tag").textContent="РАСЧЁТ ПО СВЕЧАМ";$("#regime-detail").textContent="Режим оценивается по ATR и структуре EMA; это не подтверждённый прогноз.";$("#atr").textContent=fmt(analysis.atr);$("#volume").textContent=fmt(candles.at(-1).volume);$("#bias").textContent=analysis.researchBias;$("#bias-detail").textContent="Сводный технический уклон без вероятности и без разрешения на вход. До независимого OOS-теста это только исследовательская оценка.";$("#momentum-score").textContent=analysis.scores.momentum.toFixed(2);$("#vwap-score").textContent=analysis.scores.vwap.toFixed(2);$("#breakout-score").textContent=analysis.scores.breakout.toFixed(2);}
function renderMovementEvents(){const status=$("#movement-event-status"),list=$("#movement-event-list");if(!status||!list)return;list.replaceChildren();if(interval!=="1m"){status.textContent="ВЫБЕРИ 1М · ДЕТЕКТОР РАБОТАЕТ ТОЛЬКО НА МИНУТНЫХ СВЕЧАХ";list.textContent="Переключи график на 1М. События определяются только после закрытия свечи.";return;}const now=Date.now(),closed=candles.filter(c=>Number.isFinite(c.time)&&c.time+60000<=now).map(c=>({open_time:c.time,open:c.open,high:c.high,low:c.low,close:c.close,volume:c.volume}));let start=0;for(let i=1;i<closed.length;i++)if(closed[i].open_time-closed[i-1].open_time!==60000)start=i;const contiguous=closed.slice(start);if(contiguous.length<22){status.textContent="НЕДОСТАТОЧНО НЕПРЕРЫВНЫХ ЗАКРЫТЫХ M1-СВЕЧЕЙ";list.textContent="Для анализа нужно минимум 22 последовательные закрытые минутные свечи. Пропуски не заполняются.";return;}let events;try{events=detectMovementCandidates(contiguous);}catch(e){status.textContent="ДЕТЕКТОР НЕДОСТУПЕН · ПРОВЕРЬ ДАННЫЕ";list.textContent="События не рассчитываются на неполной или некорректной истории: "+e.message;return;}const recent=events.filter(e=>e.detectedAt>=now-30*60000&&e.detectedAt<=now+5000).slice(-8).reverse();status.textContent="ЗАКРЫТЫЕ M1 · УЧАСТОК "+contiguous.length+" СВЕЧЕЙ · ПОСЛЕДНИЕ 30 МИН";if(!recent.length){list.textContent="Пороговые условия детектора за последние 30 минут не сработали. Это не означает отсутствия движения или торговой возможности.";return;}const familyLabels={PRE_BREAKOUT_COMPRESSION:"Сжатие у границы",IMPULSE_EXPANSION:"Импульс / расширение",RANGE_BREAKOUT:"Пробой диапазона",FAILED_BREAKOUT_REVERSAL:"Ложный пробой / возврат"};const reasonLabels={COMPRESSED_RANGE_PRESSING_UPPER_BOUNDARY:"Сжатие у верхней границы",COMPRESSED_RANGE_PRESSING_LOWER_BOUNDARY:"Сжатие у нижней границы",RANGE_EXPANSION_WITH_STRONG_UP_CLOSE:"Расширение диапазона с сильным закрытием вверх",RANGE_EXPANSION_WITH_STRONG_DOWN_CLOSE:"Расширение диапазона с сильным закрытием вниз",CLOSED_M1_ABOVE_PRIOR_RANGE:"Закрытие выше предыдущего диапазона",CLOSED_M1_BELOW_PRIOR_RANGE:"Закрытие ниже предыдущего диапазона",UPPER_WICK_REJECTED_PRIOR_RANGE_HIGH:"Верхняя тень отвергла максимум диапазона",LOWER_WICK_RECLAIMED_PRIOR_RANGE_LOW:"Нижняя тень вернула цену внутрь диапазона"};for(const event of recent){const row=document.createElement("div");row.className="movement-event-row "+event.side.toLowerCase();const side=document.createElement("b");side.className="movement-event-side";side.textContent=event.side;const detail=document.createElement("div");detail.className="movement-event-detail";const family=document.createElement("b");family.textContent=familyLabels[event.family]||event.family;const reason=document.createElement("small");reason.textContent=reasonLabels[event.reason]||event.reason;detail.append(family,reason);const meta=document.createElement("div");meta.className="movement-event-meta";const price=document.createElement("b");price.textContent=fmt(event.priceClose);const time=document.createElement("small");time.textContent=new Date(event.detectedAt).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});meta.append(price,time);row.append(side,detail,meta);list.append(row);}}
function draw(){
  if(!candles.length)return;
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(300,rect.width),h=Math.max(250,rect.height);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  const pad={l:12,r:82,t:42,b:show.volume?76:42},plotH=h-pad.t-pad.b,plotW=w-pad.l-pad.r,plotRight=pad.l+plotW,plotBottom=pad.t+plotH;
  const rows=candles.slice(-visibleCandleCount),projection=chartForecast&&chartForecast.expiresAt>Date.now()?chartForecast:null;
  const levels=projection?[projection.referencePrice,projection.takeProfit,projection.stopLoss]:[];
  const hi=Math.max(...rows.map(x=>x.high),...levels),lo=Math.min(...rows.map(x=>x.low),...levels),extra=(hi-lo)*.09||Math.max(1,hi*.001),max=hi+extra,min=lo-extra;
  const y=v=>pad.t+(max-v)/(max-min)*plotH,candlePlotW=plotW*.78,x=i=>pad.l+(i+.5)*candlePlotW/rows.length,projectionLeft=pad.l+candlePlotW,projectionRight=plotRight;
  canvas.dataset.visibleCandles=String(rows.length);canvas.dataset.lastCandleX=String(x(rows.length-1));canvas.dataset.projectionWidth=String(projectionRight-projectionLeft);
  canvas.dataset.projectionActive=projection?"true":"false";canvas.dataset.projectionSide=projection?.side||"NONE";
  if(projection){const py=v=>y(v);canvas.dataset.projectionEntryY=String(py(projection.referencePrice));canvas.dataset.projectionTpY=String(py(projection.takeProfit));canvas.dataset.projectionSlY=String(py(projection.stopLoss));}else{delete canvas.dataset.projectionEntryY;delete canvas.dataset.projectionTpY;delete canvas.dataset.projectionSlY;}
  const candleWidth=Math.max(2,Math.min(11,candlePlotW/rows.length*.64));
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,"#0c1724");bg.addColorStop(1,"#08111b");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  ctx.font="10px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.textBaseline="middle";
  // Price grid and right-hand price scale.
  for(let i=0;i<=5;i++){
    const yy=pad.t+i*plotH/5,value=max-i*(max-min)/5;
    ctx.beginPath();ctx.setLineDash(i===5?[]:[2,5]);ctx.strokeStyle=i===0||i===5?"#34465b":"#203147";ctx.lineWidth=1;ctx.moveTo(pad.l,yy);ctx.lineTo(plotRight,yy);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#91a2b7";ctx.textAlign="left";ctx.fillText(fmt(value),plotRight+8,yy);
  }
  // Vertical time grid and readable time labels.
  const ticks=Math.min(6,Math.max(3,Math.floor(plotW/72)));
  for(let i=0;i<ticks;i++){
    const index=Math.round(i*(rows.length-1)/(ticks-1)),xx=x(index),stamp=new Date(rows[index].time);
    ctx.beginPath();ctx.setLineDash([2,5]);ctx.strokeStyle="#1c2b3d";ctx.moveTo(xx,pad.t);ctx.lineTo(xx,plotBottom);ctx.stroke();ctx.setLineDash([]);
    const label=displayedInterval==="4h"?stamp.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"})+" "+stamp.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}):stamp.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    ctx.fillStyle="#91a2b7";ctx.textAlign="center";ctx.fillText(label,Math.max(24,Math.min(w-24,xx)),plotBottom+17);
  }
  // Reserve a dedicated right-hand projection lane; never crowd the latest candle against the edge.
  ctx.fillStyle="rgba(214,182,110,.035)";ctx.fillRect(projectionLeft,pad.t,projectionRight-projectionLeft,plotH);
  ctx.setLineDash([3,5]);ctx.strokeStyle="rgba(214,182,110,.28)";ctx.beginPath();ctx.moveTo(projectionLeft,pad.t);ctx.lineTo(projectionLeft,plotBottom);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle="#9aa9b9";ctx.font="bold 8px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.textAlign="left";ctx.fillText("ПРОЕКЦИЯ",projectionLeft+5,pad.t+10);
  if(projection){
    const long=projection.side==="LONG",entryY=y(projection.referencePrice),tpY=y(projection.takeProfit),slY=y(projection.stopLoss),zoneX=projectionLeft+2,zoneW=Math.max(0,projectionRight-zoneX-2);
    const targetTop=Math.min(entryY,tpY),targetHeight=Math.max(2,Math.abs(entryY-tpY)),stopTop=Math.min(entryY,slY),stopHeight=Math.max(2,Math.abs(entryY-slY));
    ctx.fillStyle="rgba(66,223,173,.19)";ctx.fillRect(zoneX,targetTop,zoneW,targetHeight);
    ctx.fillStyle="rgba(255,117,132,.19)";ctx.fillRect(zoneX,stopTop,zoneW,stopHeight);
    ctx.setLineDash([5,4]);ctx.lineWidth=1.15;
    ctx.strokeStyle="#42dfad";ctx.beginPath();ctx.moveTo(projectionLeft,tpY);ctx.lineTo(plotRight,tpY);ctx.stroke();
    ctx.strokeStyle="#ff7584";ctx.beginPath();ctx.moveTo(projectionLeft,slY);ctx.lineTo(plotRight,slY);ctx.stroke();
    ctx.strokeStyle="#e7c77f";ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(projectionLeft,entryY);ctx.lineTo(plotRight,entryY);ctx.stroke();ctx.setLineDash([]);
    ctx.font="bold 9px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.textAlign="left";
    ctx.fillStyle="#8ce8c4";ctx.fillText("TP "+fmt(projection.takeProfit),projectionLeft+5,Math.max(pad.t+23,Math.min(plotBottom-24,tpY+(long?10:-10))));
    ctx.fillStyle="#ff9ca5";ctx.fillText("SL "+fmt(projection.stopLoss),projectionLeft+5,Math.max(pad.t+23,Math.min(plotBottom-12,slY+(long?-10:10))));
    ctx.fillStyle="#e7c77f";ctx.fillText((long?"LONG":"SHORT")+" · ENTRY",projectionLeft+5,Math.max(pad.t+23,Math.min(plotBottom-12,entryY-10)));
  }else{
    ctx.fillStyle="#68798d";ctx.font="9px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.textAlign="left";ctx.fillText("НЕТ АКТИВНОГО",projectionLeft+5,pad.t+27);ctx.fillText("SHADOW",projectionLeft+5,pad.t+39);
  }
  // Volume sub-panel.
  if(show.volume){
    const base=h-10,volumeTop=plotBottom+8,vh=Math.max(8,base-volumeTop),maxV=Math.max(1,...rows.map(c=>c.volume));
    ctx.beginPath();ctx.strokeStyle="#26384d";ctx.moveTo(pad.l,volumeTop);ctx.lineTo(plotRight,volumeTop);ctx.stroke();
    rows.forEach((c,i)=>{const bh=c.volume/maxV*vh;ctx.fillStyle=c.close>=c.open?"rgba(65,213,160,.55)":"rgba(240,120,131,.55)";ctx.fillRect(x(i)-candleWidth/2,base-bh,candleWidth,bh);});
    ctx.fillStyle="#73869c";ctx.textAlign="left";ctx.fillText("VOL",pad.l+2,volumeTop+7);
  }
  // Candles with restrained up/down colors.
  rows.forEach((c,i)=>{
    const xx=x(i),up=c.close>=c.open,color=up?"#41d5a0":"#f07883";
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(xx,y(c.high));ctx.lineTo(xx,y(c.low));ctx.stroke();
    const top=y(Math.max(c.open,c.close)),bottom=y(Math.min(c.open,c.close));
    ctx.fillRect(xx-candleWidth/2,top,candleWidth,Math.max(1,bottom-top));
  });
  const first=candles.length-rows.length;
  const series=(values,color,width=1.5)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;let started=false;values.slice(first).forEach((v,i)=>{if(!Number.isFinite(v))return;const xx=x(i),yy=y(v);if(!started){ctx.moveTo(xx,yy);started=true;}else ctx.lineTo(xx,yy);});if(started)ctx.stroke();};
  if(show.ema9)series(analysis.ema9,"#f0c66f",1.5);
  if(show.ema21)series(analysis.ema21,"#68a9e8",1.6);
  if(show.ema50)series(analysis.ema50,"#b58ae8",1.4);
  if(show.vwap)series(analysis.vwap,"#e8eef5",1.2);
  if(show.levels){
    for(const [v,color,label] of [[analysis.levels.support,"#41d5a0","S"],[analysis.levels.resistance,"#f07883","R"]]){
      const yy=y(v);ctx.setLineDash([6,5]);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(plotRight,yy);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle=color;ctx.textAlign="left";ctx.fillText(label,plotRight+8,yy-7);
    }
  }
  if(show.structure&&analysis.structure)analysis.structure.slice(-12).forEach(p=>{const i=p.index-first;if(i<0||i>=rows.length)return;ctx.fillStyle=p.kind==="H"?"#f07883":"#41d5a0";ctx.textAlign="center";ctx.fillText(p.kind,x(i),y(p.price)+(p.kind==="H"?-9:10));});
  // Latest close: a persistent dotted line and a high-contrast right-axis marker.
  const latest=rows.at(-1),priceY=y(latest.close);
  ctx.setLineDash([7,4]);ctx.strokeStyle="#e2bf72";ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(pad.l,priceY);ctx.lineTo(plotRight,priceY);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle="#e2bf72";ctx.beginPath();ctx.arc(plotRight,priceY,3,0,Math.PI*2);ctx.fill();
  const markerY=Math.max(pad.t,Math.min(plotBottom-20,priceY-10));
  ctx.fillStyle="#e2bf72";ctx.beginPath();ctx.roundRect(plotRight+4,markerY,74,20,4);ctx.fill();
  ctx.fillStyle="#15130d";ctx.font="bold 10px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.textAlign="center";ctx.fillText(fmt(latest.close),plotRight+41,markerY+10);
  const marker=$("#chart-current-price");if(marker){marker.textContent=fmt(latest.close);marker.style.top=priceY+"px";}
  const readout=$("#chart-readout");if(readout)readout.textContent="O "+fmt(latest.open)+"   H "+fmt(latest.high)+"   L "+fmt(latest.low)+"   C "+fmt(latest.close);
  ctx.font="9px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";ctx.fillStyle="#91a2b7";ctx.textAlign="right";ctx.fillText("BINGX · "+displayedInterval.toUpperCase(),plotRight,17);
}
function touchDistance(touches){
  const dx=touches[0].clientX-touches[1].clientX,dy=touches[0].clientY-touches[1].clientY;
  return Math.hypot(dx,dy);
}
canvas.style.touchAction="none";
canvas.addEventListener("touchstart",event=>{
  if(event.touches.length===2){
    event.preventDefault();
    pinchStart={distance:touchDistance(event.touches),count:visibleCandleCount};
  }
},{passive:false});
canvas.addEventListener("touchmove",event=>{
  if(event.touches.length===2&&pinchStart){
    event.preventDefault();
    const distance=touchDistance(event.touches);
    if(distance>0&&pinchStart.distance>0){
      visibleCandleCount=Math.max(30,Math.min(240,Math.round(pinchStart.count*pinchStart.distance/distance)));
      canvas.dataset.visibleCandles=String(visibleCandleCount);
      draw();
    }
  }
},{passive:false});
canvas.addEventListener("touchend",event=>{if(event.touches.length<2)pinchStart=null;},{passive:true});
canvas.addEventListener("touchcancel",()=>{pinchStart=null;},{passive:true});
$("#timeframes").addEventListener("click",e=>{const b=e.target.closest("[data-interval]");if(!b)return;interval=b.dataset.interval;$("#timeframes").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));loadCandles();});
document.querySelectorAll("[data-layer]").forEach(el=>el.addEventListener("change",()=>{show[el.dataset.layer]=el.checked;draw();}));
async function enterFullscreen(){const card=$("#chart-card");fullscreen=true;card.classList.add("fullscreen-active");$("#exit-fullscreen").hidden=false;try{if(!document.fullscreenElement)await card.requestFullscreen?.();}catch(_){}try{await screen.orientation?.lock?.("landscape");}catch(_){}draw();}
async function leaveFullscreen(){const card=$("#chart-card");fullscreen=false;card.classList.remove("fullscreen-active");$("#exit-fullscreen").hidden=true;try{if(document.fullscreenElement)await document.exitFullscreen();}catch(_){}try{screen.orientation?.unlock?.();}catch(_){}draw();}
$("#fullscreen").addEventListener("click",enterFullscreen);$("#exit-fullscreen").addEventListener("click",leaveFullscreen);document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&fullscreen){$("#chart-card").classList.remove("fullscreen-active");fullscreen=false;$("#exit-fullscreen").hidden=true;}draw();});window.addEventListener("resize",draw);window.addEventListener("orientationchange",()=>setTimeout(draw,180));document.addEventListener("keydown",e=>{if(e.key==="Escape"&&fullscreen)leaveFullscreen();});

function setupGoldTabs(){
  const main=document.querySelector("main");
  if(!main||main.dataset.tabsReady==="true")return;
  const byId=id=>document.getElementById(id);
  const marketNodes=[
    main.querySelector(".market-head"),byId("quality"),byId("chart-card"),
    main.querySelector(".quote-card"),main.querySelector(".movement-events-card"),...main.querySelectorAll(".grid"),
    byId("paper-status")?.closest(".paper-ledger-card"),
    main.querySelector(".disclaimer")
  ].filter(Boolean);
  const serverCard=byId("server-forecast-history")?.closest(".forecast-card");
  const localCard=byId("forecast-history")?.closest(".forecast-card");
  if(!serverCard||!localCard||!marketNodes.length)return;

  const nav=document.createElement("nav");
  nav.className="gold-tabs";
  nav.setAttribute("aria-label","Разделы GOLD SCALPER");
  nav.setAttribute("role","tablist");
  const panels={};
  for(const [key,label] of [["market","РЫНОК"],["forecasts","ПРОГНОЗЫ"],["stats","СТАТИСТИКА"]]){
    const panel=document.createElement("section");
    panel.className="gold-tab-panel";
    panel.dataset.panel=key;
    panel.id="gold-panel-"+key;
    panel.setAttribute("role","tabpanel");
    panels[key]=panel;
    const button=document.createElement("button");
    button.type="button";button.className="gold-tab";
    button.textContent=label;button.dataset.tab=key;
    button.setAttribute("role","tab");button.setAttribute("aria-controls",panel.id);
    button.setAttribute("aria-selected",key==="market"?"true":"false");
    button.tabIndex=key==="market"?0:-1;
    nav.append(button);
  }

  const statsCard=document.createElement("section");
  statsCard.className="card forecast-card";
  const statsTitle=document.createElement("div");
  statsTitle.className="card-title";
  const statsLabel=document.createElement("small");
  statsLabel.textContent="ТОЧНОСТЬ ЛОКАЛЬНЫХ SHADOW-ПРОГНОЗОВ";
  statsTitle.append(statsLabel);statsCard.append(statsTitle);
  const localSummary=localCard.querySelector(".forecast-summary");
  const localNotes=localCard.querySelectorAll(".forecast-note");
  if(localSummary)statsCard.append(localSummary);
  if(localNotes[0])statsCard.append(localNotes[0]);

  const serverSummary=byId("server-forecast-count");
  if(serverSummary){
    const serverStats=document.createElement("section");
    serverStats.className="card forecast-card";
    const title=document.createElement("div");title.className="card-title";
    const label=document.createElement("small");label.textContent="ИСХОДЫ СЕРВЕРНЫХ GOLD-ПРОГНОЗОВ";
    title.append(label);serverStats.append(title,serverSummary);
    panels.stats.append(statsCard,serverStats);
  }else panels.stats.append(statsCard);

  marketNodes.forEach(node=>panels.market.append(node));
  panels.forecasts.append(serverCard,localCard);
  nav.addEventListener("click",event=>{
    const button=event.target.closest("[data-tab]");
    if(!button)return;
    const selected=button.dataset.tab;
    for(const tab of nav.querySelectorAll("[data-tab]")){
      const active=tab===button;
      tab.classList.toggle("active",active);
      tab.setAttribute("aria-selected",active?"true":"false");
      tab.tabIndex=active?0:-1;
    }
    for(const [key,panel] of Object.entries(panels))panel.hidden=key!==selected;
    if(selected==="market")requestAnimationFrame(()=>draw());
  });
  nav.addEventListener("keydown",event=>{
    const current=event.target.closest('[role="tab"]');
    if(!current)return;
    const tabs=[...nav.querySelectorAll('[role="tab"]')];
    const index=tabs.indexOf(current);
    let nextIndex=null;
    if(event.key==="ArrowRight")nextIndex=(index+1)%tabs.length;
    else if(event.key==="ArrowLeft")nextIndex=(index-1+tabs.length)%tabs.length;
    else if(event.key==="Home")nextIndex=0;
    else if(event.key==="End")nextIndex=tabs.length-1;
    if(nextIndex===null)return;
    event.preventDefault();
    tabs[nextIndex].focus();
    tabs[nextIndex].click();
  });
  const first=nav.querySelector('[data-tab="market"]');
  first.classList.add("active");
  main.prepend(nav);
  main.append(panels.market,panels.forecasts,panels.stats);
  for(const [key,panel] of Object.entries(panels))panel.hidden=key!=="market";
  main.dataset.tabsReady="true";
}
function loadPaperLedger(){
  const status=$("#paper-status"),active=$("#paper-active"),history=$("#paper-history");
  if(!status||!active||!history)return;
  status.textContent="ДВИЖОК ВЫКЛЮЧЕН";
  status.className="tag warn";
  active.textContent="Виртуальная торговля намеренно отключена. Серверный сбор рынка и исследовательские прогнозы работают отдельно; виртуальные сделки, баланс и PnL сейчас не рассчитываются.";
  $("#paper-balance").textContent="—";
  $("#paper-start").textContent="100 USDT · план";
  $("#paper-pnl").textContent="—";
  $("#paper-closed").textContent="—";
  $("#paper-hit-rate").textContent="—";
  history.textContent="Виртуальный журнал не активирован. Это не ошибка подключения и не потеря данных.";
}

const SERVER_FORECAST_REASONS = {
  LOW_CONVICTION: "слабый технический уклон",
  CONTRACT_SPECS_UNAVAILABLE: "нет подтверждённых параметров контракта",
  SPREAD_TOO_WIDE: "слишком широкий спред",
  STALE_BID_ASK: "устаревшая котировка Bid/Ask",
  POSITION_BELOW_CONTRACT_MINIMUM: "минимальный размер контракта не соблюдён"
};
function describeServerForecastReason(reason) {
  const key=String(reason||"");
  return SERVER_FORECAST_REASONS[key]||"условия допуска не выполнены";
}
let serverForecastOffset=0,serverForecastTotal=0,serverForecastBusy=false,serverForecastReloadPending=false;
function renderServerForecastSummary(data){
  const status=$("#server-forecast-status"),history=$("#server-forecast-history");
  const count=$("#server-forecast-count"),more=$("#server-forecast-load-more");
  if(!status||!history)return;
  serverForecastTotal=Number(data.total);
  const shown=history.querySelectorAll(".forecast-row").length;
  status.textContent="СЕРВЕР · "+shown+" / "+serverForecastTotal;
  status.className="tag "+(serverForecastTotal?"good":"warn");
  if(count){
    const summary=data.signal_outcome_summary||{};
    count.textContent="Загружено "+shown+" из "+serverForecastTotal+
      " · TP "+Number(summary.TP_HIT||0)+
      " · SL "+Number(summary.SL_HIT||0)+
      " · вход не сработал "+Number(summary.NOT_TRIGGERED||0)+
      " · ожидают "+Number(summary.PENDING||0)+
      " · неоднозначные/пропуски "+(Number(summary.AMBIGUOUS||0)+Number(summary.DATA_GAP||0))+
      ". Список обновляется автоматически каждые 30 секунд. Результаты считаются по закрытым M1 OHLC; неоднозначные случаи не засчитываются как победа или убыток.";
  }
  if(more)more.hidden=serverForecastOffset>=serverForecastTotal;
}
async function refreshServerForecastSummary(){
  if(!isGoldMarket()||!PAPER_API||serverForecastBusy||document.visibilityState!=="visible")return;
  const requestMarketId=marketRequestId;
  try{
    const response=await fetch(PAPER_API+"/api/forecasts?limit=1&offset=0",{headers:{Accept:"application/json"},cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(requestMarketId!==marketRequestId||!isGoldMarket()||document.visibilityState!=="visible")return;
    if(!response.ok||data.error||data.symbol!==CONTRACT_SYMBOL||!Number.isFinite(Number(data.total)))return;
    renderServerForecastSummary(data);
  }catch(_){/* Keep the already-rendered history intact during transient refresh errors. */}
}
const ENTRY_CHECK_REASONS={
  FORECAST_NOT_SIGNAL:"Это не торговый сигнал.",
  FORECAST_EXPIRED:"Сигнал устарел. НЕ ВХОДИТЬ.",
  CONTRACT_SPECS_UNAVAILABLE:"Нет спецификации контракта. НЕ ВХОДИТЬ.",
  CONTRACT_SPECS_STALE:"Спецификация контракта устарела. НЕ ВХОДИТЬ.",
  CONTRACT_SPECS_INCOMPLETE:"Не хватает обязательных параметров контракта. НЕ ВХОДИТЬ.",
  FUNDING_DATA_INVALID:"Биржа вернула некорректные данные funding. НЕ ВХОДИТЬ.",
  FUNDING_DATA_STALE:"Данные funding устарели. НЕ ВХОДИТЬ.",
  FUNDING_SETTLEMENT_WITHIN_HOLD_WINDOW:"Возможна выплата funding до конца контрольного окна. Следующая ставка заранее неизвестна. НЕ ВХОДИТЬ.",
  VWAP_OUTSIDE_ENTRY_ZONE:"Расчётная средняя цена исполнения по стакану вышла за допустимую зону входа. НЕ ВХОДИТЬ.",
  INVALID_TP_SL_GEOMETRY_AFTER_VWAP:"После учёта средней цены исполнения TP/SL больше не образуют корректную сделку. НЕ ВХОДИТЬ.",
  GOLD_MARKET_NOT_OPEN:"Регулярная торговая сессия закрыта. НЕ ВХОДИТЬ.",
  EXCHANGE_CLOCK_UNTRUSTED:"Не удалось проверить часы биржи. НЕ ВХОДИТЬ.",
  QUOTE_STALE:"Котировка устарела. НЕ ВХОДИТЬ.",
  QUOTE_EVENT_STALE:"Событие котировки устарело. НЕ ВХОДИТЬ.",
  DEPTH_STALE:"Стакан устарел. НЕ ВХОДИТЬ.",
  DEPTH_EVENT_STALE:"Время обновления стакана устарело. НЕ ВХОДИТЬ.",
  DEPTH_QUOTE_MISMATCH:"Котировка не совпадает со стаканом. НЕ ВХОДИТЬ.",
  SPREAD_TOO_WIDE:"Слишком широкий спред. НЕ ВХОДИТЬ.",
  PRICE_OUTSIDE_ENTRY_ZONE:"Цена ушла из зоны входа. НЕ ВХОДИТЬ.",
  INVALID_TP_SL_GEOMETRY:"Некорректное соотношение TP/SL. НЕ ВХОДИТЬ.",
  BINGX_VALIDATION_UNAVAILABLE:"Биржа временно не отвечает. НЕ ВХОДИТЬ.",
  INVALID_BINGX_BOOK_TICKER:"Некорректная котировка биржи. НЕ ВХОДИТЬ.",
  INVALID_BINGX_DEPTH:"Некорректный стакан биржи. НЕ ВХОДИТЬ."
};
function formatGoldPrice(value){
  const n=Number(value);
  return Number.isFinite(n)?n.toFixed(2):"—";
}
async function checkEntryForecast(forecastId,notionalInput,button,status){
  if(!PAPER_API){status.className="entry-check-result warn";status.textContent="Проверка недоступна: серверный GOLD API отключён в изолированном предпросмотре.";return;}
  const checkRun=String((Number(status.dataset.checkRun)||0)+1);
  status.dataset.checkRun=checkRun;
  button.disabled=true;
  button.textContent="ПРОВЕРЯЕМ…";
  status.className="entry-check-result warn";
  status.textContent="Запрашиваем свежие Bid/Ask и стакан BingX. Это займёт несколько секунд.";
  const notionalUsdt=Number(notionalInput?.value);
  if(!Number.isFinite(notionalUsdt)||notionalUsdt<2||notionalUsdt>5000){
    status.className="entry-check-result bad";
    status.textContent="НЕ ВХОДИТЬ · укажи сумму позиции от 2 до 5 000 USDT.";
    button.disabled=false;
    button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
    return;
  }
  const tg=window.Telegram?.WebApp;
  if(!tg?.initData){
    status.className="entry-check-result bad";
    status.textContent="ПРОВЕРКА ДОСТУПНА ТОЛЬКО В TELEGRAM · открой Mini App из бота.";
    button.disabled=false;
    button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
    return;
  }
  tg.ready?.();
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(PAPER_API+"/api/entry-check",{
      method:"POST",
      headers:{"Content-Type":"application/json","Accept":"application/json"},
      body:JSON.stringify({forecastId,notionalUsdt,initData:tg.initData}),
      cache:"no-store",
      signal:controller.signal
    });
    const data=await response.json().catch(()=>({}));
    if(response.status===401){
      status.className="entry-check-result bad";
      status.textContent="ДАННЫЕ TELEGRAM УСТАРЕЛИ · полностью закрой Mini App и открой её заново из бота.";
      button.disabled=false;
      button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
      return;
    }
    if(response.status===429){
      const retryAfter=Math.max(1,Math.min(60,Number(response.headers.get("Retry-After")||data.retry_after_seconds)||10));
      status.className="entry-check-result warn";
      status.textContent="ЧАСТЫЕ ПРОВЕРКИ · повторить можно через "+retryAfter+" сек. Это ограничение защищает доступность BingX.";
      button.textContent="ПОВТОРИТЬ ПОЗЖЕ";
      button.disabled=true;
      window.setTimeout(()=>{
        if(status.dataset.checkRun!==checkRun)return;
        button.disabled=false;
        button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
      },retryAfter*1000);
      return;
    }
    if(!response.ok&&!data.reason)throw new Error(data.error||"HTTP_"+response.status);
    if(data.ok===true){
      status.className="entry-check-result bad";
      status.textContent="НЕ ВХОДИТЬ · котировка и стакан проверены, но комиссии, проскальзывание и funding ещё не рассчитаны. Это НЕ допуск к сделке. "+
        (data.side==="LONG"?"LONG по Ask":"SHORT по Bid")+
        " · Bid "+formatGoldPrice(data.bid)+" · Ask "+formatGoldPrice(data.ask)+
        " · расчётная цена "+formatGoldPrice(data.executableEntry)+
        " · спред "+formatGoldPrice(data.spread)+
        " · возраст котировки "+Math.round(data.quoteAgeMs)+" мс.";
      button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
      button.disabled=false;
      window.setTimeout(()=>{
        if(status.dataset.checkRun!==checkRun)return;
        status.className="entry-check-result bad";
        status.textContent="ПРОВЕРКА УСТАРЕЛА · снимок цены и стакана больше не актуален. НЕ ВХОДИТЬ.";
      },1000);
      return;
    }
    const reason=String(data.reason||data.error||"ENTRY_CHECK_UNAVAILABLE");
    status.className="entry-check-result bad";
    const position=data.position;
    const funding=data.funding;
    const fundingInfo=funding
      ?" · последняя ставка funding "+(Number.isFinite(funding.latestFundingRate)?(funding.latestFundingRate*100).toFixed(4)+"%":"НЕТ ДАННЫХ")+
        " · до расчётного funding "+Math.max(0,Math.round((funding.nextFundingTime-Date.now())/60000))+" мин"+
        " · это последняя опубликованная ставка, не прогноз следующей."
      :"";
    const estimate=position
      ?" · позиция "+Number(position.actualNotionalUsdt).toFixed(2)+" USDT · контрактов "+position.contractQuantity+
        " · VWAP "+formatGoldPrice(position.estimatedEntryVwap)+
        " · входное проскальзывание "+formatGoldPrice(position.entrySlippagePerUnit)+
        " · валовый R/R по VWAP "+Number(position.grossRewardRiskAtVwap).toFixed(2)+
        " (без комиссий и выхода)"+
        " · публичная taker-комиссия "+(Number.isFinite(position.publicTakerFeeRate)?(position.publicTakerFeeRate*100).toFixed(3)+"%":"НЕТ ДАННЫХ")+
        " · выходное проскальзывание/funding не покрыты."
      :"";
    status.textContent=(ENTRY_CHECK_REASONS[reason]||("НЕ ВХОДИТЬ · "+reason))+estimate+fundingInfo+
      (data.retryable?" Можно повторить проверку, когда источник восстановится.":"");
    button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
    button.disabled=!data.retryable;
  }catch(error){
    status.className="entry-check-result bad";
    status.textContent="НЕ ВХОДИТЬ · Проверка недоступна: "+(error.name==="AbortError"?"истекло время ожидания.":error.message);
    button.textContent="ПОВТОРИТЬ ПРОВЕРКУ";
    button.disabled=false;
  }finally{
    clearTimeout(timeout);
  }
}
async function loadServerForecasts(append=false){
  const status=$("#server-forecast-status"),history=$("#server-forecast-history");
  if(!isGoldMarket()){if(status){status.textContent="ТОЛЬКО GOLD";status.className="tag warn";}if(history)history.textContent="Серверные GOLD-прогнозы не относятся к выбранному крипторынку.";return;}
  const count=$("#server-forecast-count"),more=$("#server-forecast-load-more");
  if(!status||!history)return;
   if(serverForecastBusy){serverForecastReloadPending=true;return;}
   const requestMarketId=marketRequestId,requestedSymbol=activeSymbol;
  if(!PAPER_API){status.textContent="API НЕ НАСТРОЕН";return;}
  if(!append)serverForecastOffset=0;
  serverForecastBusy=true;
  if(more)more.disabled=true;
  try{
    const response=await fetch(PAPER_API+"/api/forecasts?limit=20&offset="+serverForecastOffset,{headers:{Accept:"application/json"},cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(requestMarketId!==marketRequestId||requestedSymbol!==activeSymbol||!isGoldMarket())return;
    if(!response.ok||data.error)throw new Error(data.error||"HTTP_"+response.status);
    if(data.symbol!==CONTRACT_SYMBOL||!Array.isArray(data.items)||!Number.isFinite(Number(data.total)))throw new Error("INVALID_SERVER_FORECAST_RESPONSE");
    if(!append)history.replaceChildren();
    for(const f of data.items){
      const row=document.createElement("div");row.className="forecast-row";
      const left=document.createElement("div"),right=document.createElement("div");
      const title=document.createElement("b"),detail=document.createElement("small"),result=document.createElement("b");
      const side=f.side==="LONG"?"LONG":f.side==="SHORT"?"SHORT":"UNKNOWN";
      const payload=(()=>{try{return JSON.parse(f.payload_json||"{}");}catch{return {};}})();
      const score=Number(f.score);
      const scoreLabel=Number.isFinite(score)?" · уклон "+(score>0?"+":"")+score.toFixed(2):"";
      title.textContent=side+" · "+fmt(Number(payload.referencePrice));
      detail.textContent=new Date(Number(f.created_at)).toLocaleString("ru-RU")+" · "+String(f.model_version||"")+" · до "+new Date(Number(f.expires_at)).toLocaleTimeString("ru-RU")+scoreLabel;
      const outcomeLabels={PENDING:"ОЖИДАНИЕ ИСХОДА",TP_HIT:"TP · ЦЕЛЬ ДОСТИГНУТА",SL_HIT:"SL · СТОП ДОСТИГНУТ",NOT_TRIGGERED:"ВХОД НЕ СРАБОТАЛ",EXPIRED:"СРОК ИСТЁК",AMBIGUOUS:"НЕОДНОЗНАЧНО · ИСКЛЮЧЕНО",DATA_GAP:"НЕТ ПОЛНЫХ ДАННЫХ"};
      result.textContent=(f.status==="SIGNAL"?"СИГНАЛ":"НАБЛЮДЕНИЕ")+" · "+String(outcomeLabels[f.outcome_status]||"ИСХОД НЕ ЗАПИСАН");
      result.className=f.status==="SIGNAL"?"good":"warn";
      left.append(title,detail);
      right.append(result);
      if(f.status==="SIGNAL"&&(!f.outcome_status||f.outcome_status==="PENDING")){
        const checkButton=document.createElement("button");
        checkButton.type="button";
        checkButton.className="entry-check-button";
        const notionalInput=document.createElement("input");
        notionalInput.type="number";
        notionalInput.min="2";
        notionalInput.max="5000";
        notionalInput.step="0.01";
        notionalInput.inputMode="decimal";
        notionalInput.placeholder="Сумма позиции, USDT";
        notionalInput.setAttribute("aria-label","Сумма позиции в USDT");
        notionalInput.className="entry-notional-input";
        const checkStatus=document.createElement("small");
        checkStatus.className="entry-check-result";
        if(Number(f.expires_at)<=Date.now()){
          checkButton.textContent="СИГНАЛ УСТАРЕЛ";
          checkButton.disabled=true;
          checkStatus.textContent="НЕ ВХОДИТЬ · срок прогноза истёк.";
          checkStatus.classList.add("bad");
        }else{
          checkButton.textContent="ПРОВЕРИТЬ ВХОД";
          checkButton.addEventListener("click",()=>checkEntryForecast(f.forecast_id,notionalInput,checkButton,checkStatus));
        }
        right.append(notionalInput,checkButton,checkStatus);
      }
      row.append(left,right);history.append(row);
    }
    serverForecastOffset=Number(data.next_offset??(serverForecastOffset+data.items.length));
    if(!data.items.length&&serverForecastOffset===0)history.textContent="Сервер ещё не записал ни одного прогноза.";
    renderServerForecastSummary(data);
  }catch(error){
    if(requestMarketId!==marketRequestId||requestedSymbol!==activeSymbol||!isGoldMarket())return;
    status.textContent=error.message==="d1_binding_missing"?"D1 НЕ ПОДКЛЮЧЕН":"СЕРВЕР НЕДОСТУПЕН";
    status.className="tag warn";
    if(!append)history.textContent="Серверная история пока недоступна: "+error.message;
    if(count)count.textContent="Ошибка загрузки серверной истории: "+error.message;
  }finally{
    serverForecastBusy=false;
    if(more)more.disabled=false;
    if(serverForecastReloadPending){
      serverForecastReloadPending=false;
      if(isGoldMarket())queueMicrotask(()=>loadServerForecasts(false));
    }
  }
}
$("#server-forecast-load-more")?.addEventListener("click",()=>loadServerForecasts(true));
async function setupTelegramAlerts(){
  const subscribe=$("#telegram-alert-subscribe"),unsubscribe=$("#telegram-alert-unsubscribe"),status=$("#telegram-alert-status");
  const controls=subscribe?.closest(".telegram-alert-controls");if(!isGoldMarket()){if(controls)controls.hidden=true;return;}if(controls)controls.hidden=false;
  if(!subscribe||!unsubscribe||!status)return;
  const tg=window.Telegram?.WebApp;
  if(!tg?.initData){status.textContent="Открой Mini App внутри Telegram, чтобы подключить личные уведомления.";return;}
  tg.ready();
  if(!PAPER_API){status.textContent="Сервер GOLD-уведомлений ещё не подключён к интерфейсу.";return;}
  const send=async(path)=>{
    const response=await fetch(PAPER_API+path,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({initData:tg.initData}),cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok!==true){
      const message=response.status===401
        ?"Данные Telegram устарели. Полностью закрой Mini App и открой её заново из бота."
        :(data.error||"HTTP_"+response.status);
      throw new Error(message);
    }
    return data;
  };
  subscribe.disabled=false;unsubscribe.disabled=false;
  subscribe.addEventListener("click",async()=>{
    subscribe.disabled=unsubscribe.disabled=true;status.textContent="Подключаем уведомления…";
    try{await send("/api/telegram/subscribe");status.textContent="Уведомления включены. Бот сможет присылать новые GOLD-прогнозы."; }
    catch(error){status.textContent="Не удалось включить уведомления: "+error.message;}
    finally{subscribe.disabled=unsubscribe.disabled=false;}
  });
  unsubscribe.addEventListener("click",async()=>{
    subscribe.disabled=unsubscribe.disabled=true;status.textContent="Отключаем уведомления…";
    try{await send("/api/telegram/unsubscribe");status.textContent="Уведомления отключены."; }
    catch(error){status.textContent="Не удалось отключить уведомления: "+error.message;}
    finally{subscribe.disabled=unsubscribe.disabled=false;}
  });
}
async function loadContract(){const requestId=++marketRequestId,requestedSymbol=activeSymbol,isGold=requestedSymbol===CONTRACT_SYMBOL;try{contractVerified=false;candles=[];analysis=null;chartForecast=null;lastDepth=null;lastTrades=null;tradeRequestId++;renderMarketBehavior();canvas.width=canvas.width;$("#last-price").textContent="—";$("#price-stamp").textContent="ПРОВЕРКА РЫНКА";$("#chart-meta").textContent="—";$("#quote-bid").textContent=$("#quote-ask").textContent=$("#quote-spread").textContent=$("#quote-age").textContent="—";$("#quote-status").textContent="ПРОВЕРКА РЫНКА";$("#quote-status").className="tag warn";$("#quote-note").textContent="Котировка очищена при смене рынка. Ожидается новая проверка контракта и свежести данных.";$("#spread").textContent=$("#atr").textContent=$("#volume").textContent=$("#momentum-score").textContent=$("#vwap-score").textContent=$("#breakout-score").textContent="—";$("#regime").textContent="Недостаточно данных";$("#regime-tag").textContent="ОЖИДАНИЕ";$("#regime-detail").textContent="После получения проверенных свечей оценим режим рынка.";renderMovementEvents();$("#market-title").textContent=MARKET_OPTIONS.find(x=>x.symbol===requestedSymbol)?.label||requestedSymbol;$("#market-subtitle").textContent=isGold?"ИССЛЕДОВАНИЕ ЗОЛОТА · 5–10 МИНУТ":"КРИПТОРЫНКИ · ТОЛЬКО НАБЛЮДЕНИЕ";$("#market-disclaimer").textContent=isGold?"Это изолированный исследовательский модуль. Он не выставляет ордера, не выбирает плечо, не управляет позициями и не подключён к личному торговому аккаунту. Экспериментальные LONG / SHORT shadow-прогнозы GOLD не являются рекомендацией к сделке.":"Для SOL, SUI и ETH отображаются только публичные рыночные данные, график, стакан и описательные характеристики свечей. GOLD-модель, её LONG / SHORT прогнозы и виртуальный журнал на крипторынки не переносятся. Исполнение, прибыльность и торговое преимущество не подтверждены.";$("#quote-label").textContent=isGold?"ИСПОЛНЯЕМАЯ КОТИРОВКА BINGX":"BEST BID / ASK · СНИМОК СТАКАНА · НЕ ИСПОЛНЕНИЕ";$("#bias").closest(".bias-card").hidden=true;$("#paper-status").closest(".paper-ledger-card").hidden=true;$("#server-forecast-status").closest(".forecast-card").hidden=true;$("#forecast-status").closest(".forecast-card").hidden=true;const pendingTelegramControls=$("#telegram-alert-subscribe")?.closest(".telegram-alert-controls");if(pendingTelegramControls)pendingTelegramControls.hidden=true;$("#chart-empty").hidden=false;$("#chart-empty").textContent="Загружаем данные выбранного рынка…";if(isGold){const data=await get("/api/v1/gold/contract");if(requestId!==marketRequestId||requestedSymbol!==activeSymbol)return;if(data.symbol!==CONTRACT_SYMBOL)throw new Error("Биржа вернула другой API symbol");if(data.display_name&&!String(data.display_name).toUpperCase().includes("GOLD"))throw new Error("Название контракта не совпадает с GOLD");contractVerified=true;$("#contract-status").textContent="Контракт подтверждён: "+(data.display_name||data.symbol)+" · "+data.symbol;}else{if(!["SOL-USDT","SUI-USDT","ETH-USDT"].includes(requestedSymbol))throw new Error("Рынок не входит в разрешённый список");contractVerified=true;$("#contract-status").textContent="Публичный рынок BingX · "+requestedSymbol+" · исследовательское наблюдение, без торгового допуска";}if(requestId!==marketRequestId||requestedSymbol!==activeSymbol)return;$("#market-title").textContent=MARKET_OPTIONS.find(x=>x.symbol===requestedSymbol)?.label||requestedSymbol;$("#market-subtitle").textContent=isGold?"ИССЛЕДОВАНИЕ ЗОЛОТА · 5–10 МИНУТ":"КРИПТОРЫНКИ · ТОЛЬКО НАБЛЮДЕНИЕ";$("#bias").closest(".bias-card").hidden=!isGold;$("#paper-status").closest(".paper-ledger-card").hidden=!isGold;$("#server-forecast-status").closest(".forecast-card").hidden=!isGold;$("#forecast-status").closest(".forecast-card").hidden=!isGold;$("#market-disclaimer").textContent=isGold?"Это изолированный исследовательский модуль. Он не выставляет ордера, не выбирает плечо, не управляет позициями и не подключён к личному торговому аккаунту. Экспериментальные LONG / SHORT shadow-прогнозы GOLD не являются рекомендацией к сделке.":"Для SOL, SUI и ETH отображаются только публичные рыночные данные, график, стакан и описательные характеристики свечей. GOLD-модель, её LONG / SHORT прогнозы и виртуальный журнал на крипторынки не переносятся. Исполнение, прибыльность и торговое преимущество не подтверждены.";$("#quote-label").textContent=isGold?"ИСПОЛНЯЕМАЯ КОТИРОВКА BINGX":"BEST BID / ASK · СНИМОК СТАКАНА · НЕ ИСПОЛНЕНИЕ";$("#last-price").textContent="—";$("#price-stamp").textContent="ЗАГРУЗКА";setQuality("ИСТОЧНИК","OK");await Promise.all([loadCandles(),loadDepth(),loadQuote(),loadTrades()]);if(requestId!==marketRequestId||requestedSymbol!==activeSymbol)return;renderForecastStream();loadServerForecasts();const telegramControls=$("#telegram-alert-subscribe")?.closest(".telegram-alert-controls");if(telegramControls)telegramControls.hidden=!isGold;}catch(e){if(requestId!==marketRequestId||requestedSymbol!==activeSymbol)return;contractVerified=false;$("#contract-status").textContent="Контракт не подтверждён: "+e.message;$("#price-stamp").textContent="НЕТ ДАННЫХ · КОНТРАКТ НЕ ПОДТВЕРЖДЁН";$("#quote-status").textContent="КОНТРАКТ НЕ ПРОВЕРЕН";$("#quote-status").className="tag warn";$("#quote-note").textContent="Котировка заблокирована: контракт не подтверждён. Предыдущие значения очищены.";$("#chart-empty").hidden=false;$("#chart-empty").textContent="Данные заблокированы до проверки точного контракта BingX.";setQuality("ИСТОЧНИК","ОШИБКА");setQuality("СВЕЧИ","НЕТ ДАННЫХ");setQuality("СТАКАН","НЕТ ДАННЫХ");}}
function refreshVisibleMarketData(){
 if(document.visibilityState!=="visible"||!contractVerified)return;
 loadCandles();loadDepth();loadQuote();
 if(isGoldMarket()&&PAPER_API)refreshServerForecastSummary();
}
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState==="hidden"){
  candleRequestId++;depthRequestId++;quoteRequestId++;
  $("#quote-status").textContent="ПАУЗА · WEBVIEW СКРЫТ";$("#quote-status").className="tag warn";
  $("#quote-bid").textContent=$("#quote-ask").textContent=$("#quote-spread").textContent=$("#quote-age").textContent="—";
  $("#quote-note").textContent="Telegram WebView находится в фоне. Последняя котировка скрыта до получения нового проверенного снимка.";
  $("#price-stamp").textContent="ПАУЗА · КОТИРОВКА НЕ АКТУАЛЬНА";
  return;
 }
 refreshVisibleMarketData();
});
window.addEventListener("pageshow",refreshVisibleMarketData);
window.addEventListener("offline",()=>{
 candleRequestId++;depthRequestId++;quoteRequestId++;
 $("#quote-status").textContent="НЕТ СЕТИ";$("#quote-status").className="tag warn";
 $("#quote-bid").textContent=$("#quote-ask").textContent=$("#quote-spread").textContent=$("#quote-age").textContent="—";
 $("#quote-note").textContent="Соединение отсутствует. Последняя исполняемая котировка скрыта до получения нового снимка BingX.";
 $("#price-stamp").textContent="НЕТ СЕТИ · ПОСЛЕДНИЙ СНИМОК УСТАРЕВАЕТ";
});
window.addEventListener("online",refreshVisibleMarketData);
setupGoldTabs();
const goldBottomNav=document.querySelector(".gold-bottom-nav");
if(goldBottomNav){
  goldBottomNav.querySelectorAll("[data-gold-nav]").forEach(button=>button.addEventListener("click",()=>{
    const target=button.dataset.goldNav;
    goldBottomNav.querySelectorAll("a,button").forEach(item=>item.classList.toggle("active",item===button));
    document.querySelector('.gold-tab[data-tab="market"]')?.click();
    const destination=target==="chart"?"#chart-card":"#movement-event-list";
    requestAnimationFrame(()=>document.querySelector(destination)?.scrollIntoView({behavior:"smooth",block:"start"}));
  }));
}
const marketSelect=$("#market-select");if(marketSelect){marketSelect.value=activeSymbol;marketSelect.addEventListener("change",()=>{const next=marketSelect.value;if(!MARKET_OPTIONS.some(x=>x.symbol===next))return;activeSymbol=next;interval="1m";displayedInterval="1m";$("#timeframes").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.interval==="1m"));loadContract();});}
const globalMarketButtons=document.querySelectorAll("[data-global-market]");
function syncGlobalMarket(){globalMarketButtons.forEach(button=>button.classList.toggle("active",button.dataset.globalMarket===(isGoldMarket()?"GOLD":activeSymbol.split("-")[0])));}
globalMarketButtons.forEach(button=>button.addEventListener("click",()=>{const market=button.dataset.globalMarket;if(market==="ALL"){location.href="../";return;}if(market==="BTC"){location.href="../?market=BTC-USDT&tab=chart";return;}const symbol=market==="GOLD"?CONTRACT_SYMBOL:market+"-USDT";if(!MARKET_OPTIONS.some(x=>x.symbol===symbol))return;if(marketSelect){marketSelect.value=symbol;marketSelect.dispatchEvent(new Event("change"));syncGlobalMarket();}}));
syncGlobalMarket();
setQuality("ИСТОЧНИК","ОЖИДАНИЕ");setQuality("СВЕЧИ","ОЖИДАНИЕ");setQuality("СТАКАН","ОЖИДАНИЕ");
setInterval(()=>{if(isGoldMarket()){loadServerForecasts(false);refreshServerForecastSummary();}},30000);loadContract();setupTelegramAlerts();loadPaperLedger();setInterval(()=>{if(contractVerified)loadCandles();},15000);setInterval(()=>{if(contractVerified)loadDepth();},5000);setInterval(()=>{if(contractVerified)loadTrades();},5000);setInterval(()=>{if(contractVerified)loadQuote();},2000);
