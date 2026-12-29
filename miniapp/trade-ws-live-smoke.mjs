// Credential-free protocol smoke from a CI runner only; this does not verify
// browser-origin restrictions or a live Telegram iOS WebView session.
import { gunzipSync } from "node:zlib";

const endpoint = "wss://open-api-swap.bingx.com/swap-market";
const symbol = "BTC-USDT";
const channel = `${symbol}@trade`;
const timeoutMs = 20_000;

function decodeFrame(data) {
  if (typeof data === "string") return data;
  let bytes;
  if (data instanceof ArrayBuffer) {
    bytes = Buffer.from(data);
  } else if (ArrayBuffer.isView(data)) {
    bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  } else if (data && typeof data.arrayBuffer === "function") {
    return data.arrayBuffer().then(buffer => gunzipSync(Buffer.from(buffer)).toString("utf8"));
  } else if (Buffer.isBuffer(data)) {
    bytes = data;
  } else {
    throw new Error("Unsupported WebSocket frame type");
  }
  return gunzipSync(bytes).toString("utf8");
}

function main() {
  if (typeof WebSocket !== "function") {
    throw new Error("This Node runtime does not provide the built-in WebSocket API");
  }

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(endpoint);
    socket.binaryType = "arraybuffer";
    let settled = false;
    let subscribed = false;
    let tradeCount = 0;
    let pongCount = 0;
    let latestTrade = null;
    let pingGraceTimer = null;
    let messageChain = Promise.resolve();

    const timer = setTimeout(() => finish(new Error(`Timed out after ${timeoutMs}ms waiting for a public ${channel} trade`)), timeoutMs);

    function finish(error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (pingGraceTimer !== null) clearTimeout(pingGraceTimer);
      try {
        if (socket.readyState < WebSocket.CLOSING) socket.close(1000, "public market smoke complete");
      } catch {}
      if (error) reject(error);
      else resolve({
        endpoint,
        channel,
        subscribed,
        tradeCount,
        pongCount,
        latestTrade
      });
    }

    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({
        id: "miniapp-public-ws-smoke",
        reqType: "sub",
        dataType: channel
      }));
    });

    socket.addEventListener("message", event => {
      messageChain = messageChain
        .then(async () => {
          const text = await decodeFrame(event.data);
          if (text === "Ping") {
            pongCount += 1;
            socket.send("Pong");
            if (subscribed && tradeCount > 0 && pongCount > 0) finish(null);
          else if (subscribed && tradeCount > 0 && pingGraceTimer === null) pingGraceTimer = setTimeout(() => finish(null), 6_000);
            return;
          }
          if (text === "Pong") return;

          const message = JSON.parse(text);
          if (message.dataType && message.dataType !== channel) return;
          if (message.code !== undefined && Number(message.code) !== 0) {
            throw new Error(`BingX WebSocket returned code ${message.code}: ${message.msg || "no message"}`);
          }
          if (Number(message.code) === 0 && message.dataType === channel) subscribed = true;

          if (message.dataType === channel && Array.isArray(message.data)) {
            for (const row of message.data) {
              const price = Number(row?.p);
              const quantity = Number(row?.q);
              const timestamp = Number(row?.T);
              if (
                !subscribed ||
                row?.s !== symbol ||
                typeof row?.t !== "string" ||
                row.t.length === 0 ||
                !Number.isFinite(timestamp) ||
                timestamp <= 0 ||
                !Number.isFinite(price) ||
                price <= 0 ||
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                typeof row?.m !== "boolean"
              ) continue;
              tradeCount += 1;
              latestTrade = { id: row.t, timestamp, price, quantity, buyerIsMaker: row.m };
            }
          }
          if (subscribed && tradeCount > 0) finish(null);
        })
        .catch(error => finish(error));
    });

    socket.addEventListener("error", () => finish(new Error("Public BingX WebSocket transport error")));
    socket.addEventListener("close", event => {
      if (!settled) finish(new Error(`BingX WebSocket closed before a trade (code ${event.code}, reason ${event.reason || "none"})`));
    });
  });
}

main()
  .then(result => {
    console.log("PUBLIC_BINGX_WS_SMOKE_SUCCESS " + JSON.stringify(result));
  })
  .catch(error => {
    console.error("PUBLIC_BINGX_WS_SMOKE_FAILURE " + (error?.stack || error));
    process.exitCode = 1;
  });
