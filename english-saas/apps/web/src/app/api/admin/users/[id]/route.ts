import { readJson, withAdmin } from "@/lib/admin-api";
import { updateUser } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await readJson(request);
  return withAdmin(request, (actor) => updateUser(id, body, actor));
}
