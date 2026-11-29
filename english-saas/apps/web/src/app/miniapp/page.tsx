import { MiniAppClient } from "./miniapp-client";

export default function MiniAppPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold">Mini App</h1>
      <p className="mt-2 text-sm text-slate-600">Мобильный сценарий Telegram: Today, Lesson, AI Chat, Speaking, Progress, Profile.</p>
      <MiniAppClient />
      <p className="mt-6 text-xs text-slate-500">Auth: Telegram initData проверяется на backend, клиентские данные не считаются доверенными.</p>
    </main>
  );
}
