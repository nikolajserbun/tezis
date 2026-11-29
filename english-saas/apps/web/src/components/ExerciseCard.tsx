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
    <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
      <div className="text-sm text-slate-500">{exercise.type} · {exercise.points} балл(ов)</div>
      <h2 className="mt-1 text-lg font-semibold">{exercise.prompt}</h2>

      {p.type === "SINGLE_CHOICE" && (
        <div className="mt-4 space-y-2">
          {p.options.map((o: any) => (
            <label key={o.id} className="flex items-center gap-2 rounded-lg border px-3 py-2"><input type="radio" name={`q-${exercise.id}`} onChange={() => setAnswer({ value: o.id })} /> <span>{o.text}</span></label>
          ))}
          <button onClick={submit} className="mt-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "MULTIPLE_CHOICE" && (
        <div className="mt-4 space-y-2">
          {p.options.map((o: any) => {
            const values: string[] = answer.values ?? [];
            const checked = values.includes(o.id);
            return (
              <label key={o.id} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                <input type="checkbox" checked={checked} onChange={(e) => {
                  const next = e.target.checked ? [...values, o.id] : values.filter((v) => v !== o.id);
                  setAnswer({ values: next });
                }} />
                <span>{o.text}</span>
              </label>
            );
          })}
          <button onClick={submit} className="mt-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "FILL_GAP" && (
        <div className="mt-4 space-y-2">
          <div className="text-sm text-slate-600">{p.text}</div>
          <input className="w-full rounded-lg border px-3 py-2" placeholder="Ваш ответ" onChange={(e) => setAnswer({ value: e.target.value })} />
          <button onClick={submit} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "MATCHING" && (
        <div className="mt-4 space-y-2">
          {p.pairs.map((pair: any, idx: number) => (
            <div key={idx} className="grid grid-cols-2 gap-2 items-center">
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">{pair.left}</div>
              <select className="rounded-lg border px-3 py-2 text-sm" defaultValue="" onChange={(e) => {
                const pairs = Array.isArray(answer.pairs) ? [...answer.pairs] : p.pairs.map((pp: any) => ({ left: pp.left, right: "" }));
                pairs[idx] = { left: pair.left, right: e.target.value };
                setAnswer({ pairs });
              }}>
                <option value="" disabled>Выберите...</option>
                {p.pairs.map((pp: any) => <option key={pp.right} value={pp.right}>{pp.right}</option>)}
              </select>
            </div>
          ))}
          <button onClick={submit} className="mt-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "LISTENING" && (
        <div className="mt-4 space-y-3">
          <audio controls src={p.audioUrl} className="w-full" />
          <div className="text-sm text-slate-700">{p.question}</div>
          {p.options.map((o: any) => (
            <label key={o.id} className="flex items-center gap-2 rounded-lg border px-3 py-2"><input type="radio" name={`q-${exercise.id}`} onChange={() => setAnswer({ value: o.id })} /> <span>{o.text}</span></label>
          ))}
          <button onClick={submit} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "ORDERING" && (
        <div className="mt-4 space-y-2">
          <div className="text-sm text-slate-600">Укажите порядок (индексы через запятую, например 1,0,2,3):</div>
          <div className="rounded-lg bg-slate-50 p-3 text-sm">Элементы: {p.items.map((it: string, i: number) => <span key={i} className="mr-2 inline-block rounded bg-white px-2 py-1 border">[{i}] {it}</span>)}</div>
          <input className="w-full rounded-lg border px-3 py-2" placeholder="1,0,2,3" onChange={(e) => {
            const order = e.target.value.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
            setAnswer({ order });
          }} />
          <button onClick={submit} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Ответить</button>
        </div>
      )}

      {p.type === "SPEAKING_PROMPT" && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl bg-slate-50 p-4 text-sm"><b>Целевая фраза:</b> {p.targetText ?? exercise.prompt}</div>
          <div className="text-sm text-slate-600">Запишите голос: аудио отправится в `/api/speech/assess` (Gemini при настроенном ключе, иначе mock). Можно поправить транскрипт вручную.</div>
          <div className="flex gap-2">
            <button
              className="rounded-lg border px-3 py-2 text-sm"
              onClick={speaking === "recording" ? stopRecording : startRecording}
              disabled={speaking === "processing"}
            >
              {speaking === "recording" ? "Остановить запись" : speaking === "processing" ? "Проверяем..." : "Записать голос"}
            </button>
            <button onClick={submitSpeaking} disabled={speaking === "recording" || speaking === "processing"} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Отправить на проверку</button>
          </div>
          {speaking === "recording" && <div className="text-xs text-amber-700">Идёт запись... нажмите «Остановить запись», затем «Отправить на проверку».</div>}
          {speechError && <div className="text-xs text-red-600">{speechError}</div>}
          <textarea className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="Транскрипт/ответ" value={transcript} onChange={(e) => setTranscript(e.target.value)} />
        </div>
      )}

      {last && (
        <div className="mt-4 text-sm text-slate-600">Последний ответ: {typeof last.answer?.value === "string" ? last.answer.value : JSON.stringify(last.answer)} · {last.isCorrect === null ? "На проверке/без автопроверки" : last.isCorrect ? "Верно" : "Неверно"} · +{last.score}</div>
      )}
    </section>
  );
}
