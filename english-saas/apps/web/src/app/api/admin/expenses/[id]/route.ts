import { withAdmin } from "@/lib/admin-api";
import { archiveExpense } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return withAdmin(request, (actor) => archiveExpense(id, actor));
}
