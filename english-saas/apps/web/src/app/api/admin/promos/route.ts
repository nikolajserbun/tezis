import { readJson, withAdmin } from "@/lib/admin-api";
import { createPromo, listPromos } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdmin(request, () => listPromos());
}

export async function POST(request: Request) {
  const body = await readJson(request);
  return withAdmin(request, (actor) => createPromo(body, actor));
}
