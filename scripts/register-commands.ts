// =============================================================================
// scripts/register-commands.ts
// Register Discord slash commands
// Run: DISCORD_APPLICATION_ID=xxx DISCORD_BOT_TOKEN=yyy tsx scripts/register-commands.ts
// =============================================================================

const APP_ID = process.env.DISCORD_APPLICATION_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

if (!APP_ID || !BOT_TOKEN) {
  console.error("環境変数 DISCORD_APPLICATION_ID と DISCORD_BOT_TOKEN を設定してください");
  process.exit(1);
}

const commands = [
  {
    name: "chat",
    description: "AI エージェントと会話する",
    options: [
      {
        type: 3, // STRING
        name: "message",
        description: "送りたいメッセージ",
        required: true,
      },
    ],
  },
  {
    name: "reset",
    description: "AI との会話履歴をリセットする",
  },
];

(async () => {
  const response = await fetch(`https://discord.com/api/v10/applications/${APP_ID}/commands`, {
    method: "PUT", // Replace all commands
    headers: {
      Authorization: `Bot ${BOT_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });

  if (response.ok) {
    const result = await response.json();
    console.log("✅ Registered commands:");
    console.log(JSON.stringify(result, null, 2));
  } else {
    const error = await response.text();
    console.error("❌ Register failed:", error);
    process.exit(1);
  }
})();

export {};
