(function(global){
"use strict";
const WS_URL="wss://open-api-swap.bingx.com/swap-market";
class BingXTradeStream{
 constructor(options){
  this.onStatus=typeof options.onStatus==="function"?options.onStatus:function(){};
  this.onTrades=typeof options.onTrades==="function"?options.onTrades:function(){};
  this.socket=null;this.symbol=null;this.active=false;this.epoch=0;this.acked=false;this.attempt=0;
  this.reconnectTimer=null;this.ackTimer=null;this.watchdogTimer=null;this.lastFrameAt=0;this.lastTradeAt=0;
  this.items=[];this.seen=new Set();this.seenQueue=[];
 }
 emit(state,extra){try{this.onStatus(state,Object.assign({symbol:this.symbol},extra||{}));}catch(error){}}
 isCurrent(epoch,socket){return this.active&&epoch===this.epoch&&socket===this.socket;}
 clearConnectionTimers(){if(this.ackTimer!==null){clearTimeout(this.ackTimer);this.ackTimer=null;}if(this.watchdogTimer!==null){clearInterval(this.watchdogTimer);this.watchdogTimer=null;}}
 clearReconnectTimer(){if(this.reconnectTimer!==null){clearTimeout(this.reconnectTimer);this.reconnectTimer=null;}}
 resetWindow(){this.acked=false;this.lastFrameAt=0;this.lastTradeAt=0;this.items=[];this.seen.clear();this.seenQueue=[];}
 start(symbol){
  this.stop();
  if(typeof symbol!=="string"||!/^[A-Z0-9]{2,20}-USDT$/.test(symbol)){this.emit("UNSUPPORTED",{reason:"invalid_symbol"});return false;}
  if(typeof global.WebSocket!=="function"||typeof global.DecompressionStream!=="function"||typeof global.Blob!=="function"||typeof global.Response!=="function"){this.symbol=symbol;this.emit("UNSUPPORTED",{reason:"gzip_decompression_unavailable"});return false;}
  this.symbol=symbol;this.active=true;this.epoch++;this.attempt=0;this.resetWindow();this.connect(this.epoch);return true;
 }
 stop(){
  const symbol=this.symbol;this.active=false;this.epoch++;this.clearReconnectTimer();this.clearConnectionTimers();
  const socket=this.socket;this.socket=null;if(socket&&socket.readyState<2){try{socket.close(1000,"flow inactive");}catch(error){}}
  this.resetWindow();if(symbol)this.emit("STOPPED",{symbol});this.symbol=null;
 }
 connect(epoch){
  if(!this.active||epoch!==this.epoch||!this.symbol)return;
  this.resetWindow();this.emit("CONNECTING");
  let socket;try{socket=new global.WebSocket(WS_URL);}catch(error){this.emit("ERROR",{reason:"websocket_constructor_failed"});this.scheduleReconnect(epoch);return;}
  this.socket=socket;socket.binaryType="arraybuffer";let messageChain=Promise.resolve();
  socket.onopen=()=>{
   if(!this.isCurrent(epoch,socket)){try{socket.close(1000,"stale epoch");}catch(error){}return;}
   const id=global.crypto&&typeof global.crypto.randomUUID==="function"?global.crypto.randomUUID():"trade-"+Date.now()+"-"+Math.random().toString(16).slice(2);
   try{socket.send(JSON.stringify({id:id,reqType:"sub",dataType:this.symbol+"@trade"}));}catch(error){this.fail(epoch,socket,error);return;}
   this.emit("SUBSCRIBING");
   this.ackTimer=setTimeout(()=>{if(this.isCurrent(epoch,socket)&&!this.acked){this.emit("ERROR",{reason:"subscription_ack_timeout"});try{socket.close(4000,"subscription ack timeout");}catch(error){}}},10000);
   this.watchdogTimer=setInterval(()=>{if(this.isCurrent(epoch,socket)&&this.lastFrameAt&&Date.now()-this.lastFrameAt>30000){this.emit("ERROR",{reason:"stream_heartbeat_timeout"});try{socket.close(4001,"heartbeat timeout");}catch(error){}}},10000);
  };
  socket.onmessage=event=>{messageChain=messageChain.then(()=>this.handleFrame(event.data,epoch,socket)).catch(error=>this.fail(epoch,socket,error));};
  socket.onerror=()=>{if(this.isCurrent(epoch,socket)){this.emit("ERROR",{reason:"websocket_error"});try{socket.close();}catch(error){}}};
  socket.onclose=()=>{if(!this.isCurrent(epoch,socket))return;this.clearConnectionTimers();this.socket=null;this.acked=false;this.emit("RECONNECTING");this.scheduleReconnect(epoch);};
 }
 async handleFrame(frame,epoch,socket){
  if(!this.isCurrent(epoch,socket))return;
  let text;
  if(typeof frame==="string"){if(frame==="Ping"){socket.send("Pong");this.lastFrameAt=Date.now();return;}if(frame==="Pong")return;throw new Error("unexpected_uncompressed_websocket_frame");}
  if(!(frame instanceof ArrayBuffer))throw new Error("unexpected_websocket_frame_type");
  const compressed=new global.Blob([frame]);
  const stream=compressed.stream().pipeThrough(new global.DecompressionStream("gzip"));
  text=await new global.Response(stream).text();
  if(!this.isCurrent(epoch,socket))return;
  this.lastFrameAt=Date.now();
  if(text==="Ping"){socket.send("Pong");return;}if(text==="Pong")return;
  const message=JSON.parse(text);
  if(message&&message.code!==undefined&&Number(message.code)!==0)throw new Error("bingx_ws_error_"+String(message.code));
  const channel=this.symbol+"@trade";if(!message||message.dataType!==channel)return;
  if(Number(message.code)===0){this.acked=true;this.attempt=0;if(this.ackTimer!==null){clearTimeout(this.ackTimer);this.ackTimer=null;}this.emit("SUBSCRIBED");}
  if(!Array.isArray(message.data)||!this.acked)return;
  this.consumeTrades(message.data,epoch);
 }
 consumeTrades(rows,epoch){
  if(!this.active||epoch!==this.epoch||!Array.isArray(rows))return;
  const now=Date.now();let accepted=0;
  for(const row of rows){
   if(!row||typeof row!=="object")continue;
   const id=typeof row.t==="string"?row.t:"",symbol=String(row.s||"").toUpperCase(),time=Number(row.T),price=Number(row.p),qty=Number(row.q),maker=row.m;
   if(!id||symbol!==this.symbol||!Number.isFinite(time)||time<=0||Math.floor(time)!==time||!Number.isFinite(price)||price<=0||!Number.isFinite(qty)||qty<=0||typeof maker!=="boolean")continue;
   const age=now-time;if(age< -5000||age>60000)continue;
   const key=symbol+":"+id;if(this.seen.has(key))continue;
   const quoteQty=price*qty;if(!Number.isFinite(quoteQty)||quoteQty<=0)continue;
   this.seen.add(key);this.seenQueue.push(key);if(this.seenQueue.length>5000){const expired=this.seenQueue.shift();this.seen.delete(expired);}
   this.items.push({id:id,price:price,qty:qty,quote_qty:quoteQty,time:time,aggressor_side:maker?"SELL":"BUY"});
   if(this.items.length>1000)this.items.shift();accepted++;
  }
  if(!accepted||!this.items.length)return;
  const items=this.items.slice().sort((a,b)=>a.time-b.time),latest=items[items.length-1].time;this.lastTradeAt=latest;
  this.emit("LIVE",{tradeCount:items.length,latestTradeAt:latest});
  const count=items.length,form=(count%10===1&&count%100!==11)?"уникальная сделка":(count%10>=2&&count%10<=4&&(count%100<12||count%100>14))?"уникальные сделки":"уникальных сделок";
  try{this.onTrades({source:"BingX WebSocket",symbol:this.symbol,observed_at:new Date().toISOString(),latest_trade_at:latest,quote_qty_is_estimate:true,window_label:count+" "+form+" · с момента подключения",items:items});}catch(error){}
 }
 fail(epoch,socket,error){if(!this.isCurrent(epoch,socket))return;this.emit("ERROR",{reason:String(error&&error.message||error)});try{socket.close(4002,"invalid stream frame");}catch(closeError){}}
 scheduleReconnect(epoch){
  if(!this.active||epoch!==this.epoch||this.reconnectTimer!==null)return;
  const exponent=Math.min(this.attempt,5),base=Math.min(30000,1000*Math.pow(2,exponent)),delay=Math.round(base*(0.8+Math.random()*0.4));this.attempt++;
  this.reconnectTimer=setTimeout(()=>{this.reconnectTimer=null;if(this.active&&epoch===this.epoch){this.resetWindow();this.connect(epoch);}},delay);
 }
}
global.BingXTradeStream=BingXTradeStream;
})(window);
