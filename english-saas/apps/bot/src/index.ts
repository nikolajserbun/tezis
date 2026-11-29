import "dotenv/config";
import http from "node:http";
import { webhookCallback } from "grammy";
import { createBot } from "./bot";

const mode = process.env.BOT_MODE ?? "polling";

if (mode === "webhook") {
  const bot = createBot();
  const port = Number(process.env.BOT_PORT ?? 3001);
  const path = process.env.BOT_WEBHOOK_PATH ?? "/telegram/webhook";
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const handler = webhookCallback(bot, "http", { secretToken: secret });
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.url === path) return handler(req, res);
    res.writeHead(404).end();
  });
  server.listen(port, () => console.log(`Bot webhook listening on :${port}${path}`));
} else {
  const bot = createBot();
  bot.start();
  console.log("Bot started in polling mode");
}
