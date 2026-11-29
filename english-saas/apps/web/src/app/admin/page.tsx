import { redirect } from "next/navigation";

/** The admin UI now lives in the separate Vite SPA. */
export default function AdminRedirectPage() {
  const adminUrl = process.env.ADMIN_URL?.replace(/\/$/, "") ?? "http://localhost:5173";
  redirect(`${adminUrl}/admin` as any);
}
