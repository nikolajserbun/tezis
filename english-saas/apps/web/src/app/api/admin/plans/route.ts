import { readJson, withAdmin } from "@/lib/admin-api";
import { createPlan, listPlans } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdmin(request, () => listPlans());
}

export async function POST(request: Request) {
  const body = await readJson(request);
  return withAdmin(request, (actor) => createPlan(body, actor));
}
