import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Download, Plus } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { cslLogbookApi, saveCslPdf, type CslHours, type CslLog, type CslProjectView } from "../../api/csl-logbook.api";
import { ActivityForm } from "../../features/student/csl/ActivityForm";
import { ActivityLog } from "../../features/student/csl/ActivityLog";
import { CurriculumView } from "../../features/student/csl/CurriculumView";
import { ProjectView } from "../../features/student/csl/ProjectView";
import { Bar, dark, hoursText, outline, panel } from "../../features/student/csl/shared";
import { PublishedDocuments } from "../../features/trainee/PublishedDocuments";
import { useAuthStore } from "../../store/auth.store";

const TABS = [["log", "Activity log"], ["project", "My project"], ["curriculum", "Curriculum"]] as const;
type Tab = (typeof TABS)[number][0];

/** The one thing to do now, from what is saved. */
function nextStep(hours: CslHours, view?: CslProjectView): { text: string; label: string; to: Tab | "add" } | null {
  const back = hours.logs.filter((l) => l.review_status === "REJECTED").length, p = view?.project;
  if (p?.feedback && p.status === "PLANNING") return { text: "Your teacher sent your project plan back with a comment.", label: "Open plan", to: "project" };
  if (p?.feedback && p.status === "ACTIVE") return { text: "Your teacher left a comment on your project.", label: "Open project", to: "project" };
  if (back) return { text: `${back} ${back === 1 ? "activity was" : "activities were"} sent back by your teacher. Open ${back === 1 ? "it" : "each one"} below to read the comment.`, label: "", to: "log" };
  if (!hours.logs.length) return { text: "Log your first activity. Your teacher then approves the hours.", label: "Log activity", to: "add" };
  if (view && !p) return { text: `Start your Grade ${view.grade} community project. Your teacher approves the plan before you begin.`, label: "Start project", to: "project" };
  if (p?.status === "PLANNING") return { text: `Finish the plan for “${p.title || "your project"}”.`, label: "Open plan", to: "project" };
  if (p?.status === "ACTIVE") return { text: `Your plan for “${p.title}” is approved. Do the work, then write the report.`, label: "Open project", to: "project" };
  return null;
}

export default function StudentCsl() {
  const actor = useAuthStore((s) => s.user), senior = /^Grade (10|11|12)$/.test(actor?.grade ?? ""), who = [actor?.id, actor?.schoolId];
  const projectKey = ["csl-project", ...who];
  const report = useQuery({ queryKey: ["csl-hours", ...who], queryFn: cslLogbookApi.mine, enabled: senior, refetchInterval: 30000 });
  const curriculum = useQuery({ queryKey: ["csl-curriculum", ...who], queryFn: cslLogbookApi.curriculum, enabled: senior, staleTime: 3_600_000 });
  const project = useQuery({ queryKey: projectKey, queryFn: cslLogbookApi.project, enabled: senior, refetchOnWindowFocus: false });
  const [params, setParams] = useSearchParams(), asked = params.get("tab"), tab: Tab = TABS.find(([t]) => t === asked)?.[0] ?? "log";
  const [form, setForm] = useState<{ from?: CslLog; topic?: string } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [dirty, setDirty] = useState(false);
  const markDirty = useCallback((d: boolean) => setDirty(d), []);
  const go = (t: Tab) => {
    if (t === tab || (dirty && !window.confirm("Your project has changes that are not saved. Leave without saving?"))) return;
    setDirty(false); setParams(t === "log" ? {} : { tab: t });
  };
  async function pdf() {
    setBusy(true); setError("");
    try { saveCslPdf(await cslLogbookApi.pdf(actor!.id)); } catch (e) { setError(apiErrorMessage(e, "Could not create the logbook PDF.")); } finally { setBusy(false); }
  }
  if (!senior) return <div className={`${panel} p-5`}><h1 className="text-xl font-semibold">Community Service Learning</h1><p className="mt-1 text-slate-700">This logbook is for Grades 10 to 12.</p></div>;

  const d = report.data, logs = d?.logs ?? [], hours = d?.approved_hours ?? 0, target = d?.target_hours ?? 135;
  const topics = curriculum.data?.strands.flatMap((s) => s.subStrands) ?? [], used = new Set(logs.filter((l) => l.review_status !== "REJECTED").map((l) => l.sub_strand));
  const tally = new Map<string, number>();
  for (const l of logs) if (l.review_status === "APPROVED") for (const t of l.competency_tags) tally.set(t, (tally.get(t) ?? 0) + 1);
  const next = d && !project.isPending ? nextStep(d, project.data) : null;
  const retry = (q: { error: unknown; refetch: () => unknown }, text: string) => <section className={`${panel} p-5`}><p role="alert" className="text-slate-800">{apiErrorMessage(q.error, text)}</p><button type="button" className={`${outline} mt-3`} onClick={() => void q.refetch()}>Try again</button></section>;
  const loading = <p role="status" className={`${panel} p-5 text-sm text-slate-700`}>Loading…</p>;
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-4">
      <header className="space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3"><h1 className="text-2xl font-semibold tracking-tight text-[#101820]">Community Service Learning</h1><p className="text-sm text-slate-600">{actor?.grade}</p></div>
          <div className="flex w-full gap-2 sm:w-auto">
            <button type="button" className={`${outline} flex-1 sm:flex-none`} disabled={busy || !hours} title={hours ? undefined : "Available after your first approved activity"} onClick={() => void pdf()}><Download size={16} aria-hidden="true" />{busy ? "Preparing…" : "Logbook PDF"}</button>
            <button type="button" className={`${dark} flex-1 sm:flex-none`} onClick={() => setForm({})}><Plus size={16} aria-hidden="true" />Log activity</button>
          </div>
        </div>
        <nav aria-label="Community Service Learning" className="flex gap-6 overflow-x-auto border-b border-slate-300">
          {TABS.map(([id, label]) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => go(id)} className={`-mb-px min-h-12 shrink-0 border-b-2 text-sm font-semibold focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[#101820] ${tab === id ? "border-[#101820] text-[#101820]" : "border-transparent text-slate-600 hover:text-[#101820]"}`}>{label}</button>)}
        </nav>
      </header>
      {error ? <p role="alert" className="text-sm font-semibold text-red-700">{error}</p> : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_288px]">
        <div className="min-w-0 space-y-5">
          {tab === "log" && next ? (
            <section aria-label="Next step" className={`${panel} flex flex-wrap items-center gap-3 border-l-4 border-l-[#a3bd12] p-4`}>
              <p className="min-w-0 flex-1 basis-56 leading-6 text-[#101820]">{next.text}</p>
              {next.to === "log" ? null : <button type="button" className={`${outline} w-full sm:w-auto`} onClick={() => (next.to === "add" ? setForm({}) : go(next.to as Tab))}>{next.label}<ArrowRight size={16} aria-hidden="true" /></button>}
            </section>
          ) : null}
          {tab === "log" ? (report.isPending ? loading : !d ? retry(report, "Could not load your activities.") : <ActivityLog logs={logs} curriculum={curriculum.data} onAdd={() => setForm({})} onCorrect={(from) => setForm({ from })} />)
            : tab === "project" ? (project.isPending ? loading : !project.data ? retry(project, "Could not load your project.") : <ProjectView key={project.data.grade} view={project.data} queryKey={projectKey} onDirty={markDirty} />)
            : curriculum.isPending ? loading : !curriculum.data ? retry(curriculum, "Could not load the curriculum topics.") : <CurriculumView curriculum={curriculum.data} logs={logs} onLog={(topic) => setForm({ topic })} />}
          {tab === "log" ? <PublishedDocuments component="learner.csl" title="Project ideas" /> : null}
        </div>
        <aside aria-label="Your record" className={`${panel} divide-y divide-slate-200 print:hidden lg:sticky lg:top-4`}>
          <div className="p-4">
            <h2 className="text-sm font-semibold text-[#101820]">Approved hours</h2>
            <p className="mt-2 flex items-baseline gap-2"><span className="text-3xl font-semibold tabular-nums tracking-tight text-[#101820]">{d ? hoursText(hours) : "–"}</span><span className="text-sm text-slate-700">of {target}</span></p>
            <div role="progressbar" aria-label="Approved hours" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(hours, target)} className="mt-2"><Bar value={(hours / target) * 100} /></div>
            <p className="mt-3 text-sm text-slate-700">{hoursText(d?.pending_hours ?? 0)} more waiting for your teacher</p>
            <p className="mt-2 text-xs leading-5 text-slate-600">{target} hours is a tracking target in Assignment Hub, not a KICD or KNEC rule. Ask your school what it expects.</p>
          </div>
          <div className="p-4">
            <h2 className="text-sm font-semibold text-[#101820]">Curriculum topics</h2>
            {topics.length ? <><p className="mt-1 text-sm text-slate-700">Activities logged for {topics.filter((t) => used.has(t.no)).length} of {topics.length}</p><div className="mt-2"><Bar value={(topics.filter((t) => used.has(t.no)).length / topics.length) * 100} /></div></> : <p className="mt-1 text-sm text-slate-700">Not loaded yet</p>}
          </div>
          <div className="p-4">
            <h2 className="text-sm font-semibold text-[#101820]">Competencies in approved work</h2>
            {tally.size ? <ul className="mt-2 space-y-1.5 text-sm text-slate-800">{[...tally].sort((a, b) => b[1] - a[1]).map(([t, n]) => <li key={t} className="flex justify-between gap-3"><span>{t}</span><span className="tabular-nums">{n}</span></li>)}</ul> : <p className="mt-1 text-sm text-slate-700">Shown after your first approved activity.</p>}
            {tally.size ? <p className="mt-2 text-xs leading-5 text-slate-600">Suggested by AI from your reflections. This is not a grade.</p> : null}
          </div>
        </aside>
      </div>
      {form ? <ActivityForm curriculum={curriculum.data} from={form.from} topic={form.topic} onClose={() => setForm(null)} onSaved={() => void report.refetch()} /> : null}
    </div>
  );
}
