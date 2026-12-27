import { useAuthStore } from "../../../store/auth.store";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Printer } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { cslLogbookApi, type CslProject, type CslProjectView, type CslStep } from "../../../api/csl-logbook.api";
import { PROJECT_STATUS, dark, dayText, field, outline, panel } from "./shared";

const LEAST = 20;
const NOTE: Partial<Record<CslProject["status"], string>> = {
  PLAN_SENT: "Wait for your teacher to approve the plan before you start work in the community.",
  ACTIVE: "Your teacher approved the plan. Do the work, log your hours, then write the report below.",
  REPORT_SENT: "Your teacher is reading your report.",
  COMPLETE: "Your teacher accepted the report. This project is now part of your logbook.",
};

export function ProjectView({ view, queryKey, onDirty }: { view: CslProjectView; queryKey: unknown[]; onDirty: (dirty: boolean) => void }) {
  const cache = useQueryClient(), { project, steps } = view, status = project?.status ?? "PLANNING";
  const [title, setTitle] = useState(project?.title ?? ""), [answers, setAnswers] = useState(project?.answers ?? {}), [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState<"" | "save" | "send">(""), [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const learner = useAuthStore((s) => s.user);
  const part = status === "PLANNING" ? "PLAN" : status === "ACTIVE" ? "REPORT" : null;
  const filled = (s: CslStep) => (answers[s.key]?.trim().length ?? 0) >= LEAST;
  const mine = steps.filter((s) => s.part === part), ready = title.trim().length >= 3 && mine.every(filled);

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const keep = (p: CslProject) => { cache.setQueryData<CslProjectView>(queryKey, (v) => v && { ...v, project: p }); setTitle(p.title); setAnswers(p.answers); setDirty(false); };
  async function act(kind: "save" | "send") {
    setBusy(kind); setMessage(null);
    try {
      if (dirty || !project) keep(await cslLogbookApi.saveProject({ title: title.trim(), answers, revision: project?.revision }));
      if (kind === "send") keep(await cslLogbookApi.sendProject());
      setMessage({ bad: false, text: kind === "send" ? "Sent to your teacher." : "Saved." });
    } catch (e) {
      setMessage({ bad: true, text: apiErrorMessage(e, "Could not save. Your writing is still on this page. Try again.") });
    } finally { setBusy(""); }
  }
  return (
    <div className="csl-project space-y-4">
      <p className="hidden text-sm text-[#101820] print:block"><b className="font-semibold">{learner?.name}</b> · {learner?.grade} · Community Service Learning project{title ? `: ${title}` : ""}</p>
      <section aria-label="Project progress" className={`${panel} !mt-0 p-4 print:!mt-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-semibold text-[#101820]">Grade {view.grade} community project</h2><p className="mt-0.5 text-sm text-slate-700">{PROJECT_STATUS[status]}{project?.sent_at && !part ? ` · sent ${dayText(project.sent_at)}` : ""}</p></div>
          {project ? <button type="button" onClick={() => window.print()} className={`${outline} print:hidden`}><Printer size={16} aria-hidden="true" />Print</button> : null}
        </div>
        <ol className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4 lg:grid-cols-7">
          {steps.map((s, i) => { const done = filled(s); return <li key={s.key} className={`border-t-2 pt-2 leading-snug ${done ? "border-[#8ea60d] text-[#101820]" : "border-slate-200 text-slate-600"}`}><span className="flex items-center gap-1 text-xs tabular-nums">{done ? <Check size={12} aria-label="Written" /> : null}Step {i + 1}</span>{s.title}</li>; })}
        </ol>
        {NOTE[status] ? <p className="mt-3 border-l-4 border-l-[#a3bd12] pl-3 text-sm leading-6 text-slate-800">{NOTE[status]}</p> : null}
        {project?.feedback ? <p className="mt-3 border-l-4 border-l-[#101820] pl-3 text-sm leading-6 text-slate-800"><b className="font-semibold">Your teacher said:</b> {project.feedback}</p> : null}
        {part && !view.has_reviewer ? <p className="mt-3 border-l-4 border-l-amber-500 pl-3 text-sm leading-6 text-slate-800">No teacher is linked to your class yet, so you cannot send this for approval. You can still write it, save it and print it. Agree the plan with a teacher or parent before you start.</p> : null}
      </section>
      <section className={panel}>
        <label className="block p-4 text-sm font-semibold text-[#101820] print:hidden">Project title
          <input maxLength={120} disabled={part !== "PLAN" || !!busy} value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} placeholder="Example: Clean water at our school tap" className={field} /></label>
        {steps.map((s, i) => {
          const locked = s.part !== part, value = answers[s.key] ?? "";
          if (s.part === "REPORT" && part === "PLAN") return null;
          return (
            <div key={s.key} className="border-t border-slate-200 p-4">
              <label htmlFor={`csl-${s.key}`} className="font-semibold text-[#101820]">{i + 1}. {s.title}</label>
              <p id={`csl-${s.key}-help`} className="mt-0.5 text-sm leading-6 text-slate-700 print:hidden">{s.help} <span className="text-slate-600">Curriculum topic {s.subStrand}.</span></p>
              {locked ? <p className="mt-2 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-900 [overflow-wrap:anywhere]">{value || "Not written yet."}</p>
                : <><textarea id={`csl-${s.key}`} aria-describedby={`csl-${s.key}-help`} rows={4} maxLength={3000} disabled={!!busy} value={value} onChange={(e) => { setAnswers({ ...answers, [s.key]: e.target.value }); setDirty(true); }} className={`${field} resize-y leading-6 print:hidden`} /><p className="hidden whitespace-pre-wrap text-sm leading-6 print:block">{value}</p></>}
            </div>
          );
        })}
      </section>
      {part ? (
        <section aria-label="Your work" className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-3 border-t border-slate-300 bg-white px-4 py-3 print:hidden md:mx-0 md:rounded-t-xl md:border-x">
          <p role={message?.bad ? "alert" : "status"} className={`min-w-0 basis-full text-sm sm:flex-1 sm:basis-48 ${message?.bad ? "font-semibold text-red-700" : "text-slate-700"}`}>{message?.text ?? (dirty ? "Not saved yet" : ready ? "Ready to send" : `${mine.filter(filled).length} of ${mine.length} steps written`)}</p>
          <button type="button" className={`${outline} flex-1 sm:flex-none`} disabled={!!busy || (!dirty && !!project)} onClick={() => void act("save")}>{busy === "save" ? "Saving…" : "Save"}</button>
          {view.has_reviewer ? <button type="button" className={`${dark} flex-1 sm:flex-none`} disabled={!!busy || !ready} onClick={() => void act("send")}>{busy === "send" ? "Sending…" : part === "PLAN" ? "Send plan to teacher" : "Send report to teacher"}</button> : null}
        </section>
      ) : null}
      {view.earlier.map((p) => (
        <details key={p.id} className={`${panel} px-4 py-3 print:hidden`}>
          <summary className="cursor-pointer text-sm font-semibold text-[#101820]">Grade {p.grade} project: {p.title || "Untitled"} ({PROJECT_STATUS[p.status].toLowerCase()})</summary>
          <dl className="mt-3 space-y-3 text-sm leading-6">{p.steps.filter((s) => p.answers[s.key]).map((s) => <div key={s.key}><dt className="font-semibold text-[#101820]">{s.title}</dt><dd className="whitespace-pre-wrap text-slate-800 [overflow-wrap:anywhere]">{p.answers[s.key]}</dd></div>)}</dl>
        </details>
      ))}
    </div>
  );
}
