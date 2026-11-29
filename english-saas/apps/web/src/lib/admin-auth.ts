import "server-only";
import { Role } from "@english-saas/shared";
import { prisma } from "./db";
import { verifyAccessToken } from "./auth";

export class AdminAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export type AdminActor = {
  id: string;
  role: string;
  name: string | null;
  email: string | null;
  telegramId: string | null;
};

export async function requireAdminActor(request: Request): Promise<AdminActor> {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new AdminAuthError("Требуется авторизация", 401);

  const userId = await verifyAccessToken(match[1]);
  if (!userId) throw new AdminAuthError("Сессия истекла", 401);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { telegramAccount: true },
  });
  if (!user || user.status !== "ACTIVE" || user.role !== Role.OWNER) {
    throw new AdminAuthError("Недостаточно прав", 403);
  }

  const ownerTgId = process.env.OWNER_TG_ID?.trim();
  if (!ownerTgId || !/^\d+$/.test(ownerTgId)) {
    throw new AdminAuthError("Владелец не настроен", 403);
  }
  if (!user.telegramAccount || user.telegramAccount.telegramId !== BigInt(ownerTgId)) {
    throw new AdminAuthError("Недостаточно прав", 403);
  }

  return {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    telegramId: user.telegramAccount?.telegramId.toString() ?? null,
  };
}

export async function writeAudit(
  actor: AdminActor,
  action: string,
  targetType: string,
  targetId: string | null,
  diff: unknown,
) {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action,
      targetType,
      targetId,
      diff: (diff ?? {}) as object,
    },
  });
}
