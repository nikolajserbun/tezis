import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const sp = await searchParams;
  const adminUrl = process.env.ADMIN_URL?.replace(/\/$/, "");

  if (sp.token && adminUrl) {
    redirect(`${adminUrl}/login?token=${encodeURIComponent(sp.token)}` as any);
  }

  const bot = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "") ?? "";
  redirect(bot ? (`https://t.me/${bot}?start=menu` as any) : ("/miniapp" as any));
}
