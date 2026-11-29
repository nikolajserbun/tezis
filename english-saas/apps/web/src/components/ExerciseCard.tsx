"use client";

import { useState } from "react";

const SUPPORTED_TYPES = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "FILL_GAP", "MATCHING", "ORDERING"];

type Props = {
  lessonId: string;
  exercise: { id: string; type: string; prompt: string; points: number; payload: any; attempts: Array<{ isCorrect: boolean | null; score: number; answer: any }> };
  submitAction: (formData: FormData) => Promise<void>;
};

export function ExerciseCard({ lessonId, exercise, submitAction }: Props) {
  const p = exercise.payload;
  const last = exercise.attempts[0];
  const [answer, setAnswer] = useState<any>({});

  const submit = async () => {
    const fd = new FormData();
    fd.set("lessonId", lessonId);
    fd.set("exerciseId", exercise.id);
    fd.set("answer", JSON.stringify(answer));
    await submitAction(fd);
  };

  return (
    <section className="play-lesson-card">
      <div className="play-lesson-top">
        <span className="play-art-label">{exercise.type} · {exercise.points} балл(ов)</span>
        <span className="play-lesson-hearts">⚡ {exercise.points}</span>
      </div>
      <h3 className="play-lesson-prompt">{exercise.prompt}</h3>

      {p.type === "SINGLE_CHOICE" && (
        <div className="play-lesson-options">
          {p.options.map((o: any) => (
            <label key={o.id} className="play-choice"><input type="radio" name={`q-${exercise.id}`} onChange={() => setAnswer({ value: o.id })} /> <span>{o.text}</span></label>
          ))}
          <button type="button" onClick={submit} className="play-btn play-btn--primary">Ответить</button>
        </div>
      )}

      {p.type === "MULTIPLE_CHOICE" && (
        <div className="play-lesson-options">
          {p.options.map((o: any) => {
            const values: string[] = answer.values ?? [];
            const checked = values.includes(o.id);
            return (
              <label key={o.id} className="play-choice">
                <input type="checkbox" checked={checked} onChange={(e) => {
                  const next = e.target.checked ? [...values, o.id] : values.filter((v) => v !== o.id);
                  setAnswer({ values: next });
                }} />
                <span>{o.text}</span>
              </label>
            );
          })}
          <button type="button" onClick={submit} className="play-btn play-btn--primary">Ответить</button>
        </div>
      )}

      {p.type === "FILL_GAP" && (
        <div className="play-lesson-options">
          <div className="play-art-label">{p.text}</div>
          <input className="play-input" placeholder="Ваш ответ" onChange={(e) => setAnswer({ value: e.target.value })} />
          <button type="button" onClick={submit} className="play-btn play-btn--primary">Ответить</button>
        </div>
      )}

      {p.type === "MATCHING" && (
        <div className="play-lesson-options">
          {p.pairs.map((pair: any, idx: number) => (
            <div key={idx} className="play-list-item">
              <span>{pair.left}</span>
              <select className="play-input" defaultValue="" onChange={(e) => {
                const pairs = Array.isArray(answer.pairs) ? [...answer.pairs] : p.pairs.map((pp: any) => ({ left: pp.left, right: "" }));
                pairs[idx] = { left: pair.left, right: e.target.value };
                setAnswer({ pairs });
              }}>
                <option value="" disabled>Выберите...</option>
                {p.pairs.map((pp: any) => <option key={pp.right} value={pp.right}>{pp.right}</option>)}
              </select>
            </div>
          ))}
          <button type="button" onClick={submit} className="play-btn play-btn--primary">Ответить</button>
        </div>
      )}

      {p.type === "ORDERING" && (
        <div className="play-lesson-options">
          <div className="play-art-label">Укажите порядок (индексы через запятую, например 1,0,2,3)</div>
          <div className="play-form-note">Элементы: {p.items.map((it: string, i: number) => <span key={i} className="play-list-item">[{i}] {it}</span>)}</div>
          <input className="play-input" placeholder="1,0,2,3" onChange={(e) => {
            const order = e.target.value.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
            setAnswer({ order });
          }} />
          <button type="button" onClick={submit} className="play-btn play-btn--primary">Ответить</button>
        </div>
      )}

      {!SUPPORTED_TYPES.includes(p?.type) && (
        <div className="play-form-note">Этот тип задания пока не используется.</div>
      )}

      {last && (
        <div className="play-form-note">Последний ответ: {typeof last.answer?.value === "string" ? last.answer.value : JSON.stringify(last.answer)} · {last.isCorrect === null ? "На проверке/без автопроверки" : last.isCorrect ? "Верно" : "Неверно"} · +{last.score}</div>
      )}
    </section>
  );
}
