import { readJson, withAdmin } from "@/lib/admin-api";
import { createModule } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJson(request);
  return withAdmin(request, (actor) => createModule(body, actor));
}
