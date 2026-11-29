import bcrypt from "bcryptjs";
import { PrismaClient, Role, CourseLevel, PlanInterval, ExerciseType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.plan.upsert({
    where: { code: "FREE" },
    update: {},
    create: {
      code: "FREE",
      name: "Бесплатный",
      description: "Старт обучения и базовая практика",
      priceMinor: 0,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["Базовые уроки", "Ограниченный AI-чат", "1 проверка речи в день"],
      limits: { aiMessagesPerDay: 10, speakingChecksPerDay: 1, activeCourses: 1 },
    },
  });

  await prisma.plan.upsert({
    where: { code: "START" },
    update: {},
    create: {
      code: "START",
      name: "Старт",
      description: "Регулярные занятия для прогресса",
      priceMinor: 99000,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["Все базовые курсы", "AI-репетитор", "Проверка произношения"],
      limits: { aiMessagesPerDay: 50, speakingChecksPerDay: 10, activeCourses: 2 },
    },
  });

  await prisma.plan.upsert({
    where: { code: "PRO" },
    update: {},
    create: {
      code: "PRO",
      name: "Про",
      description: "Максимум практики и обратной связи",
      priceMinor: 199000,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["Все курсы", "Расширенный AI-репетитор", "Расширенная речь/произношение"],
      limits: { aiMessagesPerDay: 200, speakingChecksPerDay: 50, activeCourses: 10 },
    },
  });

  const ownerEmail = process.env.SEED_OWNER_EMAIL ?? "owner@english-saas.local";
  const ownerPassword =
    process.env.SEED_OWNER_PASSWORD ??
    (process.env.NODE_ENV === "production" ? undefined : "Owner12345!");
  if (!ownerPassword) throw new Error("SEED_OWNER_PASSWORD is required when NODE_ENV=production");
  const ownerPasswordHash = await bcrypt.hash(ownerPassword, 12);
  await prisma.user.upsert({
    where: { email: ownerEmail },
    update: { role: Role.OWNER, passwordHash: ownerPasswordHash, status: "ACTIVE" },
    create: {
      email: ownerEmail,
      name: "Owner",
      passwordHash: ownerPasswordHash,
      role: Role.OWNER,
      status: "ACTIVE",
      profile: { create: { level: CourseLevel.A2, goal: "Запуск продукта", onboardingCompletedAt: new Date() } },
      streak: { create: {} },
    },
  });

  const course = await prisma.course.upsert({
    where: { slug: "english-basics-a1" },
    update: {},
    create: {
      slug: "english-basics-a1",
      title: "Английский с нуля: A1",
      description: "Базовый курс для старта: фразы, грамматика, слушание и речь.",
      level: CourseLevel.A1,
      published: true,
      modules: {
        create: [
          {
            order: 1,
            title: "Знакомство",
            lessons: {
              create: [
                {
                  order: 1,
                  title: "Приветствие и знакомство",
                  summary: "Учимся здороваться и представляться.",
                  published: true,
                  estimatedMinutes: 12,
                  content: { blocks: [{ type: "text", text: "Hello! My name is..." }] },
                  exercises: {
                    create: [
                      {
                        order: 1,
                        type: ExerciseType.SINGLE_CHOICE,
                        prompt: "Выберите правильный перевод: 'Hello'",
                        points: 1,
                        payload: {
                          type: "SINGLE_CHOICE",
                          prompt: "Выберите правильный перевод: 'Hello'",
                          options: [
                            { id: "a", text: "Пока" },
                            { id: "b", text: "Привет" },
                            { id: "c", text: "Спасибо" },
                          ],
                          correctOptionId: "b",
                        },
                      },
                      {
                        order: 2,
                        type: ExerciseType.SPEAKING_PROMPT,
                        prompt: "Произнесите: Hello, my name is Anna.",
                        points: 2,
                        payload: {
                          type: "SPEAKING_PROMPT",
                          prompt: "Произнесите: Hello, my name is Anna.",
                          targetText: "Hello, my name is Anna.",
                          rubric: ["pronunciation", "fluency", "accuracy"],
                          maxDurationSec: 20,
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    include: { modules: { include: { lessons: true } } },
  });

  console.log("Seed complete", { ownerEmail, course: course.slug });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
