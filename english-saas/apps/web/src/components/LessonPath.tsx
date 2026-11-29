export type LessonPathStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED";

export type LessonPathStep = {
  id: string;
  order: number;
  title: string;
  href: string;
  status: LessonPathStatus;
  score: number;
  minutes: number;
};

const STATUS_LABEL: Record<LessonPathStatus, string> = {
  NOT_STARTED: "Не начат",
  IN_PROGRESS: "В процессе",
  COMPLETED: "Пройден",
  SKIPPED: "Пропущен",
};

const STATUS_ACTION: Record<LessonPathStatus, string> = {
  NOT_STARTED: "Начать →",
  IN_PROGRESS: "Продолжить →",
  COMPLETED: "Повторить →",
  SKIPPED: "Вернуться →",
};

const STATUS_MARKER: Record<LessonPathStatus, string> = {
  NOT_STARTED: "·",
  IN_PROGRESS: "▷",
  COMPLETED: "✓",
  SKIPPED: "→",
};

export function LessonPath({ steps }: { steps: LessonPathStep[] }) {
  if (steps.length === 0) {
    return (
      <div className="play-lesson-side">
        <h3>Пока нет уроков</h3>
        <p>Добавьте уроки в админке — здесь появится ветка.</p>
      </div>
    );
  }

  return (
    <div className="lesson-path">
      {steps.map((step, index) => (
        <a
          key={step.id}
          href={step.href}
          className={`lesson-path-step is-${step.status.toLowerCase()}`}
        >
          <span className="lesson-path-marker" aria-hidden="true">{STATUS_MARKER[step.status]}</span>
          <span className="lesson-path-body">
            <b>{step.order}. {step.title}</b>
            <small>
              {STATUS_LABEL[step.status]} · {step.minutes} мин
              {step.status === "COMPLETED" ? ` · ${step.score} баллов` : ""}
            </small>
          </span>
          <span className="lesson-path-action">{STATUS_ACTION[step.status]}</span>
          {index < steps.length - 1 && <span className="lesson-path-line" aria-hidden="true" />}
        </a>
      ))}
    </div>
  );
}
