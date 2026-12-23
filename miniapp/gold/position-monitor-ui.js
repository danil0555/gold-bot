import {evaluatePositionMonitor,calculatePositionRisk} from "./position-monitor.js";

const STORAGE_KEY="gold-scalper.manual-position.v1";
const HISTORY_KEY="gold-scalper.manual-position-history.v1";
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?new Intl.NumberFormat("en-US",{maximumFractionDigits:3}).format(n):"—";
const money=n=>(n<0?"−":"+")+fmt(Math.abs(n))+" USDT";
let position=null,monitorState={},lastResult=null;

function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)||"null")??fallback;}catch(_){return fallback;}}
function persist(){try{if(position)localStorage.setItem(STORAGE_KEY,JSON.stringify({position,monitorState}));else localStorage.removeItem(STORAGE_KEY);}catch(_){$("position-status").textContent="Локальное хранилище недоступно";}}
function setStatus(status,detail){$("position-state").textContent=status;$("position-detail").textContent=detail;}
function renderPosition(){
  const form=$("position-form"),active=Boolean(position);
  form.hidden=active;
  $("position-active").hidden=!active;
  if(!active){setStatus("ПОЗИЦИЯ НЕ ЗАДАНА","Добавь параметры вручную. Приложение не подключено к твоему аккаунту BingX.");return;}
  $("position-side").textContent=position.side;
  $("position-entry").textContent=fmt(position.entryPrice);
  $("position-sl").textContent=fmt(position.stopLoss);
  $("position-tp").textContent=fmt(position.takeProfit);
  $("position-notional").textContent=fmt(position.notionalUsdt)+" USDT";
  $("position-status").textContent="ЛОКАЛЬНАЯ РУЧНАЯ ПОЗИЦИЯ";
}
function renderResult(result,deposit){
  lastResult=result;
  const labels={
    POSITION_OK:["ПОЗИЦИЯ В НОРМЕ","Текущая проверка не выявила заданных признаков ухудшения. Это не гарантия сохранения сценария."],
    CAUTION:["ОСТОРОЖНО","Есть первое подтверждение ослабления структуры. Ждём следующее закрытие минутной свечи."],
    EXIT_REVIEW:["ПЕРЕСМОТРЕТЬ ВЫХОД","Структура входа нарушена на двух разных закрытых минутных свечах. Решение о закрытии остаётся за тобой."],
    DATA_STALE:["НЕТ СВЕЖИХ ДАННЫХ","Мониторинг приостановлен. Не ориентируйся на устаревшую цену."],
    NEAR_STOP:["ЦЕНА РЯДОМ СО STOP LOSS","Проверь риск и котировку. Stop Loss автоматически не перемещается."],
    EXECUTION_RISK:["РИСК ИСПОЛНЕНИЯ","Спред расширен. Оценка качества исполнения ухудшилась."],
    STOP_LEVEL_TOUCHED:["ДОСТИГНУТ УРОВЕНЬ STOP LOSS","Это касание цены, а не подтверждение исполнения. Проверь фактическую позицию в BingX."],
    TARGET_LEVEL_TOUCHED:["ДОСТИГНУТ УРОВЕНЬ TAKE PROFIT","Это касание цены, а не подтверждение исполнения. Проверь фактическую позицию в BingX."],
    OPPOSITE_SETUP_WATCH:["ОБРАТНЫЙ СЦЕНАРИЙ НАБЛЮДЕНИЯ","Он не закрывает и не заменяет текущую позицию."]
  };
  const [title,detail]=labels[result.status]||["МОНИТОРИНГ",result.status];
  setStatus(title,detail);
  $("position-status").textContent=result.status==="DATA_STALE"?"НЕТ СВЕЖЕЙ КОТИРОВКИ":"КОТИРОВКА ПРОВЕРЕНА";
  $("position-price").textContent=fmt(result.executablePrice);
  $("position-pnl").textContent=result.pnl?money(result.pnl.estimatedNetUsdt):"—";
  $("position-pnl").className=result.pnl?(result.pnl.estimatedNetUsdt>0?"positive":result.pnl.estimatedNetUsdt<0?"negative":""):"";
  $("position-spread").textContent=Number.isFinite(result.spread)?fmt(result.spread):"—";
  const risk=calculatePositionRisk(position,deposit);
  $("position-risk").textContent=risk.ready?fmt(risk.maxLossAtStopUsdt)+" USDT · "+risk.depositRiskPct.toFixed(2)+"% депозита":"—";
  $("position-alert").textContent=result.alert?.message||"Новых предупреждений нет.";
}
function update(snapshot){
  if(!position)return;
  const now=Date.now();
  const result=evaluatePositionMonitor({
    position,
    quote:snapshot?.quote,
    now,
    previousState:monitorState,
    analysis:snapshot?.analysis||{}
  });
  monitorState=result.state||monitorState;
  persist();
  renderResult(result,snapshot?.deposit||100);
}
function closePosition(){
  if(!position||!confirm("Подтверждаешь, что вручную закрыл эту позицию в BingX? Приложение не проверяет исполнение."))return;
  const history=read(HISTORY_KEY,[]);
  history.unshift({position,closedAt:Date.now(),lastObservedStatus:lastResult?.status||"NOT_MONITORED",lastObservedPrice:lastResult?.executablePrice??null,estimatedNetUsdt:lastResult?.pnl?.estimatedNetUsdt??null,closureConfirmedByUser:true});
  try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(0,100)));}catch(_){}
  position=null;monitorState={};lastResult=null;persist();renderPosition();
}
export function initPositionMonitor({getSnapshot,getDeposit=()=>100}){
  const saved=read(STORAGE_KEY,null);
  if(saved?.position){position=saved.position;monitorState=saved.monitorState||{};}
  $("position-form").addEventListener("submit",event=>{
    event.preventDefault();
    if(position)return;
    const side=$("manual-side").value,entryPrice=Number($("manual-entry").value),stopLoss=Number($("manual-sl").value),takeProfit=Number($("manual-tp").value),notionalUsdt=Number($("manual-notional").value);
    const valid=[entryPrice,stopLoss,takeProfit,notionalUsdt].every(n=>Number.isFinite(n)&&n>0)&&
      (side==="LONG"?stopLoss<entryPrice&&entryPrice<takeProfit:takeProfit<entryPrice&&entryPrice<stopLoss);
    if(!valid){$("position-detail").textContent="Проверь уровни: LONG — SL < вход < TP; SHORT — TP < вход < SL. Все значения должны быть больше нуля.";return;}
    position={id:"manual-"+Date.now(),side,entryPrice,stopLoss,takeProfit,notionalUsdt,createdAt:Date.now(),source:"USER_ENTERED_LOCAL"};
    monitorState={};persist();renderPosition();update(getSnapshot());
  });
  $("position-close").addEventListener("click",closePosition);
  $("position-reset").addEventListener("click",()=>{
    if(!position||!confirm("Удалить локальную запись без отметки о закрытой сделке? История закрытий не изменится."))return;
    position=null;monitorState={};lastResult=null;persist();renderPosition();
  });
  renderPosition();
  if(position)update(getSnapshot());
  return update;
}
