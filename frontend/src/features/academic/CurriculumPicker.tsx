import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { academicApi, type CatalogueSubject } from "../../api/academic.api";
import { apiErrorMessage } from "../../api/axios";
import { choose, combinationsFor, offered, sameSubject, type Selection } from "./selection";

const control = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
const KINDS: [CatalogueSubject["kind"], string][] = [["COMPULSORY", "Compulsory"], ["LEARNING_AREA", "Learning areas"], ["SHARED", "Offered to everyone"], ["ELECTIVE", "Electives"]];
export const BLOCKED: Record<string, string> = {
  AWAITING_REVIEW: "waiting for academic review", RIGHTS_NOT_RECORDED: "no recorded permission for its source", SOURCE_NOT_APPROVED: "its source document is not approved",
  SUBJECT_NOT_APPROVED: "its subject is not approved", NEEDS_CHECKING: "a reading problem to check against the source", REJECTED: "rejected in review", WITHDRAWN: "withdrawn",
};
const GUIDANCE: [string, string][] = [
  ["inquiryQuestions", "Key inquiry questions"], ["learningExperiences", "Learning experiences"], ["coreCompetencies", "Core competencies"], ["values", "Values"],
  ["pertinentIssues", "Pertinent and contemporary issues"], ["suggestedResources", "Resources"], ["assessmentGuidance", "Assessment guidance"], ["assessmentRubric", "Assessment rubric"], ["lessonAllocation", "Lesson allocation"],
];
export const useLevels = () => useQuery({ queryKey: ["academic", "levels"], queryFn: academicApi.levels, staleTime: 300_000 });
export const useLevelSubjects = (level: string) => useQuery({ queryKey: ["academic", "subjects", level], queryFn: () => academicApi.subjects(level), enabled: !!level, staleTime: 60_000 });
export const useOutline = (v: Pick<Selection, "level" | "subject" | "version">, on = true) =>
  useQuery({ queryKey: ["academic", "outline", v.level, v.subject, v.version], queryFn: () => academicApi.outline(v.level, v.subject, v.version), enabled: on && !!v.level && !!v.subject, staleTime: 30_000, retry: false });

function Pick({ label, value, onChange, children, disabled }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; disabled?: boolean }) {
  return <label className="block text-sm">{label}<select className={control} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{children}</select></label>;
}

/**
 * The connected curriculum menus used on every screen that needs a subject or an outcome.
 * `mine` lists the classes a teacher has; with `only`, nothing else can be chosen.
 */
export function CurriculumPicker({ value, onChange, levels, mine = [], only = false, depth = "outcomes", names, fixed = false, waiting }: {
  value: Selection; onChange: (v: Selection) => void; levels?: readonly string[]; mine?: { level: string; subject: string }[]; only?: boolean; depth?: "subject" | "parts" | "outcomes";
  /** Other words for the first two menus, such as "Class" where a page asks for two curricula. */
  names?: { level?: string; subject?: string };
  /** The level and subject come from a class already chosen, so only what lies below them is asked. "parts" stops at the sub-strand. */
  fixed?: boolean;
  /** What the page does when no outcome of the subject is approved yet. */
  waiting?: string;
}) {
  const all = useLevels(), data = useLevelSubjects(value.level), outline = useOutline(value, depth !== "subject");
  const shown = (all.data?.levels ?? []).filter((l) => (!levels || levels.includes(l.code)) && (!only || mine.some((m) => m.level === l.code)));
  const senior = !!data.data?.senior, tracks = all.data?.pathways?.find((p) => p.pathway === value.pathway)?.tracks ?? [];
  const isMine = (s: { subject: string }) => mine.some((m) => m.level === value.level && sameSubject(value.level, m.subject, s.subject));
  const subjects = offered(data.data, value).filter((s) => !only || isMine(s)), known = subjects.some((s) => s.official);
  const combinations = senior && value.pathway ? combinationsFor(data.data, value.pathway, value.track, tracks.map((t) => t.name)) : [];
  const set = <K extends keyof Selection>(field: K, next: Selection[K]) => onChange(choose(value, field, next));
  const option = (s: CatalogueSubject) => <option key={s.subject} value={s.subject}>{s.subject}{s.awaiting && depth === "outcomes" ? " (awaiting review)" : ""}</option>;
  const o = outline.data, strands = [...new Set(o?.sub_strands.map((s) => s.strand))];
  const inStrand = (o?.sub_strands ?? []).filter((s) => s.strand === value.strand), open = inStrand.find((s) => s.sub_strand === value.subStrand);
  const error = all.error ?? data.error ?? outline.error;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {!fixed && <Pick label={names?.level ?? "Grade or level"} value={value.level} onChange={(v) => set("level", v)}>
          <option value="">Choose a level</option>
          {[...new Set(shown.map((l) => l.stage))].map((stage) => <optgroup key={stage} label={stage}>{shown.filter((l) => l.stage === stage).map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</optgroup>)}
        </Pick>}
        {senior && !only && !fixed && (
          <>
            <Pick label="Pathway" value={value.pathway} onChange={(v) => set("pathway", v)}>
              <option value="">All pathways</option>
              {all.data?.pathways?.map((p) => <option key={p.pathway}>{p.pathway}</option>)}
            </Pick>
            {!!value.pathway && (
              <Pick label="Track" value={value.track} onChange={(v) => set("track", v)}>
                <option value="">All tracks</option>
                {tracks.map((t) => <option key={t.id}>{t.name}</option>)}
              </Pick>
            )}
            {!!combinations.length && (
              <Pick label="Ministry subject combination" value={value.combination} onChange={(v) => set("combination", v)}>
                <option value="">Any</option>
                {combinations.map((c) => <option key={c.id} value={c.id}>{c.code}: {c.subjects.join(", ")}</option>)}
              </Pick>
            )}
          </>
        )}
        {!fixed && <Pick label={names?.subject ?? "Subject"} value={subjects.find((s) => sameSubject(value.level, s.subject, value.subject))?.subject ?? ""} disabled={!value.level || data.isPending} onChange={(v) => set("subject", v)}>
          <option value="">{value.level && data.isPending ? "Loading…" : "Choose a subject"}</option>
          {!only && subjects.some(isMine) && <optgroup label="My subjects">{subjects.filter(isMine).map(option)}</optgroup>}
          {KINDS.map(([kind, label]) => {
            const list = subjects.filter((s) => s.kind === kind && (only || !isMine(s)) && (s.official || !known));
            return list.length ? <optgroup key={kind} label={label}>{list.map(option)}</optgroup> : null;
          })}
          {known && subjects.some((s) => !s.official && (only || !isMine(s))) && <optgroup label="Not in the KICD designs held here">{subjects.filter((s) => !s.official && (only || !isMine(s))).map(option)}</optgroup>}
        </Pick>}
        {depth === "outcomes" && !!value.subject && !!o && o.versions.length > 1 && (
          <Pick label="Curriculum edition" value={value.version || (o.version ?? "")} onChange={(v) => set("version", v)}>{o.versions.map((v) => <option key={v}>{v}</option>)}</Pick>
        )}
        {depth !== "subject" && !!strands.length && (
          <>
            <Pick label="Strand" value={value.strand} onChange={(v) => set("strand", v)}>
              <option value="">Whole subject</option>
              {strands.map((s) => <option key={s}>{s}</option>)}
            </Pick>
            {!!value.strand && (
              <Pick label="Sub-strand" value={value.subStrand} onChange={(v) => set("subStrand", v)}>
                <option value="">Whole strand</option>
                {inStrand.map((s) => <option key={s.sub_strand}>{s.sub_strand}</option>)}
              </Pick>
            )}
          </>
        )}
      </div>
      {depth !== "subject" && !!value.subject && (
        <>
          {outline.isPending && <p role="status" className="text-sm text-slate-500">Loading the curriculum…</p>}
          {o && !o.sub_strands.length && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              {waiting ?? (o.awaiting ? `The ${o.awaiting.toLocaleString()} outcomes of this subject are waiting for academic review, so nothing can be generated from them yet.` : "The curriculum for this subject is not held here yet.")}
            </p>
          )}
          {!!o?.sub_strands.length && <p className="text-xs text-slate-500">{o.approved.toLocaleString()} approved outcome(s){o.awaiting ? `, ${o.awaiting.toLocaleString()} not usable yet` : ""}{o.version ? ` · edition ${o.version}` : ""}</p>}
          {open && depth === "outcomes" && (
            <fieldset className="rounded-lg border p-3">
              <legend className="px-1 text-sm font-medium">Learning outcomes</legend>
              <p className="text-xs text-slate-500">Leave all unticked to use every approved outcome of this sub-strand.</p>
              {open.outcomes.map((x) => (
                <label key={x.id} className={`flex min-h-11 items-start gap-2 py-2 text-sm ${x.blocked ? "text-slate-500" : ""}`}>
                  <input type="checkbox" className="mt-1" disabled={!!x.blocked} checked={value.outcomes.includes(x.id)}
                    onChange={(e) => set("outcomes", e.target.checked ? [...value.outcomes, x.id] : value.outcomes.filter((id) => id !== x.id))} />
                  <span>{x.text}{x.blocked && <span className="block text-xs text-amber-800">Blocked: {BLOCKED[x.blocked] ?? x.blocked}</span>}</span>
                </label>
              ))}
            </fieldset>
          )}
          {open && depth === "outcomes" && GUIDANCE.some(([k]) => open.guidance[k]) && (
            <details className="rounded-lg border p-3 text-sm">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">What the curriculum says for this sub-strand</summary>
              {GUIDANCE.filter(([k]) => open.guidance[k]).map(([k, label]) => <p key={k} className="mt-2 whitespace-pre-line text-slate-700"><b>{label}:</b> {open.guidance[k]}</p>)}
            </details>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, "The subject list could not be loaded.")}</p>}
    </div>
  );
}
