import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi, type ExplorerSubject } from "../../api/workspace.api";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";
import { LearningOutcomes } from "./LearningOutcomes";
import { PublishedDocuments, usePublished } from "./PublishedDocuments";

const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
const link = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold";
const ASSIGNABLE = ["LABORATORY_ACTIVITY", "PRACTICAL_ACTIVITY", "WORKSHEETS"];
const keyOf = (s: ExplorerSubject) => `${s.level}|${s.subject}`;
const levelName = (l: string) => (l === "DTE" ? "Diploma" : l.replace(/^G/, "Grade "));

/** Confirmed curriculum and the reviewed resources for it. Shared by teachers and trainees. */
export function CurriculumExplorer() {
  const me = useAuthStore((s) => s.user), teacher = me?.role === "TEACHER", school = teacher && !me?.isIndependentTeacher;
  const asked = useSearchParams()[0].get("subject"), [picked, setPicked] = useState(asked ? `DTE|${asked}` : "");
  const list = useQuery({ queryKey: ["explorer", me?.id], queryFn: workspaceApi.curriculum, retry: false });
  const mine = list.data?.mine ?? [], others = list.data?.others ?? [];
  const current = [...mine, ...others].find((s) => keyOf(s) === picked) ?? mine[0] ?? others[0];
  const page = useQuery({ queryKey: ["explorer-subject", current && keyOf(current)], queryFn: () => workspaceApi.curriculumSubject(current!.level, current!.subject), enabled: !!current, retry: false });
  const forTeachers = usePublished(["teacher.resources", "teacher.assessment", "teacher.practicals", "trainee.resources", "trainee.methodology"]);
  const forLearners = usePublished(undefined, teacher ? "LEARNERS" : undefined);
  const match = (d: { level: string; subject: string }) => !!current && d.level === current.level && d.subject === (page.data?.subject ?? current.subject);
  const strands = [...new Set(page.data?.sub_strands.map((s) => s.strand))];
  return (
    <div className="space-y-5">
      <PageHeader title="Curriculum" meta="Confirmed learning outcomes and reviewed resources." />
      {(list.error || page.error) && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(list.error ?? page.error, "The curriculum could not be loaded.")}</p>}
      {list.data && !current && <p className="rounded-xl border bg-white p-4 text-sm text-slate-600">No curriculum has been confirmed yet.{!teacher && " Choose your learning areas in your workspace to see them here."}</p>}
      {current && (
        <label className="block text-sm font-medium">
          Subject
          <select className={input} value={keyOf(current)} onChange={(e) => setPicked(e.target.value)}>
            {!!mine.length && <optgroup label={teacher ? "What I teach" : "My choices"}>{mine.map((s) => <option key={keyOf(s)} value={keyOf(s)}>{levelName(s.level)} {s.subject}{s.ready ? "" : " (not confirmed yet)"}</option>)}</optgroup>}
            {!!others.length && <optgroup label="Other subjects">{others.map((s) => <option key={keyOf(s)} value={keyOf(s)}>{levelName(s.level)} {s.subject}</option>)}</optgroup>}
          </select>
        </label>
      )}
      {page.data && (page.data.sub_strands.length ? (
        <section aria-label="Learning outcomes" className="space-y-3">
          <p className="text-xs text-slate-500">Curriculum version {page.data.version}{page.data.source ? `, from ${page.data.source}` : ""}</p>
          {strands.map((strand) => (
            <div key={strand} className="rounded-xl border bg-white p-4">
              <h2 className="font-semibold">{strand}</h2>
              {page.data.sub_strands.filter((s) => s.strand === strand).map((s) => (
                <details key={s.sub_strand} className="mt-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-2 font-medium">{s.sub_strand}{s.lessons ? <span className="font-normal text-slate-500"> · {s.lessons}</span> : null}</summary>
                  <ul className="list-disc space-y-1 pl-5 text-slate-700">{s.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
                  {s.inquiry && <p className="mt-2 whitespace-pre-line text-slate-600"><b>Inquiry questions:</b> {s.inquiry}</p>}
                  {s.experiences && <p className="mt-2 whitespace-pre-line text-slate-600"><b>Suggested experiences:</b> {s.experiences}</p>}
                </details>
              ))}
            </div>
          ))}
        </section>
      ) : <p className="rounded-xl border bg-white p-4 text-sm text-slate-600">The outcomes for this subject are not confirmed yet, so they are not shown.</p>)}
      <PublishedDocuments title={teacher ? "Teaching resources" : "Resources for this subject"} rows={forTeachers.filter(match)} />
      {teacher && (
        <PublishedDocuments title="Published to learners" audience="LEARNERS" rows={forLearners.filter(match)}
          action={(d) => school && d.mine && ASSIGNABLE.includes(d.type_code) ? <Link className={link} to={`/teacher/assignments/new?from=${d.id}`} aria-label={`Assign ${d.title}`}>Assign</Link> : null} />
      )}
      {school && <LearningOutcomes taught title="How your classes are doing" />}
    </div>
  );
}
