import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { TelegramLinkCard } from "./telegram-link-card";
import { Mascot } from "@/components/Mascot";
import { PlayHeader } from "@/components/PlayHeader";
import { PlayFooter } from "@/components/PlayFooter";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const tg = await prisma.telegramAccount.findUnique({ where: { userId: user.id } });
  return (
    <main className="play" id="top">
      <PlayHeader
        links={[{ href: "/app", label: "Путь" }, { href: "/app/billing", label: "Тарифы" }]}
        actions={<a href="/app" className="play-nav-cta">К кабинету</a>}
      />

      <section className="play-section wrap">
        <div className="app-play-hello">
          <div><span>Профиль</span><h1>{user.name ?? "Ученик"}</h1></div>
          <Mascot className="app-play-hello-mascot" />
        </div>
        <div className="play-list">
          <div className="play-list-item"><span>Email</span><small>{user.email ?? "—"}</small></div>
          <div className="play-list-item"><span>Роль</span><small>{user.role}</small></div>
          <div className="play-list-item"><span>Telegram</span><small>{tg ? `@${tg.username ?? tg.telegramId.toString()}` : "не привязан"}</small></div>
        </div>
      </section>

      <section className="play-section wrap">
        <TelegramLinkCard linked={!!tg} />
      </section>

      <PlayFooter />
    </main>
  );
}
