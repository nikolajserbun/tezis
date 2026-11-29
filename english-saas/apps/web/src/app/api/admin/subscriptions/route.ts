import { withAdmin } from "@/lib/admin-api";
import { listSubscriptions } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdmin(request, () => listSubscriptions());
}
