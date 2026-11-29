import { readJson, withAdmin } from "@/lib/admin-api";
import { archivePlan, patchPlan } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const body = await readJson(request);
  return withAdmin(request, (actor) => patchPlan(id, body, actor));
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return withAdmin(request, (actor) => archivePlan(id, actor));
}
