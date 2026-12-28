import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium, webkit } from "playwright";

const root = resolve("miniapp/gold");
const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".mjs":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8" };
const server = createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file = resolve(root, "." + pathname);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    let body = await readFile(file === root ? resolve(root,"index.html") : file);
    if(pathname==="/index.html"){
      const localApi="http://127.0.0.1:"+address.port;
      body=Buffer.from(body.toString("utf8").replace(/<meta name="gold-paper-api" content="[^"]*">/, '<meta name="gold-paper-api" content="'+localApi+'">'));
    }
    res.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream", "Cache-Control":"no-store" });
    res.end(body);
  } catch { res.writeHead(404).end("not found"); }
});
await new Promise(resolveListen => server.listen(0,"127.0.0.1",resolveListen));
const address = server.address();
const engine = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
const browser = await engine.launch({ headless:true });
try {
  const page = await browser.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:1 });
  await page.addInitScript(()=>{window.__GOLD_TEST_PAPER_API=location.origin;let visibility="visible";Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>visibility});window.__setGoldTestVisibility=next=>{visibility=next;document.dispatchEvent(new Event("visibilitychange"));};});
  const errors=[];
  let delaySolResponses=false, delayedSolCount=0,delayFirstForecast=true,forecastRequests=0,failGoldContract=false;
  const marketRequestCounts={candles:0,depth:0,quote:0};
  page.on("pageerror",error=>errors.push(String(error)));
  await page.route("**/api/v1/**",async route=>{
    const url=new URL(route.request().url()),path=url.pathname,now=Date.now();
    const symbol=path.includes("/gold/")?"NCCOGOLD2USD-USDT":(url.searchParams.get("symbol")||"");
    if(path==="/api/v1/gold/klines"||path==="/api/v1/klines")marketRequestCounts.candles++;
    if(path==="/api/v1/gold/depth"||path==="/api/v1/depth")marketRequestCounts.depth++;
    if(path==="/api/v1/gold/quote")marketRequestCounts.quote++;
    if(delaySolResponses&&symbol==="SOL-USDT"&&delayedSolCount<3){delayedSolCount++;await new Promise(resolveDelay=>setTimeout(resolveDelay,350));}
    const makeCandles=(s)=>{const base=s==="NCCOGOLD2USD-USDT"?4000:s==="SOL-USDT"?150:s==="SUI-USDT"?2:s==="ETH-USDT"?3000:100,minuteNow=Math.floor(now/60000)*60000;const rows=Array.from({length:220},(_,i)=>{const open=base+i*(base*0.00002);return {time:minuteNow-(220-i)*60000,open,high:open*1.0008,low:open*0.9992,close:open*1.0002,volume:100+i};});rows[rows.length-1]=s==="SUI-USDT"?{time:minuteNow-60000,open:base,high:base*1.005,low:base*.96,close:base*.962,volume:0}:{time:minuteNow-60000,open:base,high:base*1.04,low:base*.995,close:base*1.038,volume:1000};return rows;};
    const depth=(s)=>({source:"fixture",symbol:s,observed_at:new Date(now).toISOString(),bids:Array.from({length:20},(_,i)=>[String((s==="NCCOGOLD2USD-USDT"?4000:s==="SOL-USDT"?150:s==="SUI-USDT"?2:3000)-i*.01),String(10+i)]),asks:Array.from({length:20},(_,i)=>[String((s==="NCCOGOLD2USD-USDT"?4000:s==="SOL-USDT"?150:s==="SUI-USDT"?2:3000)+.01+i*.01),String(12+i)])});
    let body,status=200;
    if(path==="/api/v1/gold/contract"&&failGoldContract){status=503;body={error:"fixture_gold_contract_unavailable"};}
    else if(path==="/api/v1/gold/contract")body={symbol:"NCCOGOLD2USD-USDT",display_name:"GOLD(XAU)-USDT",status:1,contract_size:1,quantity_precision:4,price_precision:2,maker_fee_rate:.0002,taker_fee_rate:.0005,min_quantity:.0006,min_notional_usdt:2,execution_metadata_ready:true};
    else if(path==="/api/v1/gold/klines"||path==="/api/v1/klines")body={symbol,interval:url.searchParams.get("interval")||"1m",observed_at:new Date(now).toISOString(),items:makeCandles(symbol)};
    else if(path==="/api/v1/gold/depth"||path==="/api/v1/depth")body=depth(symbol);
    else if(path==="/api/v1/gold/quote"){const d=depth("NCCOGOLD2USD-USDT");body={symbol:"NCCOGOLD2USD-USDT",bid:Number(d.bids[0][0]),ask:Number(d.asks[0][0]),bid_size:10,ask_size:12,exchange_timestamp:now,quote_age_ms:25,timestamp_source:"fixture"};}
    else {status=404;body={error:"fixture_route_not_found",path};}
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
  });
  await page.route("**/api/forecasts**",async route=>{
    forecastRequests++;
    if(delayFirstForecast){delayFirstForecast=false;await new Promise(resolveDelay=>setTimeout(resolveDelay,650));}
    const item={forecast_id:"fixture-gold-forecast",side:"LONG",payload_json:JSON.stringify({referencePrice:4000}),created_at:Date.now(),expires_at:Date.now()+60000,model_version:"fixture",status:"SIGNAL",outcome_status:"PENDING"};
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({symbol:"NCCOGOLD2USD-USDT",items:[item],total:1,next_offset:1})});
  });
  const select=page.locator("#market-select");
  const selectMarket=async symbol=>{await select.selectOption(symbol);await page.waitForFunction(expected=>document.querySelector("#contract-status")?.textContent.includes(expected),symbol,{timeout:8000});};
  const firstForecastRequest=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/forecasts"&&new URL(request.url()).searchParams.get("limit")==="20");
  await page.goto("http://127.0.0.1:"+address.port+"/index.html",{waitUntil:"domcontentloaded"});
  await page.keyboard.press("Tab");
  const keyboardFocus=await page.evaluate(()=>({tag:document.activeElement?.tagName,outline:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth}));
  if(keyboardFocus.tag!=="A"||keyboardFocus.outline==="none"||parseFloat(keyboardFocus.width)<2)throw new Error("Keyboard navigation lacks a visible focus indicator on the first GOLD SCALPER control: "+JSON.stringify(keyboardFocus));
  await page.waitForFunction(()=>document.querySelector("#last-price")?.textContent!=="—",null,{timeout:8000});
  for(const width of [320,360,375,390,430]){
    await page.setViewportSize({width,height:844});
    const layout=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth}));
    if(layout.documentWidth>layout.viewport+1||layout.bodyWidth>layout.viewport+1){const offenders=await page.evaluate(()=>Array.from(document.querySelectorAll("body *")).map(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {tag:el.tagName,cls:typeof el.className==="string"?el.className:"",id:el.id,left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:el.scrollWidth,overflowX:s.overflowX,text:(el.innerText||"").slice(0,70)}}).filter(x=>x.width>0&&(x.left< -1||x.right>innerWidth+1||x.scrollWidth>x.width+2)).sort((a,b)=>b.right-a.right).slice(0,18));throw new Error("GOLD SCALPER horizontal page overflow at "+width+"px: "+JSON.stringify({layout,offenders}));}
  }
  await page.setViewportSize({width:390,height:844});
  await firstForecastRequest;
  await page.waitForFunction(()=>document.querySelector("#quote-status")?.textContent.includes("LIVE"),null,{timeout:8000});
  const beforeOffline={...marketRequestCounts};
  await page.evaluate(()=>window.dispatchEvent(new Event("offline")));
  if((await page.locator("#quote-status").textContent())!=="НЕТ СЕТИ")throw new Error("GOLD quote status did not show offline state");
  if((await page.locator("#quote-bid").textContent())!=="—"||(await page.locator("#quote-ask").textContent())!=="—")throw new Error("GOLD executable quote remained visible while offline");
  const afterOffline={...marketRequestCounts};
  if(JSON.stringify(beforeOffline)!==JSON.stringify(afterOffline))throw new Error("GOLD issued requests synchronously on offline event");
  await page.evaluate(()=>window.dispatchEvent(new Event("online")));
  const onlineDeadline=Date.now()+5000;
  while(Date.now()<onlineDeadline&&(marketRequestCounts.candles<=afterOffline.candles||marketRequestCounts.depth<=afterOffline.depth||marketRequestCounts.quote<=afterOffline.quote))await new Promise(resolveWait=>setTimeout(resolveWait,25));
  if(marketRequestCounts.candles<=afterOffline.candles||marketRequestCounts.depth<=afterOffline.depth||marketRequestCounts.quote<=afterOffline.quote)throw new Error("GOLD market requests did not resume immediately after online event");
  const beforeHidden={...marketRequestCounts};
  await page.evaluate(()=>window.__setGoldTestVisibility("hidden"));
  const hiddenQuote=await page.evaluate(()=>({status:document.querySelector("#quote-status")?.textContent,bid:document.querySelector("#quote-bid")?.textContent,ask:document.querySelector("#quote-ask")?.textContent,stamp:document.querySelector("#price-stamp")?.textContent}));
  if(hiddenQuote.status!=="ПАУЗА · WEBVIEW СКРЫТ"||hiddenQuote.bid!=="—"||hiddenQuote.ask!=="—"||!hiddenQuote.stamp?.includes("КОТИРОВКА НЕ АКТУАЛЬНА"))throw new Error("GOLD kept a stale executable quote visible after WebView backgrounding: "+JSON.stringify(hiddenQuote));
  await page.waitForTimeout(5200);
  if(marketRequestCounts.candles!==beforeHidden.candles||marketRequestCounts.depth!==beforeHidden.depth||marketRequestCounts.quote!==beforeHidden.quote)throw new Error("GOLD market polling continued while the WebView was hidden: "+JSON.stringify({beforeHidden,afterHidden:marketRequestCounts}));
  await page.evaluate(()=>window.__setGoldTestVisibility("visible"));
  const resumeDeadline=Date.now()+5000;
  while(Date.now()<resumeDeadline&&(marketRequestCounts.candles<=beforeHidden.candles||marketRequestCounts.depth<=beforeHidden.depth||marketRequestCounts.quote<=beforeHidden.quote))await new Promise(resolveWait=>setTimeout(resolveWait,25));
  if(marketRequestCounts.candles<=beforeHidden.candles||marketRequestCounts.depth<=beforeHidden.depth||marketRequestCounts.quote<=beforeHidden.quote)throw new Error("GOLD market polling did not resume after the WebView became visible: "+JSON.stringify({beforeHidden,afterResume:marketRequestCounts}));
  await page.waitForFunction(()=>document.querySelector("#quote-status")?.textContent==="LIVE · СВЕЖАЯ"&&document.querySelector("#quote-bid")?.textContent!=="—"&&document.querySelector("#quote-ask")?.textContent!=="—",null,{timeout:5000});
  // A delayed GOLD forecast-history response must not render into a crypto selection.
  await selectMarket("SOL-USDT");
  await page.waitForFunction(()=>document.querySelector("#server-forecast-status")?.closest(".forecast-card")?.hidden===true,null,{timeout:8000});
  await page.waitForTimeout(100);
  await selectMarket("NCCOGOLD2USD-USDT");
  await page.waitForFunction(()=>document.querySelectorAll("#server-forecast-history .forecast-row").length===1,null,{timeout:8000});
  if(forecastRequests<2)throw new Error("Returning to GOLD while an older forecast request was pending did not schedule a fresh history request");
  if((await page.locator("#server-forecast-history").textContent()).includes("fixture-gold-forecast"))throw new Error("Internal forecast identifier leaked into the rendered history");
  const eventPanel=await page.locator(".movement-events-card").evaluate(el=>el.closest(".gold-tab-panel")?.dataset.panel);
  if(eventPanel!=="market")throw new Error("Movement event observations must remain inside the Market tab");
  for(const [symbol,label] of [["SOL-USDT","SOL"],["SUI-USDT","SUI"],["ETH-USDT","ETH"]]){
    await select.selectOption(symbol);
    await page.waitForFunction(expected=>document.querySelector("#contract-status")?.textContent.includes(expected),label,{timeout:8000});
    await page.waitForFunction(()=>document.querySelector("#forecast-status")?.textContent.includes("ТОЛЬКО GOLD"),null,{timeout:8000});
    await page.waitForFunction(()=>document.querySelector(".telegram-alert-controls")?.hidden===true&&document.querySelector(".bias-card")?.hidden===true&&document.querySelector(".paper-ledger-card")?.hidden===true&&document.querySelector("#server-forecast-status")?.closest(".forecast-card")?.hidden===true&&document.querySelector("#forecast-status")?.closest(".forecast-card")?.hidden===true,null,{timeout:8000});
    const expectedSide=symbol==="SUI-USDT"?"SHORT":"LONG";
    await page.waitForFunction(side=>document.querySelectorAll(".movement-event-row."+side.toLowerCase()).length>0,expectedSide,{timeout:8000});
    if(!(await page.locator("#quote-label").textContent()).includes("НЕ ИСПОЛНЕНИЕ"))throw new Error(symbol+" quote must be labelled as a non-executable book snapshot");
    if(!(await page.locator("#forecast-status").textContent()).includes("ТОЛЬКО GOLD"))throw new Error(symbol+" must not inherit GOLD forecasts");
    if(!(await page.locator(".telegram-alert-controls").isHidden()))throw new Error(symbol+" must not expose GOLD Telegram controls");
  }
  delaySolResponses=true;
  await select.selectOption("SOL-USDT");
  await page.waitForTimeout(40);
  await select.selectOption("SUI-USDT");
  await page.waitForFunction(()=>document.querySelector("#contract-status")?.textContent.includes("SUI-USDT")&&Number((document.querySelector("#last-price")?.textContent||"").replace(/,/g,""))<10&&document.querySelector("#chart-empty")?.hidden===true,null,{timeout:8000});
  await page.waitForTimeout(450);
  const finalStatus=await page.locator("#contract-status").textContent(),finalPrice=Number((await page.locator("#last-price").textContent()).replace(/,/g,""));
  if(!finalStatus?.includes("SUI-USDT")||!Number.isFinite(finalPrice)||finalPrice>=10)throw new Error("A delayed SOL response overwrote the latest SUI market selection: "+JSON.stringify({finalStatus,finalPrice}));
  if(!(await page.locator(".movement-event-row.short").count()))throw new Error("A delayed SOL LONG event overwrote the latest SUI SHORT observation");
  await select.selectOption("NCCOGOLD2USD-USDT");
  try { await page.waitForFunction(()=>document.querySelector("#contract-status")?.textContent.includes("NCCOGOLD2USD-USDT")&&document.querySelector("#last-price")?.textContent!=="—"&&document.querySelector("#chart-empty")?.hidden===true,null,{timeout:8000}); }
  catch(error) { console.error("GOLD return debug",JSON.stringify({selected:await select.inputValue(),status:await page.locator("#contract-status").textContent(),title:await page.locator("#market-title").textContent(),quote:await page.locator("#quote-label").textContent(),errors})); throw error; }
  await selectMarket("SOL-USDT");
  await page.waitForFunction(()=>document.querySelector("#quote-status")?.textContent.includes("LIVE"),null,{timeout:8000});
  failGoldContract=true;
  await select.selectOption("NCCOGOLD2USD-USDT");
  await page.waitForFunction(()=>document.querySelector("#contract-status")?.textContent.includes("Контракт не подтверждён"),null,{timeout:8000});
  const staleValues=await page.evaluate(()=>({price:document.querySelector("#last-price")?.textContent,bid:document.querySelector("#quote-bid")?.textContent,ask:document.querySelector("#quote-ask")?.textContent,quoteStatus:document.querySelector("#quote-status")?.textContent,chartEmpty:document.querySelector("#chart-empty")?.hidden}));
  if(staleValues.price!=="—"||staleValues.bid!=="—"||staleValues.ask!=="—"||staleValues.quoteStatus!=="КОНТРАКТ НЕ ПРОВЕРЕН"||staleValues.chartEmpty)throw new Error("Previous market values remained visible after contract validation failed: "+JSON.stringify(staleValues));
   const failedMarketUi=await page.evaluate(()=>({title:document.querySelector("#market-title")?.textContent,subtitle:document.querySelector("#market-subtitle")?.textContent,quoteLabel:document.querySelector("#quote-label")?.textContent,disclaimer:document.querySelector("#market-disclaimer")?.textContent,biasHidden:document.querySelector(".bias-card")?.hidden,paperHidden:document.querySelector(".paper-ledger-card")?.hidden,serverForecastHidden:document.querySelector("#server-forecast-status")?.closest(".forecast-card")?.hidden,localForecastHidden:document.querySelector("#forecast-status")?.closest(".forecast-card")?.hidden,telegramHidden:document.querySelector(".telegram-alert-controls")?.hidden}));
   if(!failedMarketUi.title?.includes("GOLD")||!failedMarketUi.subtitle?.includes("ЗОЛОТА")||!failedMarketUi.quoteLabel?.includes("ИСПОЛНЯЕМАЯ")||!failedMarketUi.disclaimer?.includes("исследовательский модуль")||![failedMarketUi.biasHidden,failedMarketUi.paperHidden,failedMarketUi.serverForecastHidden,failedMarketUi.localForecastHidden,failedMarketUi.telegramHidden].every(Boolean))throw new Error("Failed GOLD contract left stale market identity or exposed GOLD-only controls: "+JSON.stringify(failedMarketUi));
  if(errors.length)throw new Error("Browser page errors: "+errors.join(" | "));
  console.log("GOLD SCALPER multi-market browser smoke OK: GOLD control, SOL/SUI candidates, ETH control; crypto forecast/Telegram isolation verified.");
} finally {
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
