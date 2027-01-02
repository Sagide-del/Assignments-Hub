import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2, Send, Sparkles } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { traineeTopicApi, type Effect, type Lesson } from "../../api/trainee-topic.api";
import { PageHeader } from "../../components/ui/Saas";
import { button, primary } from "../trainee/use-own-documents";

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`, EFFECT: Record<Effect, string> = { KEEPS: "Keeps the objective", LOWERS: "Lowers it", BLOCKS: "Barrier stays" };
/** Each topic is written once, saved as a draft, and read from the saved copy. Publishing makes it live. */
export function TraineeTopicBank() {
  const client = useQueryClient(), [picked, setPicked] = useState(""), [notice, setNotice] = useState(""), [open, setOpen] = useState<number | null>(null);
  const bank = useQuery({ queryKey: ["trainee-topic-bank", picked], queryFn: () => traineeTopicApi.bank(picked || undefined), placeholderData: (old) => old, refetchInterval: (q) => (q.state.data?.subjects.some((s) => s.writing) ? 5000 : false) });
  const refresh = () => client.invalidateQueries({ queryKey: ["trainee-topic-bank"] }), failed = (e: unknown) => setNotice(apiErrorMessage(e, "That did not work. Please try again."));
  const write = useMutation({ mutationFn: traineeTopicApi.write, onSuccess: (r) => setNotice(`Writing ${many(r.queued, "topic")}. You can leave this page.${r.left ? ` ${many(r.left, "topic")} will not fit in this month's limit.` : ""}`), onError: failed, onSettled: refresh });
  const publish = useMutation({ mutationFn: traineeTopicApi.publish, onSuccess: (r) => setNotice(`${many(r.published, "topic")} published. Trainees can open ${r.published === 1 ? "it" : "them"} now.`), onError: failed, onSettled: refresh });
  const live = useMutation({ mutationFn: (q: { id: number; live: boolean }) => traineeTopicApi.live(q.id, q.live), onSuccess: (_, q) => setNotice(q.live ? "Topic published." : "Topic taken back to the drafts. Trainees keep their own work."), onError: failed, onSettled: refresh });
  const d = bank.data, now = d?.subjects.find((s) => s.subject === picked), fresh = !bank.isPlaceholderData, empty = d?.topics.filter((t) => t.can_write && !t.saved && !t.writing).length ?? 0, busy = write.isPending || publish.isPending || live.isPending;
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="Trainee topics" meta="Five-stage lessons: ideas, classroom, decisions, exam answers and recall. Each is written once and saved." />
      {bank.isError ? <p role="alert">{apiErrorMessage(bank.error, "This could not be loaded.")} <button className="underline" onClick={() => void bank.refetch()}>Try again</button></p> : !d ? <p role="status">Loading…</p> : <>
        <p className="text-sm text-slate-600">{d.writer.on ? <>AI spending on trainee topics and exams this month: <b className="text-slate-900">${d.writer.spent_usd.toFixed(2)}</b> of ${d.writer.limit_usd.toFixed(2)}. Writing stops at the limit.</> : "The AI writer is switched off. Saved topics still work."}</p>
        {notice && <p role="status" className="rounded-lg bg-slate-100 p-3 text-sm font-semibold">{notice}</p>}
        {!picked ? (d.subjects.length ? <ul className="divide-y overflow-hidden rounded-lg border bg-white">{d.subjects.map((s) => <li key={s.subject}><button onClick={() => { setPicked(s.subject); setNotice(""); }} className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50"><b className="font-semibold">{s.subject}</b><span className="text-sm text-slate-600">{s.writing ? `Writing ${s.writing}` : s.live + s.drafts ? [s.live && `${s.live} live`, s.drafts && many(s.drafts, "draft")].filter(Boolean).join(", ") : "Not started"}</span></button></li>)}</ul> : <p className="rounded-lg border bg-white p-6 text-sm text-slate-600">No diploma subject has approved learning outcomes yet.</p>)
        : !fresh || !now ? <p role="status">Loading…</p> : <section aria-label={now.subject}>
          <button className="min-h-11 text-sm font-medium underline" onClick={() => { setPicked(""); setNotice(""); setOpen(null); }}>All subjects</button>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-xl font-semibold">{now.subject}</h2><p className="text-sm text-slate-600">{now.live} live, {many(now.drafts, "draft")}</p></div><div className="flex flex-wrap gap-2">{now.drafts > 0 && <button className={primary} disabled={busy} onClick={() => publish.mutate(now.subject)}><Send size={17} className="mr-2" />Publish {many(now.drafts, "draft")}</button>}{empty > 0 && <button className={button} disabled={busy || !d.writer.on} onClick={() => write.mutate({ subject: now.subject })}><Sparkles size={17} className="mr-2" />Create all {many(empty, "missing topic")}</button>}</div></div>
          <ul className="divide-y overflow-hidden rounded-lg border bg-white">{d.topics.map((t) => <li key={t.name}><div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><b className="text-[15px] font-medium">{t.topic}</b><span className="block text-sm text-slate-500">{t.strand}</span></div>
            {t.writing ? <span className="inline-flex items-center text-sm font-medium"><Loader2 size={16} className="mr-2 animate-spin" />Writing</span> : t.saved ? <span className="flex items-center gap-2"><span className={`rounded px-2 py-1 text-xs font-semibold ${t.saved.status === "APPROVED" ? "bg-[#eef7d3] text-[#3d5200]" : "bg-amber-50 text-amber-900"}`}>{t.saved.status === "APPROVED" ? "Live" : "Draft"}</span><button className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold" aria-expanded={open === t.saved.id} onClick={() => setOpen(open === t.saved!.id ? null : t.saved!.id)}>Read<ChevronDown size={16} className={open === t.saved.id ? "rotate-180" : ""} /></button><button className={button} disabled={busy} onClick={() => live.mutate({ id: t.saved!.id, live: t.saved!.status !== "APPROVED" })}>{t.saved.status === "APPROVED" ? "Take back" : "Publish"}</button></span> : <button className={button} disabled={busy || !d.writer.on} onClick={() => write.mutate({ subject: now.subject, topic: t.name })}>Create</button>}</div>
            {t.problem && <p role="alert" className="px-4 pb-3 text-sm text-amber-900">This could not be written. {t.problem}</p>}{t.saved && open === t.saved.id && <Preview l={t.saved.lesson} />}</li>)}</ul></section>}
      </>}
    </div>
  );
}
function Preview({ l }: { l: Lesson }) {
  const h = "mt-6 text-sm font-semibold first:mt-0";
  return <div className="border-t bg-slate-50/70 px-4 py-5 text-[15px] leading-7 sm:px-6"><div className="max-w-3xl">
    {l.specialist && <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm font-medium">Ask a qualified special-needs educator to read this topic before you publish it.</p>}
    <p>{l.aim}</p>{l.cards.map((c, i) => <div key={c.title}><h3 className={h}>Idea {i + 1}. {c.title}</h3><p>{c.idea}</p><ol className="list-decimal pl-5">{c.steps.map((s) => <li key={s}>{s}</li>)}</ol><p><b>Example: </b>{c.example}</p><p><b>Mixed up: </b>{c.mixup}</p></div>)}
    <h3 className={h}>{l.compare.title}</h3><ul>{l.compare.rows.map((r) => <li key={r[0]}>{r.map((x, i) => `${l.compare.columns[i]}: ${x}`).join(". ")}</li>)}</ul>
    <h3 className={h}>Classroom</h3><ul className="list-disc pl-5">{l.scene.spots.map((s) => <li key={s.at}>{s.action} {s.why}</li>)}</ul><h3 className={h}>Map</h3><ul className="list-disc pl-5">{l.map.map((m) => <li key={m.barrier}><b>{m.barrier}. </b>Seen as: {m.signs.join("; ")}. Do: {m.approaches.join("; ")}.</li>)}</ul>
    {l.cases.map((c) => <div key={c.title}><h3 className={h}>Decision. {c.title}</h3><p>{c.situation}</p><p><b>Objective: </b>{c.objective}</p><ul className="list-disc pl-5">{c.choices.map((x) => <li key={x.text}>{x.text} <b>{EFFECT[x.effect]}. </b>{x.why}</li>)}</ul></div>)}
    {l.clinic.map((q) => <div key={q.question}><h3 className={h}>Written question, {q.marks} marks</h3><p>{q.question}</p><p><b>Strong answer: </b>{q.model}</p><p className="text-sm text-slate-600">{q.parts.map((p) => `${p.name}: looks for ${p.signs.join(", ")}`).join(". ")}.</p></div>)}
    <h3 className={h}>Worksheet</h3><ol className="list-decimal pl-5">{l.sheet.map((q) => <li key={q.question}>{q.question} <span className="text-slate-600">{q.solution.join(" ")}</span></li>)}</ol><h3 className={h}>Recall</h3><ul className="list-disc pl-5">{l.recall.map((q) => <li key={q.question}>{q.question} <b>{q.answer}</b></li>)}</ul>
  </div></div>;
}
