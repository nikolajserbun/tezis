import "dotenv/config";
import { Bot } from "grammy";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error("TELEGRAM_BOT_TOKEN is required");
const webUrl = process.env.WEB_URL;
if (!webUrl) throw new Error("WEB_URL is required, e.g. https://your-app.vercel.app");

const url = `${webUrl.replace(/\/$/, "")}/api/telegram/webhook`;
const bot = new Bot(token);
const ok = await bot.api.setWebhook(url, {
  secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
  drop_pending_updates: true,
});
console.log(`setWebhook(${url}) -> ${ok}`);
