#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

const SYMBOL = "NCCOGOLD2USD-USDT";
const ENDPOINT = "wss://open-api-swap.bingx.com/swap-market";

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!["--duration-ms", "--output"].includes(key)) throw new TypeError("unknown argument: " + key);
    if (Object.hasOwn(out, key)) throw new TypeError("duplicate argument: " + key);
    out[key] = argv[++i];
    if (!out[key] || out[key].startsWith("--")) throw new TypeError("missing value for " + key);
  }
  const durationMs = Number(out["--duration-ms"] ?? "15000");
  if (!Number.isInteger(durationMs) || durationMs < 5000 || durationMs > 30000) {
    throw new TypeError("--duration-ms must be an integer from 5000 to 30000");
  }
  const output = out["--output"] ?? "gold-trade-websocket-probe.json";
  if (output.includes("/") || output.includes("\\") || output === "." || output === "..") {
    throw new TypeError("--output must be a plain file name");
  }
  return { durationMs, output };
}

async export async function decodeFrame(data) {
  let raw;
  if (typeof data === "string") raw = Buffer.from(data, "utf8");
  else if (data instanceof ArrayBuffer) raw = Buffer.from(data);\n  else if (typeof Blob === "function" && data instanceof Blob) raw = Buffer.from(await data.arrayBuffer());
  else if (ArrayBuffer.isView(data)) raw = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  else if (data && typeof data.arrayBuffer === "function") raw = Buffer.from(await data.arrayBuffer());
  else throw new TypeError("unsupported WebSocket frame type: " + Object.prototype.toString.call(data));
  if (raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b) raw = gunzipSync(raw);
  return raw.toString("utf8").trim();
}

export function summarize(trades) {
  const ids = trades.map(x => BigInt(x.id));
  const times = trades.map(x => x.time);
  const direction = values => values.every((v, i) => i === 0 || v >= values[i - 1])
    ? "nondecreasing"
    : values.every((v, i) => i === 0 || v <= values[i - 1]) ? "nonincreasing" : "mixed";
  const sorted = [...trades].sort((a, b) => {
    const ai = BigInt(a.id), bi = BigInt(b.id);
    return ai < bi ? -1 : ai > bi ? 1 : 0;
  });
  const sortedTimes = sorted.map(x => x.time);
  return {
    count: trades.length,
    uniqueIds: new Set(trades.map(x => x.id)).size,
    firstId: trades[0]?.id ?? null,
    lastId: trades.at(-1)?.id ?? null,
    minId: ids.length ? ids.reduce((a,b)=>a<b?a:b).toString() : null,
    maxId: ids.length ? ids.reduce((a,b)=>a>b?a:b).toString() : null,
    idOrder: direction(ids),
    timeOrder: direction(times),
    timeOrderAfterIdSort: direction(sortedTimes),
    minTime: times.length ? Math.min(...times) : null,
    maxTime: times.length ? Math.max(...times) : null
  };
}

async function run({ durationMs, output }) {
  if (typeof WebSocket !== "function") throw new Error("Node runtime does not expose WebSocket");
  const requestId = "gold-trade-probe-" + crypto.randomUUID();
  const startedAt = Date.now();
  const trades = [];
  const seen = new Set();
  let frames = 0;
  let acknowledgements = 0;
  let duplicates = 0;
  let ackAt = null;

  const result = await new Promise((resolve, reject) => {
    const ws = new WebSocket(ENDPOINT);
    let settled = false;
    let ackTimer;
    let sampleTimer;

    const finish = (error = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(ackTimer);
      clearTimeout(sampleTimer);
      try { ws.close(); } catch {}
      if (error) reject(error);
      else resolve();
    };

    ackTimer = setTimeout(() => finish(new Error("subscription acknowledgement timeout")), 10000);
    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({
        id: requestId,
        reqType: "sub",
        dataType: SYMBOL + "@trade"
      }));
    });
    ws.addEventListener("message", async event => {
      try {
        const decoded = await decodeFrame(event.data);
        if (!decoded) return;
        if (decoded.toLowerCase() === "ping") {
          ws.send("Pong");
          return;
        }
        let payload;
        try { payload = JSON.parse(decoded); } catch { return; }
        if (payload?.id === requestId) {
          const code = Number(payload.code);
          if (code !== 0) throw new Error("subscription rejected: " + String(payload.msg ?? code));
          acknowledgements++;
          if (ackAt === null) {
            ackAt = Date.now();
            clearTimeout(ackTimer);
            sampleTimer = setTimeout(() => finish(), durationMs);
          }
          return;
        }
        if (payload?.code != null && Number(payload.code) !== 0 && payload?.dataType === SYMBOL + "@trade") {
          throw new Error("trade channel error: " + String(payload.msg ?? payload.code));
        }
        if (payload?.dataType !== SYMBOL + "@trade" || !Array.isArray(payload.data)) return;
        frames++;
        for (const trade of payload.data) {
          if (!trade || String(trade.s ?? SYMBOL) !== SYMBOL) continue;
          const id = trade.t == null ? "" : String(trade.t);
          const time = Number(trade.T);
          const price = String(trade.p ?? "");
          const qty = String(trade.q ?? "");
          if (!/^\d+$/.test(id) || !/[1-9]/.test(id) ||
              !Number.isSafeInteger(time) || time < 1_000_000_000_000 ||
              !/^\d+(?:\.\d+)?$/.test(price) || !/[1-9]/.test(price) ||
              !/^\d+(?:\.\d+)?$/.test(qty) || !/[1-9]/.test(qty) ||
              typeof trade.m !== "boolean") continue;
          if (seen.has(id)) { duplicates++; continue; }
          seen.add(id);
          trades.push({ id, time, price, qty, isBuyerMaker: trade.m });
        }
      } catch (error) {
        finish(error);
      }
    });
    ws.addEventListener("error", () => finish(new Error("WebSocket transport error")));
    ws.addEventListener("close", event => {
      if (!settled) finish(new Error("WebSocket closed before sample completed: " + event.code));
    });
  });

  if (acknowledgements < 1) throw new Error("subscription was not acknowledged");
  const summary = summarize(trades);
  const outputData = {
    schema: "gold-scalper-trade-websocket-probe-v1",
    capturedAt: new Date(startedAt).toISOString(),
    completedAt: new Date().toISOString(),
    symbol: SYMBOL,
    endpoint: ENDPOINT,
    channel: SYMBOL + "@trade",
    authenticated: false,
    durationMs,
    acknowledged: acknowledgements > 0,
    dataFrames: frames,
    duplicateFrames: duplicates,
    observed: summary,
    sample: trades.slice(0, 5),
    interpretation: trades.length
      ? "PUBLIC_WS_CHANNEL_ACKNOWLEDGED_AND_TRADE_FRAMES_RECEIVED; SHORT_SAMPLE_ONLY; NOT_CONTINUOUS_CAPTURE_PROOF"
      : "PUBLIC_WS_CHANNEL_ACKNOWLEDGED_BUT_NO_TRADE_FRAMES_DURING_SAMPLE; NOT_CONTINUOUS_CAPTURE_PROOF"
  };
  await writeFile(output, JSON.stringify(outputData, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ acknowledged: outputData.acknowledged, dataFrames: frames, observed: summary, interpretation: outputData.interpretation }));
}

async function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 2; return; }
  await run(args);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
