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
    prompt: "Выберите правильную форму глагола",
    options: [
      { id: "a", text: "He see a cat." },
      { id: "b", text: "He sees a cat." },
      { id: "c", text: "He seeing a cat." },
    ],
    correctOptionId: "b",
    explanation: "С he, she и it глагол Present Simple получает -s.",
    points: 1,
  },
  FILL_GAP: {
    type: "FILL_GAP",
    prompt: "Заполните пропуск",
    text: "She ___ an apple.",
    answers: ["likes"],
    explanation: "Подлежащее she требует формы likes.",
    points: 1,
  },
  ORDERING: {
    type: "ORDERING",
    prompt: "Расставьте слова в правильном порядке",
    items: ["name", "My", "is", "Anna"],
    correctOrder: [1, 0, 2, 3],
    explanation: "Правильная фраза: My name is Anna.",
    points: 1,
  },
  MATCHING: {
    type: "MATCHING",
    prompt: "Сопоставьте слово с переводом",
    pairs: [
      { left: "book", right: "книга" },
      { left: "cat", right: "кот" },
      { left: "water", right: "вода" },
    ],
    points: 1,
  },
};
