// GOLD chart UX checkpoint: clean-by-default chart with OHLCV crosshair and compact mode.
import {analyze} from "./engine.js";
import {FORECAST_KEY,createDirectionalForecast,resolveDirectionalForecasts,summarizeForecasts} from "./forecast-stream.js";
import {initPositionMonitor} from "./position-monitor-ui.js";
const API=(document.querySelector('meta[name="gold-api"]')?.content||"").replace(/\/$/,"");
const PAPER_API=(document.querySelector('meta[name="gold-paper-api"]')?.content||"").replace(/\/$/,"");
const CONTRACT_SYMBOL="NCCOGOLD2USD-USDT"; // Candidate from BingX contract metadata research; verified against live contract endpoint before use.
const $=s=>document.querySelector(s),canvas=$("#chart"),ctx=canvas.getContext("2d");
let candles=[],monitorCandles=[],interval="1m",analysis=null,monitorAnalysis=null,monitorClosedCandleTime=null,latestQuote=null,positionMonitorUpdate=()=>{},contractVerified=false,fullscreen=false,show={ema9:false,ema21:false,ema50:false,vwap:false,levels:true,structure:true,scenario:true,trendlines:false,volume:true},lastDepth=null,chartState={visibleBars:90,crosshair:null};
const fmt=n=>Number.isFinite(n)?new Intl.NumberFormat("en-US",{maximumFractionDigits:3}).format(n):"—";
async function get(path){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(API+path,{headers:{Accept:"application/json"},cache:"no-store",signal:controller.signal});const j=await r.json();if(!r.ok||j.error)throw new Error(j.error||"HTTP "+r.status);return j;}finally{clearTimeout(timeout);}}
async function getPaper(path){if(!PAPER_API)throw new Error("PAPER_API_NOT_CONFIGURED");const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(PAPER_API+path,{headers:{Accept:"application/json"},cache:"no-store",signal:controller.signal});const j=await r.json();if(!r.ok||j.error)throw new Error(j.error||"HTTP "+r.status);return j;}finally{clearTimeout(timeout);}}
function setQuality(name,state){const el=[...$(".quality").children].find(x=>x.textContent.startsWith(name));if(!el)return;el.className=state==="OK"?"good":state==="ОШИБКА"?"bad":"warn";el.textContent=name+": "+state;}
async function loadCandles(){if(!contractVerified)return;try{const data=await get("/api/v1/gold/klines?interval="+interval+"&limit=240");if(data.symbol!==CONTRACT_SYMBOL||!Array.isArray(data.items)||data.items.length<55)throw new Error("Неподтверждённый контракт или неполная история");candles=data.items.map(x=>({time:Number(x.time),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)})).filter(x=>Object.values(x).every(Number.isFinite)&&x.low>0&&x.high>=Math.max(x.open,x.close)&&x.low<=Math.min(x.open,x.close));if(candles.length<55)throw new Error("Недостаточно корректных свечей");contractVerified=true;$("#contract-status").textContent="Контракт подтверждён: "+data.symbol+" · API symbol BingX";$("#last-price").textContent=fmt(candles.at(-1).close);$("#price-stamp").textContent="СВЕЧА "+new Date(candles.at(-1).time).toLocaleTimeString("ru-RU");setQuality("СВЕЧИ","OK");$("#chart-empty").hidden=true;analysis=analyze(candles);renderAnalysis();if(interval==="1m")renderForecastStream();draw();$("#chart-meta").textContent=candles.length+" свечей · "+interval+" · "+new Date().toLocaleTimeString("ru-RU");}catch(e){$("#chart-empty").hidden=false;$("#chart-empty").textContent="Свежие свечи временно недоступны: "+e.message;$("#contract-status").textContent="Контракт подтверждён; проблема получения свечей";setQuality("СВЕЧИ","ОШИБКА");}}
async function loadQuote(){if(!contractVerified)return;try{const q=await get("/api/v1/gold/quote");const bid=Number(q.bid),ask=Number(q.ask),age=Number(q.quote_age_ms);if(q.symbol!==CONTRACT_SYMBOL||!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<bid||!Number.isFinite(age)||age< -5000||age>10000)throw new Error("Некорректная или устаревшая котировка");$("#quote-bid").textContent=fmt(bid);$("#quote-ask").textContent=fmt(ask);$("#quote-spread").textContent=fmt(ask-bid);$("#quote-age").textContent=Math.max(0,age)+" мс";$("#quote-status").textContent="LIVE · СВЕЖАЯ";$("#quote-status").className="tag good";latestQuote={bid,ask,observedAt:Date.now()-age};positionMonitorUpdate(getPositionSnapshot());$("#quote-note").textContent="Источник: публичный стакан BingX · "+new Date(q.exchange_timestamp).toLocaleTimeString("ru-RU")+" · котировка не является подтверждением виртуального или реального исполнения.";}catch(e){const marketClosed=e.message==="gold_market_not_open";$("#quote-status").textContent=marketClosed?"РЫНОК ЗАКРЫТ / ПАУЗА":"НЕТ СВЕЖИХ ДАННЫХ";$("#quote-status").className="tag warn";$("#quote-note").textContent=marketClosed?"Расписание BingX не разрешает торговлю сейчас. Bid/Ask для виртуального исполнения заблокированы.":"Котировка заблокирована: "+e.message;$("#quote-bid").textContent=$("#quote-ask").textContent=$("#quote-spread").textContent=$("#quote-age").textContent="—";latestQuote=null;positionMonitorUpdate(getPositionSnapshot());}}
async function loadDepth(){try{const d=await get("/api/v1/gold/depth?limit=20");if(d.symbol!==CONTRACT_SYMBOL||!Number.isFinite(Date.parse(d.observed_at)))throw new Error("Некорректный снимок стакана");lastDepth=d;const bid=Number(d.bids[0]?.[0]),ask=Number(d.asks[0]?.[0]);$("#spread").textContent=Number.isFinite(bid)&&Number.isFinite(ask)?fmt(ask-bid):"—";setQuality("СТАКАН","OK");}catch(_){setQuality("СТАКАН","НЕТ ДАННЫХ");}}
async function loadMonitorCandles(){try{const data=await get("/api/v1/gold/klines?interval=1m&limit=80");if(data.symbol!==CONTRACT_SYMBOL||data.interval!=="1m"||!Array.isArray(data.items)||data.items.length<55)throw new Error("Недостаточно минутных свечей");monitorCandles=data.items.map(x=>({time:Number(x.time),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume)})).filter(x=>Object.values(x).every(Number.isFinite)&&x.low>0&&x.high>=Math.max(x.open,x.close)&&x.low<=Math.min(x.open,x.close));if(monitorCandles.length<55)throw new Error("Некорректные минутные свечи");const closed=monitorCandles.at(-2);if(!closed||Date.now()-(closed.time+60000)>120000)throw new Error("Последняя закрытая минутная свеча устарела");monitorAnalysis=analyze(monitorCandles.slice(0,-1));monitorClosedCandleTime=closed.time;positionMonitorUpdate(getPositionSnapshot());}catch(_){monitorAnalysis=null;monitorClosedCandleTime=null;positionMonitorUpdate(getPositionSnapshot());}}
function getPositionSnapshot(){return {quote:latestQuote,analysis:monitorAnalysis&&monitorClosedCandleTime!==null?{atr:monitorAnalysis.atr,closedCandleTime:monitorClosedCandleTime,structureInvalidated:positionSideInvalidated(monitorAnalysis),dataStale:false}:{dataStale:true},deposit:100};}
function positionSideInvalidated(a){const side=document.getElementById("position-side")?.textContent;return side==="LONG"?a.market?.trend==="DOWNTREND":side==="SHORT"?a.market?.trend==="UPTREND":false;}
function renderForecastStream(){
  const status=$("#forecast-status"),current=$("#forecast-current"),history=$("#forecast-history");
  try{
    const storage=window.localStorage;
    const resolved=resolveDirectionalForecasts({candles,now:Date.now(),storage});
    const created=interval==="1m"?createDirectionalForecast({candles,analysis,now:Date.now(),storage}):{ok:false,reason:"SELECT_1M_TIMEFRAME"};
    const rows=(created.rows||resolved.rows||[]).slice().sort((a,b)=>b.createdAt-a.createdAt);
    const stats=summarizeForecasts(rows);
    $("#forecast-total").textContent=String(stats.total);
    $("#forecast-resolved").textContent=String(stats.resolved);
    $("#forecast-pending").textContent=String(stats.pending);
    $("#forecast-gaps").textContent=String(stats.unresolvedDataGaps);
    $("#forecast-hit-rate").textContent=stats.hitRatePct===null?"—":stats.hitRatePct.toFixed(1)+"%";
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
      left.append(title,detail);right.append(result);row.append(left,right);history.append(row);
    }
    if(!rows.length)history.textContent="История прогнозов появится после первой пятиминутной границы.";
    if(!created.ok&&created.reason==="LOCAL_STORAGE_UNAVAILABLE")status.textContent="НЕТ ЛОКАЛЬНОГО ХРАНИЛИЩА";
  }catch(error){status.textContent="ОШИБКА ЖУРНАЛА";status.className="tag warn";current.textContent="Локальная история недоступна: "+error.message;}
}
function renderServerPaperState(state){
  const account=state.account||{},stats=state.stats||{},active=state.activeTrade;
  const balance=Number(account.balance_usdt),initial=Number(account.initial_balance_usdt);
  const pnl=Number(stats.netPnlUsdt||0),closed=Number(stats.closedTrades||0);
  $("#paper-server-balance").textContent=Number.isFinite(balance)?fmt(balance)+" USDT":"—";
  $("#paper-server-pnl").textContent=(pnl>0?"+":"")+fmt(pnl)+" USDT";
  $("#paper-server-pnl").className=pnl>0?"positive":pnl<0?"negative":"";
  $("#paper-server-closed").textContent=String(closed);
  $("#paper-server-winrate").textContent=stats.winRatePct==null?"—":Number(stats.winRatePct).toFixed(1)+"%";
  $("#paper-server-forecasts").textContent=String((state.forecasts||[]).length);
  $("#paper-server-status").textContent="СЕРВЕР · ПОДКЛЮЧЁН";
  $("#paper-server-status").className="tag good";
  if(active){
    const side=active.side||"—",status=active.status||"—";
    const entry=active.entry_price==null?NaN:Number(active.entry_price),notional=Number(active.position_notional_usdt||account.position_notional_usdt);
    const stop=Number(active.stop_loss),target=Number(active.take_profit);
    $("#paper-server-active").textContent=(side==="LONG"?"LONG":"SHORT")+" · "+(status==="OPEN"?"ВИРТУАЛЬНО ОТКРЫТА":"ОЖИДАНИЕ ВХОДА");
    $("#paper-server-detail").textContent="Номинал "+fmt(notional)+" USDT · вход "+(Number.isFinite(entry)?fmt(entry):"ожидается")+" · SL "+fmt(stop)+" · TP "+fmt(target)+(active.timeout_at?" · тайм-аут "+new Date(Number(active.timeout_at)).toLocaleTimeString("ru-RU"):"");
  }else{
    $("#paper-server-active").textContent="Нет активной виртуальной сделки";
    $("#paper-server-detail").textContent="Баланс "+fmt(balance)+" USDT из "+fmt(initial)+" USDT. Следующий прогноз создаётся сервером на пятиминутной границе.";
  }
  const history=$("#paper-server-history");history.replaceChildren();
  for(const trade of (state.trades||[]).slice(0,8)){
    const row=document.createElement("div");row.className="forecast-row";
    const left=document.createElement("div"),right=document.createElement("div");
    const title=document.createElement("b"),detail=document.createElement("small"),result=document.createElement("b");
    title.textContent=(trade.side||"—")+" · "+(trade.status||"—");
    detail.textContent=new Date(Number(trade.created_at)).toLocaleString("ru-RU")+" · номинал "+fmt(Number(trade.position_notional_usdt))+" USDT";
    const net=Number(trade.net_pnl_usdt||0);
    result.textContent=trade.status==="CLOSED"?(net>0?"+":"")+fmt(net)+" USDT · "+(trade.close_reason||"CLOSED"):trade.status;
    result.className=net>0?"positive":net<0?"negative":"";
    left.append(title,detail);right.append(result);row.append(left,right);history.append(row);
  }
  if(!(state.trades||[]).length)history.textContent="Закрытых и активных виртуальных сделок пока нет.";
}
async function loadServerPaperState(){
  try{
    const state=await getPaper("/api/paper/state?forecasts=20&trades=20");
    renderServerPaperState(state);
  }catch(error){
    $("#paper-server-status").textContent="ОЖИДАЕТ РАЗВЁРТЫВАНИЯ";
    $("#paper-server-status").className="tag warn";
    $("#paper-server-active").textContent="Серверный журнал пока недоступен";
    $("#paper-server-detail").textContent=error.message==="PAPER_API_NOT_CONFIGURED"
      ?"Не задан адрес серверного API."
      :"Сборщик или миграция D1 №3 ещё не активированы. "+error.message;
  }
}
function renderAnalysis(){if(!analysis?.ready)return;$("#regime").textContent=analysis.regime;$("#regime-tag").textContent="РАСЧЁТ ПО СВЕЧАМ";$("#regime-detail").textContent="Режим оценивается по ATR и структуре EMA; это не подтверждённый прогноз.";$("#atr").textContent=fmt(analysis.atr);$("#volume").textContent=fmt(candles.at(-1).volume);$("#bias").textContent=analysis.researchBias;$("#bias-detail").textContent="Сводный технический уклон без вероятности и без разрешения на вход. До независимого OOS-теста это только исследовательская оценка.";$("#momentum-score").textContent=analysis.scores.momentum.toFixed(2);$("#vwap-score").textContent=analysis.scores.vwap.toFixed(2);$("#breakout-score").textContent=analysis.scores.breakout.toFixed(2);const market=analysis.market||{};$("#market-structure").textContent=market.trend==="UPTREND"?"ВОСХОДЯЩАЯ":market.trend==="DOWNTREND"?"НИСХОДЯЩАЯ":"БОКОВАЯ";$("#market-event").textContent=market.event?market.event.kind+" · "+(market.event.side==="bullish"?"ВВЕРХ":"ВНИЗ"):"НЕТ ПОДТВЕРЖДЁННОГО ПРОБОЯ";const scenario=analysis.scenario;$("#scenario-summary").textContent=scenario?scenario.side+" · ориентир "+fmt(scenario.target)+" · отмена "+fmt(scenario.invalidation)+" · "+scenario.horizon:"Пока нет достаточно выраженного перевеса для направленного сценария.";$("#scenario-summary").className="scenario-summary "+(scenario?.side==="LONG"?"long":scenario?.side==="SHORT"?"short":"neutral");}
function draw(){
  if(!candles.length)return;
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(300,rect.width),h=Math.max(250,rect.height);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const rows=candles.slice(-chartState.visibleBars),pad={l:12,r:82,t:22,b:show.volume?62:42},plotW=w-pad.l-pad.r,volumeH=show.volume?42:0,priceH=h-pad.t-pad.b-volumeH;
  if(plotW<=0||priceH<=0)return;
  const visibleZones=show.levels?[...(analysis?.market?.support||[]).slice(0,2),...(analysis?.market?.resistance||[]).slice(0,2)].filter(z=>Math.abs(z.center-(analysis?.price??rows.at(-1).close))<=Math.max((analysis?.atr||0)*6,Math.abs(rows.at(-1).close)*.001)):[];const scenario=show.scenario?analysis?.scenario:null;const anchors=[...visibleZones.flatMap(z=>[z.low,z.high]),...(scenario?[scenario.target,scenario.invalidation,scenario.entryLow,scenario.entryHigh]:[])].filter(Number.isFinite);const rawHi=Math.max(...rows.map(c=>c.high),...anchors),rawLo=Math.min(...rows.map(c=>c.low),...anchors),extra=Math.max((rawHi-rawLo)*.09,Math.abs(rawHi)*.00008,0.01),max=rawHi+extra,min=rawLo-extra;
  const y=v=>pad.t+(max-v)/(max-min)*priceH,x=i=>pad.l+(i+.5)*plotW/rows.length;
  ctx.font="10px -apple-system,BlinkMacSystemFont,sans-serif";ctx.lineWidth=1;
  for(let i=0;i<=4;i++){const yy=pad.t+i*priceH/4,value=max-i*(max-min)/4;ctx.strokeStyle="#1b2a3a";ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.fillStyle="#8192a6";ctx.textAlign="left";ctx.fillText(fmt(value),w-pad.r+8,yy+3);}
  const candleWidth=Math.max(2,Math.min(12,plotW/rows.length*.64)),startIndex=candles.length-rows.length;
  rows.forEach((c,i)=>{const xx=x(i),up=c.close>=c.open,color=up?"#36c99a":"#f0717d";ctx.strokeStyle=color;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(xx,y(c.high));ctx.lineTo(xx,y(c.low));ctx.stroke();const top=y(Math.max(c.open,c.close)),bottom=y(Math.min(c.open,c.close));ctx.fillRect(xx-candleWidth/2,top,candleWidth,Math.max(1.4,bottom-top));});
  const series=(values,color)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.35;let begun=false;values.slice(startIndex).forEach((v,i)=>{if(!Number.isFinite(v))return;const xx=x(i),yy=y(v);if(!begun){ctx.moveTo(xx,yy);begun=true;}else ctx.lineTo(xx,yy);});if(begun)ctx.stroke();};
  if(show.ema9)series(analysis.ema9,"#e8bd68");if(show.ema21)series(analysis.ema21,"#6aa9e8");if(show.ema50)series(analysis.ema50,"#b28ae5");if(show.vwap)series(analysis.vwap,"#d9e2ee");
  if(show.trendlines&&analysis?.market?.trendLines){for(const line of analysis.market.trendLines){const slope=(line.endPrice-line.startPrice)/(line.endIndex-line.startIndex||1),first=Math.max(startIndex,line.startIndex),lastIndex=candles.length-1,p1=line.startPrice+slope*(first-line.startIndex),p2=line.startPrice+slope*(lastIndex-line.startIndex),color=line.side==="support"?"#46b9a0":"#d78a92";ctx.strokeStyle=color;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(x(first-startIndex),y(p1));ctx.lineTo(x(lastIndex-startIndex),y(p2));ctx.stroke();ctx.setLineDash([]);}}
  if(show.levels){for(const zone of visibleZones){const support=zone.side==="support",color=support?"#36c99a":"#f07883",top=y(zone.high),bottom=y(zone.low);ctx.fillStyle=support?"rgba(54,201,154,.10)":"rgba(240,120,131,.10)";ctx.fillRect(pad.l,top,plotW,Math.max(2,bottom-top));ctx.strokeStyle=color;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(pad.l,y(zone.center));ctx.lineTo(w-pad.r,y(zone.center));ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=color;ctx.textAlign="right";ctx.fillText((support?"SUP ":"RES ")+zone.touches+"×",w-pad.r-6,y(zone.center)-5);}}
  if(show.structure&&analysis?.structure){analysis.structure.slice(-12).forEach(p=>{const i=p.index-startIndex;if(i<0||i>=rows.length)return;ctx.fillStyle=p.kind==="H"?"#f0717d":"#36c99a";ctx.textAlign="center";ctx.font="bold 9px -apple-system,BlinkMacSystemFont,sans-serif";const prior=analysis.structure.slice(0,analysis.structure.indexOf(p)).filter(q=>q.kind===p.kind).at(-1),higher=prior?p.price>prior.price:null,label=p.kind==="H"?(higher===null?"SH":higher?"HH":"LH"):(higher===null?"SL":higher?"HL":"LL");ctx.fillText(label,x(i),y(p.price)+(p.kind==="H"?-8:12));});const event=analysis.market?.event;if(event){const yy=y(event.level);ctx.fillStyle=event.side==="bullish"?"#36c99a":"#f07883";ctx.textAlign="left";ctx.font="bold 10px -apple-system,BlinkMacSystemFont,sans-serif";ctx.fillText(event.kind+" "+(event.side==="bullish"?"↑":"↓"),pad.l+5,Math.max(pad.t+12,yy-9));}} if(scenario){const color=scenario.side==="LONG"?"#36c99a":"#f07883",entryTop=y(scenario.entryHigh),entryBottom=y(scenario.entryLow),targetY=y(scenario.target),stopY=y(scenario.invalidation),lastX=x(rows.length-1),futureX=Math.min(w-pad.r-5,lastX+candleWidth*5),lastY=y(rows.at(-1).close);ctx.fillStyle=scenario.side==="LONG"?"rgba(54,201,154,.12)":"rgba(240,120,131,.12)";ctx.fillRect(pad.l,entryTop,plotW,Math.max(2,entryBottom-entryTop));ctx.strokeStyle=color;ctx.setLineDash([5,4]);for(const [level,label] of [[scenario.target,"ЦЕЛЬ"],[scenario.invalidation,"ОТМЕНА"]]){const yy=y(level);ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.fillStyle=color;ctx.textAlign="right";ctx.fillText(label,w-pad.r-6,yy-5);}ctx.beginPath();ctx.moveTo(lastX,lastY);ctx.lineTo(futureX,targetY);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(futureX,targetY);ctx.lineTo(futureX-5,targetY+(scenario.side==="LONG"?-7:7));ctx.lineTo(futureX+5,targetY+(scenario.side==="LONG"?-7:7));ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.font="bold 9px -apple-system,BlinkMacSystemFont,sans-serif";ctx.textAlign="left";ctx.fillText("СЦЕНАРИЙ "+scenario.side,futureX-75,Math.max(pad.t+12,targetY-12));}
  const last=rows.at(-1);if(last){const yy=y(last.close);ctx.setLineDash([3,4]);ctx.strokeStyle="#e4bd70";ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#e4bd70";ctx.textAlign="left";ctx.fillText(fmt(last.close),w-pad.r+8,yy-7);}
  if(show.volume){const base=h-24,maxV=Math.max(1,...rows.map(c=>c.volume));ctx.fillStyle="#71849a";ctx.textAlign="left";ctx.fillText("ОБЪЁМ",pad.l,base-volumeH+5);rows.forEach((c,i)=>{const bh=c.volume/maxV*(volumeH-9);ctx.fillStyle=c.close>=c.open?"#267e68":"#874852";ctx.fillRect(x(i)-candleWidth/2,base-bh,candleWidth,Math.max(1,bh));});}
  const tickCount=4;ctx.fillStyle="#8192a6";ctx.textAlign="center";for(let i=0;i<=tickCount;i++){const index=Math.min(rows.length-1,Math.round(i*(rows.length-1)/tickCount)),xx=x(index);ctx.fillText(new Date(rows[index].time).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}),xx,h-7);}
  ctx.fillStyle="#8d9db0";ctx.textAlign="right";ctx.fillText("BINGX · "+interval.toUpperCase(),w-8,13);
  const cross=chartState.crosshair,tip=$("#chart-tooltip");
  if(cross&&cross.index>=0&&cross.index<rows.length){const c=rows[cross.index],xx=x(cross.index),yy=Math.max(pad.t,Math.min(pad.t+priceH,cross.y));ctx.strokeStyle="#aab8c8";ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(xx,pad.t);ctx.lineTo(xx,h-pad.b);ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.setLineDash([]);tip.hidden=false;tip.textContent=new Date(c.time).toLocaleString("ru-RU")+" · O "+fmt(c.open)+" H "+fmt(c.high)+" L "+fmt(c.low)+" C "+fmt(c.close)+" · V "+fmt(c.volume);tip.style.left=Math.max(6,Math.min(w-250,xx+10))+"px";tip.style.top=Math.max(6,Math.min(h-48,yy-34))+"px";}
  else tip.hidden=true;
}

$("#timeframes").addEventListener("click",e=>{const b=e.target.closest("[data-interval]");if(!b)return;interval=b.dataset.interval;$("#timeframes").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));loadCandles();});
document.querySelectorAll("[data-layer]").forEach(el=>el.addEventListener("change",()=>{show[el.dataset.layer]=el.checked;draw();}));
async function enterFullscreen(){const card=$("#chart-card");fullscreen=true;card.classList.add("fullscreen-active");$("#exit-fullscreen").hidden=false;try{if(!document.fullscreenElement)await card.requestFullscreen?.();}catch(_){}try{await screen.orientation?.lock?.("landscape");}catch(_){}draw();}
async function leaveFullscreen(){const card=$("#chart-card");fullscreen=false;card.classList.remove("fullscreen-active");$("#exit-fullscreen").hidden=true;try{if(document.fullscreenElement)await document.exitFullscreen();}catch(_){}try{screen.orientation?.unlock?.();}catch(_){}draw();}
canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect(),rows=candles.slice(-chartState.visibleBars),pad={l:12,r:82};const plotW=r.width-pad.l-pad.r;const px=e.clientX-r.left-pad.l;const index=Math.max(0,Math.min(rows.length-1,Math.floor(px/plotW*rows.length)));chartState.crosshair={index,y:e.clientY-r.top};draw();});
canvas.addEventListener("pointerleave",()=>{chartState.crosshair=null;draw();});
$("#chart-zoom-in").addEventListener("click",()=>{chartState.visibleBars=Math.max(30,chartState.visibleBars-15);chartState.crosshair=null;draw();});
$("#chart-zoom-out").addEventListener("click",()=>{chartState.visibleBars=Math.min(180,chartState.visibleBars+15);chartState.crosshair=null;draw();});
$("#chart-reset").addEventListener("click",()=>{chartState.visibleBars=90;chartState.crosshair=null;draw();});
$("#chart-collapse").addEventListener("click",()=>{const card=$("#chart-card"),collapsed=card.classList.toggle("chart-collapsed");$("#chart-collapse").textContent=collapsed?"Показать график":"Свернуть";});
$("#fullscreen").addEventListener("click",enterFullscreen);$("#exit-fullscreen").addEventListener("click",leaveFullscreen);document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&fullscreen){$("#chart-card").classList.remove("fullscreen-active");fullscreen=false;$("#exit-fullscreen").hidden=true;}draw();});window.addEventListener("resize",draw);window.addEventListener("orientationchange",()=>setTimeout(draw,180));document.addEventListener("keydown",e=>{if(e.key==="Escape"&&fullscreen)leaveFullscreen();});
async function loadContract(){try{const data=await get("/api/v1/gold/contract");if(data.symbol!==CONTRACT_SYMBOL)throw new Error("Биржа вернула другой API symbol");if(data.display_name&&!String(data.display_name).toUpperCase().includes("GOLD"))throw new Error("Название контракта не совпадает с GOLD");contractVerified=true;$("#contract-status").textContent="Контракт подтверждён: "+(data.display_name||data.symbol)+" · "+data.symbol;setQuality("ИСТОЧНИК","OK");await Promise.all([loadCandles(),loadMonitorCandles(),loadDepth(),loadQuote()]);}catch(e){contractVerified=false;$("#contract-status").textContent="Контракт не подтверждён: "+e.message;$("#chart-empty").hidden=false;$("#chart-empty").textContent="Торговые данные заблокированы до проверки точного контракта BingX.";setQuality("ИСТОЧНИК","ОШИБКА");setQuality("СВЕЧИ","НЕТ ДАННЫХ");setQuality("СТАКАН","НЕТ ДАННЫХ");}}
setQuality("ИСТОЧНИК","ОЖИДАНИЕ");setQuality("СВЕЧИ","ОЖИДАНИЕ");setQuality("СТАКАН","ОЖИДАНИЕ");
positionMonitorUpdate=initPositionMonitor({getSnapshot:getPositionSnapshot,getDeposit:()=>100});loadServerPaperState();loadContract();setInterval(()=>{if(contractVerified)loadCandles();},15000);setInterval(()=>{if(contractVerified)loadMonitorCandles();},15000);setInterval(()=>{if(contractVerified)loadDepth();},5000);setInterval(()=>{if(contractVerified)loadQuote();},2000);setInterval(loadServerPaperState,30000);
