import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TelegramLinkCard } from "./telegram-link-card";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const tg = await prisma.telegramAccount.findUnique({ where: { userId: user.id } });
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-bold">Профиль</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-slate-200 space-y-3">
        <div><span className="text-slate-500 text-sm">Email:</span> <b>{user.email ?? "—"}</b></div>
        <div><span className="text-slate-500 text-sm">Роль:</span> <b>{user.role}</b></div>
        <div><span className="text-slate-500 text-sm">Telegram:</span> <b>{tg ? `@${tg.username ?? tg.telegramId.toString()}` : "не привязан"}</b></div>
      </div>
      <TelegramLinkCard linked={!!tg} />
    </main>
  );
}
