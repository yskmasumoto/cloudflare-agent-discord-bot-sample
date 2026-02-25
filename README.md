# Discord AI Agent on Cloudflare Workers Sample

Cloudflare Workers 上で動く、ステートレスな Discord AI Bot をデプロイするプロジェクト

## ディレクトリ構成

```
.
├── LICENSE
├── README.md
├── biome.json
├── bun.lock
├── deploy.sh
├── package.json
├── scripts
│   ├── register-commands.ts
│   └── tsconfig.json
├── src
│   └── index.ts
├── tsconfig.json
└── wrangler.toml
```

## セットアップ

### 必要な情報

- Discord: Application ID / Public Key / Bot Token
- Cloudflare: Account ID / API Token

### 1. 環境変数の設定

`wrangler.toml` にリモート設定を追加：

```toml
[env.production]
vars = {}

[env.production.secrets]
# 以下を環境変数で設定
# DISCORD_PUBLIC_KEY = "..."
# DISCORD_BOT_TOKEN = "..."
# DISCORD_APPLICATION_ID = "..."
```

または、`wrangler secret put` で設定：

```bash
wrangler secret put DISCORD_PUBLIC_KEY
wrangler secret put DISCORD_BOT_TOKEN
wrangler secret put DISCORD_APPLICATION_ID
```

### 2. ビルドとデプロイ

```bash
bun install
./deploy.sh
```

または：

```bash
bun run build
wrangler deploy
```

### 3. Interactions Endpoint を設定

デプロイ後、Discord Developer Portal で以下を設定：

1. General Information
2. **Interactions Endpoint URL** に `https://discord-ai-agent.<account>.workers.dev/interactions` を入力

### 4. スラッシュコマンドを登録

```bash
DISCORD_APPLICATION_ID=xxx \
DISCORD_BOT_TOKEN=yyy \
bun run register-commands
```

## コマンド

| コマンド | 説明 |
|----------|------|
| `/chat <message>` | 単発の質問に回答する |
| `/reset` | 何もしない（将来の履歴対応のために温存） |

## 実装メモ

- 署名検証: Ed25519
- Interactions 受付: `POST /interactions`
- モデル: `@cf/meta/llama-3.1-8b-instruct`
- 会話履歴: なし（将来は KV で期限付き履歴を追加したい）
