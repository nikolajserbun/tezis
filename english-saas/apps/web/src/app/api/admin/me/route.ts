import { withAdmin } from "@/lib/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdmin(request, (actor) => ({
    id: actor.id,
    role: actor.role,
    name: actor.name,
    email: actor.email,
    telegramId: actor.telegramId,
  }));
}
