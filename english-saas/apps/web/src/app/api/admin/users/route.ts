import { withAdmin } from "@/lib/admin-api";
import { listUsers } from "@/lib/admin-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  return withAdmin(request, () =>
    listUsers(
      url.searchParams.get("query") ?? "",
      Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 200),
      Math.max(Number(url.searchParams.get("offset") ?? 0), 0),
    ),
  );
}
