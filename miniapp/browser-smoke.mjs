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
const now=Date.now();
if(process.env.LIVE_PROXY==="1")await page.route("https://danil0555.github.io/gold-bot/**",async route=>{
  const pathname=new URL(route.request().url()).pathname;
  const relative=pathname.startsWith("/gold-bot/")?(pathname.slice("/gold-bot/".length)||"index.html"):"index.html";
  const file=resolve(root,relative);
  if(file!==root&&!file.startsWith(root+sep)){await route.fulfill({status:403,body:"forbidden"});return;}
  try{const body=await readFile(file);await route.fulfill({status:200,contentType:mime[extname(file)]||"application/octet-stream",headers:{"Cache-Control":"no-store"},body});}
  catch{await route.fulfill({status:404,body:"not found: "+relative});}
});
if(process.env.LIVE_PROXY!=="1")await page.route("https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev/**",async route=>{
  const url=new URL(route.request().url());let payload;
  if(url.pathname==="/api/v1/ticker"){
    payload={source:"BingX browser fixture",observed_at:new Date().toISOString(),items:symbols.map((s,i)=>({symbol:s+"-USDT",last_price:100+i,change_24h_pct:i/10,bid_price:99+i,ask_price:101+i}))};
  }else if(url.pathname==="/api/v1/klines"){
    const interval=url.searchParams.get("interval")||"15m",ms=({"1m":60000,"5m":300000,"15m":900000,"30m":1800000,"1h":3600000,"4h":14400000,"1d":86400000,"1w":604800000})[interval]||900000;
    const count=120,items=Array.from({length:count},(_,i)=>{const open=100+i*.1,close=open+(i%2?.15:-.08);return {time:now-(count-i)*ms,open,high:Math.max(open,close)+.2,low:Math.min(open,close)-.2,close,volume:1000+i};});
    payload={source:"BingX browser fixture",symbol:url.searchParams.get("symbol"),interval,observed_at:new Date().toISOString(),items};
  }else if(url.pathname==="/api/v1/depth"){
    payload={source:"BingX browser fixture",symbol:url.searchParams.get("symbol"),observed_at:new Date().toISOString(),bids:Array.from({length:20},(_,i)=>[100-i*.1,2+i]),asks:Array.from({length:20},(_,i)=>[100.1+i*.1,2+i])};
  }else{await route.fulfill({status:404,body:"not found"});return;}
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
  await page.locator('.bottom-nav [data-tab="learning"]').click();
  await page.waitForFunction(()=>document.querySelector("#learn-status")?.textContent!=="ЗАГРУЗКА",null,{timeout:10000}).catch(()=>{});
  if(pageErrors.length)throw new Error("Browser JavaScript errors: "+pageErrors.join(" | "));
  console.log(JSON.stringify({result:"PASS",engine:process.env.BROWSER_ENGINE||"chromium",proxyMode:process.env.LIVE_PROXY==="1"?"live":"fixtures",ticker,candleBodies:candles,chartStatus,bidRows:bids,pageErrors,consoleErrors,apiRequests,liveKlineDiagnostics},null,2));
}finally{await browser.close();server.close();}
