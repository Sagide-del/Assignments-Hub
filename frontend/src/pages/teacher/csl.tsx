import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { cslLogbookApi, type CslLog, type WaitingCslProject } from "../../api/csl-logbook.api";
import { Competencies, dark, dayText, field, hoursText, outline, panel } from "../../features/student/csl/shared";
import { PublishedDocuments } from "../../features/trainee/PublishedDocuments";
import { useAuthStore } from "../../store/auth.store";

type Item = { id: string; student: NonNullable<CslLog["student"]>; title: string; meta: string } & ({ kind: "log"; log: CslLog } | { kind: "project"; project: WaitingCslProject });
const classOf = (s: Item["student"]) => [s.grade, s.studentProfile?.stream].filter(Boolean).join(" ");

export default function TeacherCsl() {
  const actor = useAuthStore((s) => s.user), who = [actor?.id, actor?.schoolId];
  const logs = useQuery({ queryKey: ["csl-pending", ...who], queryFn: cslLogbookApi.pending, retry: false, refetchInterval: 30000 });
  const projects = useQuery({ queryKey: ["csl-projects-waiting", ...who], queryFn: cslLogbookApi.waitingProjects, retry: false, refetchInterval: 30000 });
  const [tab, setTab] = useState<"log" | "project">("log"), [group, setGroup] = useState(""), [picked, setPicked] = useState<string | null>(null), [comments, setComments] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false), [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const all: Record<"log" | "project", Item[]> = {
    log: (logs.data?.logs ?? []).filter((l) => l.student).map((l) => ({ kind: "log", id: l.id, student: l.student!, title: l.activity_name, meta: `${hoursText(l.hours_logged)} hours · ${dayText(l.activity_date)}`, log: l })),
    project: (projects.data?.projects ?? []).map((p) => ({ kind: "project", id: p.id, student: p.student, title: p.title, meta: p.status === "PLAN_SENT" ? "Plan to approve" : "Report to accept", project: p })),
  };
  const query = tab === "log" ? logs : projects, classes = [...new Set([...all.log, ...all.project].map((i) => classOf(i.student)))].sort();
  const items = all[tab].filter((i) => !group || classOf(i.student) === group), item = items.find((i) => i.id === picked) ?? items[0], note = item ? comments[item.id] ?? "" : "";
  async function review(i: Item, yes: boolean) {
    setBusy(true); setMessage(null);
    try {
      if (i.kind === "log") await (yes ? cslLogbookApi.approve(i.id) : cslLogbookApi.reject(i.id, note.trim()));
      else await (yes ? cslLogbookApi.acceptProject(i.id, note.trim()) : cslLogbookApi.returnProject(i.id, note.trim()));
      setMessage({ bad: false, text: !yes ? `Sent back to ${i.student.name} with your comment.` : i.kind === "log" ? `Approved. The hours are now in ${i.student.name}’s logbook.` : i.project.status === "PLAN_SENT" ? `Plan approved. ${i.student.name} can start the work.` : "Report accepted. The project is finished." });
      setPicked(null); await query.refetch();
    } catch (e) { setMessage({ bad: true, text: apiErrorMessage(e, "Could not save your review. Try again.") }); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-[#101820]">Community Service Learning</h1>
          {classes.length > 1 ? <label className="flex items-center gap-2 text-sm text-slate-700">Class<select value={group} onChange={(e) => setGroup(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#101820]"><option value="">All my classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></label> : null}
        </div>
        <nav aria-label="Waiting for you" className="flex gap-6 border-b border-slate-300">
          {([["log", "Activities"], ["project", "Projects"]] as const).map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => { setTab(id); setPicked(null); setMessage(null); }} className={`-mb-px flex min-h-12 items-center gap-2 border-b-2 text-sm font-semibold ${tab === id ? "border-[#101820] text-[#101820]" : "border-transparent text-slate-600 hover:text-[#101820]"}`}>{label}<span className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums ${tab === id ? "bg-[#101820] text-white" : "bg-slate-200 text-slate-800"}`}>{all[id].length}</span></button>)}
        </nav>
      </header>
      {message ? <p role={message.bad ? "alert" : "status"} className={`text-sm font-semibold ${message.bad ? "text-red-700" : "text-emerald-800"}`}>{message.text}</p> : null}
      {query.isPending ? <p role="status" className={`${panel} p-5 text-sm text-slate-700`}>Loading…</p> : query.error ? (
        <section className={`${panel} p-5`}><p role="alert" className="text-slate-800">{apiErrorMessage(query.error, "You have no assigned classes. Ask your School Admin.")}</p><button type="button" className={`${outline} mt-3`} onClick={() => void query.refetch()}>Try again</button></section>
      ) : !item ? (
        <section className={`${panel} px-5 py-12 text-center`}><h2 className="font-semibold text-[#101820]">Nothing is waiting for you</h2><p className="mt-1 text-sm text-slate-700">{tab === "log" ? "Activities appear here when learners in your classes send them." : "Project plans and reports appear here when learners in your classes send them."}</p></section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <ul aria-label="Waiting list" className={`${panel} max-h-72 divide-y divide-slate-100 overflow-y-auto lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]`}>
            {items.map((i) => <li key={i.id}><button type="button" aria-current={i === item ? "true" : undefined} onClick={() => setPicked(i.id)} className={`w-full border-l-4 px-4 py-3 text-left ${i === item ? "border-l-[#a3bd12] bg-slate-50" : "border-l-transparent hover:bg-slate-50"}`}><span className="block font-semibold leading-snug text-[#101820]">{i.student.name}</span><span className="block truncate text-sm text-slate-700">{i.title}</span><span className="block text-xs text-slate-600">{classOf(i.student)} · {i.meta}</span></button></li>)}
          </ul>
          <article className={panel}>
            <header className="border-b border-slate-200 p-4 sm:px-5">
              <p className="text-sm text-slate-700">{item.student.name}{item.student.admissionNumber ? ` · ${item.student.admissionNumber}` : ""} · {classOf(item.student)}</p>
              <h2 className="mt-0.5 text-lg font-semibold leading-snug text-[#101820] [overflow-wrap:anywhere]">{item.title}</h2>
              <p className="text-sm text-slate-700">{item.meta}{item.kind === "log" && item.log.sub_strand ? ` · Curriculum topic ${item.log.sub_strand}` : ""}</p>
            </header>
            <div className="space-y-4 p-4 sm:px-5">
              {item.kind === "log" ? <>
                <p className="max-w-3xl whitespace-pre-wrap leading-7 text-slate-800 [overflow-wrap:anywhere]">{item.log.description}</p>
                {item.log.photo_url ? <img src={item.log.photo_url} alt={`Evidence for ${item.title}`} loading="lazy" className="max-h-72 max-w-full rounded-lg object-contain" /> : null}
                {item.log.photo_unavailable ? <p className="text-sm text-amber-900">The photo cannot be shown right now. Try again later.</p> : null}
                <Competencies log={item.log} />
              </> : <dl className="max-w-3xl space-y-4">{item.project.steps.filter((s) => s.part === "PLAN" || item.project.status === "REPORT_SENT").map((s) => <div key={s.key}><dt className="text-sm font-semibold text-[#101820]">{s.title} <span className="font-normal text-slate-600">(topic {s.subStrand})</span></dt><dd className="mt-0.5 whitespace-pre-wrap leading-7 text-slate-800 [overflow-wrap:anywhere]">{item.project.answers[s.key]}</dd></div>)}</dl>}
              {item.kind === "project" && item.project.status === "PLAN_SENT" ? <p className="border-l-4 border-l-[#a3bd12] pl-3 text-sm leading-6 text-slate-800">Before you approve, check that the work is safe for the learner, that an adult is responsible, and that the people involved have agreed.</p> : null}
            </div>
            <footer className="border-t border-slate-200 p-4 sm:px-5">
              <label className="block text-sm font-semibold text-[#101820]">Comment {item.kind === "log" ? <span className="font-normal text-slate-600">(needed to send it back)</span> : <span className="font-normal text-slate-600">(needed to send it back, optional to approve)</span>}
                <textarea rows={2} maxLength={1000} disabled={busy} value={note} onChange={(e) => setComments({ ...comments, [item.id]: e.target.value })} className={`${field} resize-y`} /></label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} className={dark} onClick={() => void review(item, true)}><Check size={16} aria-hidden="true" />{busy ? "Saving…" : item.kind === "project" && item.project.status === "PLAN_SENT" ? "Approve plan" : item.kind === "project" ? "Accept report" : "Approve hours"}</button>
                <button type="button" disabled={busy || note.trim().length < 5} className={outline} onClick={() => void review(item, false)}>Send back</button>
              </div>
            </footer>
          </article>
        </div>
      )}
      {all.log.length >= 200 && tab === "log" ? <p className="text-sm text-slate-700">Showing the oldest 200. Review these to load the next ones.</p> : null}
      <PublishedDocuments component="teacher.csl" title="Service learning resources" />
      <Link to="/teacher/csl-review" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#101820] underline underline-offset-4">Earlier activity reviews</Link>
    </div>
  );
}
