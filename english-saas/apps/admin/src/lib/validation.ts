export type ValidationIssue = {
  path?: Array<string | number>;
  message: string;
  code?: string;
};

const FIELD_LABELS: Record<string, string> = {
  code: "Код",
  kind: "Тип",
  planCode: "Тариф",
  neurons: "Нейроны",
  maxUses: "Максимум применений",
  expiresAt: "Срок действия",
  status: "Статус",
  neuronBonus: "Бонус нейронов",
  amount: "Сумма",
  category: "Категория",
  note: "Заметка",
  spentAt: "Дата",
  prompt: "Вопрос",
  points: "Баллы",
  payload: "Данные",
  name: "Название",
  description: "Описание",
  priceMinor: "Цена",
  features: "Возможности",
  limits: "Лимиты",
};

/** zod by default returns English messages; keep UI messages in Russian. */
function localize(message: string): string {
  // Cyrillic means the schema already provides a custom Russian message.
  if (/[А-Яа-яЁё]/.test(message)) return message;
  if (/at least/i.test(message)) return "Значение слишком короткое";
  if (/at most/i.test(message)) return "Значение слишком длинное";
  if (/greater than or equal/i.test(message)) return "Значение меньше допустимого";
  if (/less than or equal/i.test(message)) return "Значение больше допустимого";
  if (/required/i.test(message)) return "Обязательное поле";
  if (/expected|invalid|must be/i.test(message)) return "Некорректное значение";
  return "Проверьте значение поля";
}

export function formatValidationIssues(issues: readonly ValidationIssue[]): string {
  if (!issues.length) return "Проверьте заполнение полей";
  return issues
    .slice(0, 4)
    .map((issue) => {
      const field = String(issue.path?.[0] ?? "");
      const label = FIELD_LABELS[field] ?? field;
      const message = localize(issue.message);
      return label ? `${label}: ${message}` : message;
    })
    .join(" ");
}

export function validationMessage(issues: readonly ValidationIssue[]): string {
  return `Ошибка валидации. ${formatValidationIssues(issues)}`;
}
