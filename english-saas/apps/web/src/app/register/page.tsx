import { registerAction } from "@/lib/actions";

export default function RegisterPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-bold">Регистрация</h1>
      <p className="mt-2 text-sm text-slate-600">Создайте аккаунт для обучения английскому.</p>
      <form action={async (formData) => { "use server"; await registerAction(null, formData); }} className="mt-8 space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
        <label className="block text-sm">Имя<input name="name" required className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <label className="block text-sm">Email<input name="email" type="email" required className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <label className="block text-sm">Пароль<input name="password" type="password" minLength={8} required className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <button className="w-full rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white">Создать аккаунт</button>
      </form>
      <p className="mt-4 text-sm text-slate-600">Уже есть аккаунт? <a href="/login" className="text-brand-700">Войти</a></p>
    </main>
  );
}
