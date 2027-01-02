import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronDown, Save, Target } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeExamApi, type Band, type MarkedPaper, type Mastery } from "../../../api/trainee-exam.api";
import { button, primary, useOwnDocuments } from "../use-own-documents";
import { QuestionReview } from "./QuestionView";
import { LEVEL, STATE, SURE, VERDICT } from "./words";

const Cell = ({ band, name }: { band: Band; name: string }) => <div className={`rounded-lg px-3 py-2 ${band.answers ? STATE[band.state].tone : "bg-slate-50 text-slate-400"}`}><p className="text-xs md:hidden">{name}</p>{band.answers ? band.state === "UNKNOWN" ? <p className="text-xs leading-5">1 answer so far</p> : <p className="text-sm font-semibold">{band.percent}% <span className="text-xs font-normal">{STATE[band.state].label}</span></p> : <p className="text-sm">Not tested</p>}</div>;
/** Topics down the side; knowing and using across. This is the heart of the results. */
export function MasteryMap({ mastery, picked, onPick }: { mastery: Mastery; picked?: string[]; onPick?: (topic: string) => void }) {
  const strands = [...new Set(mastery.topics.map((t) => t.strand))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return (
    <div className="space-y-5">
      <div className="hidden grid-cols-[minmax(0,1fr)_10rem_10rem] gap-2 px-1 text-xs font-medium text-slate-500 md:grid"><span>Topic</span><span>Knowing</span><span>Using with learners</span></div>
      {strands.map((s) => <section key={s} className="!mt-3"><h3 className="text-sm font-semibold text-slate-500">{s.replace(/^[\d.]+\s*/, "")}</h3><ul className="mt-2 divide-y rounded-xl border bg-white">{mastery.topics.filter((t) => t.strand === s).map((t) => (
        <li key={t.topic} className="grid grid-cols-2 items-center gap-2 p-3 md:grid-cols-[minmax(0,1fr)_10rem_10rem]">
          {onPick ? <label className="col-span-2 flex min-h-11 items-center gap-3 text-sm font-medium md:col-span-1"><input type="checkbox" className="h-5 w-5 shrink-0 accent-[#101820]" checked={picked!.includes(t.topic)} onChange={() => onPick(t.topic)} />{t.topic}</label> : <p className="col-span-2 text-sm font-medium md:col-span-1">{t.topic}</p>}
          <Cell band={t.knowing} name="Knowing" /><Cell band={t.using} name="Using with learners" /></li>
      ))}</ul></section>)}
    </div>
  );
}

const DOC = "Exam results: ";
export function Results({ paper, onHome, onPractise, starting }: { paper: MarkedPaper; onHome: () => void; onPractise: (topics: string[]) => void; starting: boolean }) {
  const client = useQueryClient(), { save } = useOwnDocuments(DOC), [filter, setFilter] = useState<"fix" | "all">("fix"), [open, setOpen] = useState<string | null>(null);
  const scored = paper.questions.filter((q) => q.kind !== "WRITTEN"), written = paper.questions.find((q) => q.kind === "WRITTEN"), fix = scored.filter((q) => q.verdict !== "KNOWN"), list = filter === "fix" ? fix : scored;
  const tick = useMutation({ mutationFn: (ticks: number[]) => traineeExamApi.selfMark(paper.id, ticks), onSuccess: (p) => client.setQueryData(["trainee-exam", paper.id], p) });
  const ticks = tick.isPending ? tick.variables : paper.ticks;
  const sure = paper.confidence.find((c) => c.sure === "CERTAIN")!, own = written && paper.answers[written.code]?.text?.trim();
  const report = () => save.mutate({ type_code: "SELF_ASSESSMENTS", title: `${DOC}${paper.subject}, ${new Date(paper.finished_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`, body: [
    `## Result\n${paper.percent}% of the marks on ${scored.length} questions. This is a practice paper, not a KNEC result.`,
    `## What to do next\n${paper.advice.map((a) => `- ${a.title}: ${a.detail}${a.topics.length ? ` Topics: ${a.topics.join(", ")}.` : ""}`).join("\n") || "- Take another full exam to test more topics."}`,
    `## Thinking levels\n${paper.mastery.levels.map((l) => `- ${LEVEL[l.level]}: ${l.percent}% (${l.answers} ${l.answers === 1 ? "question" : "questions"})`).join("\n")}`,
    `## Topics\n${paper.mastery.topics.map((t) => `- ${t.topic}: ${t.all.percent}% (${t.all.answers} ${t.all.answers === 1 ? "question" : "questions"})`).join("\n")}`,
    `## Confidence\n${paper.confidence.filter((c) => c.answers).map((c) => `- ${SURE.find(([k]) => k === c.sure)![1]}: right ${c.right} of ${c.answers} times`).join("\n") || "- Not recorded."}`,
    own ? `## My written answer\n${written!.case ?? ""}\n${written!.text}\n\n${own}\n\nMarked by me: ${paper.ticks.length} of ${written!.points!.length} points. Please check it.` : "",
  ].filter(Boolean).join("\n\n") });
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <section className="overflow-hidden rounded-2xl bg-[#101820] text-white">
        <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:items-center">
          <div><p className="text-sm text-slate-300">{paper.subject}, {paper.kind === "FULL" ? "full exam" : "topic practice"}</p><p className="mt-1 text-6xl font-semibold tabular-nums tracking-tight text-[#B5E61D]">{paper.percent}%</p><p className="text-sm text-slate-300">of the marks on {scored.length} questions</p></div>
          <ul className="space-y-2" aria-label="Thinking levels">{paper.mastery.levels.map((l) => <li key={l.level} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3 text-sm"><span>{LEVEL[l.level]}</span><span className="h-2.5 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-[#B5E61D]" style={{ width: `${l.percent}%` }} /></span><span className="text-right tabular-nums">{l.percent}%</span></li>)}</ul>
        </div>
        <p className="border-t border-white/10 px-6 py-3 text-xs leading-5 text-slate-300 sm:px-8">The bars leave out answers you said were guesses. This is practice, not a KNEC result.</p>
      </section>

      <section aria-label="What to do next" className="space-y-3">
        <h2 className="text-lg font-semibold">What to do next</h2>
        {paper.advice.length ? <ul className="grid gap-3 md:grid-cols-2">{paper.advice.map((a, i) => (
          <li key={a.title} className={`flex flex-col rounded-xl border bg-white p-5 ${i ? "" : "border-l-4 border-l-[#B5E61D]"}`}><h3 className="font-semibold">{a.title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{a.detail}</p>{a.topics.length > 0 && <p className="mt-2 text-sm">{a.topics.join(", ")}</p>}
            {a.topics.length > 0 && <button disabled={starting} className={`${i ? button : primary} mt-4 self-start`} onClick={() => onPractise(a.topics)}><Target size={17} className="mr-2" />Practise {a.topics.length === 1 ? "this topic" : "these topics"}</button>}</li>
        ))}</ul> : <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">You were right and sure on everything here. Take another full exam to test the topics you have not met yet.</p>}
        {sure.answers >= 3 && <p className="rounded-xl bg-slate-100 p-4 text-sm leading-6">When you were certain, you were right {sure.right} of {sure.answers} times.{sure.right / sure.answers < 0.7 ? " Slow down and check your reason before you choose." : sure.right / sure.answers >= 0.9 ? " You judge your own knowledge well." : ""}</p>}
      </section>

      {written && <section aria-label="Your written answer" className="rounded-2xl border bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Your written answer</h2>{written.case && <p className="mt-2 text-sm leading-6 text-slate-600">{written.case}</p>}<p className="mt-2 font-medium">{written.text}</p>
        {own ? <div className="mt-4 grid gap-5 lg:grid-cols-2"><p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-7">{own}</p>
          <fieldset disabled={tick.isPending}><legend className="text-sm font-semibold">Tick what your answer really covers</legend><div className="mt-2 space-y-1">{written.points!.map((p, i) => <label key={p} className="flex min-h-11 items-start gap-3 rounded-lg p-2 text-sm leading-6 hover:bg-slate-50"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#101820]" checked={ticks.includes(i)} onChange={() => tick.mutate(ticks.includes(i) ? ticks.filter((t) => t !== i) : [...ticks, i])} />{p}</label>)}</div><p className="mt-2 text-sm text-slate-600">{ticks.length} of {written.points!.length}, marked by you. It does not change your score.</p>{tick.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(tick.error, "That was not saved.")}</p>}</fieldset></div>
          : <div className="mt-3 text-sm"><p className="text-slate-600">You did not write an answer. A strong one covers:</p><ul className="mt-2 list-disc space-y-1 pl-5">{written.points!.map((p) => <li key={p}>{p}</li>)}</ul></div>}
        <p className="mt-4 rounded-lg bg-[#f7fbea] p-3 text-sm leading-6">{written.why}</p>
      </section>}

      <section aria-label="Your answers" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Your answers</h2><div className="flex gap-1 rounded-lg border bg-white p-1">{([["fix", `To fix (${fix.length})`], ["all", `All (${scored.length})`]] as const).map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)} className={`min-h-10 rounded-md px-3 text-sm font-medium ${filter === k ? "bg-[#101820] text-white" : ""}`}>{l}</button>)}</div></div>
        {list.length ? <ul className="space-y-2">{list.map((q) => { const on = open === q.code, v = VERDICT[q.verdict!]; return (
          <li key={q.code} className="overflow-hidden rounded-xl border bg-white"><button className="flex w-full items-start gap-3 p-4 text-left" aria-expanded={on} onClick={() => setOpen(on ? null : q.code)}><span className="min-w-0 flex-1"><span className="flex flex-wrap gap-2 text-xs"><span className={`rounded px-2 py-0.5 font-medium ${v.tone}`}>{v.label}</span><span className="py-0.5 text-slate-500">{q.topic}, {LEVEL[q.level].toLowerCase()}</span></span>{q.case && !on && <span className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-600">{q.case}</span>}<span className="mt-1.5 block text-[15px] font-medium leading-6">{q.text}</span></span><ChevronDown size={20} className={`mt-1 shrink-0 text-slate-400 transition ${on ? "rotate-180" : ""}`} /></button>
            {on && <div className="space-y-4 border-t p-4">{q.case && <p className="text-sm leading-6 text-slate-700">{q.case}</p>}<QuestionReview q={q} answer={paper.answers[q.code]} /><p className="rounded-lg bg-slate-100 p-3.5 text-sm leading-6"><b>Remember: </b>{q.why}</p></div>}</li>); })}</ul> : <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">Nothing to fix. Every answer was right and sure.</p>}
      </section>

      {paper.kind === "FOCUS" ? <section aria-label="Topics in this paper"><h2 className="mb-3 text-lg font-semibold">Topics in this paper</h2><MasteryMap mastery={paper.mastery} /></section> : <p className="text-sm leading-6 text-slate-600">A full exam tests each topic once or twice. Your topic map, under All exams, grows clearer with every paper.</p>}
      <div className="flex flex-wrap items-center gap-2"><button className={primary} onClick={onHome}>All exams<ArrowRight size={17} className="ml-2" /></button><button className={button} disabled={save.isPending || save.isSuccess} onClick={report}><Save size={17} className="mr-2" />{save.isSuccess ? "Saved to My documents" : save.isPending ? "Saving…" : "Save results for my tutor"}</button>{save.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "Your results could not be saved.")}</p>}</div>
    </div>
  );
}
