#!/usr/bin/env bash
set -euo pipefail

# Render-only preview artifact. It deliberately ships no API origins, account
# endpoints, Telegram notification destination, Worker code, tests, or secrets.
rm -rf dist
mkdir -p dist/gold

cp index.html styles.css app.js trade-ws.js session_open_event_study.json dist/
cp gold/index.html gold/gold.css gold/gold.js gold/engine.js gold/forecast-stream.js gold/movement-detector.mjs dist/gold/

python3 - <<'PY'
from pathlib import Path
import re

banner = """
<div id="isolated-preview-banner" role="status" style="position:relative;z-index:20;padding:10px 14px;background:#172536;color:#e8f1fb;border-bottom:1px solid #38516d;font:600 12px/1.45 system-ui,sans-serif">
  <div style="letter-spacing:.08em">ПРЕДПРОСМОТР · ИЗОЛИРОВАННАЯ СБОРКА</div>
  <div style="font-weight:400">Публичные API, персональные сигналы и отправка Telegram-уведомлений отключены. Ордеров нет.</div>
  <div id="preview-telegram-state" aria-live="polite" style="margin-top:5px;color:#b8d5f5">Проверяем контекст Telegram…</div>
</div>
"""
probe = """
<script>
(function(){
  function inspectTelegramContext(){
    var status=document.getElementById("preview-telegram-state");
    if(!status)return;
    var app=window.Telegram&&window.Telegram.WebApp;
    var initData=app&&typeof app.initData==="string"?app.initData:"";
    status.textContent=initData.length
      ? "TELEGRAM MINI APP: initData присутствует · значение не читается и не отправляется"
      : "TELEGRAM MINI APP: контекст не обнаружен · откройте эту страницу через кнопку Web App бота";
  }
  inspectTelegramContext();
  [250,800,1800,3500,6000].forEach(function(delay){setTimeout(inspectTelegramContext,delay);});
})();
</script>
"""

def rewrite(path, replacements):
    p = Path(path)
    value = p.read_text(encoding="utf-8")
    for old, new in replacements:
        if old not in value:
            raise SystemExit(f"Expected preview patch anchor missing in {path}: {old[:90]}")
        value = value.replace(old, new, 1)
    if "<body>" not in value or "</body>" not in value:
        raise SystemExit(f"Expected body tags missing in {path}")
    value = value.replace("<body>", "<body>" + banner, 1)
    value = value.replace("</body>", probe + "</body>", 1)
    p.write_text(value, encoding="utf-8")

rewrite("dist/index.html", [
    ('<meta name="gold-bot-market-api" content="https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev">',
     '<meta name="gold-bot-market-api" content="">'),
    ('<head>', '<head><meta name="gold-bot-preview" content="isolated-no-api">'),
])
rewrite("dist/gold/index.html", [
    ('<meta name="gold-api" content="https://gold-bot-miniapp-market-proxy.bespalovdanil21.workers.dev">',
     '<meta name="gold-api" content="">'),
    ('<meta name="gold-paper-api" content="https://gold-scalper-shadow-collector.bespalovdanil21.workers.dev">',
     '<meta name="gold-paper-api" content="">'),
    ('<head>', '<head><meta name="gold-bot-preview" content="isolated-no-api">'),
])

app = Path("dist/app.js")
value = app.read_text(encoding="utf-8")
old = "function apiUrl(path,params={}){const url=new URL(API_BASE+path);"
new = "function apiUrl(path,params={}){if(!API_BASE)throw new Error('preview_api_disabled');const url=new URL(API_BASE+path);"
if old not in value:
    raise SystemExit("Expected root API guard anchor missing")
app.write_text(value.replace(old, new, 1), encoding="utf-8")

gold = Path("dist/gold/gold.js")
value = gold.read_text(encoding="utf-8")
old = "async function get(path){const controller=new AbortController()"
new = "async function get(path){if(!API)throw new Error('preview_api_disabled');const controller=new AbortController()"
if old not in value:
    raise SystemExit("Expected GOLD API guard anchor missing")
gold.write_text(value.replace(old, new, 1), encoding="utf-8")
PY

test -s dist/index.html
test -s dist/styles.css
test -s dist/app.js
test -s dist/trade-ws.js
test -s dist/gold/index.html
test -s dist/gold/gold.js
test ! -e dist/worker
test ! -e dist/gold-collector
! find dist -name '*.test.mjs' | grep -q .
