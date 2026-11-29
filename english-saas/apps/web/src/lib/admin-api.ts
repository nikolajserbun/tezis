import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AdminAuthError, requireAdminActor, type AdminActor } from "./admin-auth";

export function apiError(error: unknown) {
  if (error instanceof AdminAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Некорректные данные", details: error.flatten() },
      { status: 422 },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Запись с таким значением уже существует" }, { status: 409 });
    }
    if (error.code === "P2025") {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }
  }
  if (error instanceof Error && "status" in error && typeof (error as { status?: unknown }).status === "number") {
    return NextResponse.json({ error: error.message }, { status: (error as { status: number }).status });
  }
  const message = error instanceof Error ? error.message : "Внутренняя ошибка";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function withAdmin<T>(
  request: Request,
  handler: (actor: AdminActor) => Promise<T> | T,
): Promise<NextResponse> {
  try {
    const actor = await requireAdminActor(request);
    const result = await handler(actor);
    if (result instanceof NextResponse) return result;
    return NextResponse.json(result ?? { ok: true });
  } catch (error) {
    return apiError(error);
  }
}

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => ({}));
}
