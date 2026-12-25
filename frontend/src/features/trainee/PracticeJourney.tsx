import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { LESSON, LESSON_FIELDS, PORTFOLIO, STEPS, compose, parse, stepDone, type Values } from "./own-documents";
import { button, field, primary, useDraft, useOwnDocuments } from "./use-own-documents";

type Open = { open: boolean; id?: string; topic: string; step: number; values: Values };
const NONE: Open = { open: false, id: undefined, topic: "", step: 0, values: {} };

/** One lesson from plan to improvement, kept as a private document. */
export function PracticeJourney({ onStudio }: { onStudio: () => void }) {
  const { all, list, save } = useOwnDocuments(LESSON);
  const [lesson, setLesson] = useDraft<Open>("lesson", NONE), [saved, setSaved] = useState(false);
  const change = (d: Partial<Open>) => { setSaved(false); setLesson((l) => ({ ...l, ...d })); };
  const load = useMutation({ mutationFn: workspaceApi.document, onSuccess: (d) => setLesson({ open: true, id: d.id, topic: d.title.slice(LESSON.length), step: 0, values: parse(LESSON_FIELDS, d.body) }) });
  const portfolio = useMutation({
    mutationFn: async () => {
      const parts: string[] = [];
      for (const d of list) { const full = await workspaceApi.document(d.id); parts.push(`# ${d.title.slice(LESSON.length)}\n\n${full.body}`); }
      const body = parts.join("\n\n");
      if (body.length > 50000) throw new Error("Your lessons are too long for one portfolio. Shorten some, or print them one at a time from My documents.");
      await save.mutateAsync({ type_code: "PORTFOLIO_TEMPLATES", title: `${PORTFOLIO}, ${new Date().toLocaleDateString("en-KE")}`, body });
    },
  });
  const keep = () => save.mutate({ id: lesson.id, type_code: "REFLECTION_JOURNALS", title: LESSON + lesson.topic.trim(), body: compose(LESSON_FIELDS, lesson.values) },
    { onSuccess: (d) => { setLesson((l) => ({ ...l, id: d.id })); setSaved(true); } });
  const error = all.error ?? load.error ?? portfolio.error ?? save.error;
  const step = STEPS[lesson.step] ?? STEPS[0];
  return (
    <section aria-label="Practice journey" className="space-y-4 rounded-xl border bg-white p-4">
      <div>
        <h2 className="text-lg font-semibold">Practice journey</h2>
        <p className="mt-1 text-sm text-slate-600">Take each lesson from plan to improvement. Your finished lessons become your portfolio.</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, error instanceof Error && !("isAxiosError" in error) ? error.message : "Your lesson could not be updated.")}</p>}
      {!lesson.open ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button className={primary} onClick={() => { setSaved(false); setLesson({ ...NONE, open: true }); }}>Start a lesson</button>
            {list.length > 0 && <button className={button} disabled={portfolio.isPending} onClick={() => portfolio.mutate()}>{portfolio.isPending ? "Putting it together…" : "Make my portfolio"}</button>}
          </div>
          {portfolio.isSuccess && <p role="status" className="text-sm">Your portfolio is in My documents, ready to print.</p>}
          {list.length > 0 && (
            <ul className="divide-y rounded-lg border">
              {list.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <span className="min-w-0 break-words font-medium">{d.title.slice(LESSON.length)}</span>
                  <button className={button} aria-label={`Continue ${d.title.slice(LESSON.length)}`} disabled={load.isPending} onClick={() => { setSaved(false); load.mutate(d.id); }}>Continue</button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); keep(); }}>
          <label className="block text-sm font-medium">Lesson topic<input className={field} required maxLength={150} value={lesson.topic} onChange={(e) => change({ topic: e.target.value })} /></label>
          <ol aria-label="Lesson steps" className="flex flex-wrap gap-2">
            {STEPS.map((s, i) => (
              <li key={s.title}><button type="button" aria-current={i === lesson.step ? "step" : undefined} onClick={() => change({ step: i })}
                className={`min-h-11 rounded-lg border px-3 text-sm ${i === lesson.step ? "border-[#101820] bg-[#101820] text-white" : "bg-white"}`}>{i + 1}. {s.title}{stepDone(s, lesson.values) && <span aria-label="started"> ✓</span>}</button></li>
            ))}
          </ol>
          <p className="text-sm text-slate-600">{step.about}</p>
          {step.title === "Teach" && <button type="button" className={button} onClick={onStudio}>Open the Microteaching studio</button>}
          {step.fields.map((f) => (
            <label key={f.key} className="block text-sm font-medium">{f.label}
              <textarea className={field} rows={f.rows ?? 3} maxLength={3000} placeholder={f.hint} value={lesson.values[f.key] ?? ""} onChange={(e) => { const text = e.target.value; setSaved(false); setLesson((l) => ({ ...l, values: { ...l.values, [f.key]: text } })); }} />
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <button className={primary} disabled={save.isPending || !lesson.topic.trim()}>{save.isPending ? "Saving…" : "Save lesson"}</button>
            {lesson.step < STEPS.length - 1 && <button type="button" className={button} onClick={() => change({ step: lesson.step + 1 })}>Next: {STEPS[lesson.step + 1].title}</button>}
            <button type="button" className={button} onClick={() => (saved || !Object.values(lesson.values).some(Boolean) || window.confirm("Close this lesson? Changes you have not saved will be lost.")) && setLesson(NONE)}>Close</button>
            {saved && <span role="status" className="text-sm">Saved</span>}
          </div>
        </form>
      )}
    </section>
  );
}
