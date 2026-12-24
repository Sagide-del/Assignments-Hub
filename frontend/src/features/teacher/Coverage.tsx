import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi, type Coverage as CoverageData, type RecordedOutcome } from "../../api/workspace.api";
import type { TeachingClass } from "../../api/teacher.api";
import { useAuthStore } from "../../store/auth.store";

const STATUS: Record<RecordedOutcome["status"], string> = { TAUGHT: "Taught", PARTIAL: "Partly taught", RETEACH: "Teach again", PLANNED: "Planned only" };
const TEACHING: Record<CoverageData["sub_strands"][number]["outcomes"][number]["teaching"], string> = { NOT_TAUGHT: "Not taught yet", PARTIAL: "Partly taught", TAUGHT: "Taught", RETEACH: "Teach again" };
const MASTERY = { NEEDS_WORK: "needs work", DEVELOPING: "developing", SECURE: "secure", TOO_FEW: "too few answers yet" } as const;
const useCoverage = (classId: string, year: number) => {
  const me = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: ["coverage", me, classId, year], queryFn: () => workspaceApi.coverage(classId, year), enabled: !!classId, retry: false });
};

/** The outcomes one lesson covered. Only what the teacher chooses here counts as taught. */
export function OutcomePicker({ classId, year, value, onChange, label }: { classId: string; year: number; value: RecordedOutcome[]; onChange: (v: RecordedOutcome[]) => void; label: string }) {
  const [open, setOpen] = useState(false), found = useCoverage(open ? classId : "", year);
  const set = (id: string, text: string, status: string) => {
    const rest = value.filter((o) => o.id !== id);
    onChange(status ? [...rest, { id, text, status: status as RecordedOutcome["status"] }] : rest);
  };
  return (
    <div className="mt-2 text-xs">
      {value.map((o) => <p key={o.id}>{STATUS[o.status]}: {o.text}</p>)}
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-3 font-medium underline" aria-label={`${label} learning outcomes`}>{value.length ? "Change learning outcomes" : "Add learning outcomes"}</summary>
        {found.error && <p role="alert" className="text-red-700">{apiErrorMessage(found.error, "The outcomes could not be loaded.")}</p>}
        {found.data && !found.data.sub_strands.length && <p>The curriculum for this subject is not confirmed yet.</p>}
        {found.data?.sub_strands.map((s) => (
          <details key={s.strand + s.sub_strand} className="pl-3">
            <summary className="min-h-11 cursor-pointer py-3">{s.sub_strand}</summary>
            {s.outcomes.map((o) => (
              <label key={o.id} className="mb-2 block">
                {o.text}
                <select value={value.find((v) => v.id === o.id)?.status ?? ""} onChange={(e) => set(o.id, o.text, e.target.value)}>
                  <option value="">Not in this lesson</option>
                  {Object.entries(STATUS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                </select>
              </label>
            ))}
          </details>
        ))}
      </details>
    </div>
  );
}

/** What one class has been taught, with learners' results beside it. */
export function CoverageView({ pairs, year }: { pairs: TeachingClass[]; year: number }) {
  const [picked, setPicked] = useState(""), pair = pairs.find((p) => p.id === picked) ?? pairs[0], q = useCoverage(pair?.id ?? "", year);
  if (!pair) return null;
  const s = q.data?.summary;
  return (
    <section aria-label="Curriculum coverage" className="mt-6">
      <h3 className="font-semibold">Curriculum coverage, {year}</h3>
      <p>Counts only what you record as taught. A lesson plan or scheme is shown as planned.</p>
      <label className="mt-2 block">
        Class
        <select value={pair.id} onChange={(e) => setPicked(e.target.value)}>{pairs.map((p) => <option key={p.id} value={p.id}>{p.subject} · {p.stream.grade} {p.stream.name}</option>)}</select>
      </label>
      {q.error && <p role="alert" className="text-red-700">{apiErrorMessage(q.error, "Coverage could not be loaded.")}</p>}
      {q.data && !s && <p>The curriculum for this subject is not confirmed yet.</p>}
      {s && (
        <dl className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([["Outcomes", s.outcomes], ["Taught", s.taught], ["Partly taught", s.partial], ["Teach again", s.reteach], ["Not taught yet", s.outstanding], ["Planned", s.planned], ["Assessed", s.assessed]] as const).map(([k, n]) => (
            <div key={k} className="rounded-lg border bg-white p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="text-lg font-semibold">{n}</dd></div>
          ))}
        </dl>
      )}
      {q.data?.sub_strands.map((x) => (
        <details key={x.strand + x.sub_strand} className="border-t text-sm">
          <summary className="min-h-11 cursor-pointer py-3">
            <b>{x.sub_strand}</b> · {x.outcomes.filter((o) => o.teaching === "TAUGHT").length} of {x.outcomes.length} taught
            {x.mastery && <span className="text-slate-500"> · learners: {MASTERY[x.mastery.state]} ({x.mastery.percent}% of marks, {x.mastery.learners} learner{x.mastery.learners === 1 ? "" : "s"})</span>}
          </summary>
          {x.suggest_reteach && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">Results are weak after teaching. Consider teaching this again, or <Link className="underline" to="/teacher/curriculum">set extra support</Link>.</p>}
          <ul className="list-disc space-y-1 py-2 pl-5">{x.outcomes.map((o) => <li key={o.id}>{o.text} <span className="text-slate-500">({TEACHING[o.teaching]}{o.date ? `, ${o.date}` : ""}{o.planned ? ", planned" : ""}{o.assessed ? ", assessed" : ""})</span></li>)}</ul>
        </details>
      ))}
    </section>
  );
}
