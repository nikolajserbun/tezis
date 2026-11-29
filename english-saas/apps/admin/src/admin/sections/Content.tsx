import { useEffect, useState } from "react";
import type { AdminCourseDto } from "@english-saas/shared";
import { api, getErrorMessage } from "../../lib/api";
import { useToast } from "../../components/ToastHost";
import {
  Badge,
  Card,
  CheckboxField,
  ConfirmDialog,
  DataState,
  Field,
  Modal,
  PageHeader,
} from "../../components/ui";

type CourseForm = { title: string; slug: string; level: string; published: boolean };
type ModuleForm = { courseId: string; title: string; order: string };
type LessonForm = { moduleId: string; title: string; order: string; published: boolean };
type ExerciseForm = { prompt: string; points: string; payloadText: string };

type ExerciseRef = {
  exercise: AdminCourseDto["modules"][number]["lessons"][number]["exercises"][number];
};

const emptyCourse: CourseForm = { title: "", slug: "", level: "A1", published: false };
const emptyModule: ModuleForm = { courseId: "", title: "", order: "" };
const emptyLesson: LessonForm = { moduleId: "", title: "", order: "", published: false };
const emptyExercise: ExerciseForm = { prompt: "", points: "1", payloadText: "{}" };

// Deliberately limited to the formats supported by this admin panel.
const SUPPORTED_EXERCISES: Record<string, string> = {
  SINGLE_CHOICE: "Выбор одного ответа",
  MULTIPLE_CHOICE: "Выбор нескольких ответов",
  FILL_GAP: "Заполнение пропуска",
  MATCHING: "Соответствие",
  ORDERING: "Порядок слов",
};

function exerciseLabel(type: string): string {
  return SUPPORTED_EXERCISES[type] ?? "Упражнение";
}

export function Content() {
  const { showToast } = useToast();
  const [courses, setCourses] = useState<AdminCourseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseForm, setCourseForm] = useState<CourseForm>(emptyCourse);
  const [moduleOpen, setModuleOpen] = useState(false);
  const [moduleForm, setModuleForm] = useState<ModuleForm>(emptyModule);
  const [lessonOpen, setLessonOpen] = useState(false);
  const [lessonForm, setLessonForm] = useState<LessonForm>(emptyLesson);
  const [editingExercise, setEditingExercise] = useState<ExerciseRef | null>(null);
  const [exerciseForm, setExerciseForm] = useState<ExerciseForm>(emptyExercise);
  const [deletingExercise, setDeletingExercise] = useState<ExerciseRef | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void api.admin
      .content()
      .then((data) => {
        if (!cancelled) setCourses(data);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(getErrorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const reload = () => setTick((value) => value + 1);

  const moduleOptions = courses.flatMap((course) =>
    course.modules.map((module) => ({
      id: module.id,
      label: `${course.title} / ${module.title}`,
    })),
  );

  const submitCourse = () => {
    setBusy(true);
    void api.admin.courses
      .create({
        title: courseForm.title.trim(),
        slug: courseForm.slug.trim() || undefined,
        level: courseForm.level.trim() || undefined,
        published: courseForm.published,
      })
      .then(() => {
        showToast("Курс добавлен", "success");
        setCourseOpen(false);
        setCourseForm(emptyCourse);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const submitModule = () => {
    setBusy(true);
    void api.admin.modules
      .create({
        courseId: moduleForm.courseId,
        title: moduleForm.title.trim(),
        order: moduleForm.order.trim() ? Number(moduleForm.order) : undefined,
      })
      .then(() => {
        showToast("Модуль добавлен", "success");
        setModuleOpen(false);
        setModuleForm(emptyModule);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const submitLesson = () => {
    setBusy(true);
    void api.admin.lessons
      .create({
        moduleId: lessonForm.moduleId,
        title: lessonForm.title.trim(),
        order: lessonForm.order.trim() ? Number(lessonForm.order) : undefined,
        published: lessonForm.published,
      })
      .then(() => {
        showToast("Урок добавлен", "success");
        setLessonOpen(false);
        setLessonForm(emptyLesson);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const openExercise = (ref: ExerciseRef) => {
    setEditingExercise(ref);
    setExerciseForm({
      prompt: ref.exercise.prompt,
      points: String(ref.exercise.points ?? 1),
      payloadText: JSON.stringify(ref.exercise.payload ?? {}, null, 2),
    });
  };

  const submitExercise = () => {
    if (!editingExercise) return;
    let payload: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(exerciseForm.payloadText || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        showToast("Данные упражнения должны быть JSON-объектом", "error");
        return;
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      showToast("Некорректный JSON в данных упражнения", "error");
      return;
    }
    setBusy(true);
    void api.admin.exercises
      .update(editingExercise.exercise.id, {
        prompt: exerciseForm.prompt.trim(),
        points: Number(exerciseForm.points),
        payload,
      })
      .then(() => {
        showToast("Упражнение обновлено", "success");
        setEditingExercise(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  const deleteExercise = () => {
    if (!deletingExercise) return;
    setBusy(true);
    void api.admin.exercises
      .remove(deletingExercise.exercise.id)
      .then(() => {
        showToast("Упражнение удалено", "success");
        setDeletingExercise(null);
        reload();
      })
      .catch((reason: unknown) => showToast(getErrorMessage(reason), "error"))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <PageHeader
        title="Контент"
        description="Курсы, модули, уроки и упражнения"
        actions={
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => {
              setCourseForm(emptyCourse);
              setCourseOpen(true);
            }}
          >
            + Новый курс
          </button>
        }
      />
      <Card>
        <DataState
          loading={loading}
          error={error}
          isEmpty={courses.length === 0}
          emptyText="Курсов пока нет"
          onRetry={reload}
        >
          <div className="adm-tree">
            {courses.map((course) => (
              <section className="adm-tree-node adm-tree-course" key={course.id}>
                <div className="adm-tree-head">
                  <div>
                    <strong>{course.title}</strong>
                    <div className="adm-cell-sub">
                      /{course.slug} · {course.level || "уровень не задан"}
                    </div>
                  </div>
                  <div className="adm-tree-actions">
                    <Badge tone={course.published ? "green" : "gray"}>
                      {course.published ? "Опубликован" : "Черновик"}
                    </Badge>
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost adm-btn-sm"
                      onClick={() => {
                        setModuleForm({ ...emptyModule, courseId: course.id });
                        setModuleOpen(true);
                      }}
                    >
                      + Модуль
                    </button>
                  </div>
                </div>

                <div className="adm-tree-children">
                  {course.modules.length === 0 ? <p className="adm-tree-empty">Модулей пока нет</p> : null}
                  {course.modules.map((module) => (
                    <section className="adm-tree-node adm-tree-module" key={module.id}>
                      <div className="adm-tree-head">
                        <div>
                          <strong>
                            {module.order ? `${module.order}. ` : ""}
                            {module.title}
                          </strong>
                        </div>
                        <button
                          type="button"
                          className="adm-btn adm-btn-ghost adm-btn-sm"
                          onClick={() => {
                            setLessonForm({ ...emptyLesson, moduleId: module.id });
                            setLessonOpen(true);
                          }}
                        >
                          + Урок
                        </button>
                      </div>
                      <div className="adm-tree-children">
                        {module.lessons.length === 0 ? <p className="adm-tree-empty">Уроков пока нет</p> : null}
                        {module.lessons.map((lesson) => (
                          <section className="adm-tree-node adm-tree-lesson" key={lesson.id}>
                            <div className="adm-tree-head">
                              <div>
                                <strong>
                                  {lesson.order ? `${lesson.order}. ` : ""}
                                  {lesson.title}
                                </strong>
                              </div>
                              <Badge tone={lesson.published ? "green" : "gray"}>
                                {lesson.published ? "Опубликован" : "Черновик"}
                              </Badge>
                            </div>
                            <div className="adm-exercise-list">
                              {lesson.exercises.length === 0 ? (
                                <p className="adm-tree-empty">Упражнений пока нет</p>
                              ) : null}
                              {lesson.exercises.map((exercise) => {
                                const ref = { exercise };
                                return (
                                  <div className="adm-exercise-row" key={exercise.id}>
                                    <Badge tone="blue">{exerciseLabel(exercise.type)}</Badge>
                                    <span className="adm-exercise-prompt">{exercise.prompt}</span>
                                    <span className="adm-exercise-points">{exercise.points} б.</span>
                                    <button
                                      type="button"
                                      className="adm-btn adm-btn-ghost adm-btn-sm"
                                      onClick={() => openExercise(ref)}
                                    >
                                      Изменить
                                    </button>
                                    <button
                                      type="button"
                                      className="adm-btn adm-btn-ghost adm-btn-sm"
                                      onClick={() => setDeletingExercise(ref)}
                                    >
                                      Удалить
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </DataState>
      </Card>

      <Modal
        open={courseOpen}
        title="Новый курс"
        onClose={() => setCourseOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setCourseOpen(false)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitCourse} disabled={busy}>
              {busy ? "Добавляем…" : "Добавить"}
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <Field label="Название курса">
            <input
              className="adm-input"
              value={courseForm.title}
              onChange={(event) => setCourseForm({ ...courseForm, title: event.target.value })}
            />
          </Field>
          <Field label="Слаг" hint="Латиницей, например, beginner">
            <input
              className="adm-input"
              value={courseForm.slug}
              onChange={(event) => setCourseForm({ ...courseForm, slug: event.target.value })}
            />
          </Field>
          <Field label="Уровень">
            <input
              className="adm-input"
              value={courseForm.level}
              onChange={(event) => setCourseForm({ ...courseForm, level: event.target.value })}
            />
          </Field>
          <CheckboxField
            label="Опубликовать сразу"
            checked={courseForm.published}
            onChange={(checked) => setCourseForm({ ...courseForm, published: checked })}
          />
        </div>
      </Modal>

      <Modal
        open={moduleOpen}
        title="Новый модуль"
        onClose={() => setModuleOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setModuleOpen(false)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitModule} disabled={busy}>
              {busy ? "Добавляем…" : "Добавить"}
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <Field label="Курс">
            <select
              className="adm-select"
              value={moduleForm.courseId}
              onChange={(event) => setModuleForm({ ...moduleForm, courseId: event.target.value })}
            >
              <option value="">Выберите курс</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Название модуля">
            <input
              className="adm-input"
              value={moduleForm.title}
              onChange={(event) => setModuleForm({ ...moduleForm, title: event.target.value })}
            />
          </Field>
          <Field label="Порядок" hint="Необязательно">
            <input
              className="adm-input"
              type="number"
              min={0}
              value={moduleForm.order}
              onChange={(event) => setModuleForm({ ...moduleForm, order: event.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={lessonOpen}
        title="Новый урок"
        onClose={() => setLessonOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setLessonOpen(false)} disabled={busy}>
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitLesson} disabled={busy}>
              {busy ? "Добавляем…" : "Добавить"}
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <Field label="Модуль">
            <select
              className="adm-select"
              value={lessonForm.moduleId}
              onChange={(event) => setLessonForm({ ...lessonForm, moduleId: event.target.value })}
            >
              <option value="">Выберите модуль</option>
              {moduleOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Название урока">
            <input
              className="adm-input"
              value={lessonForm.title}
              onChange={(event) => setLessonForm({ ...lessonForm, title: event.target.value })}
            />
          </Field>
          <Field label="Порядок" hint="Необязательно">
            <input
              className="adm-input"
              type="number"
              min={0}
              value={lessonForm.order}
              onChange={(event) => setLessonForm({ ...lessonForm, order: event.target.value })}
            />
          </Field>
          <CheckboxField
            label="Опубликовать сразу"
            checked={lessonForm.published}
            onChange={(checked) => setLessonForm({ ...lessonForm, published: checked })}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(editingExercise)}
        title="Изменение упражнения"
        onClose={() => setEditingExercise(null)}
        footer={
          <>
            <button
              type="button"
              className="adm-btn adm-btn-ghost"
              onClick={() => setEditingExercise(null)}
              disabled={busy}
            >
              Отмена
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={submitExercise} disabled={busy}>
              {busy ? "Сохраняем…" : "Сохранить"}
            </button>
          </>
        }
      >
        {editingExercise ? (
          <div className="adm-form-grid">
            <div className="adm-form-note">
              {exerciseLabel(editingExercise.exercise.type)} · ID {editingExercise.exercise.id.slice(0, 8)}
            </div>
            <Field label="Вопрос">
              <input
                className="adm-input"
                value={exerciseForm.prompt}
                onChange={(event) => setExerciseForm({ ...exerciseForm, prompt: event.target.value })}
              />
            </Field>
            <Field label="Баллы">
              <input
                className="adm-input"
                type="number"
                min={1}
                max={100}
                value={exerciseForm.points}
                onChange={(event) => setExerciseForm({ ...exerciseForm, points: event.target.value })}
              />
            </Field>
            <Field label="Данные упражнения" hint="JSON-объект с вариантами ответов и структурой задания">
              <textarea
                className="adm-textarea adm-code"
                rows={9}
                spellCheck={false}
                value={exerciseForm.payloadText}
                onChange={(event) => setExerciseForm({ ...exerciseForm, payloadText: event.target.value })}
              />
            </Field>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingExercise)}
        title="Удалить упражнение?"
        message={`Упражнение «${deletingExercise?.exercise.prompt ?? ""}» будет удалено без возможности восстановления.`}
        confirmLabel="Удалить"
        busy={busy}
        onConfirm={deleteExercise}
        onClose={() => setDeletingExercise(null)}
      />
    </>
  );
}
