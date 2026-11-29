import { exercisePayloadSchema, type ExercisePayload } from "@english-saas/shared";

export function parseExercisePayload(input: unknown): ExercisePayload {
  return exercisePayloadSchema.parse(input);
}

export function scoreExercise(payload: ExercisePayload, answer: unknown, maxPoints: number) {
  let isCorrect: boolean | null = null;
  let score = 0;
  const a = answer as any;

  switch (payload.type) {
    case "SINGLE_CHOICE": {
      const v = String(a?.value ?? "");
      isCorrect = v === payload.correctOptionId;
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "MULTIPLE_CHOICE": {
      const vals: string[] = Array.isArray(a?.values) ? a.values.map(String).sort() : [];
      const correct = [...payload.correctOptionIds].sort();
      isCorrect = vals.length === correct.length && vals.every((v, i) => v === correct[i]);
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "FILL_GAP": {
      const v = String(a?.value ?? "").toLowerCase().trim();
      isCorrect = payload.answers.map((x) => x.toLowerCase().trim()).includes(v);
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "MATCHING": {
      const pairs: Array<{ left: string; right: string }> = Array.isArray(a?.pairs) ? a.pairs : [];
      const norm = (p: { left: string; right: string }) => `${p.left}:::${p.right}`;
      const got = pairs.map(norm).sort();
      const correct = payload.pairs.map(norm).sort();
      isCorrect = got.length === correct.length && got.every((v, i) => v === correct[i]);
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "LISTENING": {
      const v = String(a?.value ?? "");
      isCorrect = v === payload.correctOptionId;
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "ORDERING": {
      const vals: number[] = Array.isArray(a?.order) ? a.order.map(Number) : [];
      isCorrect = vals.length === payload.correctOrder.length && vals.every((v, i) => v === payload.correctOrder[i]);
      score = isCorrect ? maxPoints : 0;
      break;
    }
    case "SPEAKING_PROMPT": {
      isCorrect = null;
      score = typeof a?.score === "number" ? Math.max(0, Math.min(maxPoints, Math.round(a.score))) : 0;
      break;
    }
  }

  return { isCorrect, score };
}

export const exerciseTemplates: Record<string, unknown> = {
  SINGLE_CHOICE: {
    type: "SINGLE_CHOICE",
    prompt: "Выберите правильный вариант",
    options: [{ id: "a", text: "Вариант A" }, { id: "b", text: "Вариант B" }],
    correctOptionId: "a",
    points: 1,
  },
  MULTIPLE_CHOICE: {
    type: "MULTIPLE_CHOICE",
    prompt: "Выберите все правильные варианты",
    options: [{ id: "a", text: "A" }, { id: "b", text: "B" }, { id: "c", text: "C" }],
    correctOptionIds: ["a", "c"],
    points: 1,
  },
  FILL_GAP: {
    type: "FILL_GAP",
    prompt: "Заполните пропуск",
    text: "I ___ a student.",
    answers: ["am"],
    points: 1,
  },
  MATCHING: {
    type: "MATCHING",
    prompt: "Сопоставьте пары",
    pairs: [{ left: "Hello", right: "Привет" }, { left: "Bye", right: "Пока" }],
    points: 1,
  },
  LISTENING: {
    type: "LISTENING",
    prompt: "Прослушайте и выберите ответ",
    audioUrl: "https://example.com/audio.mp3",
    question: "Что вы услышали?",
    options: [{ id: "a", text: "Hello" }, { id: "b", text: "Bye" }],
    correctOptionId: "a",
    points: 1,
  },
  ORDERING: {
    type: "ORDERING",
    prompt: "Расставьте слова в правильном порядке",
    items: ["name", "My", "is", "Anna"],
    correctOrder: [1, 0, 2, 3],
    points: 1,
  },
  SPEAKING_PROMPT: {
    type: "SPEAKING_PROMPT",
    prompt: "Произнесите фразу",
    targetText: "Hello, my name is Anna.",
    rubric: ["pronunciation", "fluency", "accuracy"],
    maxDurationSec: 30,
    points: 2,
  },
};
