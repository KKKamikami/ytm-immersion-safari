#!/bin/zsh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
SCRIPT_NAME="ytm-immersion-mod.user.js"
if [[ "${1:-}" == "--author" ]]; then
  SCRIPT_NAME="ytm-immersion-safari.user.js"
fi
USERSCRIPT_PATH="$PROJECT_DIR/dist/$SCRIPT_NAME"

if [[ ! -f "$USERSCRIPT_PATH" ]]; then
  echo "找不到 $USERSCRIPT_PATH，正在重新打包..."
  /opt/homebrew/bin/node "$PROJECT_DIR/scripts/build-userscript.mjs"
fi

pbcopy < "$USERSCRIPT_PATH"
echo "✅ 已將腳本內容複製到剪貼簿（備用）。"
echo "🚀 正在啟動本機暫時伺服器並使用 Safari 開啟安裝頁面..."

/opt/homebrew/bin/node -e '
const http = require("http");
const fs = require("fs");
const { execFile } = require("child_process");

const filePath = process.argv[1];
const content = fs.readFileSync(filePath, "utf8");

const server = http.createServer((req, res) => {
  if (req.url && req.url.endsWith(".user.js")) {
    res.writeHead(200, {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(content);
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end("<a href=\"/ytm-immersion-safari.user.js\">Install ytm-immersion-safari.user.js</a>");
});

server.listen(0, "127.0.0.1", () => {
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/ytm-immersion-safari.user.js`;
  console.log(`🌐 安裝網址：${url}`);
  console.log("⏳ 伺服器將於 180 秒後自動關閉，或按 Ctrl+C 結束。");
  execFile("open", ["-a", "Safari", url]);
});

setTimeout(() => {
  server.close();
  process.exit(0);
}, 180000);
' "$USERSCRIPT_PATH"
