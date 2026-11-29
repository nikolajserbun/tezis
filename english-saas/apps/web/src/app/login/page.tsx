import { loginAction } from "@/lib/actions";

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-bold">Вход</h1>
      <p className="mt-2 text-sm text-slate-600">Войдите в кабинет ученика или админ-панель.</p>
      <form action={async (formData) => { "use server"; await loginAction(null, formData); }} className="mt-8 space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
        <label className="block text-sm">Email<input name="email" type="email" required className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <label className="block text-sm">Пароль<input name="password" type="password" required className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <button className="w-full rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white">Войти</button>
      </form>
      <p className="mt-4 text-sm text-slate-600">Нет аккаунта? <a href="/register" className="text-brand-700">Зарегистрироваться</a></p>
    </main>
  );
}
