import { chromium, webkit } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";

const root=resolve("miniapp");
let apiFixtureRouteHandler;
let fixtureRequestSequence=0;
const fixtureHttpEvents=[];
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
const server=createServer(async(req,res)=>{
  const fixtureId=++fixtureRequestSequence;
  fixtureHttpEvents.push({event:"request",id:fixtureId,method:req.method,url:req.url,headers:{origin:req.headers.origin||null,host:req.headers.host||null,connection:req.headers.connection||null,accept:req.headers.accept||null}});
  res.on("finish",()=>fixtureHttpEvents.push({event:"finish",id:fixtureId,url:req.url,status:res.statusCode,writableLengthAtFinish:res.writableLength,writableFinished:res.writableFinished,headersSent:res.headersSent,writableEnded:res.writableEnded}));
  res.on("close",()=>fixtureHttpEvents.push({event:"close",id:fixtureId,url:req.url,status:res.statusCode,complete:res.writableFinished,headersSent:res.headersSent,writableEnded:res.writableEnded}));
  res.on("error",error=>fixtureHttpEvents.push({event:"response-error",id:fixtureId,url:req.url,error:String(error)}));
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    if(pathname.startsWith("/__api/")){
      if(!apiFixtureRouteHandler){res.writeHead(503,{"Cache-Control":"no-store"}).end("API fixture handler not ready");return;}
      await apiFixtureRouteHandler({
        request:()=>({url:()=>new URL(req.url,"http://"+req.headers.host).href,method:()=>req.method}),
        fulfill:async options=>{const body=Buffer.isBuffer(options.body)?options.body:Buffer.from(options.body??"");const headers={...(options.headers||{})};if(options.contentType&&!Object.keys(headers).some(name=>name.toLowerCase()==="content-type"))headers["Content-Type"]=options.contentType;if(!Object.keys(headers).some(name=>name.toLowerCase()==="content-length")&&![204,304].includes(options.status||200))headers["Content-Length"]=String(body.length);fixtureHttpEvents.push({event:"fulfill",id:fixtureId,url:req.url,status:options.status||200,bodyBytes:body.length,contentLength:headers["Content-Length"]||headers["content-length"]||null,origin:headers["Access-Control-Allow-Origin"]||null});res.writeHead(options.status||200,headers);res.end(body);}
      });
      return;
    }
    const file=resolve(root,"."+pathname);
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
    let body=await readFile(file);if(pathname.endsWith(".html"))body=Buffer.from(body.toString("utf8").replace("https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev",base+"/__api"));
    res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream","Cache-Control":"no-store"});res.end(body);
  }catch(error){fixtureHttpEvents.push({event:"handler-error",id:fixtureId,url:req.url,error:String(error)});if(!res.headersSent)res.writeHead(404).end("not found");else res.destroy(error);}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const address=server.address(),base=`http://127.0.0.1:${address.port}`;
const engine=process.env.BROWSER_ENGINE==="webkit"?webkit:chromium;
const browser=await engine.launch({headless:true,...(engine===chromium?{args:["--no-sandbox"]}:{})});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,...(engine===webkit?{isMobile:true,hasTouch:true}: {})});
const tradeWsServers=new Map();let tradeWsPongReceived=false,tradeWsRouteConnections=0,tradeWsSubscriptions=[];
await page.routeWebSocket("wss://open-api-swap.bingx.com/swap-market",ws=>{
  tradeWsRouteConnections++;
  ws.onMessage(message=>{
    const raw=Buffer.isBuffer(message)?message.toString():String(message);
    if(raw==="Pong"){tradeWsPongReceived=true;return;}
    let request;try{request=JSON.parse(raw);}catch{return;}
    if(request.reqType==="sub"&&typeof request.dataType==="string"){
      const symbol=request.dataType.split("@")[0];
      tradeWsServers.set(symbol,ws);tradeWsSubscriptions.push(request.dataType);
      ws.send(gzipSync(Buffer.from(JSON.stringify({code:0,dataType:request.dataType,data:null}))));
      ws.send(gzipSync(Buffer.from("Ping")));
    }
  });
});

const pageErrors=[],consoleErrors=[],failedRequests=[],apiRequests=[],apiRequestDetails=[],staticRequests=[],liveKlineDiagnostics=[],corsPreflights=[],corsResponses=[];
page.on("console",msg=>{if(msg.type()==="error")consoleErrors.push(msg.text());});
page.on("requestfailed",req=>failedRequests.push({url:req.url(),error:req.failure()?.errorText}));
page.on("request",req=>{if(req.url().startsWith(base+"/__api/")){apiRequests.push(req.url());apiRequestDetails.push({url:req.url(),method:req.method(),hasTelegramInitData:Boolean(req.headers()["x-telegram-init-data"])});if(req.method()==="OPTIONS")corsPreflights.push({url:req.url(),headers:req.headers()});}if(req.url().includes("danil0555.github.io/gold-bot/"))staticRequests.push(req.url());});
page.on("requestfinished",req=>{if(req.url().startsWith(base+"/__api/"))fixtureHttpEvents.push({event:"browser-requestfinished",url:req.url(),method:req.method()});});
page.on("response",async response=>{if(response.url().startsWith(base+"/__api/"))corsResponses.push({url:response.url(),status:response.status(),headers:await response.allHeaders(),fromServiceWorker:response.fromServiceWorker()});if(process.env.LIVE_PROXY==="1"&&response.url().includes("/api/v1/klines")){try{const body=await response.json(),items=Array.isArray(body?.items)?body.items:[];liveKlineDiagnostics.push({status:response.status(),topLevelKeys:Object.keys(body||{}),itemCount:items.length,firstItemKeys:Object.keys(items[0]||{}),volumeSamples:items.slice(0,5).map(x=>x.volume),positiveVolumeCount:items.filter(x=>Number.isFinite(Number(x.volume))&&Number(x.volume)>0).length,zeroVolumeCount:items.filter(x=>Number(x.volume)===0).length,missingVolumeCount:items.filter(x=>x.volume===undefined||x.volume===null).length,error:body?.error||null});}catch(error){liveKlineDiagnostics.push({status:response.status(),parseError:String(error)});}}});
page.on("pageerror",error=>pageErrors.push({message:error.message,stack:error.stack}));
const symbols=["BTC","ETH","BNB","SOL","XRP","DOGE","ADA","AVAX","LINK","LTC","TRX","DOT","BCH","SUI"];
let signalFixtureRequestCount=0,delayNextActiveSignals=false,delayNextTicker=false,tickerFixtureRequestCount=0,delayKlineSymbol=null,delayKlineMs=0,delayTradeSymbol=null,delayTradeMs=0,delayNextLifecycleKline=false,delayNextLifecycleDepth=false,delayNextExecutionDepth=false,depthFixtureRequestCount=0,staleDepthUntil=0,crossedDepthUntil=0,delayNextDepth=false,staleTickerUntil=0,staleTickerRequests=0,staleGoldDepthUntil=0,staleGoldCandlesUntil=0,staleGoldDepthRequests=0,staleGoldCandleRequests=0,failNextDerivativesContext=false,partialNextDerivativesContext=false,failNextChartRequest=false;
const baselineSignals=[{id:7001,symbol:"BTC-USDT",side:"LONG",entry_mode:"market",strategy_version:"B",status:"ACTIVE",delivered_at:1766400000,entry:"90000.1",sl:"89500.1",tp:"91000.1",rr:2}];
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
  // Capture Fetch outcomes without changing request options or response handling.
  const nativeFetch=window.fetch.bind(window);window.__fetchDiagnostics=[];window.__browserErrorSnapshots=[];const captureBrowserError=(kind,message)=>window.__browserErrorSnapshots.push({kind,message:String(message||""),at:performance.now(),origin:location.origin,pageUrl:location.href,visibilityState:document.visibilityState,readyState:document.readyState,fetchDiagnostics:window.__fetchDiagnostics.slice(-24)});window.addEventListener("error",event=>captureBrowserError("error",event.message));window.addEventListener("unhandledrejection",event=>captureBrowserError("unhandledrejection",event.reason?.message||event.reason));
  let networkOnline=true;Object.defineProperty(navigator,"onLine",{configurable:true,get:()=>networkOnline});window.__setTestNetworkOnline=next=>{networkOnline=next;window.dispatchEvent(new Event(next?"online":"offline"));};
  window.__activeFetchCount=0;window.fetch=(input,init)=>{const url=typeof input==="string"?input:(input?.url||String(input));const details={url,origin:location.origin,pageUrl:location.href,mode:init?.mode||"default",credentials:init?.credentials||"same-origin",visibilityState:document.visibilityState,readyState:document.readyState,startedAt:performance.now()};const pending=nativeFetch(input,init);window.__activeFetchCount++;return pending.then(response=>{window.__fetchDiagnostics.push({...details,outcome:"resolved",status:response.status,type:response.type,redirected:response.redirected});return response;},error=>{window.__fetchDiagnostics.push({...details,outcome:"rejected",errorName:error?.name||null,errorMessage:String(error?.message||error),stack:error?.stack||null});throw error;}).finally(()=>{window.__activeFetchCount=Math.max(0,window.__activeFetchCount-1);});};
  // Exercise the app-managed fullscreen class without entering the browser top layer in CI.
  Object.defineProperty(HTMLElement.prototype,"requestFullscreen",{configurable:true,value:undefined});
  Object.defineProperty(document,"exitFullscreen",{configurable:true,value:async()=>{}});
  window.Telegram={WebApp:{initData:"query_id=test&user=%7B%22id%22%3A123456%7D&auth_date=1797933600&hash=test-signature",ready(){},expand(){},setHeaderColor(){},setBackgroundColor(){}}};
  const original=window.setInterval.bind(window);
  window.setInterval=(callback,delay,...args)=>original(callback,delay===15000?3000:(delay===3000?60000:delay),...args);
});
async function suspendAndDrainBeforeNavigation(){
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});});
  await page.waitForFunction(()=>window.__activeFetchCount===0,null,{timeout:5000});
}
if(process.env.LIVE_PROXY!=="1")apiFixtureRouteHandler=async route=>{
  const url=new URL(route.request().url());url.pathname=url.pathname.replace(/^\/__api/,"");let payload;
  if(route.request().method()==="OPTIONS"){
    await route.fulfill({status:204});
    return;
  }
  if(url.pathname==="/api/v1/gold/contract"){
    payload={source:"BingX contract fixture",observed_at:new Date().toISOString(),symbol:"NCCOGOLD2USD-USDT",display_name:"GOLD(XAU)-USDT",status:"1"};
  }else if(url.pathname==="/api/v1/gold/klines"){
    const interval=url.searchParams.get("interval")||"1m",ms=({"1m":60000,"5m":300000,"15m":900000,"4h":14400000})[interval]||60000,count=240;
    const items=Array.from({length:count},(_,i)=>{const open=4000+i*.08+Math.sin(i*.22)*1.1,close=open+(i%3===0?-.12:.18);return {time:now-(count-i)*ms,open,high:Math.max(open,close)+.25,low:Math.min(open,close)-.25,close,volume:150+i*2};});
    const stale=Date.now()<staleGoldCandlesUntil;if(stale)staleGoldCandleRequests++;const observedAt=stale?Date.now()-120_000:Date.now();
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",interval,observed_at:new Date(observedAt).toISOString(),items};
  }else if(url.pathname==="/api/v1/gold/quote"){
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",bid:3999.9,ask:4000.1,bid_size:2,ask_size:3,quote_age_ms:100,max_age_ms:10000,exchange_timestamp:now,observed_at:new Date().toISOString()};
  }else if(url.pathname==="/api/v1/gold/depth"){
    const stale=Date.now()<staleGoldDepthUntil;if(stale)staleGoldDepthRequests++;const observedAt=stale?Date.now()-20_000:Date.now();
    payload={source:"BingX GOLD browser fixture",symbol:"NCCOGOLD2USD-USDT",observed_at:new Date(observedAt).toISOString(),bids:Array.from({length:20},(_,i)=>[4000-i*.1,1+i]),asks:Array.from({length:20},(_,i)=>[4000.1+i*.1,1+i])};
  }else if(url.pathname==="/api/v1/ticker"){
    tickerFixtureRequestCount++;
    const delayed=delayNextTicker;if(delayed){delayNextTicker=false;await new Promise(resolve=>setTimeout(resolve,700));}
    const stale=Date.now()<staleTickerUntil;if(stale)staleTickerRequests++;
    const observedAt=stale?Date.now()-60_000:Date.now(),priceOffset=delayed?5000:0;
    payload={source:"BingX browser fixture",observed_at:new Date(observedAt).toISOString(),items:symbols.map((s,i)=>({symbol:s+"-USDT",last_price:100+i+priceOffset,change_24h_pct:i/10,bid_price:99+i,ask_price:101+i}))};
  }else if(url.pathname==="/api/v1/klines"){
    const symbol=url.searchParams.get("symbol"),interval=url.searchParams.get("interval")||"15m",ms=({"1m":60000,"5m":300000,"15m":900000,"30m":1800000,"1h":3600000,"4h":14400000,"1d":86400000,"1w":604800000})[interval]||900000;
    if(failNextChartRequest&&interval==="15m"){failNextChartRequest=false;await route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"fixture_unavailable"})});return;}
    let lifecycleDelay=false;if(delayNextLifecycleKline){delayNextLifecycleKline=false;lifecycleDelay=true;await new Promise(resolve=>setTimeout(resolve,650));}if(delayKlineSymbol===symbol){const delay=delayKlineMs;delayKlineSymbol=null;delayKlineMs=0;await new Promise(resolve=>setTimeout(resolve,delay));}
    const base=(symbol==="SOL-USDT"?200:100)+(lifecycleDelay?5000:0),count=120,baseTime=Math.floor(Date.now()/ms)*ms,items=Array.from({length:count},(_,i)=>{if(i===80)return null;const open=base+i*.1,close=open+(i%2?.15:-.08),high=i===117?base+50:Math.max(open,close)+.2;return {time:baseTime-(count-i)*ms,open,high,low:Math.min(open,close)-.2,close,volume:1000+i};}).filter(Boolean);items.push({time:baseTime,open:base+12,high:base+20,low:base+11.9,close:base+12.1,volume:2000});
    payload={source:"BingX browser fixture",symbol,interval,observed_at:new Date().toISOString(),items};
  }else if(url.pathname==="/api/v1/me/signals/active"){
    signalFixtureRequestCount++;
    if(delayNextActiveSignals){delayNextActiveSignals=false;await new Promise(resolve=>setTimeout(resolve,400));}
    payload={items:signalFixtureRequestCount===1?baselineSignals:newSignals,has_more:false};
  }else if(url.pathname==="/api/v1/me/signals/history"){
    const before=url.searchParams.get("before_id");
    payload=before==="7102"?{items:[historySignals[2]],has_more:false,next_before_id:null}:{items:historySignals.slice(0,2),has_more:true,next_before_id:7102};
  }else if(url.pathname==="/api/v1/trades"){
    const stamp=Date.now(),symbol=url.searchParams.get("symbol"),scale=symbol==="SOL-USDT"?2:1;
    if(delayTradeSymbol===symbol){const delay=delayTradeMs||500;delayTradeSymbol=null;delayTradeMs=0;await new Promise(resolve=>setTimeout(resolve,delay));}
    payload={source:"BingX public recent-trades fixture",symbol,observed_at:new Date(stamp).toISOString(),latest_trade_at:stamp-1000,items:[
      {id:"b1",price:100,qty:2,quote_qty:200*scale,time:stamp-4000,aggressor_side:"BUY"},
      {id:"s1",price:100.5,qty:1.5,quote_qty:150.75*scale,time:stamp-3000,aggressor_side:"SELL"},
      {id:"b2",price:101,qty:1,quote_qty:101*scale,time:stamp-2000,aggressor_side:"BUY"},
      {id:"s2",price:100,qty:0.5,quote_qty:50*scale,time:stamp-1000,aggressor_side:"SELL"}
    ]};
  }else if(url.pathname==="/api/v1/derivatives-context"){
    const symbol=url.searchParams.get("symbol"),stamp=Date.now(),scale=symbol==="SOL-USDT"?2:1;
    if(failNextDerivativesContext){failNextDerivativesContext=false;await route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"fixture_unavailable"})});return;}
    if(partialNextDerivativesContext){partialNextDerivativesContext=false;payload={source:"BingX public derivatives context fixture",symbol,observed_at:new Date(stamp).toISOString(),funding:{mark_price:100*scale,index_price:99.9*scale,last_funding_rate:0.0001,next_funding_time:stamp+3600000,funding_interval_hours:8,exchange_timestamp:stamp,age_ms:0},availability:{funding:"available",open_interest:"unavailable"}};}
    else payload={source:"BingX public derivatives context fixture",symbol,observed_at:new Date(stamp).toISOString(),funding:{mark_price:100*scale,index_price:99.9*scale,last_funding_rate:0.0001,next_funding_time:stamp+3600000,funding_interval_hours:8,exchange_timestamp:stamp,age_ms:0},open_interest:{notional:1234567.89*scale,unit:"USDT",exchange_timestamp:stamp,age_ms:0},availability:{funding:"available",open_interest:"available"}};
  }else if(url.pathname==="/api/v1/depth"){
    depthFixtureRequestCount++;let lifecycleDelay=false,executionDelay=false;if(delayNextLifecycleDepth){delayNextLifecycleDepth=false;lifecycleDelay=true;await new Promise(resolve=>setTimeout(resolve,650));}if(delayNextExecutionDepth){delayNextExecutionDepth=false;executionDelay=true;await new Promise(resolve=>setTimeout(resolve,1800));}if(delayNextDepth){delayNextDepth=false;await new Promise(resolve=>setTimeout(resolve,500));}
    const observedAt=executionDelay?Date.now()-6000:(Date.now()<staleDepthUntil?Date.now()-20_000:Date.now());
    const crossed=Date.now()<crossedDepthUntil,offset=lifecycleDelay?50:0;payload={source:"BingX browser fixture",symbol:url.searchParams.get("symbol"),observed_at:new Date(observedAt).toISOString(),bids:Array.from({length:20},(_,i)=>[crossed?101-i*.1:100+offset-i*.1,2+i]),asks:Array.from({length:20},(_,i)=>[crossed?100.9+i*.1:100.1+offset+i*.1,2+i])};
  }else{await route.fulfill({status:404,body:"not found"});return;}
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)});
};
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
  const tickerBeforeOffline=apiRequests.filter(url=>url.includes("/api/v1/ticker")).length;
  delayNextTicker=true;
  const delayedTickerRequest=page.waitForRequest(request=>request.url().includes("/api/v1/ticker"));
  await page.evaluate(()=>window.dispatchEvent(new Event("online")));
  await delayedTickerRequest;
  await page.evaluate(()=>window.__setTestNetworkOnline(false));
  if(!(await page.locator("#data-status").textContent()).includes("НЕТ СЕТИ"))throw new Error("Offline event did not mark the market feed unavailable");
  if((await page.locator("#overview-selected-price").textContent()).trim()!=="—")throw new Error("Offline event left a live selected-market price visible");
  await page.evaluate(()=>window.__setTestNetworkOnline(true));
  await page.waitForFunction(()=>document.querySelector("#data-status")?.textContent.includes("BINGX")&&document.querySelector("#overview-selected-price")?.textContent.trim()!=="—",null,{timeout:8000});
  if(apiRequests.filter(url=>url.includes("/api/v1/ticker")).length<tickerBeforeOffline+2)throw new Error("Main Mini App did not queue a fresh ticker request after reconnect while the previous request was in flight");
  const ticker=await page.locator("#ticker article b").first().textContent();
  if(ticker!=="$100")throw new Error("A delayed ticker response from before offline state overwrote the fresh reconnect data: "+ticker);
  const initialNavigation=await page.locator(".bottom-nav [aria-current='page']").getAttribute("data-tab");
  const initialMarket=await page.locator(".asset-switcher [aria-pressed='true']").getAttribute("data-market");
  if(initialNavigation!=="overview"||initialMarket!=="BTC")throw new Error("Initial tab/market selection is not exposed to assistive technology: "+JSON.stringify({initialNavigation,initialMarket}));
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  if(await page.locator(".bottom-nav [aria-current='page']").getAttribute("data-tab")!=="chart")throw new Error("Primary tab selection was not updated through aria-current");
  await page.locator('.asset-switcher [data-market="SOL"]').click();
  if(await page.locator(".asset-switcher [aria-pressed='true']").getAttribute("data-market")!=="SOL")throw new Error("Market selection was not updated through aria-pressed");
  await page.locator('.asset-switcher [data-market="BTC"]').click();
  await page.locator('.bottom-nav [data-tab="overview"]').click();
  if(!ticker||ticker==="—")throw new Error("Ticker UI did not render fixture price");
  for(const width of [320,360,375,390,430]){
    await page.setViewportSize({width,height:844});
    const layout=await page.evaluate(()=>({
      viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
      navCount:document.querySelectorAll(".bottom-nav [data-tab]").length,
      navColumns:getComputedStyle(document.querySelector(".bottom-nav")).gridTemplateColumns.split(" ").length,
      switcherWidth:document.querySelector(".asset-switcher").clientWidth,
      switcherScrollWidth:document.querySelector(".asset-switcher").scrollWidth
    }));
    if(layout.documentWidth>layout.viewport+1||layout.bodyWidth>layout.viewport+1)throw new Error("Horizontal page overflow at "+width+"px: "+JSON.stringify(layout));
    if(layout.navCount!==5||layout.navColumns!==5)throw new Error("Primary navigation does not retain five usable columns at "+width+"px: "+JSON.stringify(layout));
    if(layout.switcherWidth>layout.viewport+1||layout.switcherScrollWidth<layout.switcherWidth)throw new Error("Market switcher layout is invalid at "+width+"px: "+JSON.stringify(layout));
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});});
  // Drain any ticker fetch that began before the document was hidden before taking the baseline.
  await page.waitForFunction(()=>window.__activeFetchCount===0,null,{timeout:5000});
  const tickerRequestsBeforeHidden=apiRequests.filter(url=>url.includes("/api/v1/ticker")).length;
  await page.evaluate(()=>{loadLiveMarket();});
  await page.waitForTimeout(100);
  const tickerRequestsWhileHidden=apiRequests.filter(url=>url.includes("/api/v1/ticker")).length;
  if(tickerRequestsWhileHidden!==tickerRequestsBeforeHidden)throw new Error("Ticker refresh issued a network request while the Mini App was hidden");
  const chartRequestsBeforeHidden=apiRequests.filter(url=>url.includes("/api/v1/klines")).length;
  const depthRequestsBeforeHidden=apiRequests.filter(url=>url.includes("/api/v1/depth")).length;
  const tradeRequestsBeforeHidden=apiRequests.filter(url=>url.includes("/api/v1/trades")).length;
  await page.evaluate(()=>{document.querySelector("#view-chart").classList.add("active");document.querySelector("#view-flow").classList.add("active");document.querySelector("#view-learning").classList.add("active");loadLiveChart();loadOrderBook();loadMarketContext();loadRecentTrades();loadLearningData();});
  await page.waitForTimeout(100);
  const chartRequestsWhileHidden=apiRequests.filter(url=>url.includes("/api/v1/klines")).length;
  const depthRequestsWhileHidden=apiRequests.filter(url=>url.includes("/api/v1/depth")).length;
  const tradeRequestsWhileHidden=apiRequests.filter(url=>url.includes("/api/v1/trades")).length;
  if(chartRequestsWhileHidden!==chartRequestsBeforeHidden||depthRequestsWhileHidden!==depthRequestsBeforeHidden||tradeRequestsWhileHidden!==tradeRequestsBeforeHidden)throw new Error("Chart/depth/trade-flow refresh issued network requests while the Mini App was hidden: "+JSON.stringify({chartRequestsBeforeHidden,chartRequestsWhileHidden,depthRequestsBeforeHidden,depthRequestsWhileHidden,tradeRequestsBeforeHidden,tradeRequestsWhileHidden}));
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});});
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.waitForFunction(()=>document.querySelectorAll("#candle-chart rect").length>0,null,{timeout:10000});
  const candles=await page.locator("#candle-chart rect").count();
  if(candles<50)throw new Error("Chart rendered fewer than 50 candle bodies: "+candles);
  const volumeBars=await page.locator("#volume-chart rect").count();
  if(volumeBars<50){const hasVolumeSummary=await page.locator("#volume-latest").count();const volumeLatest=hasVolumeSummary?await page.locator("#volume-latest").textContent():"<missing #volume-latest>";const chartDetail=await page.locator("#chart-detail").textContent();throw new Error("Volume histogram rendered fewer than 50 bars: "+volumeBars+"; hasVolumeSummary="+Boolean(hasVolumeSummary)+"; volumeLatest="+volumeLatest+"; chartDetail="+chartDetail+"; liveKlineDiagnostics="+JSON.stringify(liveKlineDiagnostics));}
  const chartDetail=await page.locator("#chart-detail").textContent();
  if(!chartDetail.includes("пропуски интервалов: 1"))throw new Error("Chart did not disclose the missing candle interval: "+chartDetail);
  const structureDetail=await page.locator("#chart-structure-detail").textContent();
  if(!structureDetail?.includes("структура:")||!structureDetail.includes("это не сигнал"))throw new Error("Chart structure explanation was not kept separate from data freshness: "+structureDetail);
  if(!structureDetail.includes("уровни: не определены"))throw new Error("An unclosed candle incorrectly confirmed a chart pivot/level: "+structureDetail);

  const latestVolume=await page.locator("#volume-latest").textContent();
  if(!latestVolume?.includes("ПОСЛЕДНЯЯ СВЕЧА")||latestVolume.includes("НЕТ ДАННЫХ"))throw new Error("Latest candle volume summary is missing: "+latestVolume);
  const volumeTooltip=await page.locator("#volume-chart rect title").first().textContent();
  if(!volumeTooltip?.includes("Объём:"))throw new Error("Volume bar tooltip does not expose source volume");
  const chartStatus=await page.locator("#chart-status").textContent();
  // Hold an in-flight BTC chart response, switch to SOL, then verify the stale BTC payload is discarded.
  delayKlineSymbol="BTC-USDT";delayKlineMs=650;
  await page.evaluate(()=>loadLiveChart());
  await page.waitForTimeout(100);
  await page.locator('.asset-switcher [data-market="SOL"]').click();
  await page.waitForFunction(()=>activeSymbol==="SOL-USDT"&&lastCandlesKey==="SOL-USDT|15m"&&lastCandles.length>50,null,{timeout:10000});
  const switchedChart=await page.evaluate(()=>({symbol:activeSymbol,key:lastCandlesKey,firstOpen:lastCandles[0]?.open,selected:document.querySelector("#chart-title")?.textContent}));
  if(switchedChart.symbol!=="SOL-USDT"||switchedChart.key!=="SOL-USDT|15m"||switchedChart.firstOpen<200)throw new Error("A delayed prior-market candle response leaked into the newly selected SOL chart: "+JSON.stringify(switchedChart));
  await page.locator('.asset-switcher [data-market="BTC"]').click();
  await page.waitForFunction(()=>lastCandlesKey==="BTC-USDT|15m"&&lastCandles.length>50&&!chartRequestRunning&&window.__activeFetchCount===0,null,{timeout:10000});
  failNextChartRequest=true;
  const failedChartResponse=page.waitForResponse(response=>response.url().includes("/api/v1/klines")&&new URL(response.url()).searchParams.get("interval")==="15m"&&response.status()===503,{timeout:5000});
  await page.evaluate(()=>loadLiveChart());
  await failedChartResponse;
  await page.waitForFunction(()=>document.querySelector("#chart-status")?.textContent==="ГРАФИК НЕДОСТУПЕН"&&lastCandles.length===0,null,{timeout:5000});
  const failedChartState=await page.evaluate(()=>({status:document.querySelector("#chart-status")?.textContent,price:document.querySelector("#chart-price")?.firstChild?.textContent.trim(),change:document.querySelector("#chart-change")?.textContent,candles:lastCandles.length,svg:document.querySelector("#candle-chart")?.children.length,detail:document.querySelector("#chart-detail")?.textContent}));
  if(failedChartState.price!=="—"||failedChartState.change!=="—"||failedChartState.candles!==0||failedChartState.svg!==0||!failedChartState.detail.includes("Нажмите «Повторить»"))throw new Error("Failed chart response left stale candle/price data visible: "+JSON.stringify(failedChartState));
  await page.evaluate(()=>loadLiveChart());
  await page.waitForFunction(()=>document.querySelector("#chart-status")?.textContent==="ДАННЫЕ · BINGX"&&lastCandlesKey==="BTC-USDT|15m"&&lastCandles.length>50,null,{timeout:10000});
  // The cache assertion above can resolve before loadLiveChart() reaches its finally block.
  // Drain all prior fetches before arming the one-shot delayed fixture, otherwise this test
  // can accidentally attach to an already-running chart request and test the wrong response.
  await page.waitForFunction(()=>window.__activeFetchCount===0&&!chartRequestRunning,null,{timeout:5000});
  await page.waitForTimeout(50);
  const chartBaseline=await page.evaluate(()=>lastCandles[0].open);
  const chartGenerationBefore=await page.evaluate(()=>chartRequestId);
  delayNextLifecycleKline=true;
  const isTargetChartRequest=request=>request.url().includes("/api/v1/klines")&&new URL(request.url()).searchParams.get("interval")==="15m"&&new URL(request.url()).searchParams.get("symbol")==="BTC-USDT";
  // Register the response observer before triggering the fetch, so even a fast fixture response cannot be missed.
  const delayedChartResponsePromise=page.waitForResponse(response=>isTargetChartRequest(response.request()),{timeout:10000});
  const delayedChartRequestPromise=page.waitForRequest(isTargetChartRequest,{timeout:10000});
  await page.evaluate(()=>{void loadLiveChart();});
  const delayedChartRequest=await delayedChartRequestPromise;
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));});
  const hiddenLifecycle=await page.evaluate(()=>({visibility:document.visibilityState,requestId:chartRequestId}));
  if(hiddenLifecycle.visibility!=="hidden"||hiddenLifecycle.requestId<=chartGenerationBefore)throw new Error("Background transition did not invalidate the in-flight chart generation: "+JSON.stringify({chartGenerationBefore,...hiddenLifecycle}));
  await delayedChartResponsePromise;
  await page.waitForTimeout(50);
  const chartAfterHidden=await page.evaluate(()=>lastCandles[0].open);
  if(chartAfterHidden!==chartBaseline)throw new Error("A delayed chart response mutated the candle cache after WebView backgrounding: "+JSON.stringify({chartBaseline,chartAfterHidden,hiddenLifecycle}));
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForFunction(()=>lastCandlesKey==="BTC-USDT|15m"&&lastCandles.length>50,null,{timeout:10000});
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelectorAll("#depth-bids .depth-row").length>0,null,{timeout:10000});
  await page.waitForFunction(()=>document.querySelector("#trade-flow-status")?.textContent==="ДАННЫЕ · BINGX"&&document.querySelectorAll("#trade-tape .trade-row").length===4,null,{timeout:10000});
  if(!(await page.locator("#trade-flow-buy").textContent()).includes("301"))throw new Error("Aggressive buy notional was not aggregated from public trades");
  if(!(await page.locator("#trade-flow-sell").textContent()).includes("200.75"))throw new Error("Aggressive sell notional was not aggregated from public trades");
  if(!(await page.locator("#trade-flow-net").textContent()).includes("100.25"))throw new Error("Net aggressor-flow difference was not rendered");
  if(await page.locator("#trade-flow .trade-flow-panel").getAttribute("data-symbol")!=="BTC-USDT")throw new Error("Trade-flow panel symbol does not match the selected market");
  await page.waitForFunction(()=>document.querySelector("#derivatives-context-status")?.textContent==="ДАННЫЕ · BINGX"&&document.querySelector("#derivatives-funding")?.textContent==="+0.0100%",null,{timeout:10000});
  if(!(await page.locator("#derivatives-basis").textContent()).includes("0.1001"))throw new Error("Mark/index basis was not rendered from the selected-symbol snapshot");
  if(!(await page.locator("#derivatives-oi").evaluate(el=>el.textContent.replace(/\D/g,""))).includes("123456789"))throw new Error("Open-interest notional was not rendered in quote currency");
  if(!(await page.locator("#derivatives-context-updated").textContent()).includes("BTC-USDT"))throw new Error("Derivatives context timestamp does not identify the selected symbol");
  partialNextDerivativesContext=true;
  const partialDerivativesRequest=page.waitForRequest(request=>request.url().includes("/api/v1/derivatives-context"));
  await page.evaluate(()=>loadDerivativesContext());
  await partialDerivativesRequest;
  await page.waitForFunction(()=>document.querySelector("#derivatives-context-status")?.textContent==="ЧАСТИЧНЫЕ ДАННЫЕ",null,{timeout:5000});
  const partialDerivativesState=await page.evaluate(()=>({funding:document.querySelector("#derivatives-funding")?.textContent,oi:document.querySelector("#derivatives-oi")?.textContent}));
  if(partialDerivativesState.funding!=="+0.0100%"||partialDerivativesState.oi!=="НЕТ ДАННЫХ")throw new Error("Partial derivatives snapshot did not preserve available funding while failing closed on unavailable open interest: "+JSON.stringify(partialDerivativesState));
  failNextDerivativesContext=true;
  const failedDerivativesResponse=page.waitForResponse(response=>response.url().includes("/api/v1/derivatives-context")&&response.status()===503);
  await page.evaluate(()=>loadDerivativesContext());
  await failedDerivativesResponse;
  await page.waitForFunction(()=>document.querySelector("#derivatives-context-status")?.textContent==="КОНТЕКСТ НЕДОСТУПЕН",null,{timeout:5000});
  const failedDerivativesState=await page.evaluate(()=>({funding:document.querySelector("#derivatives-funding")?.textContent,basis:document.querySelector("#derivatives-basis")?.textContent,oi:document.querySelector("#derivatives-oi")?.textContent,next:document.querySelector("#derivatives-next-funding")?.textContent,detail:document.querySelector("#derivatives-context-updated")?.textContent}));
  if(failedDerivativesState.funding!=="НЕТ ДАННЫХ"||failedDerivativesState.basis!=="НЕТ ДАННЫХ"||failedDerivativesState.oi!=="НЕТ ДАННЫХ"||failedDerivativesState.next!=="—"||!failedDerivativesState.detail.includes("Старые значения не используются"))throw new Error("Failed derivatives response left stale values visible: "+JSON.stringify(failedDerivativesState));
  await page.evaluate(()=>loadDerivativesContext());
  await page.waitForFunction(()=>document.querySelector("#derivatives-context-status")?.textContent==="ДАННЫЕ · BINGX"&&document.querySelector("#derivatives-oi")?.textContent.includes("USDT"),null,{timeout:5000});
  delayTradeSymbol="BTC-USDT";delayTradeMs=500;
  const tradeRequestBeforeOffline=await page.evaluate(()=>tradeRequestId);
  await page.evaluate(()=>window.__setTestNetworkOnline(false));
  const tradeRequestAfterOffline=await page.evaluate(()=>tradeRequestId);
  if(tradeRequestAfterOffline<=tradeRequestBeforeOffline)throw new Error("offline did not invalidate the in-flight recent-trades generation");
  await page.evaluate(()=>window.__setTestNetworkOnline(true));
  await page.waitForFunction(()=>navigator.onLine&&document.querySelector("#trade-flow-status")?.textContent==="ДАННЫЕ · BINGX",null,{timeout:10000});

  await page.waitForFunction(()=>!tradeRequestRunning&&window.__activeFetchCount===0,null,{timeout:5000});
  const tradePanelBeforePagehide=await page.locator("#trade-tape").evaluate(el=>el.textContent);
  delayTradeSymbol="BTC-USDT";delayTradeMs=1800;
  const tradeRequestBeforePagehide=await page.evaluate(()=>tradeRequestId);
  const delayedPagehideTradeRequest=page.waitForRequest(request=>request.url().includes("/api/v1/trades")&&new URL(request.url()).searchParams.get("symbol")==="BTC-USDT",{timeout:5000});
  const delayedPagehideTradeResponse=page.waitForResponse(response=>response.url().includes("/api/v1/trades")&&new URL(response.url()).searchParams.get("symbol")==="BTC-USDT",{timeout:5000});
  await page.evaluate(()=>void loadRecentTrades());
  await delayedPagehideTradeRequest;
  await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  const tradeRequestAfterPagehide=await page.evaluate(()=>tradeRequestId);
  if(tradeRequestAfterPagehide<=tradeRequestBeforePagehide)throw new Error("pagehide did not invalidate the in-flight recent-trades request");
  await delayedPagehideTradeResponse;
  await page.waitForFunction(()=>!tradeRequestRunning,null,{timeout:5000});
  const tradePanelAfterPagehide=await page.locator("#trade-tape").evaluate(el=>el.textContent);
  if(tradePanelAfterPagehide!==tradePanelBeforePagehide)throw new Error("A delayed recent-trades response mutated the Mini App after pagehide");
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});window.dispatchEvent(new Event("pageshow"));document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForFunction(()=>document.visibilityState==="visible"&&miniAppPageActive&&!tradeRequestRunning&&window.__activeFetchCount===0,null,{timeout:5000});

  delayTradeSymbol="SOL-USDT";delayTradeMs=500;
  await page.evaluate(()=>window.selectSymbol("SOL-USDT",false));
  if(await page.locator("#trade-flow .trade-flow-panel").getAttribute("data-symbol")!=="")throw new Error("Old BTC trade-flow data was not cleared before switching markets");
  for(let attempt=0;attempt<50&&delayTradeSymbol!==null;attempt++)await page.waitForTimeout(20);
  if(delayTradeSymbol!==null)throw new Error("Delayed SOL trade-flow fixture did not start");
  delayTradeSymbol="BTC-USDT";delayTradeMs=500;
  await page.evaluate(()=>window.selectSymbol("BTC-USDT",false));
  for(let attempt=0;attempt<100&&delayTradeSymbol!==null;attempt++)await page.waitForTimeout(20);
  if(delayTradeSymbol!==null||!apiRequests.some(url=>new URL(url).searchParams.get("symbol")==="SOL-USDT")||!apiRequests.some(url=>new URL(url).searchParams.get("symbol")==="BTC-USDT"))throw new Error("Delayed market-switch fixtures were not exercised: "+JSON.stringify({delayTradeSymbol,requests:apiRequests.slice(-12),panelSymbol:await page.locator("#trade-flow .trade-flow-panel").getAttribute("data-symbol")}));
  if(await page.locator("#trade-flow .trade-flow-panel").getAttribute("data-symbol")!=="")throw new Error("Stale SOL trade-flow response was rendered while the new BTC response was pending");
  await page.waitForFunction(()=>document.querySelector("#trade-flow .trade-flow-panel")?.dataset.symbol==="BTC-USDT"&&document.querySelector("#trade-flow-buy")?.textContent.includes("301"),null,{timeout:10000});
  await page.waitForTimeout(650);
  if(await page.locator("#trade-flow .trade-flow-panel").getAttribute("data-symbol")!=="BTC-USDT"||!(await page.locator("#trade-flow-buy").textContent()).includes("301"))throw new Error("Delayed SOL trade-flow response overwrote the newly selected BTC market");


  await page.waitForFunction(()=>document.querySelector("#context-m5-direction")?.textContent==="ВВЕРХ"&&document.querySelector("#context-m15-direction")?.textContent==="ВВЕРХ"&&document.querySelector("#context-h1-direction")?.textContent==="ВВЕРХ",null,{timeout:10000});
  if(await page.locator("#context-status").textContent()!=="ЧАСТИЧНЫЕ ДАННЫЕ")throw new Error("Context should disclose the intentional M1 gap instead of presenting a complete snapshot");
  if(await page.locator("#context-m1-direction").textContent()!=="НЕТ ДАННЫХ"||!(await page.locator("#context-m1-detail").textContent()).includes("Разрыв"))throw new Error("M1 context did not fail closed on the injected candle gap");
  const contextTiming=await page.locator("#market-context").evaluate(el=>({decisionAt:Number(el.dataset.decisionAt),bars:[...el.querySelectorAll(".context-horizon")].map(card=>({status:card.dataset.status,lastClosedAt:Number(card.dataset.lastClosedAt)}))}));
  if(!Number.isFinite(contextTiming.decisionAt)||contextTiming.bars.some(bar=>bar.status==="AVAILABLE"&&(!Number.isFinite(bar.lastClosedAt)||bar.lastClosedAt>contextTiming.decisionAt)))throw new Error("Market context included a candle that was not closed at its decision timestamp: "+JSON.stringify(contextTiming));
  const depthBaseline=await page.locator("#depth-mid").textContent(),contextBaseline=await page.locator("#market-context").getAttribute("data-decision-at");
  delayNextLifecycleDepth=true;delayNextLifecycleKline=true;
  const delayedDepthRequest=page.waitForRequest(request=>request.url().includes("/api/v1/depth"));
  const delayedContextRequest=page.waitForRequest(request=>request.url().includes("/api/v1/klines")&&new URL(request.url()).searchParams.get("interval")==="1m");
  await page.evaluate(()=>{loadOrderBook();loadMarketContext();});
  await Promise.all([delayedDepthRequest,delayedContextRequest]);
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForTimeout(800);
  const depthAfterHidden=await page.locator("#depth-mid").textContent(),contextAfterHidden=await page.locator("#market-context").getAttribute("data-decision-at");
  if(depthAfterHidden!==depthBaseline)throw new Error("A delayed order-book response mutated the depth panel after WebView backgrounding");
  if(contextAfterHidden!==contextBaseline)throw new Error("A delayed market-context response mutated the context panel after WebView backgrounding");
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForFunction(()=>document.querySelector("#context-updated")?.textContent.includes("BTC-USDT"),null,{timeout:10000});
    // Control-panel depth and learning OHLCV requests must be discarded after backgrounding.
    await page.waitForFunction(()=>window.__activeFetchCount===0&&!executionRiskBusy&&!learningBusy,null,{timeout:10000});
    await page.evaluate(()=>{document.querySelector("#view-flow").classList.remove("active");document.querySelector("#view-chart").classList.remove("active");document.querySelector("#view-control").classList.add("active");loadExecutionReadiness();});
    await page.waitForFunction(()=>document.querySelector("#execution-risk-status")?.textContent!=="ПЛАН"&&!executionRiskBusy,null,{timeout:10000});
    const executionBaseline=await page.evaluate(()=>({spread:document.querySelector("#execution-spread").textContent,imbalance:document.querySelector("#execution-imbalance").textContent,detail:document.querySelector("#execution-risk-updated").textContent.replace(/ · возраст снимка выше целевого порога 5 секунд\./,"")}));
    const executionGenerationBefore=await page.evaluate(()=>executionRiskRequestId);
    delayNextExecutionDepth=true;
    const delayedExecutionRequest=page.waitForRequest(request=>request.url().includes("/api/v1/depth")&&new URL(request.url()).searchParams.get("symbol")==="BTC-USDT");
    const delayedExecutionResponse=page.waitForResponse(response=>response.url().includes("/api/v1/depth")&&new URL(response.url()).searchParams.get("symbol")==="BTC-USDT");
    await page.evaluate(()=>loadExecutionReadiness());
    await delayedExecutionRequest;
    await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));});
    const hiddenExecution=await page.evaluate(()=>({visibility:document.visibilityState,generation:executionRiskRequestId}));
    if(hiddenExecution.visibility!=="hidden"||hiddenExecution.generation<=executionGenerationBefore)throw new Error("Background transition did not invalidate execution-readiness request");
    await delayedExecutionResponse;
    await page.waitForFunction(()=>!executionRiskBusy,null,{timeout:10000});
    const executionAfterHidden=await page.evaluate(()=>({spread:document.querySelector("#execution-spread").textContent,imbalance:document.querySelector("#execution-imbalance").textContent,detail:document.querySelector("#execution-risk-updated").textContent.replace(/ · возраст снимка выше целевого порога 5 секунд\./,"")}));
    if(executionAfterHidden.spread!==executionBaseline.spread||executionAfterHidden.imbalance!==executionBaseline.imbalance||executionAfterHidden.detail!==executionBaseline.detail)throw new Error("A stale execution-readiness depth response mutated the control-panel snapshot after backgrounding: "+JSON.stringify({executionBaseline,executionAfterHidden,hiddenExecution}));
    await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
    await page.waitForFunction(()=>!executionRiskBusy,null,{timeout:10000});

    await page.waitForFunction(()=>window.__activeFetchCount===0&&!learningBusy,null,{timeout:10000});
    await page.evaluate(()=>{document.querySelector("#view-learning").classList.add("active");});
    const learningBaseline=await page.evaluate(()=>localStorage.getItem("goldbot.forecast-ledger.v1")||"[]"),learningGenerationBefore=await page.evaluate(()=>learningRequestId);
    delayNextLifecycleKline=true;
    const delayedLearningRequest=page.waitForRequest(request=>request.url().includes("/api/v1/klines")&&new URL(request.url()).searchParams.get("interval")==="1h");
    const delayedLearningResponse=page.waitForResponse(response=>response.url().includes("/api/v1/klines")&&new URL(response.url()).searchParams.get("interval")==="1h");
    await page.evaluate(()=>{loadLearningData();});
    await delayedLearningRequest;
    await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));});
    const hiddenLearning=await page.evaluate(()=>({visibility:document.visibilityState,generation:learningRequestId}));
    if(hiddenLearning.visibility!=="hidden"||hiddenLearning.generation<=learningGenerationBefore)throw new Error("Background transition did not invalidate learning-data request");
    await delayedLearningResponse;
    await page.waitForFunction(()=>!learningBusy,null,{timeout:10000});
    const learningAfterHidden=await page.evaluate(()=>localStorage.getItem("goldbot.forecast-ledger.v1")||"[]");
    if(learningAfterHidden!==learningBaseline)throw new Error("A stale learning OHLCV response mutated the local forecast ledger after WebView backgrounding");
    await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
    await page.waitForFunction(()=>!learningBusy&&window.__activeFetchCount===0,null,{timeout:10000});

    const contextDisclaimer=await page.locator("#market-context .context-warning").textContent();
  if(!contextDisclaimer.includes("не прогнозирует цену")||!contextDisclaimer.includes("не разрешает вход"))throw new Error("Market context disclaimer is missing");

  if(await page.locator("#overview-selected-symbol").textContent()!=="BTC / USDT")throw new Error("Overview does not identify the selected market");
  if(await page.locator("#overview-selected-price").textContent()!=="$100")throw new Error("Overview did not render the selected market's live ticker price");
  if(!(await page.locator("#overview-selected-change").textContent()).includes("0.00%"))throw new Error("Overview did not render the selected market's 24h change");
  if(!(await page.locator("#overview-market-state").textContent()).includes("АКТУАЛЬНА"))throw new Error("Overview did not label the selected quote as fresh");
  delayNextDepth=true;
  staleTickerUntil=Date.now()+15000;
  await page.locator('.asset-switcher [data-market="SOL"]').click();
  await page.waitForTimeout(100);
  if(await page.locator("#depth-history").textContent()!=="Снимки предыдущего рынка очищены. Ожидаем новый стакан.")throw new Error("Order-book history from the previous market was not cleared before the new snapshot arrived");
  if(await page.locator("#depth-updated").textContent()!=="ОЖИДАНИЕ НОВОГО СНИМКА")throw new Error("Previous market's order-book timestamp remained visible after market switch");
  await page.waitForFunction(()=>document.querySelector("#overview-feed-state")?.textContent.includes("УСТАРЕЛИ"),null,{timeout:5000});
  if(await page.locator("#overview-selected-symbol").textContent()!=="SOL / USDT")throw new Error("Overview selected market did not follow global SOL selection");
  const staleQuoteState=await page.evaluate(()=>({feed:document.querySelector("#overview-feed-state")?.textContent,price:document.querySelector("#overview-selected-price")?.textContent,state:document.querySelector("#overview-market-state")?.textContent,quality:document.querySelector("#quality-quote")?.textContent}));
  if(staleTickerRequests===0||staleQuoteState.price!=="—"||staleQuoteState.state!=="ДАННЫЕ УСТАРЕЛИ"||staleQuoteState.quality!=="КОТИРОВКИ: УСТАРЕЛИ")throw new Error("Stale ticker did not fail closed: "+JSON.stringify({staleTickerRequests,staleQuoteState}));
  staleTickerUntil=0;
  await page.waitForFunction(()=>document.querySelector("#context-updated")?.textContent.includes("SOL-USDT"),null,{timeout:10000});
  if((await page.locator("#context-updated").textContent()).includes("BTC-USDT"))throw new Error("BTC context leaked into the selected SOL market");
  await page.locator('.asset-switcher [data-market="BTC"]').click();
  await page.waitForFunction(()=>document.querySelector("#overview-selected-price")?.textContent==="$100"&&document.querySelector("#overview-market-state")?.textContent==="КОТИРОВКА АКТУАЛЬНА",null,{timeout:10000});
  await page.waitForFunction(()=>document.querySelector("#context-updated")?.textContent.includes("BTC-USDT"),null,{timeout:10000});
  if((await page.locator("#context-updated").textContent()).includes("SOL-USDT"))throw new Error("SOL context leaked into the selected BTC market");
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelector("#depth-spread")?.textContent.includes("б.п.")&&document.querySelector("#depth-mid")?.textContent!=="НЕТ ДАННЫХ",null,{timeout:10000});

  const spreadText=await page.locator("#depth-spread").textContent();
  const midText=await page.locator("#depth-mid").textContent();
  if(!spreadText?.includes("б.п.")||midText==="—"||midText==="НЕТ ДАННЫХ")throw new Error("Order-book spread/mid-price context was not rendered from the public snapshot");
  const bids=await page.locator("#depth-bids .depth-row").count();
  if(bids<5)throw new Error("Order book UI rendered fewer than 5 bid rows");
  staleDepthUntil=Date.now()+5000;
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelector("#depth-status")?.textContent==="СТАКАН НЕДОСТУПЕН",null,{timeout:5000});
  if(await page.locator("#depth-bids .depth-row").count()!==0||await page.locator("#depth-asks .depth-row").count()!==0)throw new Error("Stale order-book rows remained visible");
  if(await page.locator("#depth-spread").textContent()!=="НЕТ ДАННЫХ"||await page.locator("#depth-mid").textContent()!=="НЕТ ДАННЫХ")throw new Error("Stale spread/mid-price values remained visible");
  if(await page.locator("#depth-updated").textContent()!=="СНИМОК НЕ АКТУАЛЕН")throw new Error("Stale order-book timestamp label remained visible");
  if(await page.locator("#quality-depth").textContent()!=="СТАКАН: НЕТ ДАННЫХ")throw new Error("Stale order-book freshness state was not disclosed");
  staleDepthUntil=0;
  crossedDepthUntil=Date.now()+5000;
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelector("#depth-status")?.textContent==="СТАКАН НЕДОСТУПЕН",null,{timeout:5000});
  if(await page.locator("#depth-spread").textContent()!=="НЕТ ДАННЫХ"||await page.locator("#depth-mid").textContent()!=="НЕТ ДАННЫХ")throw new Error("Crossed order book produced a visible spread or midpoint");
  if(await page.locator("#depth-bids .depth-row").count()!==0||await page.locator("#depth-asks .depth-row").count()!==0)throw new Error("Crossed order-book levels remained visible");
  crossedDepthUntil=0;
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.locator('.bottom-nav [data-tab="flow"]').click();
  await page.waitForFunction(()=>document.querySelector("#depth-status")?.textContent==="ДАННЫЕ · BINGX",null,{timeout:5000});
  await page.waitForFunction(()=>document.querySelector("#depth-spread")?.textContent.includes("б.п."),null,{timeout:5000});
  await page.locator('.bottom-nav [data-tab="chart"]').click();
  await page.locator('.bottom-nav [data-tab="journal"]').click();
  await page.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.includes("ВРЕМЕННО НЕДОСТУПНО"),null,{timeout:5000});
  const signalCards=[];
  const toastText=await page.locator("#signal-toast").isVisible().then(v=>v?"visible":"hidden");
  if(toastText!=="hidden")throw new Error("Personal signal toast must remain hidden while the protected source is unavailable");
  if(apiRequests.some(url=>new URL(url).pathname.replace(/^\/__api/,"").startsWith("/api/v1/me/signals/")))throw new Error("Disabled personal-signals client attempted an API request");
  const journalActive=await page.locator("#view-journal").evaluate(el=>el.classList.contains("active"));
  if(!journalActive)throw new Error("Signals tab did not open");
  const joinedSignals=await page.locator("#signals-list").textContent();
  const noteMutationApiBaseline=apiRequestDetails.filter(item=>!["GET","HEAD","OPTIONS"].includes(item.method)).length;
  const researchNoteText="M5 расходится с M15 — проверить гипотезу. <img src=x onerror=alert(1)>";
  await page.locator("#journal-note-kind").selectOption("hypothesis");
  await page.locator("#journal-note-text").fill(researchNoteText);
  await page.locator("#journal-note-save").click();
  await page.waitForFunction(()=>document.querySelectorAll("#journal-note-list .research-note-card").length===1,null,{timeout:3000});
  const savedNote=page.locator("#journal-note-list .research-note-card").first();
  if(!(await savedNote.textContent()).includes(researchNoteText)||await savedNote.locator("img").count()!==0)throw new Error("Local research note was not rendered as safe text");
  const persistedNote=await page.evaluate(()=>JSON.parse(localStorage.getItem("goldbot.miniapp.research-notes.v1")||"[]"));
  if(persistedNote.length!==1||persistedNote[0].kind!=="hypothesis"||persistedNote[0].text!==researchNoteText)throw new Error("Research note was not persisted to local-only storage");
  await savedNote.locator("[data-note-delete]").click();
  await page.waitForFunction(()=>document.querySelectorAll("#journal-note-list .research-note-card").length===0,null,{timeout:3000});
  if((await page.evaluate(()=>JSON.parse(localStorage.getItem("goldbot.miniapp.research-notes.v1")||"[]"))).length!==0)throw new Error("Deleted local research note remained in storage");
  const noteMutationApiCount=apiRequestDetails.filter(item=>!["GET","HEAD","OPTIONS"].includes(item.method)).length;
  if(noteMutationApiCount!==noteMutationApiBaseline)throw new Error("Local research note action unexpectedly made a mutating API request: "+JSON.stringify(apiRequestDetails.slice(-8)));
  await page.locator('.bottom-nav [data-tab="more"]').click();
  await page.locator('[data-go="strategy"]').click();
  const strategyProfile=await page.locator("#strategy-b-profile").textContent();
  if(!strategyProfile.includes("M1 · M5 · M15 · H1 · H4")||!strategyProfile.includes("BOS или sweep")||!strategyProfile.includes("Net RR ≥ 1,30")||!strategyProfile.includes("не является вероятностью"))throw new Error("Strategy B source-code rule profile is incomplete or misleading");
  const strategyCards=await page.locator("#view-strategy .strategy-grid").textContent();
  if(!strategyCards.includes("Стратегия А")||!strategyCards.includes("Стратегия Б")||!strategyCards.includes("ГИПОТЕЗЫ · ОТКЛЮЧЕНЫ"))throw new Error("Strategy A/B and disabled addon states are not disclosed");
  await page.waitForFunction(()=>document.querySelector("#session-study-status")?.textContent==="ОТЧЁТ · 365 ДНЕЙ",null,{timeout:5000});
  if(await page.locator("#session-study-content .session-market-card").count()!==3)throw new Error("Validated session-open research report did not render all three market sessions");
  const sessionQuality=await page.locator("#session-study-quality").textContent();
  if(!sessionQuality.includes("Окно данных: 2025-12-21 — 2026-12-21 UTC")||!sessionQuality.includes("не live-данные и не торговый сигнал"))throw new Error("Historical session report must disclose its exact data window and non-live status");
  await page.locator("#session-cost").selectOption("20");
  await page.waitForFunction(()=>document.querySelector("#session-study-content .session-subline")?.textContent.includes("издержки 20 б.п."),null,{timeout:3000});
  await page.locator("#session-period").selectOption("180");
  await page.waitForFunction(()=>document.querySelector("#session-study-status")?.textContent==="ОТЧЁТ · 180 ДНЕЙ",null,{timeout:3000});
  await page.locator("#session-period").selectOption("365");
  await page.locator("#session-cost").selectOption("12");
  await page.waitForFunction(()=>document.querySelector("#session-study-status")?.textContent==="ОТЧЁТ · 365 ДНЕЙ",null,{timeout:3000});
  if(!joinedSignals.includes("Персональные сигналы не запрашиваются")||!joinedSignals.includes("read-only API"))throw new Error("Disabled Personal Signals state is not explicit");
  // Return to the Signals tab after strategy/report checks before exercising its controls.
  await page.locator('.bottom-nav [data-tab="journal"]').click();
  await page.waitForFunction(()=>document.querySelector("#view-journal")?.classList.contains("active")&&document.querySelector("#signals-refresh")?.getClientRects().length>0,null,{timeout:3000});
  // The protected client is opt-in. Enable it only inside this isolated browser fixture.
  await page.evaluate(()=>{window.GOLD_BOT_CONFIG={personalSignalsEnabled:true};window.Telegram.WebApp.initData="";});
  await page.locator("#signals-refresh").click();
  await page.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.includes("ОТКРОЙТЕ В TELEGRAM"),null,{timeout:3000});
  if(apiRequests.some(url=>new URL(url).pathname.endsWith("/api/v1/me/signals/active")))throw new Error("Protected signal API was called without Telegram initData");
  await page.evaluate(()=>{window.Telegram.WebApp.initData="query_id=test&user=%7B%22id%22%3A123456%7D&auth_date=1797933600&hash=test-signature";});
  await page.locator("#signals-refresh").click();
  await page.waitForFunction(()=>document.querySelector("#signals-list")?.textContent.includes("BTC-USDT")&&document.querySelector("#signals-status")?.textContent.includes("АКТИВНЫЕ"),null,{timeout:5000});
  const personalSignalRequest=apiRequestDetails.find(item=>new URL(item.url).pathname.endsWith("/api/v1/me/signals/active"));
  if(!personalSignalRequest?.hasTelegramInitData||personalSignalRequest.method!=="GET")throw new Error("Protected signal request did not send signed Telegram initData over a GET-only request");
  const renderedPersonalSignals=await page.locator("#signals-list").textContent();
  if(!renderedPersonalSignals.includes("90000.1")||!renderedPersonalSignals.includes("Результат: не отслеживается"))throw new Error("Recipient-scoped signal fields or NOT_TRACKED outcome disclosure were not rendered");
  // Switch tabs while an active-signals request is deliberately delayed. The stale active response must not be rendered as History, and the latest tab selection must be fetched after it settles.
  delayNextActiveSignals=true;
  const delayedActiveRequest=page.waitForRequest(request=>new URL(request.url()).pathname.endsWith("/api/v1/me/signals/active"));
  await page.locator("#signals-refresh").click();
  await delayedActiveRequest;
  await page.locator("#signals-history").click();
  await page.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.includes("ИСТОРИЯ")&&document.querySelector('#signals-list [data-signal-id="7101"]'),null,{timeout:5000});
  if(await page.locator('#signals-list [data-signal-id="7002"]').count())throw new Error("Stale active-signal response overwrote the selected History tab");
  if(!(await page.locator("#signals-list").textContent()).includes("ETH-USDT"))throw new Error("Protected signal history did not render its fixture");
  await page.locator("#signals-load-more").click();
  await page.waitForFunction(()=>document.querySelectorAll("#signals-list [data-signal-id]").length===3,null,{timeout:5000});
  const signalPages=apiRequestDetails.filter(item=>new URL(item.url).pathname.endsWith("/api/v1/me/signals/history"));
  if(signalPages.length!==2||!new URL(signalPages[1].url).searchParams.has("before_id"))throw new Error("Protected signal history pagination did not use before_id");
  await page.evaluate(()=>{window.GOLD_BOT_CONFIG={personalSignalsEnabled:false};});
  await page.locator("#signals-refresh").click();
  await page.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.includes("ЗАЩИЩЁННЫЙ ИСТОЧНИК НЕ ПОДКЛЮЧЁН"),null,{timeout:3000});
  const invalidTradeFeedRequests=apiRequestDetails.filter(({url,method})=>new URL(url).pathname.endsWith("/api/v1/trades")&&method!=="GET");
  if(invalidTradeFeedRequests.length)throw new Error("Public trade feed must remain GET-only: "+JSON.stringify(invalidTradeFeedRequests));
  const forbiddenTradeRequests=apiRequestDetails.filter(({url,method})=>{const path=new URL(url).pathname;const readOnlyTradeFeed=(path.endsWith("/api/v1/trades")||path.endsWith("/api/v1/gold/trades"))&&method==="GET";return !readOnlyTradeFeed&&/\/(order|orders|trade|trades|position|positions)(\/|\?|$)/i.test(path);});
  if(forbiddenTradeRequests.length)throw new Error("Mini App attempted a trade/order/position request: "+JSON.stringify(forbiddenTradeRequests));
  await page.locator('.bottom-nav [data-tab="more"]').click();
  if(!await page.locator("#view-more").evaluate(el=>el.classList.contains("active")))throw new Error("More tab did not open");
  await page.locator('[data-go="learning"]').click();
  if(!await page.locator("#view-learning").evaluate(el=>el.classList.contains("active")))throw new Error("Learning section did not open from More");
  await page.locator('.bottom-nav [data-tab="more"]').click();
  await page.locator('[data-go="demo"]').click();
  const demoDisclosure=await page.locator("#view-demo").textContent();
  if(!await page.locator("#view-demo").evaluate(el=>el.classList.contains("active"))||!demoDisclosure.includes("ТОЛЬКО СИМУЛЯЦИЯ")||!demoDisclosure.includes("не BingX Demo Trading")||!demoDisclosure.includes("не отражает фактический PnL"))throw new Error("Demo statistics section did not clearly distinguish the internal virtual ledger from BingX Demo Trading");
  await page.locator('.bottom-nav [data-tab="more"]').click();
  await page.locator('[data-go="control"]').click();
  if(!await page.locator("#view-control").evaluate(el=>el.classList.contains("active"))||!(await page.locator("#view-control").textContent()).includes("НЕ ПОДКЛЮЧЁН К LIVE DECISIONS"))throw new Error("Control section did not open with its non-live disclosure");
  await page.locator('.bottom-nav [data-tab="more"]').click();
  await page.locator('[data-go="settings"]').click();
  if(!await page.locator("#view-settings").evaluate(el=>el.classList.contains("active")))throw new Error("Settings section did not open from More");
  const settingsState=await page.evaluate(()=>Object.fromEntries(["settings-market-source","settings-account-state","settings-real-orders","settings-paper-engine","settings-telegram-delivery","settings-personal-signals"].map(id=>[id,document.getElementById(id)?.textContent])));
  if(settingsState["settings-real-orders"]!=="Отключены"||settingsState["settings-paper-engine"]!=="Отключён"||settingsState["settings-telegram-delivery"]!=="Подписки выключены"||settingsState["settings-personal-signals"]!=="Не подключены")throw new Error("Settings page did not disclose read-only/safety states: "+JSON.stringify(settingsState));
  await page.waitForFunction(()=>document.querySelector("#learn-status")?.textContent!=="ЗАГРУЗКА",null,{timeout:10000}).catch(()=>{});
  if(process.env.LIVE_PROXY!=="1"){
    await suspendAndDrainBeforeNavigation();
    await page.goto(base+"/gold/index.html#movement-events",{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.querySelector("#contract-status")?.textContent.includes("NCCOGOLD2USD-USDT")&&document.querySelector("#last-price")?.textContent!=="—"&&document.querySelector("#chart-empty")?.hidden===true,null,{timeout:10000});
    await page.waitForFunction(()=>document.querySelector("#chart-empty")?.hidden===true,null,{timeout:5000});
    if(await page.locator("#chart-empty").isVisible())throw new Error("GOLD loading overlay remained visible after candles loaded");
    if(!await page.locator("#movement-events").count())throw new Error("GOLD movement event section anchor is missing");
    const depthRequestBaseline=staleGoldDepthRequests;
    staleGoldDepthUntil=Date.now()+60000;
    await page.locator("#market-select").selectOption("SOL-USDT");
    await page.waitForFunction(()=>document.querySelector("#market-select")?.value==="SOL-USDT"&&document.querySelector("#contract-status")?.textContent.includes("SOL-USDT"),null,{timeout:5000});
    await page.locator("#market-select").selectOption("NCCOGOLD2USD-USDT");
    await page.waitForFunction(()=>document.querySelector("#quality")?.textContent.includes("СТАКАН: НЕТ ДАННЫХ"),null,{timeout:5000});
    if(staleGoldDepthRequests<=depthRequestBaseline)throw new Error("Stale GOLD depth fixture was not requested");
    if(await page.locator("#spread").textContent()!=="—")throw new Error("Stale GOLD depth snapshot left a spread value visible");
    staleGoldDepthUntil=0;
    const candleRequestBaseline=staleGoldCandleRequests;
    staleGoldCandlesUntil=Date.now()+60000;
    await page.locator("#market-select").selectOption("SOL-USDT");
    await page.waitForFunction(()=>document.querySelector("#market-select")?.value==="SOL-USDT",null,{timeout:5000});
    await page.locator("#market-select").selectOption("NCCOGOLD2USD-USDT");
    await page.waitForFunction(()=>document.querySelector("#quality")?.textContent.includes("СВЕЧИ: НЕТ ДАННЫХ"),null,{timeout:5000});
    if(staleGoldCandleRequests<=candleRequestBaseline)throw new Error("Stale GOLD candle fixture was not requested");
    if(await page.locator("#chart-empty").isHidden()||await page.locator("#last-price").textContent()!=="—")throw new Error("Stale GOLD candles remained visible after freshness rejection");
    staleGoldCandlesUntil=0;
    await page.locator("#market-select").selectOption("SOL-USDT");
    await page.waitForFunction(()=>document.querySelector("#market-select")?.value==="SOL-USDT",null,{timeout:5000});
    await page.locator("#market-select").selectOption("NCCOGOLD2USD-USDT");
    await page.waitForFunction(()=>document.querySelector("#chart-empty")?.hidden===true&&document.querySelector("#last-price")?.textContent!=="—",null,{timeout:5000});
    const unifiedNav=page.locator(".gold-bottom-nav");
    if(await unifiedNav.locator("a,button").count()!==5)throw new Error("GOLD page does not expose the shared five-item primary navigation");
    if(!(await unifiedNav.locator('a[href="../?tab=journal"]').count())||!(await unifiedNav.locator('a[href="../?tab=more"]').count()))throw new Error("GOLD shared navigation is missing Signals/More deep links");
    await unifiedNav.locator('[data-gold-nav="analytics"]').click();
    if(!await unifiedNav.locator('[data-gold-nav="analytics"]').evaluate(el=>el.classList.contains("active")))throw new Error("GOLD Analytics navigation did not activate");
    await unifiedNav.locator('[data-gold-nav="chart"]').click();
    if(!await unifiedNav.locator('[data-gold-nav="chart"]').evaluate(el=>el.classList.contains("active")))throw new Error("GOLD Chart navigation did not activate");

    const globalMarkets=page.locator("[data-global-market]");
    if(await globalMarkets.count()!==6)throw new Error("GOLD page is missing the shared six-option market selector");
    await page.locator('[data-global-market="SOL"]').click();
    if(await page.locator("#market-select").inputValue()!=="SOL-USDT")throw new Error("Shared selector did not switch GOLD module to SOL");
    await page.locator('[data-global-market="GOLD"]').click();
    if(await page.locator("#market-select").inputValue()!=="NCCOGOLD2USD-USDT")throw new Error("Shared selector did not return to GOLD");

    for(const [tf,label] of [["15m","15m"],["5m","5m"],["4h","4h"],["1m","1m"]]){
      await page.locator('[data-interval="'+tf+'"]').click();
      await page.waitForFunction(expected=>document.querySelector("#chart-meta")?.textContent.includes("свечей · "+expected+" ·"),label,{timeout:5000});
      if(await page.locator("#chart-empty").isVisible())throw new Error("GOLD chart disappeared after selecting "+tf);
    }
    const price=await page.locator("#last-price").textContent();
    if(!price||price==="—")throw new Error("GOLD module did not render fixture price");
    const currentPriceMarker=await page.locator("#chart-current-price").textContent();if(!currentPriceMarker||currentPriceMarker==="—")throw new Error("GOLD current-price marker is missing");const chartReadout=await page.locator("#chart-readout").textContent();if(!chartReadout?.includes("O ")||!chartReadout.includes("H ")||!chartReadout.includes("L ")||!chartReadout.includes("C "))throw new Error("GOLD OHLC readout is incomplete: "+chartReadout);const pinchState=await page.locator("#chart").evaluate(el=>{
      const makeTouch=(identifier,clientX,clientY)=>({identifier,target:el,clientX,clientY});
      const fire=(type,touches)=>{const event=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,"touches",{value:touches});Object.defineProperty(event,"changedTouches",{value:touches});el.dispatchEvent(event);};
      const before=Number(el.dataset.visibleCandles||150);
      fire("touchstart",[makeTouch(1,100,100),makeTouch(2,200,100)]);
      fire("touchmove",[makeTouch(1,50,100),makeTouch(2,250,100)]);
      const after=Number(el.dataset.visibleCandles||150);
      fire("touchend",[]);
      return {before,after,touchAction:getComputedStyle(el).touchAction,hasCrosshair:!!document.querySelector("#chart-hover")};
    });
    if(pinchState.after>=pinchState.before||pinchState.touchAction!=="none"||pinchState.hasCrosshair)throw new Error("GOLD pinch zoom/crosshair contract failed: "+JSON.stringify(pinchState));
    const chartGeometry=await page.locator("#chart").evaluate(el=>({lastCandleX:Number(el.dataset.lastCandleX),projectionWidth:Number(el.dataset.projectionWidth),width:el.getBoundingClientRect().width}));
    if(!(chartGeometry.lastCandleX<chartGeometry.width*.78&&chartGeometry.projectionWidth>chartGeometry.width*.12))throw new Error("GOLD chart did not reserve a right-side trade projection lane: "+JSON.stringify(chartGeometry));
    const projectionCases=[
      {side:"LONG",expiresIn:120000,tp:4010,sl:3990,expected:"LONG",tpAbove:true},
      {side:"SHORT",expiresIn:120000,tp:3990,sl:4010,expected:"SHORT",tpAbove:false},
      {side:"LONG",expiresIn:-1000,tp:4010,sl:3990,expected:"NONE"},
      {side:"NEUTRAL",expiresIn:120000,tp:null,sl:null,expected:"NONE"}
    ];
    for(const fixture of projectionCases){
      await page.evaluate(f=>{
        const now=Date.now(),slot=Math.floor(now/300000)*300000;
        const row={id:"projection-fixture-"+f.side+"-"+f.expiresIn,slot,createdAt:slot,expiresAt:now+f.expiresIn,horizonMinutes:5,side:f.side,referencePrice:4000,takeProfit:f.tp,stopLoss:f.sl,modelVersion:"browser-contract-fixture",mode:"SHADOW_TEST_ONLY",score:f.side==="LONG"?1:f.side==="SHORT"?-1:0,status:"PENDING",outcome:null,resolvedAt:null,outcomePrice:null,outcomeReason:null,execution:"NOT_SIMULATED"};
        localStorage.setItem("gold-scalper.forecasts.v1",JSON.stringify([row]));
      },fixture);
      // Force a real timeframe transition so forecast rendering runs even when 1m
      // was already selected by the preceding fixture (WebKit/Chromium may no-op clicks).
      await page.locator('[data-interval="5m"]').click();
      await page.waitForFunction(()=>document.querySelector("#chart-meta")?.textContent.includes("свечей · 5m ·"),null,{timeout:5000});
      await page.locator('[data-interval="1m"]').click();
      await page.waitForFunction(()=>document.querySelector("#chart-meta")?.textContent.includes("свечей · 1m ·"),null,{timeout:5000});
      await page.waitForFunction(expected=>document.querySelector("#chart")?.dataset.projectionSide===expected,fixture.expected,{timeout:5000});
      const geometry=await page.locator("#chart").evaluate(el=>({active:el.dataset.projectionActive,side:el.dataset.projectionSide,entry:Number(el.dataset.projectionEntryY),tp:Number(el.dataset.projectionTpY),sl:Number(el.dataset.projectionSlY)}));
      if(fixture.expected==="NONE"){
        if(geometry.active!=="false"||geometry.side!=="NONE")throw new Error("Expired/neutral forecast must not draw a trade projection: "+JSON.stringify(geometry));
      }else{
        if(geometry.active!=="true"||geometry.side!==fixture.expected||![geometry.entry,geometry.tp,geometry.sl].every(Number.isFinite))throw new Error("Directional forecast projection is incomplete: "+JSON.stringify(geometry));
        if(fixture.tpAbove&&!(geometry.tp<geometry.entry&&geometry.sl>geometry.entry))throw new Error("LONG projection levels are on the wrong side: "+JSON.stringify(geometry));
        if(fixture.tpAbove===false&&!(geometry.tp>geometry.entry&&geometry.sl<geometry.entry))throw new Error("SHORT projection levels are on the wrong side: "+JSON.stringify(geometry));
      }
    }
    await page.evaluate(()=>localStorage.removeItem("gold-scalper.forecasts.v1"));
    await page.locator('[data-interval="1m"]').click();
    const canvasSize=await page.locator("#chart").evaluate(el=>({width:el.width,height:el.height}));
    if(canvasSize.width<300||canvasSize.height<250)throw new Error("GOLD canvas has invalid dimensions: "+JSON.stringify(canvasSize));
    await page.locator('[data-layer="ema50"]').check();
    await page.locator("#fullscreen").click();
    await page.waitForFunction(()=>document.querySelector("#chart-card")?.classList.contains("fullscreen-active"),null,{timeout:3000});
    await page.locator("#exit-fullscreen").click();
    await page.waitForFunction(()=>!document.querySelector("#chart-card")?.classList.contains("fullscreen-active")&&document.fullscreenElement===null,null,{timeout:5000});
    const goldContract=await page.locator("#contract-status").textContent();
    if(!goldContract.includes("NCCOGOLD2USD-USDT"))throw new Error("GOLD API contract symbol was not displayed");
    await page.waitForFunction(()=>document.querySelector("#quote-status")?.textContent.includes("LIVE"),null,{timeout:5000});
    if((await page.locator("#quote-bid").textContent())==="—"||(await page.locator("#quote-ask").textContent())==="—")throw new Error("GOLD executable Bid/Ask fixture did not render");
    await page.locator('.gold-tab[data-tab="forecasts"]').click();
    const forecastStatus=await page.locator("#forecast-status").textContent();
    if(!forecastStatus)throw new Error("GOLD five-minute forecast panel did not initialize");
    if(!(await page.locator("#forecast-history").isVisible()))throw new Error("GOLD forecast history panel is not visible on Forecasts tab");
    await page.locator('.gold-tab[data-tab="stats"]').click();
    if(!(await page.locator(".forecast-summary").isVisible()))throw new Error("GOLD local directional statistics are not visible on Statistics tab");
    if(!(await page.locator("#server-forecast-count").isVisible()))throw new Error("GOLD server outcome summary is not visible on Statistics tab");
    await page.locator('.gold-tab[data-tab="stats"]').focus();
    await page.keyboard.press("ArrowLeft");
    if(await page.locator('.gold-tab[data-tab="forecasts"]').getAttribute("aria-selected")!=="true")throw new Error("GOLD tab ArrowLeft did not select Forecasts");
    await page.keyboard.press("End");
    if(await page.locator('.gold-tab[data-tab="stats"]').getAttribute("aria-selected")!=="true")throw new Error("GOLD tab End key did not select Statistics");
    await page.keyboard.press("Home");
    if(await page.locator('.gold-tab[data-tab="market"]').getAttribute("aria-selected")!=="true")throw new Error("GOLD tab Home key did not select Market");
    await page.locator('.gold-tab[data-tab="forecasts"]').click();
    const forbiddenGoldRequests=apiRequestDetails.filter(({url,method})=>{const path=new URL(url).pathname;const readOnlyTradeFeed=(path.endsWith("/api/v1/trades")||path.endsWith("/api/v1/gold/trades"))&&method==="GET";return !readOnlyTradeFeed&&/\/(order|orders|trade|trades|position|positions)(\/|\?|$)/i.test(path);});
    if(forbiddenGoldRequests.length)throw new Error("GOLD module attempted an order/trade/position request: "+JSON.stringify(forbiddenGoldRequests));
  }
  await suspendAndDrainBeforeNavigation();
  await page.goto(base+"/index.html?market=SOL-USDT&tab=journal",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#symbol-select")?.value==="SOL-USDT"&&document.querySelector("#chart-title")?.textContent.includes("SOL"),null,{timeout:10000});
  if(!await page.locator('[data-market="SOL"]').evaluate(el=>el.classList.contains("active")))throw new Error("Root Mini App did not retain the selected SOL market after route navigation");
  if(!await page.locator("#view-journal").evaluate(el=>el.classList.contains("active")))throw new Error("Root Mini App did not open the requested Signals tab from a deep link");
  const plainPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,...(engine===webkit?{isMobile:true,hasTouch:true}:{})});
  const plainPersonalSignalRequests=[];
  plainPage.on("request",request=>{if(new URL(request.url()).pathname.includes("/api/v1/me/signals/"))plainPersonalSignalRequests.push(request.url());});
  await plainPage.route("https://telegram.org/js/telegram-web-app.js**",route=>route.fulfill({status:200,contentType:"text/javascript",body:""}));
  await plainPage.route("https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev/**",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"offline_fixture"})}));
  await plainPage.goto(base+"/index.html?tab=journal",{waitUntil:"domcontentloaded"});
  await plainPage.waitForFunction(()=>document.querySelector("#signals-status")?.textContent.includes("ВРЕМЕННО НЕДОСТУПНО"),null,{timeout:5000});
  if(plainPersonalSignalRequests.length)throw new Error("Personal signal endpoint was requested in the UI-only release: "+plainPersonalSignalRequests.join(", "));
  await plainPage.close();

  // Selected-symbol public WebSocket integration: subscribe, decode GZIP, render trades,
  // then prove pagehide closes the stream and invalidates the client.
  await page.evaluate(()=>activateTab("flow"));
  const wsSymbol=await page.evaluate(()=>activeSymbol);
  for(let attempt=0;attempt<100&&!tradeWsServers.has(wsSymbol);attempt++)await page.waitForTimeout(20);
  if(!tradeWsServers.has(wsSymbol))throw new Error("Selected-symbol WebSocket did not connect: "+JSON.stringify({wsSymbol,tradeWsRouteConnections,tradeWsSubscriptions}));
  for(let attempt=0;attempt<50&&!tradeWsPongReceived;attempt++)await page.waitForTimeout(20);
  if(!tradeWsPongReceived)throw new Error("Compressed BingX Ping did not receive plain-text Pong");
  const wsNow=Date.now(),tradeWsServer=tradeWsServers.get(wsSymbol);
  tradeWsServer.send(gzipSync(Buffer.from(JSON.stringify({dataType:wsSymbol+"@trade",data:[
    {t:"ws-fixture-1",T:wsNow-1500,s:wsSymbol,p:"100",q:"2",m:false},
    {t:"ws-fixture-2",T:wsNow-1000,s:wsSymbol,p:"101",q:"1",m:true}
  ]}))));
  await page.waitForFunction(()=>document.querySelector("#trade-flow-status")?.textContent==="ПОТОК · WS",null,{timeout:5000});
  if(!(await page.locator("#trade-flow-buy").textContent()).includes("200")||!(await page.locator("#trade-flow-sell").textContent()).includes("101"))throw new Error("WebSocket aggressor-side totals were rendered incorrectly");
  tradeWsServer.send(gzipSync(Buffer.from(JSON.stringify({dataType:wsSymbol+"@trade",data:[{t:"ws-fixture-1",T:wsNow-1500,s:wsSymbol,p:"100",q:"2",m:false}]}))));
  await page.waitForTimeout(100);
  if(!(await page.locator("#trade-flow-count").textContent()).includes("2 уникальные сделки")||!(await page.locator("#trade-flow-buy").textContent()).includes("200"))throw new Error("Duplicate WebSocket trade ID was counted more than once");
  await page.evaluate(()=>selectSymbol("BTC-USDT",false));
  for(let attempt=0;attempt<100&&!tradeWsServers.has("BTC-USDT");attempt++)await page.waitForTimeout(20);
  if(!tradeWsServers.has("BTC-USDT"))throw new Error("Changing the selected symbol did not create a new WebSocket subscription");
  const switched=await page.evaluate(()=>({symbol:activeSymbol,target:tradeWsTargetSymbol,clientSymbol:tradeWsClient?.symbol,panelSymbol:document.querySelector("#trade-flow .trade-flow-panel")?.dataset.symbol}));
  if(switched.symbol!=="BTC-USDT"||switched.target!=="BTC-USDT"||switched.clientSymbol!=="BTC-USDT"||switched.panelSymbol!=="")throw new Error("WebSocket or tape state was not isolated to the newly selected symbol: "+JSON.stringify(switched));
  const btcServer=tradeWsServers.get("BTC-USDT"),btcNow=Date.now();
  btcServer.send(gzipSync(Buffer.from(JSON.stringify({dataType:"BTC-USDT@trade",data:[{t:"btc-after-switch",T:btcNow-500,s:"BTC-USDT",p:"50",q:"1",m:false}]}))));
  await page.waitForFunction(()=>document.querySelector("#trade-flow-status")?.textContent==="ПОТОК · WS"&&document.querySelector("#trade-flow .trade-flow-panel")?.dataset.symbol==="BTC-USDT",null,{timeout:5000});
  if(!(await page.locator("#trade-flow-buy").textContent()).includes("50"))throw new Error("New selected-symbol WebSocket did not render its own trade window");

  // A server close must mark the tape stale, request REST fallback, and reconnect.
  const connectionsBeforeClose=tradeWsRouteConnections,restBeforeClose=apiRequests.filter(url=>url.includes("/api/v1/trades?")&&url.includes("symbol=BTC-USDT")).length;
  btcServer.close({code:1001,reason:"fixture server restart"});
  await page.waitForFunction(()=>document.querySelector("#trade-flow-status")?.textContent==="REST FALLBACK"&&document.querySelector("#trade-flow-status")?.classList.contains("stale"),null,{timeout:5000});
  for(let attempt=0;attempt<400&&(tradeWsRouteConnections<=connectionsBeforeClose||tradeWsSubscriptions.filter(value=>value==="BTC-USDT@trade").length<2||tradeWsServers.get("BTC-USDT")===btcServer);attempt++)await page.waitForTimeout(20);
  const reconnectedServer=tradeWsServers.get("BTC-USDT");
  if(tradeWsRouteConnections<=connectionsBeforeClose||tradeWsSubscriptions.filter(value=>value==="BTC-USDT@trade").length<2||!reconnectedServer||reconnectedServer===btcServer)throw new Error("Closed WebSocket did not establish a fresh BTC subscription after reconnect");
  const reconnectNow=Date.now();
  reconnectedServer.send(gzipSync(Buffer.from(JSON.stringify({dataType:"BTC-USDT@trade",data:[{t:"btc-after-reconnect",T:reconnectNow-500,s:"BTC-USDT",p:"55",q:"2",m:false}]}))));
  await page.waitForFunction(()=>document.querySelector("#trade-flow-status")?.textContent==="ПОТОК · WS"&&document.querySelector("#trade-flow-buy")?.textContent.includes("110"),null,{timeout:5000});
  if(apiRequests.filter(url=>url.includes("/api/v1/trades?")&&url.includes("symbol=BTC-USDT")).length<=restBeforeClose)throw new Error("WebSocket close did not trigger a REST fallback request");

  // Hidden/foreground lifecycle must close and then recreate the selected-symbol stream.
  const connectionsBeforeHidden=tradeWsRouteConnections,subscriptionsBeforeHidden=tradeWsSubscriptions.length;
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});document.dispatchEvent(new Event("visibilitychange"));});
  const hiddenState=await page.evaluate(()=>({client:!!tradeWsClient,target:tradeWsTargetSymbol,active:miniAppPageActive}));
  if(hiddenState.client||hiddenState.target||hiddenState.active)throw new Error("Hidden tab did not stop the selected-symbol WebSocket: "+JSON.stringify(hiddenState));
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"});document.dispatchEvent(new Event("visibilitychange"));});
  await page.waitForFunction(()=>tradeWsClient&&tradeWsTargetSymbol==="BTC-USDT",null,{timeout:8000});
  for(let attempt=0;attempt<400&&(tradeWsRouteConnections<=connectionsBeforeHidden||tradeWsSubscriptions.length<=subscriptionsBeforeHidden);attempt++)await page.waitForTimeout(20);
  if(tradeWsRouteConnections<=connectionsBeforeHidden||tradeWsSubscriptions.length<=subscriptionsBeforeHidden)throw new Error("Foreground resume did not create a fresh WebSocket subscription");

  const wsRequestIdBeforeHide=await page.evaluate(()=>tradeRequestId);
  await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  const wsStopped=await page.evaluate(()=>({client:!!tradeWsClient,target:tradeWsTargetSymbol,active:miniAppPageActive,requestId:tradeRequestId}));
  if(wsStopped.client||wsStopped.target||wsStopped.active||wsStopped.requestId<=wsRequestIdBeforeHide)throw new Error("pagehide did not stop WebSocket and invalidate requests: "+JSON.stringify(wsStopped));
  const crossOriginApiRequests=apiRequests.filter(url=>new URL(url).origin!==base);
  if(crossOriginApiRequests.length)throw new Error("Local API fixture unexpectedly crossed origins: "+JSON.stringify(crossOriginApiRequests));
  if(corsPreflights.length)throw new Error("Same-origin API fixture unexpectedly issued CORS preflights: "+JSON.stringify(corsPreflights));
  if(pageErrors.length){const targetPath=/\/api\/v1\/(ticker|me\/signals\/active)/;const fixtureLifecycleSummary=fixtureHttpEvents.filter(event=>targetPath.test(event.url||"")).slice(-48);const targetResponses=corsResponses.filter(response=>targetPath.test(response.url||""));const browserErrorSnapshots=await page.evaluate(()=>window.__browserErrorSnapshots||[]);const fetchDiagnostics=await page.evaluate(()=>window.__fetchDiagnostics||[]);const rejectedFetchDiagnostics=fetchDiagnostics.filter(item=>item.outcome==="rejected");const directFetchProbe=await page.evaluate(async()=>{try{const response=await fetch(new URL("/__api/api/v1/ticker?symbols=BTC-USDT",location.href).toString(),{cache:"no-store"});const body=await response.text();return{outcome:"resolved",status:response.status,type:response.type,bodyBytes:new TextEncoder().encode(body).length,origin:location.origin};}catch(error){return{outcome:"rejected",name:error?.name||null,message:String(error?.message||error),origin:location.origin};}});throw new Error("Browser JavaScript errors: "+pageErrors.map(error=>error.message+" @ "+error.stack).join(" | ")+"; origin="+await page.evaluate(()=>location.origin)+"; failedRequests="+JSON.stringify(failedRequests)+"; corsPreflights="+JSON.stringify(corsPreflights)+"; targetResponses="+JSON.stringify(targetResponses.slice(-8))+"; browserErrorSnapshots="+JSON.stringify(browserErrorSnapshots.slice(-8))+"; fetchDiagnostics="+JSON.stringify(fetchDiagnostics.slice(-32))+"; rejectedFetchDiagnostics="+JSON.stringify(rejectedFetchDiagnostics)+"; directFetchProbe="+JSON.stringify(directFetchProbe)+"; consoleErrors="+JSON.stringify(consoleErrors.slice(-8))+"; fixtureLifecycleSummary="+JSON.stringify(fixtureLifecycleSummary));}
  console.log(JSON.stringify({result:"PASS",engine:process.env.BROWSER_ENGINE||"chromium",proxyMode:process.env.LIVE_PROXY==="1"?"live":"fixtures",ticker,candleBodies:candles,chartStatus,bidRows:bids,signalFixtureRequests:signalFixtureRequestCount,signalCards:signalCards.length,toastText,pageErrors,consoleErrors,apiRequests,liveKlineDiagnostics},null,2));
}finally{await browser.close();server.close();}