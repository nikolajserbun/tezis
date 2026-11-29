import { readJson, withAdmin } from "@/lib/admin-api";
import { archivePromo, patchPromo } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const body = await readJson(request);
  return withAdmin(request, (actor) => patchPromo(id, body, actor));
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return withAdmin(request, (actor) => archivePromo(id, actor));
}
