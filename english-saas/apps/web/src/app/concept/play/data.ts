export const path = [
  { title: "Приветствие", state: "done" },
  { title: "Кто это?", state: "done" },
  { title: "Знакомство", state: "active" },
  { title: "Работа", state: "next" },
  { title: "Кафе", state: "next" },
] as const;

export const questions = [
  {
    ru: "Я работаю в Москве",
    options: ["I work in Moscow", "I am work in Moscow", "I working in Moscow"],
    answer: 0,
    tip: "I work — Present Simple (простое настоящее).",
  },
  {
    ru: "У меня есть собака",
    options: ["I have a dog", "I am have a dog", "I has a dog"],
    answer: 0,
    tip: "У меня есть → I have.",
  },
  {
    ru: "Она любит музыку",
    options: ["She like music", "She likes music", "She liking music"],
    answer: 1,
    tip: "She → likes: окончание -s.",
  },
] as const;

export const START_XP = 340;
export const NEXT_LEVEL_XP = 660;
