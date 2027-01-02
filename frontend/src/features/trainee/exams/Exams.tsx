import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ClipboardCheck, Play, Target } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeExamApi, type ExamHome, type Mastery } from "../../../api/trainee-exam.api";
import { PageHeader } from "../../../components/ui/Saas";
import { useAuthStore } from "../../../store/auth.store";
import { button, primary } from "../use-own-documents";
import { Player } from "./Player";
import { MasteryMap, Results } from "./Results";

const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const none = { answers: 0, percent: 0, state: "UNKNOWN" as const };

export function Exams() {
  const [params, setParams] = useSearchParams(), client = useQueryClient(), me = useAuthStore((s) => s.user?.id), id = params.get("paper"), subject = params.get("subject") ?? undefined;
  const home = useQuery({ queryKey: ["trainee-exams", me, subject ?? ""], queryFn: () => traineeExamApi.home(subject), enabled: !id });
  const paper = useQuery({ queryKey: ["trainee-exam", id], queryFn: () => traineeExamApi.paper(id!), enabled: !!id, refetchOnWindowFocus: false, staleTime: Infinity });
  const open = (paperId: string | null, of = subject) => { setParams({ ...(of ? { subject: of } : {}), ...(paperId ? { paper: paperId } : {}) }); window.scrollTo(0, 0); };
  const start = useMutation({ mutationFn: traineeExamApi.start, onSuccess: (p) => { client.setQueryData(["trainee-exam", p.id], p); open(p.id, p.subject); } });
  const failed = start.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{apiErrorMessage(start.error, "The paper could not be started. Please try again.")}</p>;
  const leave = () => { void client.invalidateQueries({ queryKey: ["trainee-exams"] }); void client.removeQueries({ queryKey: ["trainee-exam", id] }); open(null); };

  const q = id ? paper : home;
  if (q.isError) return <div className="rounded-xl border bg-white p-6"><p role="alert" className="text-sm">{apiErrorMessage(q.error, "This could not be loaded.")}</p><div className="mt-4 flex gap-2"><button className={primary} onClick={() => void q.refetch()}>Try again</button>{id && <button className={button} onClick={leave}>All exams</button>}</div></div>;
  if (!q.data) return <p role="status" className="p-6 text-sm text-slate-600">Loading…</p>;
  if (id && paper.data) return <>{failed}{paper.data.finished ? <Results key={id} paper={paper.data} onHome={leave} starting={start.isPending} onPractise={(topics) => start.mutate({ subject: paper.data.subject, kind: "FOCUS", topics })} /> : <Player key={id} paper={paper.data} onLeave={leave} />}</>;
  const h = home.data!;
  return (
    <div className="space-y-6">
      <PageHeader title="Examinations" meta="Test what you know, and what you can do with it in class." actions={h.subjects.length > 1 ? <label className="text-sm font-medium">Subject<select className="ml-2 min-h-11 rounded-lg border bg-white px-3" value={h.chosen!} onChange={(e) => setParams({ subject: e.target.value })}>{h.subjects.map((s) => <option key={s.subject}>{s.subject}</option>)}</select></label> : undefined} />
      {failed}
      {h.chosen ? <Home key={h.chosen} h={h} busy={start.isPending} onOpen={open} onStart={(d) => start.mutate({ subject: h.chosen!, ...d })} /> : <div className="rounded-xl border bg-white p-8 text-center"><ClipboardCheck size={30} className="mx-auto text-slate-400" /><p className="mt-3 text-sm text-slate-600">There are no exams to take yet. They will appear here when the first subject is ready.</p></div>}
    </div>
  );
}

function Home({ h, busy, onOpen, onStart }: { h: ExamHome; busy: boolean; onOpen: (id: string) => void; onStart: (d: { kind: "FULL" | "FOCUS"; topics?: string[]; extra_time?: boolean }) => void }) {
  const [extra, setExtra] = useState(false), [picked, setPicked] = useState<string[]>([]), active = h.active, known = new Map(h.mastery!.topics.map((t) => [t.topic, t]));
  const all: Mastery = { levels: [], topics: h.topics!.map((t) => known.get(t.topic) ?? { topic: t.topic, strand: t.strand, all: none, knowing: none, using: none }) };
  const secure = all.topics.filter((t) => t.all.state === "SECURE").length, tested = all.topics.filter((t) => t.all.answers).length;
  return (
    <>
      <section className="grid overflow-hidden rounded-2xl bg-[#101820] text-white md:grid-cols-[1.4fr_1fr]">
        <div className="p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{h.chosen}</h2>
          {active ? <><p className="mt-3 text-slate-300">You have a paper open, with {active.answered} of {active.questions} questions answered.{active.ends_at ? " The clock is running." : ""}</p><button className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-[#B5E61D] px-6 font-semibold text-[#101820]" onClick={() => onOpen(active.id)}><Play size={18} className="mr-2" />Continue</button></>
            : <><p className="mt-3 max-w-lg leading-7 text-slate-300">24 marked questions and one written case, in {extra ? 75 : 50} minutes. Most ask you to decide what to do for a learner, not only to recall.</p>
              <label className="mt-4 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-[#B5E61D]" checked={extra} onChange={(e) => setExtra(e.target.checked)} />I need extra time</label>
              <button disabled={busy} className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-[#B5E61D] px-6 font-semibold text-[#101820] disabled:opacity-50" onClick={() => onStart({ kind: "FULL", extra_time: extra })}><Play size={18} className="mr-2" />{busy ? "Preparing…" : "Start the exam"}</button></>}
        </div>
        <div className="border-t border-white/10 p-6 sm:p-8 md:border-l md:border-t-0"><p className="text-sm text-slate-300">Topics secure</p><p className="mt-1 text-5xl font-semibold tabular-nums">{secure}<span className="text-2xl text-slate-400"> of {all.topics.length}</span></p><p className="mt-3 text-sm leading-6 text-slate-300">{tested ? `Tested so far: ${tested}. A topic is secure at 80%, over at least 3 answers, without guessing.` : "Take your first exam to fill in this map."}</p></div>
      </section>

      <section aria-label="Topics">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Your topics</h2><p className="text-sm text-slate-600">Choose topics for a short practice with no time limit.</p></div>
          <button className={primary} disabled={!picked.length || busy || !!active} onClick={() => onStart({ kind: "FOCUS", topics: picked })}><Target size={17} className="mr-2" />{picked.length ? `Practise ${picked.length} ${picked.length === 1 ? "topic" : "topics"}` : "Practise topics"}</button></div>
        {active && <p className="mb-3 text-sm text-slate-600">Finish your open paper before you start another.</p>}
        <MasteryMap mastery={all} picked={picked} onPick={(t) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))} />
      </section>

      {h.history!.length > 0 && <section aria-label="Finished papers"><h2 className="mb-3 text-lg font-semibold">Finished papers</h2><ul className="divide-y rounded-xl border bg-white">{h.history!.map((p) => <li key={p.id}><button className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => onOpen(p.id)}><span className="text-sm"><b className="font-medium">{p.kind === "FULL" ? "Full exam" : "Topic practice"}</b><span className="block text-slate-500">{day(p.finished_at)}, {p.questions} questions</span></span><span className="text-lg font-semibold tabular-nums">{p.percent}%</span></button></li>)}</ul></section>}
      <p className="text-xs leading-5 text-slate-500">These are original practice questions written for your course outcomes. They are not KNEC papers and do not predict a KNEC result.</p>
    </>
  );
}
