import bcrypt from "bcryptjs";
import { PrismaClient, Role, CourseLevel, PlanInterval, ExerciseType, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
type Json = Prisma.InputJsonValue;

type ExerciseSeed = {
  id: string;
  lessonId: string;
  order: number;
  type: ExerciseType;
  prompt: string;
  points: number;
  payload: Json;
};

const LESSON_A = "lesson-zero-a";
const LESSON_B = "lesson-zero-b";
const LESSON_C = "lesson-zero-c";

const lessonContent: Record<string, Json> = {
  [LESSON_A]: {
    blocks: [
      {
        type: "text",
        text: "Английский алфавит состоит из 26 букв. У каждой буквы есть заглавная и строчная форма: Aa, Bb, Cc. Пока просто узнаём буквы глазами — слушать и произносить не нужно.",
      },
      {
        type: "list",
        title: "Алфавит по порядку",
        items: [
          "Aa Bb Cc Dd Ee Ff Gg",
          "Hh Ii Jj Kk Ll Mm Nn",
          "Oo Pp Qq Rr Ss Tt",
          "Uu Vv Ww Xx Yy Zz",
        ],
      },
      {
        type: "text",
        text: "В заданиях два пункта на каждую букву: выбрать нужную заглавную букву и найти слово, в котором эта буква есть.",
      },
    ],
  },
  [LESSON_B]: {
    blocks: [
      {
        type: "text",
        text: "Теперь соберём первые слова из букв урока A. Все слова короткие и понятные: pen, cat, dog, sun, map, book, apple, fish, see, like, red, hat, key, water.",
      },
      {
        type: "list",
        title: "Слова, которые пригодятся дальше",
        items: [
          "pen — ручка",
          "cat — кот",
          "dog — собака",
          "sun — солнце",
          "book — книга",
          "apple — яблоко",
          "fish — рыба",
          "see — видеть",
          "like — нравится",
          "water — вода",
        ],
      },
      {
        type: "text",
        text: "Эти слова появятся в примерах в уроке C, поэтому здесь важно просто узнавать их на глаз.",
      },
    ],
  },
  [LESSON_C]: {
    blocks: [
      {
        type: "text",
        text: "Present Simple используется для привычных, повторяющихся действий и простых фактов: I see a cat. — Я вижу кота. Это не действие прямо сейчас, а обычное состояние или привычка.",
      },
      {
        type: "table",
        headers: ["Местоимение", "Перевод", "Форма глагола", "Пример"],
        rows: [
          ["I", "я", "see", "I see a cat."],
          ["You", "ты / вы", "see", "You see a cat."],
          ["We", "мы", "see", "We like water."],
          ["They", "они", "see", "They like water."],
          ["He", "он", "sees", "He sees a dog."],
          ["She", "она", "likes", "She likes an apple."],
          ["It", "оно (предмет)", "sees", "It sees a cat."],
        ],
      },
      {
        type: "text",
        text: "С he, she и it обычный глагол получает -s: see → sees, like → likes. С I, you, we и they буква -s не нужна.",
      },
      {
        type: "list",
        title: "Правило шаг за шагом",
        items: [
          "Найдите подлежащее: I, you, we, they или he, she, it.",
          "Выберите основу глагола из урока B: see или like.",
          "Если подлежащее he, she или it — добавьте -s.",
        ],
      },
      { type: "example", text: "I see a cat. / He sees a cat.", translation: "Я вижу кота. / Он видит кота." },
      { type: "example", text: "We like water. / She likes an apple.", translation: "Мы любим воду. / Ей нравится яблоко." },
    ],
  },
};

// `wrong` words never contain the target letter, so each word question has one
// unambiguous answer. Keep this list in sync with the SQL migration.
const alphabet = [
  { upper: "A", lower: "a", word: "apple", wrong: ["book", "dog"] },
  { upper: "B", lower: "b", word: "book", wrong: ["cat", "dog"] },
  { upper: "C", lower: "c", word: "cat", wrong: ["dog", "egg"] },
  { upper: "D", lower: "d", word: "dog", wrong: ["egg", "fish"] },
  { upper: "E", lower: "e", word: "egg", wrong: ["fish", "gift"] },
  { upper: "F", lower: "f", word: "fish", wrong: ["hat", "ice"] },
  { upper: "G", lower: "g", word: "gift", wrong: ["hat", "ice"] },
  { upper: "H", lower: "h", word: "hat", wrong: ["ice", "juice"] },
  { upper: "I", lower: "i", word: "ice", wrong: ["key", "lamp"] },
  { upper: "J", lower: "j", word: "juice", wrong: ["key", "lamp"] },
  { upper: "K", lower: "k", word: "key", wrong: ["lamp", "map"] },
  { upper: "L", lower: "l", word: "lamp", wrong: ["map", "nose"] },
  { upper: "M", lower: "m", word: "map", wrong: ["nose", "orange"] },
  { upper: "N", lower: "n", word: "nose", wrong: ["apple", "book"] },
  { upper: "O", lower: "o", word: "orange", wrong: ["pen", "queen"] },
  { upper: "P", lower: "p", word: "pen", wrong: ["queen", "red"] },
  { upper: "Q", lower: "q", word: "queen", wrong: ["red", "sun"] },
  { upper: "R", lower: "r", word: "red", wrong: ["sun", "table"] },
  { upper: "S", lower: "s", word: "sun", wrong: ["table", "umbrella"] },
  { upper: "T", lower: "t", word: "table", wrong: ["umbrella", "van"] },
  { upper: "U", lower: "u", word: "umbrella", wrong: ["van", "water"] },
  { upper: "V", lower: "v", word: "van", wrong: ["water", "box"] },
  { upper: "W", lower: "w", word: "water", wrong: ["cat", "dog"] },
  { upper: "X", lower: "x", word: "box", wrong: ["yellow", "zoo"] },
  { upper: "Y", lower: "y", word: "yellow", wrong: ["zoo", "apple"] },
  { upper: "Z", lower: "z", word: "zoo", wrong: ["apple", "book"] },
] as const;

/** Put the correct option at b for order 1, c for order 2, a for order 3, then repeat. */
function rotateSingleChoice(payload: Record<string, any>, order: number): Record<string, any> {
  if (payload?.type !== "SINGLE_CHOICE" || !Array.isArray(payload.options)) return payload;
  const correct = payload.options.find((option: any) => option?.id === payload.correctOptionId);
  if (!correct) return payload;
  const wrong = payload.options.filter((option: any) => option?.id !== payload.correctOptionId).map((option: any) => option?.text);
  const ids = ["a", "b", "c"];
  const position = order % 3;
  const texts = position === 1
    ? [wrong[0], correct.text, wrong[1]]
    : position === 2
      ? [wrong[0], wrong[1], correct.text]
      : [correct.text, wrong[0], wrong[1]];
  return {
    ...payload,
    options: texts.map((text, index) => ({ id: ids[index], text })),
    correctOptionId: ids[position],
  };
}

function withRotatedAnswers(exercises: ExerciseSeed[]): ExerciseSeed[] {
  return exercises.map((exercise) => ({
    ...exercise,
    payload: rotateSingleChoice(exercise.payload as Record<string, any>, exercise.order) as any,
  }));
}

function alphabetExercises(): ExerciseSeed[] {
  const rows: ExerciseSeed[] = [];

  alphabet.forEach((letter, index) => {
    const wrong1 = alphabet[(index + 1) % alphabet.length];
    const wrong2 = alphabet[(index + 2) % alphabet.length];
    const order = index + 1;

    const upperPrompt = `Какая заглавная буква соответствует ${letter.lower}?`;
    rows.push({
      id: `ex-zero-a-${String(order * 2 - 1).padStart(2, "0")}`,
      lessonId: LESSON_A,
      order: order * 2 - 1,
      type: ExerciseType.SINGLE_CHOICE,
      prompt: upperPrompt,
      points: 1,
      payload: {
        type: "SINGLE_CHOICE",
        prompt: upperPrompt,
        points: 1,
        options: [
          { id: "a", text: letter.upper },
          { id: "b", text: wrong1.upper },
          { id: "c", text: wrong2.upper },
        ],
        correctOptionId: "a",
      },
    });

    const wordPrompt = `В каком слове есть буква ${letter.upper}${letter.lower}?`;
    rows.push({
      id: `ex-zero-a-${String(order * 2).padStart(2, "0")}`,
      lessonId: LESSON_A,
      order: order * 2,
      type: ExerciseType.SINGLE_CHOICE,
      prompt: wordPrompt,
      points: 1,
      payload: {
        type: "SINGLE_CHOICE",
        prompt: wordPrompt,
        points: 1,
        options: [
          { id: "a", text: letter.word },
          { id: "b", text: letter.wrong[0] },
          { id: "c", text: letter.wrong[1] },
        ],
        correctOptionId: "a",
      },
    });
  });

  return rows;
}

const wordExercises: ExerciseSeed[] = [
  {
    id: "ex-zero-b-01",
    lessonId: LESSON_B,
    order: 1,
    type: ExerciseType.MATCHING,
    prompt: "Сопоставьте слово и перевод",
    points: 2,
    payload: {
      type: "MATCHING",
      prompt: "Сопоставьте слово и перевод",
      points: 2,
      pairs: [
        { left: "pen", right: "ручка" },
        { left: "cat", right: "кот" },
        { left: "dog", right: "собака" },
        { left: "sun", right: "солнце" },
        { left: "book", right: "книга" },
        { left: "apple", right: "яблоко" },
      ],
    },
  },
  {
    id: "ex-zero-b-02",
    lessonId: LESSON_B,
    order: 2,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Что значит cat?",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Что значит cat?",
      points: 1,
      options: [
        { id: "a", text: "кот" },
        { id: "b", text: "книга" },
        { id: "c", text: "ручка" },
      ],
      correctOptionId: "a",
    },
  },
  {
    id: "ex-zero-b-03",
    lessonId: LESSON_B,
    order: 3,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Что значит sun?",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Что значит sun?",
      points: 1,
      options: [
        { id: "a", text: "рыба" },
        { id: "b", text: "солнце" },
        { id: "c", text: "собака" },
      ],
      correctOptionId: "b",
    },
  },
  {
    id: "ex-zero-b-04",
    lessonId: LESSON_B,
    order: 4,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Какое слово означает книга?",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Какое слово означает книга?",
      points: 1,
      options: [
        { id: "a", text: "pen" },
        { id: "b", text: "book" },
        { id: "c", text: "dog" },
      ],
      correctOptionId: "b",
    },
  },
  {
    id: "ex-zero-b-05",
    lessonId: LESSON_B,
    order: 5,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте пропущенную букву и напишите слово целиком",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте пропущенную букву и напишите слово целиком", points: 1, text: "p_n", answers: ["pen", "e"] },
  },
  {
    id: "ex-zero-b-06",
    lessonId: LESSON_B,
    order: 6,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте пропущенную букву и напишите слово целиком",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте пропущенную букву и напишите слово целиком", points: 1, text: "c_t", answers: ["cat", "a"] },
  },
  {
    id: "ex-zero-b-07",
    lessonId: LESSON_B,
    order: 7,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте пропущенную букву и напишите слово целиком",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте пропущенную букву и напишите слово целиком", points: 1, text: "s_n", answers: ["sun", "u"] },
  },
  {
    id: "ex-zero-b-08",
    lessonId: LESSON_B,
    order: 8,
    type: ExerciseType.ORDERING,
    prompt: "Составьте фразу",
    points: 2,
    payload: {
      type: "ORDERING",
      prompt: "Составьте фразу",
      points: 2,
      items: ["book", "see", "a", "I"],
      correctOrder: [3, 1, 2, 0],
    },
  },
  {
    id: "ex-zero-b-09",
    lessonId: LESSON_B,
    order: 9,
    type: ExerciseType.ORDERING,
    prompt: "Составьте фразу",
    points: 2,
    payload: {
      type: "ORDERING",
      prompt: "Составьте фразу",
      points: 2,
      items: ["apple", "like", "I", "an"],
      correctOrder: [2, 1, 3, 0],
    },
  },
  {
    id: "ex-zero-b-10",
    lessonId: LESSON_B,
    order: 10,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Выберите слово со значением рыба",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Выберите слово со значением рыба",
      points: 1,
      options: [
        { id: "a", text: "fish" },
        { id: "b", text: "dog" },
        { id: "c", text: "pen" },
      ],
      correctOptionId: "a",
    },
  },
  {
    id: "ex-zero-b-11",
    lessonId: LESSON_B,
    order: 11,
    type: ExerciseType.MATCHING,
    prompt: "Сопоставьте слова",
    points: 2,
    payload: {
      type: "MATCHING",
      prompt: "Сопоставьте слова",
      points: 2,
      pairs: [
        { left: "see", right: "видеть" },
        { left: "like", right: "нравится" },
        { left: "water", right: "вода" },
        { left: "key", right: "ключ" },
      ],
    },
  },
  {
    id: "ex-zero-b-12",
    lessonId: LESSON_B,
    order: 12,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Какое слово начинается с буквы Ss?",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Какое слово начинается с буквы Ss?",
      points: 1,
      options: [
        { id: "a", text: "cat" },
        { id: "b", text: "sun" },
        { id: "c", text: "pen" },
      ],
      correctOptionId: "b",
    },
  },
];

const presentSimpleExercises: ExerciseSeed[] = [
  {
    id: "ex-zero-c-01",
    lessonId: LESSON_C,
    order: 1,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Выберите правильную форму: I ___ a cat.",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Выберите правильную форму: I ___ a cat.",
      points: 1,
      options: [
        { id: "a", text: "see" },
        { id: "b", text: "sees" },
        { id: "c", text: "seeing" },
      ],
      correctOptionId: "a",
    },
  },
  {
    id: "ex-zero-c-02",
    lessonId: LESSON_C,
    order: 2,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Выберите правильную форму: He ___ a cat.",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Выберите правильную форму: He ___ a cat.",
      points: 1,
      options: [
        { id: "a", text: "see" },
        { id: "b", text: "sees" },
        { id: "c", text: "seeing" },
      ],
      correctOptionId: "b",
    },
  },
  {
    id: "ex-zero-c-03",
    lessonId: LESSON_C,
    order: 3,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Выберите правильную форму: She ___ an apple.",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Выберите правильную форму: She ___ an apple.",
      points: 1,
      options: [
        { id: "a", text: "like" },
        { id: "b", text: "likes" },
        { id: "c", text: "liking" },
      ],
      correctOptionId: "b",
    },
  },
  {
    id: "ex-zero-c-04",
    lessonId: LESSON_C,
    order: 4,
    type: ExerciseType.SINGLE_CHOICE,
    prompt: "Выберите правильную форму: We ___ water.",
    points: 1,
    payload: {
      type: "SINGLE_CHOICE",
      prompt: "Выберите правильную форму: We ___ water.",
      points: 1,
      options: [
        { id: "a", text: "like" },
        { id: "b", text: "likes" },
        { id: "c", text: "liked" },
      ],
      correctOptionId: "a",
    },
  },
  {
    id: "ex-zero-c-05",
    lessonId: LESSON_C,
    order: 5,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте правильную форму глагола",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте правильную форму глагола", points: 1, text: "They ___ a dog.", answers: ["see"] },
  },
  {
    id: "ex-zero-c-06",
    lessonId: LESSON_C,
    order: 6,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте правильную форму глагола",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте правильную форму глагола", points: 1, text: "It ___ a cat.", answers: ["sees"] },
  },
  {
    id: "ex-zero-c-07",
    lessonId: LESSON_C,
    order: 7,
    type: ExerciseType.FILL_GAP,
    prompt: "Вставьте правильную форму глагола",
    points: 1,
    payload: { type: "FILL_GAP", prompt: "Вставьте правильную форму глагола", points: 1, text: "He ___ an apple.", answers: ["likes"] },
  },
  {
    id: "ex-zero-c-08",
    lessonId: LESSON_C,
    order: 8,
    type: ExerciseType.ORDERING,
    prompt: "Составьте фразу Present Simple",
    points: 2,
    payload: {
      type: "ORDERING",
      prompt: "Составьте фразу Present Simple",
      points: 2,
      items: ["sees", "He", "cat", "a"],
      correctOrder: [1, 0, 3, 2],
    },
  },
  {
    id: "ex-zero-c-09",
    lessonId: LESSON_C,
    order: 9,
    type: ExerciseType.ORDERING,
    prompt: "Составьте фразу Present Simple",
    points: 2,
    payload: {
      type: "ORDERING",
      prompt: "Составьте фразу Present Simple",
      points: 2,
      items: ["like", "We", "water"],
      correctOrder: [1, 0, 2],
    },
  },
  {
    id: "ex-zero-c-10",
    lessonId: LESSON_C,
    order: 10,
    type: ExerciseType.MATCHING,
    prompt: "Сопоставьте фразу и перевод",
    points: 2,
    payload: {
      type: "MATCHING",
      prompt: "Сопоставьте фразу и перевод",
      points: 2,
      pairs: [
        { left: "I see", right: "Я вижу" },
        { left: "He sees", right: "Он видит" },
        { left: "She likes", right: "Ей нравится" },
        { left: "They like", right: "Им нравится" },
      ],
    },
  },
  {
    id: "ex-zero-c-11",
    lessonId: LESSON_C,
    order: 11,
    type: ExerciseType.MATCHING,
    prompt: "Сопоставьте местоимение и перевод",
    points: 2,
    payload: {
      type: "MATCHING",
      prompt: "Сопоставьте местоимение и перевод",
      points: 2,
      pairs: [
        { left: "I", right: "я" },
        { left: "you", right: "ты / вы" },
        { left: "we", right: "мы" },
        { left: "they", right: "они" },
        { left: "he", right: "он" },
        { left: "she", right: "она" },
        { left: "it", right: "оно (предмет)" },
      ],
    },
  },
];

async function main() {
  const force = process.env.SEED_FORCE === "1";

  await prisma.plan.upsert({
    where: { code: "FREE" },
    update: force ? {
      name: "Бесплатный",
      description: "1 урок в день, без AI-чата",
      priceMinor: 0,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      isActive: true,
      features: ["1 урок в день", "Ветка A → B → C", "AI-чат недоступен"],
      limits: { lessonsPerDay: 1, neuronsPerDay: 0 },
    } : {},
    create: {
      code: "FREE",
      name: "Бесплатный",
      description: "1 урок в день, без AI-чата",
      priceMinor: 0,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["1 урок в день", "Ветка A → B → C", "AI-чат недоступен"],
      limits: { lessonsPerDay: 1, neuronsPerDay: 0 },
    },
  });

  await prisma.plan.upsert({
    where: { code: "START" },
    update: force ? {
      name: "Старт",
      description: "3 урока в день и 500 нейронов AI",
      priceMinor: 24900,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      isActive: true,
      features: ["3 урока в день", "500 нейронов в день", "AI-репетитор", "192 ⭐/мес"],
      limits: { lessonsPerDay: 3, neuronsPerDay: 500 },
    } : {},
    create: {
      code: "START",
      name: "Старт",
      description: "3 урока в день и 500 нейронов AI",
      priceMinor: 24900,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["3 урока в день", "500 нейронов в день", "AI-репетитор", "192 ⭐/мес"],
      limits: { lessonsPerDay: 3, neuronsPerDay: 500 },
    },
  });

  await prisma.plan.upsert({
    where: { code: "PRO" },
    update: force ? {
      name: "Про",
      description: "Безлимитные уроки и 1500 нейронов AI",
      priceMinor: 99900,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      isActive: true,
      features: ["Безлимитные уроки", "1500 нейронов в день", "AI-репетитор", "769 ⭐/мес"],
      limits: { lessonsPerDay: null, neuronsPerDay: 1500 },
    } : {},
    create: {
      code: "PRO",
      name: "Про",
      description: "Безлимитные уроки и 1500 нейронов AI",
      priceMinor: 99900,
      currency: "RUB",
      interval: PlanInterval.MONTH,
      features: ["Безлимитные уроки", "1500 нейронов в день", "AI-репетитор", "769 ⭐/мес"],
      limits: { lessonsPerDay: null, neuronsPerDay: 1500 },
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
    update: force ? { role: Role.OWNER, passwordHash: ownerPasswordHash, status: "ACTIVE" } : {},
    create: {
      email: ownerEmail,
      name: "Owner",
      passwordHash: ownerPasswordHash,
      role: Role.OWNER,
      status: "ACTIVE",
      profile: { create: { level: CourseLevel.A1, goal: "Запуск продукта", onboardingCompletedAt: new Date() } },
      streak: { create: {} },
    },
  });

  await prisma.speechSubmission.deleteMany({
    where: { exercise: { lesson: { module: { course: { slug: "english-basics-a1" } } } } },
  });
  await prisma.course.deleteMany({ where: { slug: "english-basics-a1" } });

  const course = await prisma.course.upsert({
    where: { id: "course-zero-a1" },
    update: force ? {
      slug: "english-zero-a1",
      title: "Английский с нуля",
      description: "Три первых шага: алфавит, простые слова и Present Simple.",
      level: CourseLevel.A1,
      published: true,
    } : {},
    create: {
      id: "course-zero-a1",
      slug: "english-zero-a1",
      title: "Английский с нуля",
      description: "Три первых шага: алфавит, простые слова и Present Simple.",
      level: CourseLevel.A1,
      published: true,
    },
  });

  await prisma.module.upsert({
    where: { id: "module-zero-1" },
    update: force ? { courseId: course.id, order: 1, title: "Первый путь", description: "A — алфавит, B — первые слова, C — Present Simple." } : {},
    create: { id: "module-zero-1", courseId: course.id, order: 1, title: "Первый путь", description: "A — алфавит, B — первые слова, C — Present Simple." },
  });

  const lessons = [
    { id: LESSON_A, order: 1, title: "A. Алфавит", summary: "Учим все 26 букв: заглавные, строчные и слова на каждую букву. Без аудио и произношения.", minutes: 15 },
    { id: LESSON_B, order: 2, title: "B. Первые слова", summary: "Простые слова на уже выученные буквы: pen, cat, dog, sun, book и другие.", minutes: 15 },
    { id: LESSON_C, order: 3, title: "C. Present Simple", summary: "Полное объяснение Present Simple и простые примеры на словах из урока B.", minutes: 20 },
  ];

  for (const lesson of lessons) {
    await prisma.lesson.upsert({
      where: { id: lesson.id },
      update: force ? {
        moduleId: "module-zero-1",
        order: lesson.order,
        title: lesson.title,
        summary: lesson.summary,
        content: lessonContent[lesson.id],
        estimatedMinutes: lesson.minutes,
        published: true,
      } : {},
      create: {
        id: lesson.id,
        moduleId: "module-zero-1",
        order: lesson.order,
        title: lesson.title,
        summary: lesson.summary,
        content: lessonContent[lesson.id],
        estimatedMinutes: lesson.minutes,
        published: true,
      },
    });
  }

  const exercises = withRotatedAnswers([...alphabetExercises(), ...wordExercises, ...presentSimpleExercises]);
  for (const exercise of exercises) {
    const existing = await prisma.exercise.findUnique({ where: { id: exercise.id } });
    if (existing) {
      if (force) {
        await prisma.exercise.update({
          where: { id: exercise.id },
          data: {
            order: exercise.order,
            type: exercise.type,
            prompt: exercise.prompt,
            points: exercise.points,
            payload: exercise.payload as any,
          },
        });
      }
      continue;
    }
    await prisma.exercise.create({ data: exercise as any });
  }

  console.log("Seed complete", { ownerEmail, course: course.slug, lessons: lessons.length });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
