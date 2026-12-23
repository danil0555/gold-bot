import { chromium, webkit } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const root=resolve("miniapp");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file=resolve(root,"."+pathname);
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
    const body=await readFile(file);
    res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream","Cache-Control":"no-store"});res.end(body);
  }catch{res.writeHead(404).end("not found");}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const address=server.address(),base=`http://127.0.0.1:${address.port}`;
const engine=process.env.BROWSER_ENGINE==="webkit"?webkit:chromium;
const browser=await engine.launch({headless:true,...(engine===chromium?{args:["--no-sandbox"]}:{})});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,...(engine===webkit?{isMobile:true,hasTouch:true}: {})});
const pageErrors=[],consoleErrors=[],failedRequests=[],apiRequests=[],staticRequests=[],liveKlineDiagnostics=[];
page.on("console",msg=>{if(msg.type()==="error")consoleErrors.push(msg.text());});
page.on("requestfailed",req=>failedRequests.push({url:req.url(),error:req.failure()?.errorText}));
page.on("request",req=>{if(req.url().includes("workers.dev"))apiRequests.push(req.url());if(req.url().includes("danil0555.github.io/gold-bot/"))staticRequests.push(req.url());});
page.on("response",async response=>{if(process.env.LIVE_PROXY==="1"&&response.url().includes("/api/v1/klines")){try{const body=await response.json(),items=Array.isArray(body?.items)?body.items:[];liveKlineDiagnostics.push({status:response.status(),topLevelKeys:Object.keys(body||{}),itemCount:items.length,firstItemKeys:Object.keys(items[0]||{}),volumeSamples:items.slice(0,5).map(x=>x.volume),positiveVolumeCount:items.filter(x=>Number.isFinite(Number(x.volume))&&Number(x.volume)>0).length,zeroVolumeCount:items.filter(x=>Number(x.volume)===0).length,missingVolumeCount:items.filter(x=>x.volume===undefined||x.volume===null).length,error:body?.error||null});}catch(error){liveKlineDiagnostics.push({status:response.status(),parseError:String(error)});}}});
page.on("pageerror",error=>pageErrors.push(error.message));
const symbols=["BTC","ETH","BNB","SOL","XRP","DOGE","ADA","AVAX","LINK","LTC","TRX","DOT","BCH","SUI"];
let signalFixtureRequestCount=0;
const baselineSignals=[{id:7001,symbol:"BTC-USDT",side:"LONG",entry_mode:"market",strategy_version:"B",status:"ACTIVE",delivered_at:"2026-12-22T10:00:00Z",entry:"90000.1",sl:"89500.1",tp:"91000.1",rr:2}];
const newSignals=[
  {id:7002,symbol:"ETH-USDT",side:"LONG",entry_mode:"level",confirmation_rule:"Вход только после удержания зоны покупателями на 5м.",strategy_version:"B",status:"WAITING_LEVEL",delivered_at:"2026-12-22T10:01:00Z",entry:"3000.25",sl:"2970.25",tp:"3060.25",rr:2},
  {id:7003,symbol:"BTC-USDT",side:"SHORT",entry_mode:"market",strategy_version:"B",status:"ACTIVE",delivered_at:"2026-12-22T10:02:00Z",entry:"91000.5",sl:"91500.5",tp:"90000.5",rr:null}
];
const historySignals=[
  {...baselineSignals[0],id:7101,status:"CLOSED"},
  {...newSignals[0],id:7102,status:"CLOSED"},
  {...newSignals[1],id:7103,status:"EXPIRED"}
];
const now=Date.now();
if(process.env.LIVE_PROXY==="1")await page.route("https://danil0555.github.io/gold-bot/**",async route=>{
  const pathname=new URL(route.request().url()).pathname;
  const relative=pathname.startsWith("/gold-bot/")?(pathname.slice("/gold-bot/".length)||"index.html"):"index.html";
  const file=resolve(root,relative);
  if(file!==root&&!file.startsWith(root+sep)){await route.fulfill({status:403,body:"forbidden"});return;}
  try{const body=await readFile(file);await route.fulfill({status:200,contentType:mime[extname(file)]||"application/octet-stream",headers:{"Cache-Control":"no-store"},body});}
  catch{await route.fulfill({status:404,body:"not found: "+relative});}
});
await page.route("https://telegram.org/js/telegram-web-app.js**",route=>route.fulfill({status:200,contentType:"text/javascript",body:""}));
await page.addInitScript(()=>{
  window.Telegram={WebApp:{initData:"query_id=test&user=%7B%22id%22%3A123456%7D&auth_date=1797933600&hash=test-signature",ready(){},expand(){},setHeaderColor(){},setBackgroundColor(){}}};
  const original=window.setInterval.bind(window);
  window.setInterval=(callback,delay,...args)=>original(callback,delay===15000?300:delay,...args);
});
if(process.env.LIVE_PROXY!=="1")await page.route("https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev/**",async route=>{
  const url=new URL(route.request().url());let payload;
  if(route.request().method()==="OPTIONS"){
    await route.fulfill({status:204,headers:{"Access-Control-Allow-Origin":base,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Accept, X-Telegram-Init-Data","Access-Control-Max-Age":"600","Vary":"Origin"}});
    return;
  }
  if(url.pathname==="/api/v1/gold/contract"){
    payload={source:"BingX contract fixture",observed_at:new Date().toISOString(),symbol:"NCCOGOLD2USD-USDT",display_name:"GOLD(XAU)-USDT",status:"1"};
  }else if(url.pathname==="/api/v1/gold/klines"){
    const interval=url.searchParams.get("interval")||"1m",ms=interval==="5m"?300000:interval==="15m"?900000:60000,count=240;
    const items=Array.from({length:count},(_,i)=>{const open=4000+i*.08+Math.sin(i*.22)*1.1,close=open+(i%3===0?-.12:.18);return {time:now-(count-i)*ms,open,high:Math.max(open,close)+.25,low:Math.min(open,close)-.25,close,volume:150+i*2};});
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",interval,observed_at:new Date().toISOString(),items};
  }else if(url.pathname==="/api/v1/gold/quote"){
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",bid:3999.9,ask:4000.1,bid_size:2,ask_size:3,quote_age_ms:100,max_age_ms:10000,exchange_timestamp:now,observed_at:new Date().toISOString()};
  }else if(url.pathname==="/api/v1/gold/depth"){
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",observed_at:new Date().toISOString(),bids:Array.from({length:20},(_,i)=>[4000-i*.1,1+i]),asks:Array.from({length:20},(_,i)=>[4000.1+i*.1,1+i])};
  }else if(url.pathname==="/api/v1/ticker"){
    payload={source:"BingX browser fixture",observed_at:new Date().toISOString(),items:symbols.map((s,i)=>({symbol:s+"-USDT",last_price:100+i,change_24h_pct:i/10,bid_price:99+i,ask_price:101+i}))};
  }else if(url.pathname==="/api/v1/klines"){
    const interval=url.searchParams.get("interval")||"15m",ms=({"1m":60000,"5m":300000,"15m":900000,"30m":1800000,"1h":3600000,"4h":14400000,"1d":86400000,"1w":604800000})[interval]||900000;
    const count=120,items=Array.from({length:count},(_,i)=>{const open=100+i*.1,close=open+(i%2?.15:-.08);return {time:now-(count-i)*ms,open,high:Math.max(open,close)+.2,low:Math.min(open,close)-.2,close,volume:1000+i};});
    payload={source:"BingX browser fixture",symbol:url.searchParams.get("symbol"),interval,observed_at:new Date().toISOString(),items};
  }else if(url.pathname==="/api/v1/me/signals/active"){
    signalFixtureRequestCount++;
    payload={items:signalFixtureRequestCount===1?baselineSignals:newSignals,has_more:false};
  }else if(url.pathname==="/api/v1/me/signals/history"){
    const before=url.searchParams.get("before_id");
    payload=before==="7102"?{items:[historySignals[2]],has_more:false,next_before_id:null}:{items:historySignals.slice(0,2),has_more:true,next_before_id:7102};
  }else if(url.pathname==="/api/v1/depth"){
    payload={source:"BingX browser fixture",symbol:url.searchParams.get("symbol"),observed_at:new Date().toISOString(),bids:Array.from({length:20},(_,i)=>[100-i*.1,2+i]),asks:Array.from({length:20},(_,i)=>[100.1+i*.1,2+i])};
  }else{await route.fulfill({status:404,body:"not found"});return;}
  await route.fulfill({status:200,contentType:"application/json",headers:{"Access-Control-Allow-Origin":base,"Vary":"Origin"},body:JSON.stringify(payload)});
});
if(process.env.LIVE_PROXY!=="1")await page.route("https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev/**",async route=>{
  const url=new URL(route.request().url());
  if(route.request().method()==="OPTIONS"){
    await route.fulfill({status:204,headers:{"Access-Control-Allow-Origin":base,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Accept, Content-Type","Access-Control-Max-Age":"600","Vary":"Origin"}});
    return;
  }
  if(url.pathname!=="/api/paper/state"){await route.fulfill({status:404,body:"not found"});return;}
  const payload={
    account:{account_id:"gold-scalper-default",initial_balance_usdt:100,balance_usdt:100.25,position_notional_usdt:10},
    activeTrade:null,
    forecasts:[{forecast_id:"gold-smoke",side:"LONG",status:"CLOSED",created_at:now,expires_at:now+300000,entry_min:2010,entry_max:2012,take_profit:2025,stop_loss:1998,score:0.72,model_version:"gold-shadow-ema-atr-v1",status_reason:null}],
    trades:[{trade_id:"gold-smoke",side:"LONG",status:"CLOSED",created_at:now,position_notional_usdt:10,net_pnl_usdt:0.25,close_reason:"TP"}],
    stats:{closedTrades:1,forecastCount:1,wins:1,losses:0,winRatePct:100,netPnlUsdt:0.25,lastCloseAt:now}
  };
  await route.fulfill({status:200,contentType:"application/json",headers:{"Access-Control-Allow-Origin":base,"Vary":"Origin"},body:JSON.stringify(payload)});
});
try{
  await page.goto(process.env.LIVE_PROXY==="1"?"https://danil0555.github.io/gold-bot/":base+"/index.html",{waitUntil:"domcontentloaded"});
  try{await page.waitForFunction(()=>document.querySelector("#data-status")?.textContent.includes("BINGX"),null,{timeout:10000});}catch(error){const dom=await page.evaluate(()=>({url:location.href,title:document.title,bodyText:document.body?.innerText?.slice(0,1200),ids:[...document.querySelectorAll("[id]")].slice(0,80).map(x=>x.id),scripts:[...document.scripts].map(x=>x.src),styles:[...document.querySelectorAll("link[rel=stylesheet]")].map(x=>x.href)}));throw new Error("Ticker did not load. dom="+JSON.stringify(dom)+"; pageErrors="+JSON.stringify(pageErrors)+"; consoleErrors="+JSON.stringify(consoleErrors)+"; failedRequests="+JSON.stringify(failedRequests)+"; staticRequests="+JSON.stringify(staticRequests)+"; apiRequests="+JSON.stringify(apiRequests)+"; cause="+error.message);}
  const ticker=await page.locator("#ticker article b").first().textContent();
  if(!ticker||ticker==="—")throw new Error("Ticker UI did not render fixture price");
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.waitForFunction(()=>document.querySelectorAll("#candle-chart rect").length>0,null,{timeout:10000});
  const candles=await page.locator("#candle-chart rect").count();
  if(candles<50)throw new Error("Chart rendered fewer than 50 candle bodies: "+candles);
  const volumeBars=await page.locator("#volume-chart rect").count();
  if(volumeBars<50){const hasVolumeSummary=await page.locator("#volume-latest").count();const volumeLatest=hasVolumeSummary?await page.locator("#volume-latest").textContent():"<missing #volume-latest>";const chartDetail=await page.locator("#chart-detail").textContent();throw new Error("Volume histogram rendered fewer than 50 bars: "+volumeBars+"; hasVolumeSummary="+Boolean(hasVolumeSummary)+"; volumeLatest="+volumeLatest+"; chartDetail="+chartDetail+"; liveKlineDiagnostics="+JSON.stringify(liveKlineDiagnostics));}
  const latestVolume=await page.locator("#volume-latest").textContent();
  if(!latestVolume?.includes("ПОСЛЕДНЯЯ СВЕЧА")||latestVolume.includes("НЕТ ДАННЫХ"))throw new Error("Latest candle volume summary is missing: "+latestVolume);
  const volumeTooltip=await page.locator("#volume-chart rect title").first().textContent();
  if(!volumeTooltip?.includes("Объём:"))throw new Error("Volume bar tooltip does not expose source volume");
  const chartStatus=await page.locator("#chart-status").textContent();
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelectorAll("#depth-bids .depth-row").length>0,null,{timeout:10000});
  const bids=await page.locator("#depth-bids .depth-row").count();
  if(bids<5)throw new Error("Order book UI rendered fewer than 5 bid rows");
  await page.waitForFunction(()=>window.Telegram?.WebApp?.initData, null, {timeout:3000});
  await page.waitForFunction(()=>document.querySelector("#signal-toast")&&!document.querySelector("#signal-toast").hidden,null,{timeout:5000});
  const toastText=await page.locator("#signal-toast").textContent();
  if(!toastText?.includes("ETH-USDT")||!toastText.includes("LONG"))throw new Error("New signal toast did not expose symbol and futures side: "+toastText);
  await page.locator("#signal-toast").waitFor({state:"visible",timeout:5000});
  await page.locator("#signal-toast").click();
  await page.waitForFunction(()=>document.querySelectorAll("#signals-list .terminal-card").length>=2,null,{timeout:5000});
  const signalCards=await page.locator("#signals-list .terminal-card").allTextContents();
  const joinedSignals=signalCards.join("\\n");
  if(!joinedSignals.includes("Risk / Reward: —"))throw new Error("Missing risk/reward was rendered as a numeric value: "+joinedSignals);
  for(const required of ["LONG · ПОКУПКА","SHORT · ПРОДАЖА","ПО УРОВНЮ","Вход только после удержания зоны покупателями на 5м.","3000.25","2970.25","3060.25"]) {
    if(!joinedSignals.includes(required))throw new Error("Signal card fixture missing "+required+": "+joinedSignals);
  }
  const journalActive=await page.locator("#view-journal").evaluate(el=>el.classList.contains("active"));
  if(!journalActive)throw new Error("Toast click did not navigate to the Signals tab");
  await page.locator("#signals-history").click();
  await page.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.startsWith("История сигналов"),null,{timeout:10000});
  const moreButton=page.locator("#signals-load-more");
  await moreButton.waitFor({state:"visible",timeout:5000});
  await moreButton.click();
  await page.waitForFunction(()=>document.querySelectorAll("#signals-list .terminal-card").length>=3,null,{timeout:5000});
  if(await moreButton.isVisible())throw new Error("Load-more button remained visible after final history page");
  const historyCards=await page.locator("#signals-list .terminal-card").allTextContents();
  if(!historyCards.join("\\n").includes("ИСТЁК"))throw new Error("Second history page was not appended");
  const forbiddenTradeRequests=apiRequests.filter(url=>/\/(order|orders|trade|trades|position|positions)(\/|\?|$)/i.test(new URL(url).pathname));
  if(forbiddenTradeRequests.length)throw new Error("Mini App attempted a trade/order/position request: "+forbiddenTradeRequests.join(", "));
  await page.locator('.bottom-nav [data-tab="learning"]').click();
  await page.waitForFunction(()=>document.querySelector("#learn-status")?.textContent!=="ЗАГРУЗКА",null,{timeout:10000}).catch(()=>{});
  if(process.env.LIVE_PROXY!=="1"){
    await page.goto(base+"/gold/index.html",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.querySelector("#contract-status")?.textContent.includes("Контракт подтверждён"),null,{timeout:5000});
    await page.waitForFunction(()=>document.querySelector("#chart-empty")?.hidden===true,null,{timeout:5000});
    if(await page.locator("#chart-empty").isVisible())throw new Error("GOLD loading overlay remained visible after candles loaded");
    const price=await page.locator("#last-price").textContent();
    if(!price||price==="—")throw new Error("GOLD module did not render fixture price");
    const canvasSize=await page.locator("#chart").evaluate(el=>({width:el.width,height:el.height}));
    if(canvasSize.width<300||canvasSize.height<250)throw new Error("GOLD canvas has invalid dimensions: "+JSON.stringify(canvasSize));
    for(const id of ["market-structure","market-event","scenario-summary"])if(!(await page.locator("#"+id).count()))throw new Error("GOLD market map element is missing: "+id);
    for(const layer of ["levels","structure","scenario"])if(!(await page.locator(`[data-layer="${layer}"]`).isChecked()))throw new Error("GOLD default market overlay is not enabled: "+layer);
    const scenarioText=await page.locator("#scenario-summary").textContent();if(!scenarioText)throw new Error("GOLD scenario explanation is empty");
    const chartActions=await page.locator("#chart-zoom-in,#chart-zoom-out,#chart-reset,#chart-collapse").count();
    if(chartActions!==4)throw new Error("GOLD chart controls are incomplete: "+chartActions);
    await page.locator("#chart-zoom-in").click();
    await page.locator("#chart-zoom-out").click();
    await page.locator("#chart-reset").click();
    await page.locator("#chart").dispatchEvent("pointermove",{clientX:195,clientY:150,pointerId:1,pointerType:"mouse"});
    await page.waitForFunction(()=>document.querySelector("#chart-tooltip")&&!document.querySelector("#chart-tooltip").hidden,null,{timeout:3000});
    const tooltip=await page.locator("#chart-tooltip").textContent();
    if(!tooltip?.includes("O ")||!tooltip.includes("H ")||!tooltip.includes("L ")||!tooltip.includes("C "))throw new Error("GOLD crosshair tooltip lacks OHLC values: "+tooltip);
    await page.locator("#chart").dispatchEvent("pointerleave");
    await page.locator("#chart-collapse").click();
    await page.waitForFunction(()=>document.querySelector("#chart-card")?.classList.contains("chart-collapsed"),null,{timeout:3000});
    await page.locator("#chart-collapse").click();
    await page.waitForFunction(()=>!document.querySelector("#chart-card")?.classList.contains("chart-collapsed"),null,{timeout:3000});
    await page.locator('[data-layer="trendlines"]').check();
    await page.locator('[data-layer="ema50"]').check();
    await page.locator("#fullscreen").click();
    await page.waitForFunction(()=>document.querySelector("#chart-card")?.classList.contains("fullscreen-active"),null,{timeout:3000});
    await page.locator("#exit-fullscreen").click();
    await page.waitForFunction(()=>!document.querySelector("#chart-card")?.classList.contains("fullscreen-active"),null,{timeout:3000});
    const goldContract=await page.locator("#contract-status").textContent();
    if(!goldContract.includes("NCCOGOLD2USD-USDT"))throw new Error("GOLD API contract symbol was not displayed");
    await page.waitForFunction(()=>document.querySelector("#quote-status")?.textContent.includes("LIVE"),null,{timeout:5000});
    if((await page.locator("#quote-bid").textContent())==="—"||(await page.locator("#quote-ask").textContent())==="—")throw new Error("GOLD executable Bid/Ask fixture did not render");
    for(const id of ["position-form","position-state","position-active","position-price","position-pnl","position-risk","position-close","position-reset"])if(!(await page.locator("#"+id).count()))throw new Error("GOLD manual position UI element missing: "+id);
    await page.locator("#manual-side").selectOption("LONG");
    await page.locator("#manual-entry").fill("4000");
    await page.locator("#manual-sl").fill("3990");
    await page.locator("#manual-tp").fill("4020");
    await page.locator("#manual-notional").fill("50");
    await page.locator("#position-form button[type=submit]").click();
    await page.waitForFunction(()=>document.querySelector("#position-active")?.hidden===false,null,{timeout:3000});
    if((await page.locator("#position-side").textContent())!=="LONG")throw new Error("Manual position side was not stored");
    if((await page.locator("#position-price").textContent())!=="3,999.9")throw new Error("LONG monitor did not value exit at executable Bid");
    if((await page.locator("#position-risk").textContent()).includes("—"))throw new Error("Risk-at-stop estimate did not render");
    page.once("dialog",dialog=>dialog.accept());
    await page.locator("#position-close").click();
    await page.waitForFunction(()=>document.querySelector("#position-form")?.hidden===false,null,{timeout:3000});
    const closeJournal=await page.evaluate(()=>JSON.parse(localStorage.getItem("gold-scalper.manual-position-history.v1")||"[]"));
    if(closeJournal.length!==1||closeJournal[0].closureConfirmedByUser!==true)throw new Error("User-confirmed local close was not journaled");
    if(!(await page.locator("#paper-server-forecast").textContent()).includes("LONG"))throw new Error("Server five-minute forecast was not rendered");
    if(!(await page.locator("#paper-server-forecast").textContent()).includes("TP 2,025"))throw new Error("Server forecast TP level was not rendered");
    if(!(await page.locator("#paper-server-forecast-history").isVisible()))throw new Error("Server forecast history panel is not visible");
    if((await page.locator("#paper-server-forecast-count").textContent())!=="1")throw new Error("Server forecast count was not rendered");
    await page.waitForFunction(()=>document.querySelector("#paper-server-status")?.textContent.includes("СЕРВЕР"),null,{timeout:5000});
    await page.waitForFunction(()=>document.querySelector("#paper-server-balance")?.textContent.includes("100.25"),null,{timeout:5000});
    if(!(await page.locator("#paper-server-pnl").textContent()).includes("+0.25"))throw new Error("Server paper ledger net PnL was not rendered");
    if((await page.locator("#paper-server-closed").textContent())!=="1")throw new Error("Server paper ledger closed-trade count was not rendered");
    if((await page.locator("#paper-server-winrate").textContent())!=="100.0%")throw new Error("Server paper ledger win rate was not rendered");
    if(!(await page.locator("#paper-server-history").textContent()).includes("TP"))throw new Error("Server paper ledger history did not render close reason");
    if((await page.locator("#paper-server-active").textContent())!=="Нет активной виртуальной сделки")throw new Error("Server paper ledger active-trade state was not rendered");
    if(await page.locator("#paper-leverage,#paper-margin,#paper-deposit").count())throw new Error("Legacy leverage/margin controls remain in the GOLD SCALPER ledger UI");
    const forbiddenGoldRequests=apiRequests.filter(url=>/\/(order|orders|trade|trades|position|positions)(\/|\?|$)/i.test(new URL(url).pathname));
    if(forbiddenGoldRequests.length)throw new Error("GOLD module attempted an order/trade/position request: "+forbiddenGoldRequests.join(", "));
  }
  if(pageErrors.length)throw new Error("Browser JavaScript errors: "+pageErrors.join(" | "));
  console.log(JSON.stringify({result:"PASS",engine:process.env.BROWSER_ENGINE||"chromium",proxyMode:process.env.LIVE_PROXY==="1"?"live":"fixtures",ticker,candleBodies:candles,chartStatus,bidRows:bids,signalFixtureRequests:signalFixtureRequestCount,signalCards:signalCards.length,toastText,pageErrors,consoleErrors,apiRequests,liveKlineDiagnostics},null,2));
}finally{await browser.close();server.close();}
