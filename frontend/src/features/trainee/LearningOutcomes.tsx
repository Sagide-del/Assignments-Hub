import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { workspaceApi, type OutcomeProgress } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";

const STATES: Record<OutcomeProgress["state"], [string, string]> = {
  NEEDS_WORK: ["Needs work", "bg-rose-50 text-rose-700"],
  DEVELOPING: ["Developing", "bg-amber-50 text-amber-800"],
  SECURE: ["Secure", "bg-emerald-50 text-emerald-700"],
  TOO_FEW: ["Too few answers yet", "bg-slate-100 text-slate-600"],
};

/** Published resources worth opening next. It takes no space when there are none. */
export function Recommendations() {
  const me = useAuthStore((s) => s.user);
  const q = useQuery({ queryKey: ["recommendations", me?.id], queryFn: workspaceApi.recommendations, enabled: !!me && !me.isIndependentTrial, retry: false, staleTime: 60_000 });
  if (!q.data?.items?.length) return null;
  const { items, progress } = q.data;
  return (
    <section aria-label="Recommended for you" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Recommended for you</h2>
        <p className="text-xs text-slate-500">{progress.done} of {progress.total} resources done</p>
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {items.map((i) => (
          <li key={i.id}>
            <Link to={i.href} className="flex min-h-11 items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-medium text-slate-900">{i.title}</span>
                <span className="mt-1 block text-xs text-slate-500">{i.reason} {i.subject} · {i.type} · {i.place}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Learners of one class result who need more work, ready to be given an assignment of their own. */
function ExtraSupport({ row }: { row: OutcomeProgress }) {
  const [open, setOpen] = useState(false), grade = row.level.replace(/^G/, "Grade ");
  const q = useQuery({ queryKey: ["weak-learners", row.level, row.subject, row.sub_strand], queryFn: () => workspaceApi.weakLearners(grade, row.subject, row.sub_strand), enabled: open, retry: false });
  const weak = (q.data ?? []).filter((l) => l.state === "NEEDS_WORK" || l.state === "DEVELOPING");
  return (
    <details className="mt-1 text-xs" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-medium underline" aria-label={`Extra support for ${row.sub_strand}`}>Extra support</summary>
      {q.isLoading && <p role="status">Loading…</p>}
      {q.error && <p role="alert" className="text-red-700">The learners could not be loaded.</p>}
      {q.data && !weak.length && <p>No learner has enough answers to show a need yet.</p>}
      {!!weak.length && (
        <>
          <ul className="list-disc pl-5">{weak.map((l) => <li key={l.id}>{l.name}{l.stream ? `, ${l.stream}` : ""}: {l.percent}%</li>)}</ul>
          <Link className="inline-flex min-h-11 items-center font-semibold underline" to={`/teacher/assignments/new?${new URLSearchParams({ learners: weak.map((l) => l.id).join(","), subject: row.subject, grade, topic: row.sub_strand })}`}>Set work for these {weak.length} learner{weak.length === 1 ? "" : "s"}</Link>
        </>
      )}
    </details>
  );
}

/** Marked work grouped by the curriculum. `taught` shows a teacher their own classes. */
export function LearningOutcomes({ taught = false, title = "Your learning outcomes" }: { taught?: boolean; title?: string }) {
  const me = useAuthStore((s) => s.user);
  const q = useQuery({ queryKey: ["learning-outcomes", me?.id, taught], queryFn: taught ? workspaceApi.classOutcomes : workspaceApi.outcomes, enabled: !!me && !me.isIndependentTrial && !me.isIndependentTeacher, retry: false, staleTime: 60_000 });
  const rows = Array.isArray(q.data) ? q.data : [];
  if (!rows.length) return null;
  return (
    <section aria-label={title} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-xs text-slate-500">From marked questions that name a learning outcome. These are practice bands, not school grades.</p>
      <ul className="mt-3 divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={[r.level, r.subject, r.strand, r.sub_strand].join("|")} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-medium">{r.sub_strand}</p>
              <span className={`rounded-md px-2 py-1 text-xs font-medium ${STATES[r.state][1]}`}>{STATES[r.state][0]}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {taught ? `${r.level} ` : ""}{r.subject} · {r.percent}% of marks · {r.answers} answer{r.answers === 1 ? "" : "s"}{taught ? ` · ${r.learners} learner${r.learners === 1 ? "" : "s"}` : ""}
            </p>
            {taught && r.state !== "SECURE" && <ExtraSupport row={r} />}
            {!!r.outcomes.length && (
              <details className="mt-1 text-xs text-slate-600">
                <summary className="cursor-pointer">Outcomes</summary>
                <ul className="mt-1 list-disc space-y-1 pl-5">{r.outcomes.map((o) => <li key={o.text}>{o.text} ({o.percent}%, {o.answers})</li>)}</ul>
              </details>
            )}
          </li>
        ))}
      </ul>
      {taught && <Link to="/teacher/curriculum" className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold underline">Find resources for these</Link>}
    </section>
  );
}
