"use client";

import { useRef, useState } from "react";

type Props = {
  lessonId: string;
  exercise: { id: string; type: string; prompt: string; points: number; payload: any; attempts: Array<{ isCorrect: boolean | null; score: number; answer: any }> };
  submitAction: (formData: FormData) => Promise<void>;
};

export function ExerciseCard({ lessonId, exercise, submitAction }: Props) {
  const p = exercise.payload;
  const last = exercise.attempts[0];
  const [answer, setAnswer] = useState<any>({});
  const [speaking, setSpeaking] = useState<"idle" | "recording" | "processing" | "done">("idle");
  const [transcript, setTranscript] = useState("");
  const [speechError, setSpeechError] = useState("");
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopRecording = () => {
    recognitionRef.current?.stop?.();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
  };

  const blobToDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No data url"));
    reader.onerror = () => reject(reader.error ?? new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });

  const startRecording = async () => {
    setSpeechError("");
    setTranscript("");
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const rec = recognitionRef.current ?? new SR();
      recognitionRef.current = rec;
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (e: any) => {
        const text = Array.from(e.results ?? []).map((r: any) => r[0]?.transcript ?? "").join(" ").trim();
        setTranscript(text);
      };
      rec.onerror = () => {};
      try { rec.start(); } catch {}
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setSpeechError("Запись аудио недоступна в этом браузере.");
      setSpeaking("done");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => { stream.getTracks().forEach((t) => t.stop()); setSpeaking((s) => s === "processing" ? s : "done"); };
      recorder.start();
      setSpeaking("recording");
    } catch (e: any) {
      setSpeechError(e?.message ?? "Не удалось начать запись");
      setSpeaking("done");
    }
  };

  const submit = async () => {
    const fd = new FormData();
    fd.set("lessonId", lessonId);
    fd.set("exerciseId", exercise.id);
    fd.set("answer", JSON.stringify(answer));
    await submitAction(fd);
  };

  const submitSpeaking = async () => {
    setSpeechError("");
    setSpeaking("processing");
    try {
      const recorder = mediaRecorderRef.current;
      let audioDataUrl: string | undefined;
      if (recorder && chunksRef.current.length > 0) {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        audioDataUrl = await blobToDataUrl(blob);
      }
      let resultTranscript = transcript;
      let score = transcript ? Math.ceil(exercise.points * 0.8) : 0;
      let assessment: any = null;

      if (audioDataUrl) {
        const res = await fetch("/api/speech/assess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audioDataUrl, targetText: p.targetText ?? exercise.prompt, locale: "en-US", exerciseId: exercise.id }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error ?? "Speech assessment failed");
        assessment = data.assessment ?? null;
        resultTranscript = data.transcript ?? resultTranscript;
        const overall = [assessment?.pronunciationScore, assessment?.fluencyScore, assessment?.accuracyScore].filter((n: any) => typeof n === "number");
        const avg = overall.length ? overall.reduce((a: number, b: number) => a + b, 0) / overall.length : 0;
        score = Math.max(0, Math.min(exercise.points, Math.round((avg / 100) * exercise.points)));
      }

      const fd = new FormData();
      fd.set("lessonId", lessonId);
      fd.set("exerciseId", exercise.id);
      fd.set("answer", JSON.stringify({ transcript: resultTranscript, score, assessment, provider: audioDataUrl ? "speech_api" : "manual" }));
      await submitAction(fd);
      setSpeaking("done");
    } catch (e: any) {
      setSpeechError(e?.message ?? "Ошибка проверки речи");
      setSpeaking("done");
    }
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

      {p.type === "LISTENING" && (
        <div className="play-lesson-options">
          <audio controls src={p.audioUrl} className="w-full" />
          <div className="play-art-label">{p.question}</div>
          {p.options.map((o: any) => (
            <label key={o.id} className="play-choice"><input type="radio" name={`q-${exercise.id}`} onChange={() => setAnswer({ value: o.id })} /> <span>{o.text}</span></label>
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

      {p.type === "SPEAKING_PROMPT" && (
        <div className="play-lesson-options">
          <div className="play-form-note"><b>Целевая фраза:</b> {p.targetText ?? exercise.prompt}</div>
          <div className="play-art-label">Запишите голос: аудио отправится в `/api/speech/assess` (Gemini при настроенном ключе, иначе mock). Можно поправить транскрипт вручную.</div>
          <div className="play-hero-actions">
            <button
              type="button"
              className="play-btn play-btn--light"
              onClick={speaking === "recording" ? stopRecording : startRecording}
              disabled={speaking === "processing"}
            >
              {speaking === "recording" ? "Остановить запись" : speaking === "processing" ? "Проверяем..." : "Записать голос"}
            </button>
            <button type="button" onClick={submitSpeaking} disabled={speaking === "recording" || speaking === "processing"} className="play-btn play-btn--primary">Отправить на проверку</button>
          </div>
          {speaking === "recording" && <div className="play-form-note">Идёт запись... нажмите «Остановить запись», затем «Отправить на проверку».</div>}
          {speechError && <div className="play-form-error">{speechError}</div>}
          <textarea className="play-input" placeholder="Транскрипт/ответ" value={transcript} onChange={(e) => setTranscript(e.target.value)} />
        </div>
      )}

      {last && (
        <div className="play-form-note">Последний ответ: {typeof last.answer?.value === "string" ? last.answer.value : JSON.stringify(last.answer)} · {last.isCorrect === null ? "На проверке/без автопроверки" : last.isCorrect ? "Верно" : "Неверно"} · +{last.score}</div>
      )}
    </section>
  );
}
