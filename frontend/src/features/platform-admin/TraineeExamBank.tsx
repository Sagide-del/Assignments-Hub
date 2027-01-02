import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { traineeExamApi } from "../../api/trainee-exam.api";
import { PageHeader } from "../../components/ui/Saas";
import { QuestionReview } from "../trainee/exams/QuestionView";
import { LEVEL } from "../trainee/exams/words";
import { button, primary } from "../trainee/use-own-documents";

/** Loads trainee examination questions from a private file, and shows or hides them. */
export function TraineeExamBank() {
  const client = useQueryClient(), [subject, setSubject] = useState<string>(), [topic, setTopic] = useState(""), [notice, setNotice] = useState(""), [left, setLeft] = useState<{ code: string; reason?: string }[]>([]);
  const bank = useQuery({ queryKey: ["trainee-exam-bank", subject ?? ""], queryFn: () => traineeExamApi.bank(subject) }), refresh = () => client.invalidateQueries({ queryKey: ["trainee-exam-bank"] });
  const load = useMutation({
    mutationFn: async (file: File) => {
      let d: { exam?: string; subject?: string; questions?: object[] };
      try { d = JSON.parse(await file.text()); } catch { throw Error("This is not an exam file."); }
      if (d?.exam !== "trainee-exam-v1" || !d.subject || !Array.isArray(d.questions) || !d.questions.length) throw Error("This is not an exam file.");
      const all = [];
      for (let i = 0; i < d.questions.length; i += 25) all.push(...(await traineeExamApi.importAll(d.subject, d.questions.slice(i, i + 25))).results);
      return { subject: d.subject, all };
    },
    onSuccess: ({ subject: s, all }) => { const n = (f: (r: (typeof all)[number]) => unknown) => all.filter(f).length; setLeft(all.filter((r) => r.reason)); setNotice(`${s}: ${n((r) => r.added)} added, ${n((r) => r.updated)} updated, ${n((r) => r.reason)} left out.`); setSubject(s); },
    onError: (e) => { setLeft([]); setNotice(e instanceof Error && !("response" in e) ? e.message : apiErrorMessage(e, "The file could not be loaded.")); },
    onSettled: () => void refresh(),
  });
  const live = useMutation({ mutationFn: (q: { id: number; live: boolean }) => traineeExamApi.live(q.id, q.live), onSuccess: refresh, onError: (e) => setNotice(apiErrorMessage(e, "That did not work. Please try again.")) });
  const d = bank.data, list = d?.questions.filter((q) => !topic || q.topic === topic) ?? [];
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="Trainee exams" meta="Questions stay private. Schools and learners never see them." actions={<label className={`${primary} cursor-pointer focus-within:ring-2`}>{load.isPending ? "Loading…" : "Add from a file"}<input type="file" accept=".json,application/json" className="sr-only" disabled={load.isPending} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) load.mutate(f); }} /></label>} />
      {notice && <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm font-semibold">{notice}</p>}
      {!!left.length && <ul className="space-y-1 rounded-xl border bg-white p-4 text-sm">{left.map((r, i) => <li key={i}><b>{r.code}</b>: {r.reason}</li>)}</ul>}
      {bank.isError ? <p role="alert">{apiErrorMessage(bank.error, "This could not be loaded.")} <button className="underline" onClick={() => void bank.refetch()}>Try again</button></p> : !d ? <p role="status">Loading…</p> : !d.subjects.length ? <p className="rounded-xl border bg-white p-6 text-sm text-slate-600">No exams yet. Add one from a file.</p> : <>
        <ul className="grid gap-3 md:grid-cols-2">{d.subjects.map((s) => <li key={s.subject}><button aria-pressed={s.subject === subject} onClick={() => { setSubject(s.subject); setTopic(""); }} className={`w-full rounded-xl border bg-white p-4 text-left ${s.subject === subject ? "border-[#101820] ring-2 ring-[#B5E61D]" : ""}`}><span className="font-semibold">{s.subject}</span><span className="mt-1 block text-sm text-slate-600">{s.live} live, {s.hidden} hidden</span><span className="mt-2 block text-xs leading-5 text-slate-500">{s.levels.map((l) => `${LEVEL[l.level]} ${l.count}`).join(", ")}</span></button></li>)}</ul>
        {subject && <><label className="block text-sm font-medium">Topic<select className="ml-2 min-h-11 max-w-full rounded-lg border bg-white px-3" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All topics</option>{[...new Set(d.questions.map((q) => q.topic))].map((t) => <option key={t}>{t}</option>)}</select></label>
          <ul className="space-y-3">{list.map((q) => <li key={q.id}><details className={`rounded-xl border bg-white ${q.live ? "" : "opacity-60"}`}><summary className="cursor-pointer p-4 text-sm"><b>{q.code}</b>, {q.topic}, {LEVEL[q.level].toLowerCase()}{q.live ? "" : ", hidden"}<span className="mt-1 block text-[15px] font-medium">{q.text}</span></summary><div className="space-y-3 border-t p-4">{q.case && <p className="text-sm leading-6">{q.case}</p>}{q.kind === "WRITTEN" ? <ul className="list-disc pl-5 text-sm leading-6">{q.points!.map((p) => <li key={p}>{p}</li>)}</ul> : <QuestionReview q={q} answer={{ value: q.key }} />}<p className="rounded-lg bg-slate-100 p-3 text-sm leading-6">{q.why}</p><button className={button} disabled={live.isPending} onClick={() => live.mutate({ id: q.id, live: !q.live })}>{q.live ? "Hide from new papers" : "Show again"}</button></div></details></li>)}</ul></>}
      </>}
    </div>
  );
}
