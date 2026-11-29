import { NextResponse } from "next/server";
import { getCurrentUser, verifyAccessToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redeemPromo } from "@/lib/admin-service";
import { apiError } from "@/lib/admin-api";
import { promoRedeemSchema } from "@english-saas/shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const input = promoRedeemSchema.parse(body);

    const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    const userId = bearer ? await verifyAccessToken(bearer) : (await getCurrentUser())?.id;
    if (!userId) return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, status: true } });
    if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Аккаунт недоступен" }, { status: 403 });

    const result = await redeemPromo(userId, input);
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}
