import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Loader2, Send, Sparkles } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { traineeExamApi, type BankSubject, type DraftStatus } from "../../api/trainee-exam.api";
import { PageHeader } from "../../components/ui/Saas";
import { QuestionReview } from "../trainee/exams/QuestionView";
import { LEVEL } from "../trainee/exams/words";
import { button, primary } from "../trainee/use-own-documents";

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const STATUS: Record<DraftStatus, string> = { GENERATED: "Draft", APPROVED: "Live", REJECTED: "Hidden" };
const state = (s: BankSubject) => (s.waiting ? "Writing now" : s.drafts ? `${many(s.drafts, "draft")} to publish` : s.live ? "Live" : "Not started");

/** AI writes each question once and it is saved. Publishing makes it live, and trainees then use the saved copy. */
export function TraineeExamBank() {
  const client = useQueryClient(), [picked, setPicked] = useState<string>(), [topic, setTopic] = useState(""), [show, setShow] = useState<DraftStatus | "">(""), [notice, setNotice] = useState("");
  const bank = useQuery({ queryKey: ["trainee-exam-bank", picked ?? ""], queryFn: () => traineeExamApi.bank(picked), placeholderData: (old) => old, refetchInterval: (q) => (q.state.data?.subjects.some((s) => s.waiting) ? 5000 : false) });
  const refresh = () => client.invalidateQueries({ queryKey: ["trainee-exam-bank"] }), failed = (e: unknown) => setNotice(apiErrorMessage(e, "That did not work. Please try again."));
  const write = useMutation({ mutationFn: (q: { subject: string; more: boolean }) => traineeExamApi.write(q.subject, q.more), onSuccess: async (r) => { await refresh(); setNotice(`Writing questions for ${many(r.queued, "topic")}. You can leave this page.${r.left ? ` ${many(r.left, "topic")} will not fit in this month's limit.` : ""}`); }, onError: failed });
  const publish = useMutation({ mutationFn: traineeExamApi.publish, onSuccess: (r) => setNotice(`${many(r.published, "question")} published. Trainees can use them now.${r.left ? ` ${r.left} stayed behind because the curriculum has changed.` : ""}`), onError: failed, onSettled: refresh });
  const live = useMutation({ mutationFn: (q: { id: number; live: boolean }) => traineeExamApi.live(q.id, q.live), onError: failed, onSettled: refresh });
  const d = bank.data, now = d?.subjects.find((s) => s.subject === picked), list = d?.questions.filter((q) => (!topic || q.topic === topic) && (!show || q.status === show)) ?? [], fresh = !!picked && !bank.isPlaceholderData;
  const pick = (s: string) => { setPicked(s || undefined); setTopic(""); setShow(""); setNotice(""); }, empty = d?.topics.filter((t) => !t.enough).length ?? 0, busy = write.isPending || publish.isPending;
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="Trainee exams" meta="AI writes each question once and saves it. Trainees use the saved copy, so their exams cost nothing extra." />
      {bank.isError ? <p role="alert">{apiErrorMessage(bank.error, "This could not be loaded.")} <button className="underline" onClick={() => void bank.refetch()}>Try again</button></p> : !d ? <p role="status">Loading…</p> : <>
        <p className="text-sm text-slate-600">{d.writer.on ? <>AI spending on exams this month: <b className="text-slate-900">${d.writer.spent_usd.toFixed(2)}</b> of ${d.writer.limit_usd.toFixed(2)}. Writing stops at the limit.</> : "The AI writer is switched off. Saved questions still work."}</p>
        {notice && <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm font-semibold">{notice.startsWith("Writing") && now && !now.waiting ? "Writing has finished. Look through the drafts, then publish." : notice}</p>}
        {!picked ? (d.subjects.length ? <ul className="divide-y overflow-hidden rounded-xl border bg-white">{d.subjects.map((s) => <li key={s.subject}><button onClick={() => pick(s.subject)} className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50"><span><b className="font-semibold">{s.subject}</b><span className="block text-sm text-slate-500">{s.live + s.drafts ? `${s.live} live, ${many(s.drafts, "draft")}` : "No questions yet"}</span></span><span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${s.waiting || s.drafts ? "bg-amber-50 text-amber-900" : s.live ? "bg-[#eef7d3] text-[#3d5200]" : "bg-slate-100 text-slate-600"}`}>{state(s)}</span></button></li>)}</ul> : <p className="rounded-xl border bg-white p-6 text-sm text-slate-600">No diploma subject has approved learning outcomes yet.</p>)
        : !fresh || !now ? <p role="status">Loading…</p> : <>
          <section className="rounded-2xl border bg-white p-5 sm:p-6" aria-label={now.subject}>
            <button className="min-h-11 text-sm font-medium text-slate-600 underline" onClick={() => pick("")}>All subjects</button>
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">{now.subject}</h2><p className="mt-1 text-sm text-slate-600">{now.live} live, {many(now.drafts, "draft")}, {now.hidden} hidden</p><p className="mt-1 text-xs text-slate-500">{now.levels.map((l) => `${LEVEL[l.level]} ${l.count}`).join(", ")}</p></div>
              <div className="flex flex-wrap gap-2">
                {now.drafts > 0 && <button className={primary} disabled={busy || now.waiting > 0} onClick={() => publish.mutate(now.subject)}><Send size={17} className="mr-2" />Publish {many(now.drafts, "draft")}</button>}
                {now.can_write && <button className={now.drafts ? button : primary} disabled={busy || now.waiting > 0 || !d.writer.on} onClick={() => write.mutate({ subject: now.subject, more: !empty })}>{now.waiting ? <><Loader2 size={17} className="mr-2 animate-spin" />Writing, {many(now.waiting, "topic")} left</> : <><Sparkles size={17} className="mr-2" />{empty ? `Create questions for ${many(empty, "topic")}` : "Create another set"}</>}</button>}
              </div></div>
            {now.problem && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The last topic could not be written. {now.problem}</p>}
            {!now.can_write && <p className="mt-4 text-sm text-slate-600">AI can add questions once this subject's learning outcomes are approved.</p>}
            {d.topics.length > 0 && <ul className="mt-5 grid gap-x-6 border-t pt-3 md:grid-cols-2" aria-label="Topics">{d.topics.map((t) => <li key={`${t.strand}${t.topic}`} className="flex items-center gap-2.5 py-1.5 text-sm">{t.enough ? <CheckCircle2 size={17} className="shrink-0 text-[#5f7d00]" aria-label="Ready" /> : <Circle size={17} className="shrink-0 text-slate-300" aria-label="Needs questions" />}<span className="min-w-0 flex-1">{t.topic}</span><span className="tabular-nums text-slate-500">{t.questions}</span></li>)}</ul>}
          </section>
          {d.questions.length > 0 && <section aria-label="Questions" className="space-y-3">
            <div className="flex flex-wrap gap-3 text-sm font-medium"><label>Show<select className="ml-2 min-h-11 rounded-lg border bg-white px-3" value={show} onChange={(e) => setShow(e.target.value as DraftStatus | "")}><option value="">All</option>{(Object.keys(STATUS) as DraftStatus[]).map((k) => <option key={k} value={k}>{STATUS[k]}</option>)}</select></label><label className="max-w-full">Topic<select className="ml-2 min-h-11 max-w-[70vw] rounded-lg border bg-white px-3" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All topics</option>{[...new Set(d.questions.map((q) => q.topic))].map((t) => <option key={t}>{t}</option>)}</select></label></div>
            <ul className="space-y-3">{list.map((q) => <li key={q.id}><details className={`rounded-xl border bg-white ${q.status === "REJECTED" ? "opacity-60" : ""}`}><summary className="cursor-pointer p-4 text-sm text-slate-600"><b className="text-slate-900">{STATUS[q.status]}</b>, {q.topic}, {LEVEL[q.level].toLowerCase()}<span className="mt-1 block text-[15px] font-medium text-slate-900">{q.text}</span></summary><div className="space-y-3 border-t p-4">{q.case && <p className="text-sm leading-6">{q.case}</p>}{q.kind === "WRITTEN" ? <ul className="list-disc pl-5 text-sm leading-6">{q.points!.map((p) => <li key={p}>{p}</li>)}</ul> : <QuestionReview q={q} answer={{ value: q.key }} correct />}<p className="rounded-lg bg-slate-100 p-3 text-sm leading-6">{q.why}</p><button className={button} disabled={live.isPending} onClick={() => live.mutate({ id: q.id, live: q.status === "REJECTED" })}>{q.status === "REJECTED" ? "Put back with the drafts" : "Leave this question out"}</button></div></details></li>)}</ul></section>}
        </>}
      </>}
    </div>
  );
}
