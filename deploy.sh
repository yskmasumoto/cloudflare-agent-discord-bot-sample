#!/bin/bash
set -e

echo "🔨 ビルド中..."
bun run build

echo "🚀 Cloudflare Workers にデプロイ中..."
wrangler deploy

echo "✅ デプロイが完了しました！"
