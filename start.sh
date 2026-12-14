#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
if [ -z "$NODE_BIN" ] && [ -x "$PWD/.runtime/node" ]; then
  NODE_BIN="$PWD/.runtime/node"
fi
if [ -z "$NODE_BIN" ]; then
  echo "需要 Node.js 20+；未找到 node，也未找到 .runtime/node。"
  exit 1
fi

if [ ! -d dist ]; then
  "$NODE_BIN" node_modules/vite/bin/vite.js build
fi

echo "拾遗 · 高三全科错题本  ->  http://127.0.0.1:4173"
exec "$NODE_BIN" node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort
