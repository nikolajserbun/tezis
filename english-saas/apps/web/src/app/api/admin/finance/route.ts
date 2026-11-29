import { withAdmin } from "@/lib/admin-api";
import { getFinance } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get("days") ?? 30), 1), 365);
  return withAdmin(request, () => getFinance(days));
}
