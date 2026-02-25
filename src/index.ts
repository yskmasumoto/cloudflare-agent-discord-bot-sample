// =============================================================================
// src/index.ts - Cloudflare Worker entry
// =============================================================================

// ---- Types -----------------------------------------------------------------

export interface Env {
  AI: Ai;
  DISCORD_PUBLIC_KEY: string;
  DISCORD_BOT_TOKEN: string;
  DISCORD_APPLICATION_ID: string;
}

// Discord interaction types
const InteractionType = { PING: 1, APPLICATION_COMMAND: 2 } as const;
const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
} as const;

const SYSTEM_PROMPT =
  "あなたは親切で知識豊富なDiscordボットです。日本語で簡潔かつ丁寧に答えてください。Markdownは使わず、プレーンテキストで回答してください。";

// ---- Entry -----------------------------------------------------------------

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/interactions") {
      return handleDiscordInteraction(request, env, ctx);
    }

    return new Response(JSON.stringify({ status: "Discord AI Agent is running" }), {
      headers: { "Content-Type": "application/json" },
    });
  },
};

// ---- Signature verification ------------------------------------------------

async function verifyDiscordSignature(
  request: Request,
  body: string,
  publicKey: string
): Promise<boolean> {
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");
  if (!signature || !timestamp) return false;

  const encoder = new TextEncoder();
  const keyBytes = hexToUint8Array(publicKey);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "NODE-ED25519", namedCurve: "NODE-ED25519" },
    false,
    ["verify"]
  );

  return crypto.subtle.verify(
    "NODE-ED25519",
    cryptoKey,
    hexToUint8Array(signature),
    encoder.encode(timestamp + body)
  );
}

function hexToUint8Array(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

// ---- Interaction handler ---------------------------------------------------

async function handleDiscordInteraction(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const body = await request.text();

  // Signature verification
  const isValid = await verifyDiscordSignature(request, body, env.DISCORD_PUBLIC_KEY);
  if (!isValid) {
    return new Response("Bad request signature", { status: 401 });
  }

  const interaction = JSON.parse(body);

  // PING: health check
  if (interaction.type === InteractionType.PING) {
    return Response.json({ type: InteractionResponseType.PONG });
  }

  // Slash commands
  if (interaction.type === InteractionType.APPLICATION_COMMAND) {
    const commandName: string = interaction.data.name;
    const userId: string = interaction.member?.user?.id ?? interaction.user?.id ?? "anonymous";

    // /chat
    if (commandName === "chat") {
      const userMessage: string = interaction.data.options?.[0]?.value ?? "";

      // Defer, then process in background
      ctx.waitUntil(callAgentAndReply(env, interaction.token, userId, userMessage));
      return Response.json({
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      });
    }

    // /reset
    if (commandName === "reset") {
      ctx.waitUntil(resetAgentAndReply(env, interaction.token, userId));
      return Response.json({
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      });
    }
  }

  return new Response("Unknown interaction", { status: 400 });
}

// ---- Agent call ------------------------------------------------------------

async function callAgentAndReply(
  env: Env,
  token: string,
  userId: string,
  message: string
): Promise<void> {
  const reply = await runStatelessChat(env, userId, message);

  await sendFollowupMessage(env.DISCORD_APPLICATION_ID, token, reply);
}

async function resetAgentAndReply(env: Env, token: string, userId: string): Promise<void> {
  await sendFollowupMessage(
    env.DISCORD_APPLICATION_ID,
    token,
    "✅ 会話履歴は現在保存していません。"
  );
}

async function runStatelessChat(env: Env, userId: string, message: string): Promise<string> {
  void userId;

  // @ts-expect-error - Workers AI typing limitation
  const response = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
    messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: message }],
  });

  return typeof response === "object" && response !== null && "response" in response
    ? String((response as { response: unknown }).response)
    : "申し訳ありません、エラーが発生しました。";
}

// ---- Discord API -----------------------------------------------------------

async function sendFollowupMessage(
  applicationId: string,
  token: string,
  content: string
): Promise<void> {
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${token}`;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}
