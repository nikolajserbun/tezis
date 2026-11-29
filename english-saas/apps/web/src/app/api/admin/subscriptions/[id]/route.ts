import { withAdmin } from "@/lib/admin-api";
import { cancelSubscription } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return withAdmin(request, (actor) => cancelSubscription(id, actor));
}
