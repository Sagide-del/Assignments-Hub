import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Check, CircleAlert, Lightbulb, Minus, PenLine, Printer, X } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeExamApi } from "../../../api/trainee-exam.api";
import { traineeTopicApi, type Effect, type OpenTopic, type Recalled } from "../../../api/trainee-topic.api";
import { button, useDraft } from "../use-own-documents";
import { printSheet } from "./print";
import { day, stagePath } from "./words";

export interface Part { t: OpenTopic; colour: string; tint: string; onWork: (t: OpenTopic) => void }
const strong = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-[15px] font-semibold text-white disabled:opacity-40", Failed = ({ e }: { e: unknown }) => (e ? <p role="alert" className="mt-3 text-sm text-red-700">{apiErrorMessage(e, "That could not be saved. Please try again.")}</p> : null);

const EFFECT: Record<Effect, { label: string; className: string; icon: typeof Check }> = { KEEPS: { label: "Keeps the objective", className: "text-[#2F6B1F]", icon: Check }, LOWERS: { label: "Lowers the objective", className: "text-[#8A5A00]", icon: Minus }, BLOCKS: { label: "The barrier is still there", className: "text-[#A3281C]", icon: X } };
export function Decisions({ t, colour, tint, onWork }: Part) {
  const [at, setAt] = useState(() => Math.max(0, t.cases.findIndex((c) => !c.picked)));
  return <div>{t.cases.length > 1 && <div className="mb-4 flex flex-wrap gap-2">{t.cases.map((c, i) => <button key={c.title} aria-current={i === at ? "true" : undefined} onClick={() => setAt(i)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border-2 bg-white px-4 text-sm font-semibold" style={{ borderColor: i === at ? colour : "#E2E8F0" }}>{c.picked && <Check size={16} style={{ color: colour }} aria-label="Decided" />}{c.title}</button>)}</div>}<Decision key={at} t={t} at={at} colour={colour} tint={tint} onWork={onWork} /></div>;
}
function Decision({ t, at, colour, tint, onWork }: Part & { at: number }) {
  const c = t.cases[at], [picked, setPicked] = useState<number[]>(c.picked ?? []), [again, setAgain] = useState(false), done = !!c.picked && !again;
  const save = useMutation({ mutationFn: () => traineeTopicApi.decide(t.id, at, picked), onSuccess: (r) => { onWork(r); setAgain(false); } });
  const right = c.choices.filter((x) => x.effect === "KEEPS").length, hit = done ? picked.filter((i) => c.choices[i].effect === "KEEPS").length : 0, wrong = done ? picked.length - hit : 0;
  return (
    <section aria-label={c.title} className="overflow-hidden rounded-lg border bg-white lg:grid lg:grid-cols-[1fr_1.25fr]">
      <div className="p-5 sm:p-6" style={{ background: tint }}><h2 className="text-xl font-semibold tracking-tight">{c.title}</h2><p className="mt-3 text-[15px] leading-7">{c.situation}</p><p className="mt-4 border-l-[3px] pl-4 text-[15px] leading-7" style={{ borderColor: colour }}><b className="block text-sm font-semibold">The objective must stay the same</b>{c.objective}</p></div>
      <div className="p-5 sm:p-6">
        {done ? <p role="status" className="mb-4 text-[15px] font-semibold leading-6">{wrong === 0 && hit === right ? "You found every action that keeps the objective." : `You chose ${hit} of the ${right} actions that keep the objective${wrong ? `, and ${wrong} that ${wrong === 1 ? "does" : "do"} not` : ""}. Read why.`}</p> : <p className="mb-4 text-[15px] font-semibold">What would you do? Choose every action that removes the barrier and keeps the objective.</p>}
        <ul className="space-y-2.5">{c.choices.map((x, i) => { const on = picked.includes(i), e = done ? EFFECT[x.effect!] : null; return (
          <li key={x.text}>{e ? <div className="rounded-md border p-3.5" style={on ? { borderColor: "#101820" } : undefined}><p className="flex gap-3 text-[15px] leading-6"><e.icon size={19} strokeWidth={2.6} className={`mt-0.5 shrink-0 ${e.className}`} /><span>{x.text}{on && <b className="ml-2 whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold">You chose this</b>}</span></p><p className="mt-1.5 pl-8 text-sm leading-6 text-slate-700"><b className={`font-semibold ${e.className}`}>{e.label}. </b>{x.why}</p></div>
            : <label className="flex cursor-pointer gap-3 rounded-md border p-3.5 text-[15px] leading-6 hover:border-slate-400" style={on ? { borderColor: colour, background: tint } : undefined}><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: colour }} checked={on} onChange={() => setPicked(on ? picked.filter((n) => n !== i) : [...picked, i])} />{x.text}</label>}</li>); })}</ul>
        {done ? <button className={`${button} mt-4`} onClick={() => { setPicked([]); setAgain(true); }}>Decide again</button> : <button className={`${strong} mt-4`} style={{ background: colour }} disabled={!picked.length || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Checking…" : "Check my decision"}</button>}
        <Failed e={save.error} />
      </div>
    </section>
  );
}

export function Clinic({ t, at, colour, tint, onWork }: Part & { at: number }) {
  const q = t.clinic[at], [draft, setDraft] = useDraft(`clinic-${t.id}-${at}`, { text: q.mine?.text ?? "" }), [model, setModel] = useState(false), f = q.mine?.feedback, words = draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0, changed = draft.text !== q.mine?.text;
  const save = useMutation({ mutationFn: () => traineeTopicApi.answer(t.id, at, draft.text), onSuccess: onWork });
  return (
    <section aria-label="Exam Answer Clinic" className="overflow-hidden rounded-lg border bg-white">
      <div className="border-b p-5 sm:px-6"><p className="text-sm text-slate-600">{q.marks} marks</p><h3 className="mt-1 max-w-3xl text-lg font-semibold leading-7">{q.question}</h3><p className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-600">Build your answer:</span>{q.structure.map((s, i) => { const ok = f?.found.some((x) => x.name === s); return <span key={s} className="inline-flex items-center gap-1.5">{i > 0 && <span className="mr-1 text-slate-400" aria-hidden="true">→</span>}<b className="inline-flex min-h-8 items-center gap-1.5 rounded px-2.5 font-semibold" style={ok ? { background: colour, color: "#fff" } : { background: tint, color: colour }}>{ok && <Check size={14} strokeWidth={3} aria-label="Found" />}{s}</b></span>; })}</p></div>
      <div className={f ? "lg:grid lg:grid-cols-[1.1fr_1fr]" : ""}>
        <div className="p-5 sm:p-6"><label className="text-sm font-semibold" htmlFor={`clinic-${at}`}>Your answer</label><textarea id={`clinic-${at}`} rows={7} maxLength={4000} className="mt-2 w-full rounded-md border border-slate-300 p-4 !text-[16px] !leading-8" value={draft.text} onChange={(e) => { save.reset(); setDraft({ text: e.target.value }); }} placeholder="Write as you would in the exam." /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><span className="text-sm tabular-nums text-slate-600">{words} {words === 1 ? "word" : "words"}</span><button className={strong} style={{ background: colour }} disabled={words < 5 || save.isPending || (!!f && !changed)} onClick={() => save.mutate()}>{save.isPending ? "Checking…" : f ? "Check my new answer" : "Check my answer"}</button></div><Failed e={save.error} />
          <p className="mt-4 text-xs leading-5 text-slate-500">Your answer is checked on Assignment Hub against a marking guide. It is not sent to an AI service.</p></div>
        {f && <div className="space-y-5 border-t bg-slate-50/70 p-5 sm:p-6 lg:border-l lg:border-t-0" role="status">
          <div><h4 className="flex items-center gap-2 text-sm font-semibold"><Check size={17} strokeWidth={2.6} className="text-[#2F6B1F]" />What you did well</h4>{f.found.length ? <ul className="mt-2 space-y-2 text-[15px] leading-6">{f.found.map((x) => <li key={x.name}><b className="font-semibold">{x.name}. </b>You wrote: <q>{x.quote}</q></li>)}</ul> : <p className="mt-2 text-[15px] leading-6">You have started. None of the {q.structure.length} parts is clear yet, so use the questions below.</p>}</div>
          {(f.missing.length > 0 || f.vague.length > 0) && <div><h4 className="flex items-center gap-2 text-sm font-semibold"><CircleAlert size={17} className="text-[#8A5A00]" />What is missing</h4><ul className="mt-2 space-y-2 text-[15px] leading-6">{f.missing.map((x) => <li key={x.name}><b className="font-semibold">{x.name}. </b>{x.hint}</li>)}{f.vague.length > 0 && <li><b className="font-semibold">Too general. </b>{f.vague.map((v, i) => <span key={v}>{i > 0 && ", "}<q>{v}</q></span>)} could mean anything. Name the exact thing.</li>}</ul></div>}
          {!f.missing.length && <p className="rounded-md p-3 text-[15px] font-medium leading-6" style={{ background: tint }}>Every part is there. Now compare it with the strong answer. Is each of your points true and clear?</p>}
          <div><button className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4" aria-expanded={model} onClick={() => setModel(!model)}>{model ? "Hide the strong answer" : "Compare with a strong answer"}</button>{model && <><p className="mt-2 rounded-md border bg-white p-4 text-[15px] leading-7">{q.model}</p><h4 className="mt-4 text-sm font-semibold">Common errors</h4><ul className="mt-1 list-disc space-y-1 pl-5 text-[15px] leading-6">{q.errors!.map((e) => <li key={e}>{e}</li>)}</ul></>}</div>
          <p className="flex gap-2 text-sm leading-6 text-slate-700"><PenLine size={17} className="mt-1 shrink-0" />{f.missing.length ? "Change your answer on this page and check it again." : "This check finds the parts of an answer. It does not prove that every sentence is correct, and it gives no mark."}</p>
        </div>}
      </div>
    </section>
  );
}

export function Worksheet({ t, colour, tint }: { t: OpenTopic; colour: string; tint: string }) {
  const [shown, setShown] = useState<Record<number, number>>({}), [hints, setHints] = useState<number[]>([]);
  return (
    <section id="worksheet" aria-label="Worksheet" className="rounded-lg border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5 sm:px-6"><div><h2 className="text-lg font-semibold">Worksheet</h2><p className="text-sm text-slate-600">It gets harder as you go. Work on paper first, then open the solution one step at a time.</p></div><button className={button} onClick={() => printSheet({ tint, title: t.topic, meta: `${t.subject}. Revision worksheet`, colour, intro: "Work from the first question to the last. The worked answers are on their own page.", items: t.sheet.map((q) => ({ question: q.question, lines: 3, answer: q.solution })) })}><Printer size={17} className="mr-2" />Print or save as PDF</button></div>
      <ol className="divide-y">{t.sheet.map((q, i) => { const n = shown[i] ?? 0, left = q.solution.length - n; return <li key={q.question} className="flex gap-4 p-5 sm:px-6"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white" style={{ background: colour }}>{i + 1}</span><div className="min-w-0 flex-1"><p className="max-w-3xl text-[15px] font-medium leading-7">{q.question}</p>{hints.includes(i) && <p className="mt-2 flex gap-2 text-sm leading-6 text-slate-700"><Lightbulb size={17} className="mt-0.5 shrink-0" />{q.hint}</p>}{n > 0 && <ol className="mt-3 max-w-3xl space-y-2 border-l-[3px] pl-4 text-[15px] leading-7" style={{ borderColor: colour }}>{q.solution.slice(0, n).map((s) => <li key={s}>{s}</li>)}</ol>}<div className="mt-2 flex flex-wrap gap-x-5">{!hints.includes(i) && !n && <button className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => setHints([...hints, i])}>Give me a hint</button>}{left > 0 && <button className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => setShown({ ...shown, [i]: n + 1 })}>{n ? "Show the next step" : "Show the first step"}</button>}</div></div></li>; })}</ol>
    </section>
  );
}

export function ExamPractice({ t, colour }: { t: OpenTopic; colour: string }) {
  const go = useNavigate(), start = useMutation({ mutationFn: () => traineeExamApi.start({ subject: t.subject, kind: "FOCUS", topics: t.exam_topics }), onSuccess: (p) => go(`/trainee/exams?subject=${encodeURIComponent(t.subject)}&paper=${p.id}`) });
  return <section aria-label="Exam practice" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-white p-5 sm:px-6"><div><h2 className="text-lg font-semibold">Exam practice</h2><p className="max-w-xl text-sm leading-6 text-slate-600">{t.exam_topics.length ? "Short practice on this topic, marked at once, with a reason for every answer. For a timed paper, take the full exam." : "Marked questions for this topic have not been published yet."}</p></div>{t.exam_topics.length > 0 && <button className={strong} style={{ background: colour }} disabled={start.isPending} onClick={() => start.mutate()}>{start.isPending ? "Preparing…" : "Practise this topic"}</button>}<Failed e={start.error} /></section>;
}

const SAID: [Recalled, string][] = [["FORGOT", "I forgot"], ["PARTLY", "Partly"], ["KNEW", "I knew it"]];
export function Master({ t, colour, tint, onWork, onCard }: Part & { onCard: (stage: string) => void }) {
  const [running, setRunning] = useState(false), [at, setAt] = useState(0), [open, setOpen] = useState(false), [answers, setAnswers] = useState<Record<number, Recalled>>({}), q = t.recall[at];
  const save = useMutation({ mutationFn: (a: Record<number, Recalled>) => traineeTopicApi.recall(t.id, a), onSuccess: (r) => { onWork(r); setRunning(false); } });
  const begin = () => { setAt(0); setOpen(false); setAnswers({}); save.reset(); setRunning(true); }, say = (a: Recalled) => { const next = { ...answers, [at]: a }; setAnswers(next); if (at === t.recall.length - 1) save.mutate(next); else { setAt(at + 1); setOpen(false); } };
  if (running) return (
    <section aria-label="Recall" className="mx-auto max-w-2xl rounded-lg border bg-white"><div className="flex gap-1.5 p-4" role="img" aria-label={`Question ${at + 1} of ${t.recall.length}`}>{t.recall.map((_, i) => <i key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < at || (i === at && open) ? colour : "#DCE2E8" }} />)}</div>
      <div className="px-5 pb-6 pt-4 sm:px-10 sm:pb-10"><p className="text-xl font-semibold leading-8 sm:text-2xl sm:leading-9">{q.question}</p>{open ? <><p className="mt-5 rounded-md p-4 text-[17px] leading-8" style={{ background: tint }}>{q.answer}</p><p className="mt-6 text-sm font-semibold">Be honest. How well did you know it?</p><div className="mt-2 grid grid-cols-3 gap-2">{SAID.map(([k, label]) => <button key={k} disabled={save.isPending} className="min-h-12 rounded-lg border-2 text-[15px] font-semibold hover:border-slate-500 disabled:opacity-50" onClick={() => say(k)}>{label}</button>)}</div></> : <><p className="mt-4 text-[15px] text-slate-600">Say the answer aloud, or write it down.</p><button className={`${strong} mt-5`} style={{ background: colour }} onClick={() => setOpen(true)}>Show the answer</button></>}<Failed e={save.error} />{save.error ? <button className={`${button} mt-2`} onClick={() => save.mutate(answers)}>Save again</button> : null}</div></section>);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section aria-label="Recall" className="rounded-lg border bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">{t.due ? "Recall again" : "Recall from memory"}</h2><p className="mt-1 text-[15px] leading-7 text-slate-700">{t.recall.length} short questions with no options. Trying to remember is what makes it last.</p>{t.due && <p className="mt-3 rounded-md p-3 text-[15px] font-medium" style={{ background: tint }}>{new Date(t.due) <= new Date() ? "This topic is due for review today." : `Next review: ${day(t.due)}.`}</p>}<button className={`${strong} mt-5`} style={{ background: colour }} onClick={begin}>{t.due ? "Review now" : "Start recall"}</button></section>
      <section aria-label="Go back to" className="rounded-lg border bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Go back to</h2>{t.weak.length ? <ul className="mt-2 divide-y">{t.weak.map((w) => <li key={`${w.stage}${w.card}`}><button className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-[15px]" onClick={() => onCard(stagePath(t.id, w.stage, String(w.card)))}><span>{w.title}</span><span className="shrink-0 text-sm font-semibold underline" style={{ color: colour }}>{w.stage === "UNDERSTAND" ? "Read again" : w.stage === "APPLY" ? "Decide again" : "Rewrite"}</span></button></li>)}</ul> : <p className="mt-2 text-[15px] leading-7 text-slate-700">{t.due ? "Nothing. Your recall, decisions and written answer show no gap today." : "Your weak points will be listed here, taken from your recall, your decisions and your written answer."}</p>}</section>
    </div>
  );
}
