"use server";

import { redirect } from "next/navigation";
import { prisma } from "./db";
import { clearSession, createSession, getCurrentUser, hashPassword, requireAdminRole, verifyPassword } from "./auth";
import { loginSchema, registerSchema, courseSchema, moduleSchema, lessonSchema } from "./validators";
import { exercisePayloadSchema, Role } from "@english-saas/shared";
import { safeNext } from "./safe-next";

function formString(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}
function formBool(form: FormData, key: string) {
  return form.get(key) === "on" || form.get(key) === "true";
}

export async function registerAction(_: unknown, formData: FormData) {
  const parsed = registerSchema.safeParse({
    name: formString(formData, "name"),
    email: formString(formData, "email").toLowerCase(),
    password: formString(formData, "password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ошибка валидации" };
  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return { error: "Email уже зарегистрирован" };
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      role: Role.STUDENT,
      profile: { create: {} },
      streak: { create: {} },
    },
  });
  await createSession(user.id);
  redirect(safeNext(formString(formData, "next"), "/app") as any);
}

export async function loginAction(_: unknown, formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formString(formData, "email").toLowerCase(),
    password: formString(formData, "password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Ошибка валидации" };
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user?.passwordHash) return { error: "Неверный email или пароль" };
  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return { error: "Неверный email или пароль" };
  await createSession(user.id);
  redirect(safeNext(formString(formData, "next"), requireAdminRole(user.role) ? "/admin" : "/app") as any);
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || !requireAdminRole(user.role)) redirect("/login");
  return user;
}

export async function createCourseAction(formData: FormData) {
  await requireAdmin();
  const parsed = courseSchema.safeParse({
    slug: formString(formData, "slug"),
    title: formString(formData, "title"),
    description: formString(formData, "description") || undefined,
    level: formString(formData, "level"),
    published: formBool(formData, "published"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid course");
  await prisma.course.create({ data: parsed.data });
  redirect("/admin/courses");
}

export async function createModuleAction(formData: FormData) {
  await requireAdmin();
  const parsed = moduleSchema.safeParse({
    courseId: formString(formData, "courseId"),
    title: formString(formData, "title"),
    order: formString(formData, "order"),
    description: formString(formData, "description") || undefined,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid module");
  await prisma.module.create({ data: parsed.data });
  redirect(`/admin/courses/${parsed.data.courseId}`);
}

export async function createLessonAction(formData: FormData) {
  await requireAdmin();
  const parsed = lessonSchema.safeParse({
    moduleId: formString(formData, "moduleId"),
    title: formString(formData, "title"),
    order: formString(formData, "order"),
    summary: formString(formData, "summary") || undefined,
    estimatedMinutes: formString(formData, "estimatedMinutes"),
    published: formBool(formData, "published"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid lesson");
  const lesson = await prisma.lesson.create({ data: parsed.data });
  const module = await prisma.module.findUnique({ where: { id: lesson.moduleId }, select: { courseId: true } });
  redirect(`/admin/courses/${module?.courseId ?? ""}`);
}

function parsePayload(formData: FormData) {
  const raw = formString(formData, "payload");
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { throw new Error("Payload должен быть валидным JSON"); }
  const parsed = exercisePayloadSchema.safeParse(payload);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid exercise payload");
  return parsed.data;
}

export async function createExerciseAction(formData: FormData) {
  await requireAdmin();
  const lessonId = formString(formData, "lessonId");
  const order = Number(formString(formData, "order"));
  const prompt = formString(formData, "prompt");
  const points = Number(formString(formData, "points") || 1);
  const payload = parsePayload(formData);
  const data = { lessonId, order, type: payload.type, prompt, points, payload };
  const parsed = exercisePayloadSchema.safeParse(payload); // already validated
  if (!parsed.success || !lessonId || !order || !prompt) throw new Error("Invalid exercise");
  await prisma.exercise.create({ data });
  redirect(`/admin/lessons/${lessonId}`);
}

export async function updateExerciseAction(formData: FormData) {
  await requireAdmin();
  const id = formString(formData, "id");
  const lessonId = formString(formData, "lessonId");
  const order = Number(formString(formData, "order"));
  const prompt = formString(formData, "prompt");
  const points = Number(formString(formData, "points") || 1);
  const payload = parsePayload(formData);
  if (!id) throw new Error("Exercise id required");
  await prisma.exercise.update({ where: { id }, data: { order, type: payload.type, prompt, points, payload } });
  redirect(`/admin/lessons/${lessonId}`);
}

export async function deleteExerciseAction(formData: FormData) {
  await requireAdmin();
  const id = formString(formData, "id");
  const lessonId = formString(formData, "lessonId");
  if (id) await prisma.exercise.delete({ where: { id } });
  redirect(`/admin/lessons/${lessonId}`);
}
