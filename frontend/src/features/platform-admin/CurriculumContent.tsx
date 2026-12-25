import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { registryApi, type AcademicPeriod, type BatchJob, type BatchRequest, type LibraryDocumentDetail, type Stage } from "../../api/curriculum-registry.api";
import { Link } from "react-router-dom";
import { BLOCKED, CurriculumPicker, useLevelSubjects } from "../academic/CurriculumPicker";
import { EMPTY, offered, sameSubject, type Selection } from "../academic/selection";
import { DocumentText } from "../trainee/PublishedDocuments";
import { Findings, Pilot, WriteAgain } from "./ContentQuality";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const LEVELS = ["G10", "G11", "G12", "G7", "G8", "G9", "G4", "G5", "G6", "G1", "G2", "G3", "PP1", "PP2", "DTE"];
export const AUDIENCES: Record<string, string> = {
  LS: "School learners",
  LI: "Independent learners",
  TS: "School teachers",
  TI: "Independent teachers",
  DT: "Teacher trainees",
};
export const TYPES: Record<string, string> = {
  PRACTICE_QUESTIONS: "Practice questions with explanations",
  ASSIGNMENTS: "Assignment questions",
  LEARNER_NOTES: "Study notes",
  REVISION_LOOPS: "Revision exercise",
  PRACTICAL_ACTIVITY: "Practical activity",
  LABORATORY_ACTIVITY: "Laboratory exercise",
  WORKSHEETS: "Worksheet",
  LESSON_PLANS: "Lesson plan",
  SCHEMES_OF_WORK: "Scheme of work",
  TEACHING_NOTES: "Teaching notes",
  EXAMINATIONS: "Assessment paper",
  MARKING_GUIDES: "Marking scheme",
  ASSESSMENT_RUBRICS: "Assessment rubric",
  SAMPLE_LESSON_PLANS: "Sample lesson plan (trainees)",
  TEACHING_AIDS: "Teaching aid (trainees)",
  OBSERVATION_TEMPLATES: "Observation template (trainees)",
  PORTFOLIO_TEMPLATES: "Portfolio template (trainees)",
  STUDY_GUIDES: "Study guide (diploma)",
  SELF_ASSESSMENTS: "Self-assessment (diploma)",
  MOCK_EXAMINATIONS: "Practice examination (diploma)",
  MICROTEACHING: "Microteaching task (diploma)",
  PEDAGOGY_CASE_STUDIES: "Case study (diploma)",
};
const WORKSPACE_OF: Record<string, string> = { LS: "LEARNER", LI: "LEARNER", TS: "TEACHER", TI: "TEACHER", DT: "TRAINEE" };
export const usePlaces = () => useQuery({ queryKey: ["library-places"], queryFn: registryApi.places, staleTime: Infinity });
type Place = { component?: string; lab?: string; tool?: string };

/** Where a resource appears. Labs and tools the application does not have cannot be chosen. */
function PlaceFields({ profile, type, level, subject, value, onChange }: { profile: string; type: string; level: string; /** One subject lets the server pick its lab. */ subject?: string; value: Place; onChange: (p: Place) => void }) {
  const places = usePlaces().data;
  const components = places?.components.filter((c) => c.workspace === WORKSPACE_OF[profile] && c.types.includes(type)) ?? [];
  const usual = components.find((c) => c.types[0] === type) ?? components[0], component = value.component || usual?.key;
  const grade = Number(/^G(\d+)$/.exec(level)?.[1]);
  const labs = component === "learner.labs" || component === "teacher.practicals" ? places?.labs.filter((l) => grade >= l.grades[0] && grade <= l.grades[1]) ?? [] : [];
  const lab = labs.find((l) => l.key === value.lab) ?? (labs.length === 1 ? labs[0] : undefined);
  if (!components.length) return null;
  return (
    <>
      <Field label="Shown in">
        <select className={input} value={value.component ?? ""} onChange={(e) => onChange({ component: e.target.value || undefined })}>
          <option value="">{usual?.label} (usual place)</option>
          {components.filter((c) => c !== usual).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </Field>
      {labs.length > 1 && (
        <Field label="Lab">
          <select className={input} required={!subject} value={value.lab ?? ""} onChange={(e) => onChange({ ...value, lab: e.target.value || undefined, tool: undefined })}>
            <option value="">{subject ? `The usual lab for ${subject}` : "Choose a lab"}</option>
            {labs.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
          </select>
        </Field>
      )}
      {!!lab?.tools.length && (
        <Field label="Lab tool (optional)">
          <select className={input} value={value.tool ?? ""} onChange={(e) => onChange({ ...value, lab: lab.key, tool: e.target.value || undefined })}>
            <option value="">None</option>
            {lab.tools.map((t) => <option key={t.key} value={t.key} disabled={!t.available}>{t.label}{!t.available && " (not built yet)"}</option>)}
          </select>
        </Field>
      )}
    </>
  );
}
function usePlaceName() {
  const places = usePlaces().data;
  return (p: { component: string | null; lab: string | null }) => {
    const component = places?.components.find((c) => c.key === p.component)?.label ?? "Document list";
    const lab = places?.labs.find((l) => l.key === p.lab)?.label;
    return lab ? `${component}, ${lab}` : component;
  };
}

const publicationText: Record<string, string> = {
  PUBLISHED: "Published",
  DRAFT: "Draft",
  SUPERSEDED: "Older curriculum",
  UNCONFIRMED: "Not confirmed",
};
const statusText = { DRAFT: "Needs review", APPROVED: "Approved", REJECTED: "Rejected" };

const pick = ({ component, lab, tool }: Place) => ({ component, lab, tool });
function Problem({ error, text }: { error: unknown; text: string }) {
  return error ? (
    <p role="alert" className="text-sm text-red-700">
      {apiErrorMessage(error, text)}
    </p>
  ) : null;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium">
      {label}
      {children}
    </label>
  );
}
function Options({ of }: { of: Record<string, string> }) {
  return Object.entries(of).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

export function DesignImport() {
  const client = useQueryClient();
  const [level, setLevel] = useState("G10");
  const designs = useQuery({ queryKey: ["curriculum-registry", "designs"], queryFn: registryApi.designs });
  const refresh = () => void client.invalidateQueries({ queryKey: ["curriculum-registry"] });
  const run = useMutation({ mutationFn: () => registryApi.importDesigns({ level }), onSuccess: refresh });
  const upload = useMutation({ mutationFn: registryApi.uploadDesign, onSuccess: refresh });
  const rows = (designs.data ?? []).filter((d) => d.level === level);
  const waiting = rows.filter((d) => !d.imported).length;
  return (
    <>
      <p className="text-sm text-slate-600">
        Reads strands, outcomes and guidance from each design. Everything arrives unreviewed, and importing again adds
        nothing twice.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Level">
          <select className={input} value={level} onChange={(e) => setLevel(e.target.value)}>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </Field>
        <button className={button} disabled={!waiting || run.isPending} onClick={() => run.mutate()}>
          {run.isPending ? "Importing…" : `Import next designs (${waiting} waiting)`}
        </button>
      </div>
      <Problem error={designs.error ?? run.error} text="The designs could not be imported." />
      {run.data && (
        <div role="status" className="text-sm">
          <p>
            {run.data.imported.length} imported, {run.data.remaining} left.
          </p>
          {run.data.failed.map((f) => (
            <p key={f.level + f.subject} className="text-red-700">
              {f.level} {f.subject}: {f.reason}
            </p>
          ))}
        </div>
      )}
      <ul className="divide-y rounded-xl border bg-white text-sm">
        {rows.map((d) => (
          <li key={d.url + d.subject} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>
              {d.subject}
              <span className="ml-2 text-xs text-slate-500">
                {d.version} · {publicationText[d.publication] ?? d.publication}
              </span>
            </span>
            <span className="text-xs">{d.imported ? "Imported" : "Waiting"}</span>
          </li>
        ))}
        {!rows.length && (
          <li className="p-3 text-slate-500">
            {designs.isLoading ? "Loading…" : "No open source for this level. Add a document below."}
          </li>
        )}
      </ul>
      <form
        className="space-y-3 rounded-xl border bg-white p-4"
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          for (const [k, v] of [...data]) if (v === "") data.delete(k);
          upload.mutate(data);
        }}
      >
        <h2 className="font-semibold">Add a design you may use</h2>
        <p className="text-sm text-slate-600">For subjects without an open source. The file itself is not kept.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Document (PDF or Markdown)">
            <input className={input} type="file" name="file" accept=".pdf,.md" required />
          </Field>
          <Field label="Level">
            <select className={input} name="level" defaultValue="G10">
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Subject">
            <input className={input} name="subject" required minLength={2} maxLength={120} />
          </Field>
          <Field label="Version, as printed">
            <input className={input} name="version" required minLength={2} maxLength={60} />
          </Field>
          <Field label="Publication status">
            <select className={input} name="publication" defaultValue="UNCONFIRMED">
              <Options of={publicationText} />
            </select>
          </Field>
          <Field label="Source address (optional)">
            <input className={input} name="sourceUrl" type="url" pattern="https://.*" />
          </Field>
          <Field label="Pathway (optional)">
            <input className={input} name="pathway" maxLength={120} />
          </Field>
          <Field label="Track (optional)">
            <input className={input} name="track" maxLength={120} />
          </Field>
        </div>
        <Field label="Where it came from and why it may be used">
          <textarea className={input} name="usageNote" required minLength={10} maxLength={1000} rows={2} />
        </Field>
        <button className={button} disabled={upload.isPending}>
          {upload.isPending ? "Reading…" : "Add document"}
        </button>
        <Problem error={upload.error} text="This document could not be read." />
        {upload.data && (
          <p role="status" className="text-sm">
            {upload.data.outcomes} outcomes read from {upload.data.subStrands} sub-strands, all unreviewed.
          </p>
        )}
      </form>
    </>
  );
}

const dollars = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;
/** What AI requests cost in the last 90 days, by purpose and destination. */
export function AiSpending() {
  const costs = useQuery({ queryKey: ["ai-costs"], queryFn: registryApi.aiCosts });
  if (costs.error) return <Problem error={costs.error} text="AI spending could not be loaded." />;
  if (!costs.data) return <p role="status" className="text-sm">Loading…</p>;
  const { prices, rows } = costs.data;
  return (
    <>
      <p className="text-sm text-slate-600">
        Last 90 days, at ${prices.input} in and ${prices.output} out per million tokens.{!prices.confirmed && " These prices are not confirmed with the provider, so treat the costs as estimates."}
      </p>
      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead><tr>{["Purpose", "Destination", "Model", "Requests", "Failed", "Retries", "Tokens in / out", "Resources", "Estimated", "Actual", "Retry cost", "No answer recorded"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={[r.purpose, r.component, r.model].join("|")} className="border-t">
                  <td className="p-3">{r.purpose.toLowerCase().replace(/_/g, " ")}</td><td className="p-3">{r.component ?? "Not set"}</td><td className="p-3">{r.model}</td>
                  <td className="p-3">{r.requests}</td><td className="p-3">{r.failed}</td><td className="p-3">{r.retries}</td>
                  <td className="p-3">{r.input_tokens.toLocaleString()} / {r.output_tokens.toLocaleString()}</td><td className="p-3">{r.resources}</td>
                  <td className="p-3">{dollars(r.estimated_usd)}</td><td className="p-3">{dollars(r.actual_usd)}</td><td className="p-3">{dollars(r.retry_usd)}</td><td className="p-3">{dollars(r.unsettled_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm">No AI request has been made.</p>}
    </>
  );
}

const STATUS_NAMES = { CONFIRMED: "Confirmed", PROVISIONAL: "Provisional or draft", UNVERIFIED: "Unverified", WITHDRAWN: "Withdrawn" } as const;
/** How far each subject can be trusted. Only confirmed outcomes reach generation or customers. */
export function CurriculumStatus() {
  const rows = useQuery({ queryKey: ["curriculum-status"], queryFn: registryApi.curriculumStatus });
  if (rows.error) return <Problem error={rows.error} text="The curriculum status could not be loaded." />;
  if (!rows.data) return <p role="status" className="text-sm">Loading…</p>;
  const subjects = [...new Set(rows.data.map((r) => `${r.level}|${r.subject}`))], keys = Object.keys(STATUS_NAMES) as (keyof typeof STATUS_NAMES)[];
  const count = (key: string, status: string) => rows.data.find((r) => `${r.level}|${r.subject}` === key && r.status === status)?.outcomes ?? 0;
  return (
    <>
      <p className="text-sm text-slate-600">Outcomes by status. Only confirmed outcomes are used for generation and publishing.</p>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead><tr><th className="p-3 font-medium">Subject</th>{keys.map((k) => <th key={k} className="p-3 font-medium">{STATUS_NAMES[k]}</th>)}</tr></thead>
          <tbody>{subjects.map((s) => <tr key={s} className="border-t"><td className="p-3">{s.replace("|", " ")}</td>{keys.map((k) => <td key={k} className="p-3">{count(s, k).toLocaleString()}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

/** The jobs of one request share a budget, so they are shown together. */
function byRequest(jobs: BatchJob[]) {
  const out = new Map<string, BatchJob[]>();
  for (const j of jobs) out.set(j.input.request ?? j.id, [...(out.get(j.input.request ?? j.id) ?? []), j]);
  return [...out];
}

export function BatchGeneration() {
  const client = useQueryClient();
  const [form, setForm] = useState<BatchRequest>({
    level: "G10", subject: "", resourceType: "PRACTICE_QUESTIONS", difficulty: "MIXED", quantity: 10, profile: "LS", budget_usd: 5,
  });
  const [picked, setPicked] = useState<Selection>({ ...EMPTY, level: "G10" }), [more, setMore] = useState<string[]>([]);
  const others = offered(useLevelSubjects(picked.level).data, picked).filter((s) => !sameSubject(picked.level, s.subject, picked.subject));
  const placeName = usePlaceName();
  const several = !!picked.subject && !picked.strand && more.length > 0;
  const jobs = useQuery({
    queryKey: ["curriculum-batches"],
    queryFn: registryApi.batches,
    refetchInterval: (q) => (q.state.data?.some((j) => ["QUEUED", "RUNNING"].includes(j.status)) ? 10_000 : false),
  });
  const request = (): BatchRequest => ({
    ...form,
    level: picked.level,
    subject: picked.subject,
    ...(several ? { subjects: [picked.subject, ...more] } : {
      strand: picked.strand || undefined, subStrand: picked.subStrand || undefined, version: picked.version || undefined, outcomes: picked.outcomes.length ? picked.outcomes : undefined,
    }),
    pathway: picked.pathway || undefined,
    track: picked.track || undefined,
  });
  const plan = useMutation({ mutationFn: () => registryApi.planBatch(request()) });
  const start = useMutation({
    mutationFn: () => registryApi.startBatch(request()),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["curriculum-batches"] }),
  });
  const choose = (v: Selection) => {
    // A lab belongs to a grade and subject, so it is chosen again with them.
    if (v.level !== picked.level || v.subject !== picked.subject) { setForm({ ...form, lab: undefined, tool: undefined }); setMore([]); }
    setPicked(v);
    plan.reset();
    start.reset();
  };
  const again = useMutation({ mutationFn: registryApi.retryBatch, onSuccess: () => void client.invalidateQueries({ queryKey: ["curriculum-batches"] }) });
  const set = (change: Partial<BatchRequest>) => {
    setForm({ ...form, ...change });
    plan.reset();
    start.reset();
  };
  const p = plan.data;
  return (
    <>
      <p className="text-sm text-slate-600">
        Uses approved outcomes only. Everything is saved as a draft: questions in the <Link className="underline" to="/platform/question-bank">question bank</Link>, documents in the content repository. Nothing is published from here.
      </p>
      <Pilot onPick={(r) => { setForm({ ...r, quantity: r.quantity ?? 1, budget_usd: form.budget_usd }); setPicked({ ...EMPTY, level: r.level, subject: r.subject }); setMore([]); plan.reset(); start.reset(); }} />
      <form
        className="space-y-3 rounded-xl border bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          plan.mutate();
        }}
      >
        <h2 className="font-semibold">Curriculum</h2>
        <CurriculumPicker value={picked} onChange={choose} />
        {!!picked.subject && !picked.strand && !!others.length && (
          <details className="rounded-lg border p-3 text-sm">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">Add other subjects of this grade{more.length ? ` (${more.length} added)` : ""}</summary>
            <button type="button" className={button} onClick={() => { setMore(others.filter((s) => s.ready).map((s) => s.subject)); plan.reset(); start.reset(); }}>Add every subject with approved outcomes</button>
            <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
              {others.map((s) => (
                <label key={s.subject} className={`flex min-h-11 items-center gap-2 ${s.ready ? "" : "text-slate-500"}`}>
                  <input type="checkbox" disabled={!s.ready} checked={more.includes(s.subject)} onChange={(e) => { setMore(e.target.checked ? [...more, s.subject] : more.filter((x) => x !== s.subject)); plan.reset(); start.reset(); }} />
                  {s.subject}{!s.ready && (s.awaiting ? " (awaiting review)" : " (not held)")}
                </label>
              ))}
            </div>
          </details>
        )}
        <h2 className="font-semibold">What to make, and for whom</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Content">
            <select className={input} value={form.resourceType} onChange={(e) => set({ resourceType: e.target.value, quantity: ["PRACTICE_QUESTIONS", "ASSIGNMENTS"].includes(e.target.value) ? 10 : 1, format: undefined, component: undefined, lab: undefined, tool: undefined })}>
              <Options of={TYPES} />
            </select>
          </Field>
          {form.resourceType === "PRACTICE_QUESTIONS" && (
            <Field label="Question format">
              <select className={input} value={form.format ?? "MULTIPLE_CHOICE"} onChange={(e) => set({ format: e.target.value as "MULTIPLE_CHOICE" | "STRUCTURED" })}>
                <Options of={{ MULTIPLE_CHOICE: "Multiple choice", STRUCTURED: "Structured, with written answers" }} />
              </select>
            </Field>
          )}
          <Field label="Audience">
            <select className={input} value={form.profile} onChange={(e) => set({ profile: e.target.value, component: undefined, lab: undefined, tool: undefined })}>
              <Options of={AUDIENCES} />
            </select>
          </Field>
          <PlaceFields profile={form.profile} type={form.resourceType} level={picked.level} subject={picked.subject || undefined} value={form} onChange={(p) => set(pick(p))} />
          <Field label="Difficulty">
            <select className={input} value={form.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
              <Options of={{ MIXED: "Mixed", EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" }} />
            </select>
          </Field>
          <Field label="Quantity">
            <select className={input} value={form.total !== undefined ? "ALL" : "EACH"} onChange={(e) => set(e.target.value === "ALL" ? { total: form.quantity, quantity: 1 } : { quantity: Math.min(60, form.total ?? 1), total: undefined, per: undefined })}>
              <option value="EACH">For each sub-strand</option>
              <option value="ALL">In all, shared between sub-strands</option>
            </select>
          </Field>
          <Field label={form.total !== undefined ? "Number in all" : "Number for each sub-strand"}>
            {form.total !== undefined
              ? <input className={input} type="number" min={1} max={300} required value={form.total || ""} onChange={(e) => set({ total: Number(e.target.value) })} />
              : <input className={input} type="number" min={1} max={60} required value={form.quantity || ""} onChange={(e) => set({ quantity: Number(e.target.value) })} />}
          </Field>
          <Field label="Budget (US dollars)">
            <input className={input} type="number" min={0.01} max={1000} step={0.01} required value={form.budget_usd || ""} onChange={(e) => set({ budget_usd: Number(e.target.value) })} />
          </Field>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={!!form.again} onChange={(e) => set({ again: e.target.checked || undefined })} />
          Make new ones even where this is already saved
        </label>
        <button className={button} disabled={plan.isPending || !picked.level || !picked.subject}>
          Check this request
        </button>
        <Problem error={plan.error} text="This request could not be checked." />
        {p && (
          <div role="status" className="space-y-2 text-sm">
            <p>
              {p.jobs.length} job(s), {p.resources} resource(s), {p.ai_requests} AI request(s).
              {!!p.already_saved && ` ${p.already_saved} already in the repository.`}
            </p>
            <p>
              About {(p.estimate.input_tokens + p.estimate.output_tokens).toLocaleString()} tokens, ${p.estimate.cost_usd.toFixed(2)}, at $
              {p.estimate.prices.input} in and ${p.estimate.prices.output} out per million tokens.
              {p.estimate.prices.confirmed === false && " These prices are not confirmed with the provider."}
              {p.estimate.budget_needed_usd !== undefined && ` The budget must be at least $${p.estimate.budget_needed_usd.toFixed(2)}, because the highest possible cost of each request is held before it is sent.`}
            </p>
            {p.destination && <p>Written for {AUDIENCES[form.profile]}: {placeName(p.destination)}.</p>}
            {p.coverage && (
              <p>
                {p.coverage.approved.toLocaleString()} approved outcome(s) in this selection.
                {!!Object.keys(p.coverage.blocked).length && ` Not used: ${Object.entries(p.coverage.blocked).map(([why, n]) => `${n.toLocaleString()} ${BLOCKED[why] ?? why}`).join("; ")}.`}
              </p>
            )}
            {(p.subjects?.length ?? 0) > 1 && <ul className="list-disc pl-5">{p.subjects!.map((x) => <li key={x.subject}>{x.subject}: {x.resources} resource(s), {x.ai_requests} request(s), ${x.cost_usd.toFixed(2)}{!!x.already_saved && `, ${x.already_saved} already saved`}</li>)}</ul>}
            {p.refused?.map((x) => <p key={x.subject} className="text-amber-800">{x.subject} is left out: {x.reason}</p>)}
            {p.model && <p className="text-xs text-slate-500">AI model: {p.model}. It is set on the server.</p>}
            {p.within_budget === false && <p className="text-red-700">This is above the budget.</p>}
            {p.skipped.map((s) => (
              <p key={s.strand + s.subStrand} className="text-xs text-slate-500">
                Skipped {s.subStrand}: the design does not give {s.missing.map((m) => m.replace(/([A-Z])/g, " $1").toLowerCase()).join(", ")}.
              </p>
            ))}
            {!p.enabled && <p>Batch generation is switched off on this server.</p>}
            <button type="button" className={button} disabled={!p.enabled || !p.jobs.length || !p.within_budget || start.isPending || start.isSuccess} onClick={() => start.mutate()}>
              Generate and save as draft
            </button>
          </div>
        )}
        <Problem error={start.error} text="Generation could not start." />
        {start.data && (
          <p role="status" className="text-sm">
            {start.data.queued.length} job(s) queued, {start.data.reused} already done or waiting.
          </p>
        )}
      </form>
      <Problem error={jobs.error} text="The jobs could not be loaded." />
      <Problem error={again.error} text="This job could not be tried again." />
      <h2 className="font-semibold">Progress</h2>
      {byRequest(jobs.data ?? []).map(([key, list]) => {
        const wanted = list.reduce((n, j) => n + (j.input.quantity ?? 0), 0), saved = list.reduce((n, j) => n + (j.result?.count ?? 0), 0), spent = list.reduce((n, j) => n + (j.result?.cost_usd ?? 0), 0), dropped = list.reduce((n, j) => n + (j.result?.duplicates ?? 0), 0);
        const failed = list.filter((j) => ["FAILED", "PAUSED"].includes(j.status)).length, waiting = list.filter((j) => ["QUEUED", "RUNNING"].includes(j.status)).length, [first] = list;
        return (
          <details key={key} className="rounded-xl border bg-white text-sm" open={waiting > 0 || failed > 0}>
            <summary className="cursor-pointer p-3">
              <b>{first.input.level} {[...new Set(list.map((j) => j.input.subject))].join(", ")}</b> · {TYPES[first.input.resourceType] ?? first.input.resourceType} · {new Date(first.createdAt).toLocaleDateString("en-KE")}
              <span className="mt-1 block text-xs text-slate-500">
                {saved} of {wanted} saved{waiting ? ` · ${waiting} job(s) to go` : ""}{failed ? ` · ${failed} failed` : ""}{dropped ? ` · ${dropped} too alike, left out` : ""} · ${spent.toFixed(2)} spent{first.input.budget_usd ? ` of $${first.input.budget_usd.toFixed(2)}` : ""}
              </span>
            </summary>
            <ul className="divide-y border-t">
              {list.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div>
                    {j.input.subject} · {j.input.subStrand || "Whole selection"}
                    <p className="mt-1 text-xs text-slate-500">
                      {j.status.toLowerCase()}
                      {j.result?.count != null && ` · ${j.result.count} saved`}
                      {!!j.result?.duplicates && ` · ${j.result.duplicates} duplicate(s) dropped`}
                      {!!j.result?.cost_usd && ` · $${j.result.cost_usd.toFixed(2)}`}
                      {j.error && ` · ${j.error}`}
                    </p>
                  </div>
                  {["FAILED", "PAUSED"].includes(j.status) && <button className={button} disabled={again.isPending} onClick={() => again.mutate(j.id)}>Try again within the same budget</button>}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      {!jobs.data?.length && <p className="rounded-xl border bg-white p-3 text-sm text-slate-500">{jobs.isLoading ? "Loading…" : "No jobs yet."}</p>}
    </>
  );
}

const STAGES: Record<Stage, string> = { AWAITING_REVIEW: "Draft, awaiting review", APPROVED: "Approved", SCHEDULED: "Scheduled", PUBLISHED: "Published", WITHDRAWN: "Withdrawn", REJECTED: "Rejected" };
/** Every generated document, kept in the database until a person deletes the account that owns it. Questions are kept in the question bank. */
export function GeneratedDocuments({ start = {} }: { start?: Record<string, string> }) {
  const [stage, setStage] = useState(start.stage ?? "AWAITING_REVIEW"), [where, setWhere] = useState<Selection>({ ...EMPTY, level: start.level ?? "" });
  const [f, setF] = useState({ type: start.type ?? "", profile: "", component: "", search: "" });
  const placeName = usePlaceName(), places = usePlaces().data;
  const filters = { ...f, stage, level: where.level, subject: where.subject, strand: where.strand };
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(start.open ?? null);
  const client = useQueryClient(), [picked, setPicked] = useState<string[]>([]);
  const query = useQuery({
    queryKey: ["library-documents", filters, page],
    queryFn: () => registryApi.documents({ page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) }),
    placeholderData: (old) => old,
  });
  const filter = (change: () => void) => { change(); setPage(1); setPicked([]); };
  const chosen = (query.data?.items ?? []).filter((d) => picked.includes(d.id));
  const approve = useMutation({
    mutationFn: () => registryApi.reviewDocuments(chosen.map(({ id, updated_at }) => ({ id, updated_at }))),
    onSuccess: () => { setPicked([]); void client.invalidateQueries({ queryKey: ["library-documents"] }); },
  });
  const detail = useQuery({ queryKey: ["library-documents", open], queryFn: () => registryApi.document(open!), enabled: !!open });
  if (open)
    return (
      <>
        <button className={button} onClick={() => setOpen(null)}>
          Back to documents
        </button>
        <Problem error={detail.error} text="This document could not be opened." />
        {detail.data && <Document key={detail.data.updated_at} doc={detail.data} publishing={!!query.data?.publishing_enabled} />}
      </>
    );
  return (
    <>
      <p className="text-sm text-slate-600">Documents made on this platform. Practice and assignment questions are in the <Link className="underline" to="/platform/question-bank">question bank</Link>. Teachers' and trainees' own documents are private and never listed here.</p>
      <nav aria-label="Status" className="flex flex-wrap gap-2">
        {[["", "All"], ...Object.entries(STAGES)].map(([key, label]) => (
          <button key={key} className={`${button} ${stage === key ? "!bg-[#101820] text-white" : ""}`} aria-pressed={stage === key} onClick={() => filter(() => setStage(key))}>{label}</button>
        ))}
      </nav>
      <details className="rounded-xl border bg-white p-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Search and filter</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label="Words in the title"><input type="search" className={input} maxLength={100} value={f.search} onChange={(e) => filter(() => setF({ ...f, search: e.target.value }))} /></Field>
          <Field label="Content"><select className={input} value={f.type} onChange={(e) => filter(() => setF({ ...f, type: e.target.value }))}><option value="">All content</option><Options of={TYPES} /></select></Field>
          <Field label="Audience"><select className={input} value={f.profile} onChange={(e) => filter(() => setF({ ...f, profile: e.target.value, component: "" }))}><option value="">All audiences</option><Options of={AUDIENCES} /></select></Field>
          <Field label="Workspace part">
            <select className={input} value={f.component} onChange={(e) => filter(() => setF({ ...f, component: e.target.value }))}>
              <option value="">Any part</option>
              {places?.components.filter((c) => !f.profile || c.workspace === WORKSPACE_OF[f.profile]).map((c) => <option key={c.key} value={c.key}>{c.label} ({c.workspace.toLowerCase()})</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-3"><CurriculumPicker value={where} onChange={(v) => filter(() => setWhere(v))} /></div>
      </details>
      <p className="text-xs text-slate-500">{query.data?.total ?? 0} document(s)</p>
      <Problem error={query.error ?? approve.error} text="The documents could not be loaded." />
      {!!chosen.length && <button className={button} disabled={approve.isPending} onClick={() => approve.mutate()}>Approve {chosen.length} I have read</button>}
      {approve.data && (
        <div role="status" className="text-sm">
          <p>{approve.data.approved} approved.{!!approve.data.kept.length && ` ${approve.data.kept.length} kept for you to open:`}</p>
          {approve.data.kept.map((k) => <p key={k.id} className="text-red-700">{query.data?.items.find((d) => d.id === k.id)?.title ?? "A document"}: {k.reason}</p>)}
        </div>
      )}
      <ul className="divide-y rounded-xl border bg-white text-sm">
        {query.data?.items.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            {d.review_status === "DRAFT" && <label className="flex min-h-11 min-w-11 items-center justify-center"><input type="checkbox" aria-label={`Choose ${d.title}`} checked={picked.includes(d.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, d.id] : picked.filter((x) => x !== d.id))} /></label>}
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{d.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {d.level} · {d.subject} · {d.type.label} · {d.stage ? STAGES[d.stage] : statusText[d.review_status]}
                {!!d._count.versions && ` · ${d._count.versions} earlier version(s)`}
                {d.cost_usd != null && ` · ${dollars(d.cost_usd)}`}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {d.places?.length ? d.places.map((p) => `${AUDIENCES[p.profile]}: ${placeName({ component: p.component, lab: null })}`).join("; ") : d.meant_for?.profile ? `Meant for ${AUDIENCES[d.meant_for.profile]}: ${placeName({ component: d.meant_for.component, lab: null })}` : ""}
              </p>
            </div>
            <button className={button} aria-label={`Open ${d.title}`} onClick={() => setOpen(d.id)}>
              Open
            </button>
          </li>
        ))}
        {!query.data?.items.length && <li className="p-3 text-slate-500">{query.isLoading ? "Loading…" : "No documents."}</li>}
      </ul>
      {query.data && query.data.total > query.data.pageSize && (
        <div className="flex items-center gap-3 text-sm">
          <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          Page {page}
          <button className={button} disabled={page * query.data.pageSize >= query.data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

function Document({ doc, publishing }: { doc: LibraryDocumentDetail; publishing: boolean }) {
  const client = useQueryClient();
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState(doc.body);
  const refresh = () => void client.invalidateQueries({ queryKey: ["library-documents"] });
  const save = useMutation({ mutationFn: () => registryApi.editDocument(doc.id, { title, body, updated_at: doc.updated_at }), onSuccess: refresh });
  const review = useMutation({
    mutationFn: (decision: "APPROVED" | "REJECTED") => registryApi.reviewDocument(doc.id, { decision, updated_at: doc.updated_at }),
    onSuccess: refresh,
  });
  const publish = useMutation({ mutationFn: (settings: object) => registryApi.publishDocument(doc.id, settings), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: number) => registryApi.unpublishDocument(doc.id, id), onSuccess: refresh });
  const withdraw = useMutation({ mutationFn: () => registryApi.withdrawDocument(doc.id), onSuccess: refresh });
  const placeName = usePlaceName();
  const calendar = useQuery({ queryKey: ["academic-calendar"], queryFn: registryApi.calendar });
  const [profile, setProfile] = useState(doc.type.profiles[0]?.profile ?? "");
  const meant = doc.provenance?.destination;
  const [place, setPlace] = useState<Place>(meant && WORKSPACE_OF[profile] === meant.component.split(".")[0].toUpperCase() ? { component: meant.component, lab: meant.lab ?? undefined, tool: meant.tool ?? undefined } : {});
  const [period, setPeriod] = useState("");
  const dirty = title !== doc.title || body !== doc.body;
  const busy = save.isPending || review.isPending || publish.isPending || remove.isPending || withdraw.isPending;
  return (
    <section className="space-y-4 rounded-xl border bg-white p-4">
      <p className="text-sm text-slate-500">
        {doc.level} · {doc.subject} · {doc.type.label} · {doc.stage ? STAGES[doc.stage] : statusText[doc.review_status]}
        {doc.provenance?.generation && ` · ${doc.provenance.generation.model}, ${dollars(doc.provenance.generation.cost_usd / (doc.provenance.generation.resources || 1))}`}
      </p>
      <Field label="Title">
        <input className={input} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Text">
        <textarea className={input} rows={16} maxLength={50000} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
      <Findings of={doc.quality} />
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Preview as the customer sees it</summary>
        <p className="text-xs text-slate-500">{AUDIENCES[profile] ?? "Audience not set"} · {placeName({ component: place.component ?? null, lab: place.lab ?? null })}</p>
        <div className="mt-2 rounded-lg border p-4"><p className="font-medium">{title}</p><DocumentText body={body} /></div>
      </details>
      {doc.provenance && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">Curriculum used (version {doc.provenance.curriculum_version})</summary>
          <ul className="mt-2 list-disc pl-5">
            {doc.provenance.sources.map((s) => (
              <li key={s.url}>
                {s.title}
                {s.pages && `, pages ${s.pages}`}
              </li>
            ))}
            <li>{doc.provenance.outcomes.length} approved outcome(s): {[...new Set(doc.provenance.outcomes.map((o) => o.sub_strand))].join("; ")}</li>
          </ul>
        </details>
      )}
      {!!doc.versions?.length && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Earlier versions ({doc.versions.length})</summary>
          {doc.versions.map((v) => (
            <details key={v.id} className="mt-2 rounded-lg border p-3">
              <summary className="cursor-pointer">{v.title} · until {new Date(v.replaced_at).toLocaleString("en-KE")}</summary>
              <DocumentText body={v.body} />
              <button className={`${button} mt-2`} onClick={() => { setTitle(v.title); setBody(v.body); }}>Put this text back in the editor</button>
            </details>
          ))}
        </details>
      )}
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={!dirty || busy} onClick={() => save.mutate()}>Save changes</button>
        <button className={button} disabled={dirty || busy || doc.review_status === "APPROVED"} onClick={() => review.mutate("APPROVED")}>Approve</button>
        <button className={button} disabled={dirty || busy || doc.review_status === "REJECTED"} onClick={() => review.mutate("REJECTED")}>Reject</button>
      </div>
      {doc.provenance && !doc.publications.length && <WriteAgain kind="DOCUMENT" id={doc.id} onDone={refresh} />}
      {doc.review_status === "APPROVED" && <p className="text-xs text-slate-500">Saving changes removes approval and publication.</p>}
      <Problem error={save.error ?? review.error ?? publish.error ?? remove.error ?? withdraw.error} text="This could not be saved." />
      {doc.review_status === "APPROVED" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Publication</h2>
            {!!doc.publications.length && <button className={button} disabled={busy} onClick={() => window.confirm("Take this back from every workspace? Learners keep their own records.") && withdraw.mutate()}>Withdraw from every workspace</button>}
          </div>
          <ul className="divide-y rounded-lg border text-sm">
            {doc.publications.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  {AUDIENCES[p.profile]} · {placeName(p)}
                  {p.school_id && ` · school ${p.school_id}`}
                  {p.requires_subscription && " · subscribers"} · from {new Date(p.publish_at).toLocaleString("en-KE")}
                  {p.expires_at && ` until ${new Date(p.expires_at).toLocaleString("en-KE")}`}
                  {p.period && ` · ${p.period.name}`}
                  {p.series_id && " · part of a schedule"}
                  {p.cycle_weeks && ` · week ${p.cycle_week} of every ${p.cycle_weeks}`}
                </span>
                <button className={button} disabled={busy} onClick={() => remove.mutate(p.id)}>Remove</button>
              </li>
            ))}
            {!doc.publications.length && <li className="p-3 text-slate-500">Not published.</li>}
          </ul>
          {publishing ? (
            <form
              aria-label="Publish"
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const f = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== "")) as Record<string, string>;
                const number = (k: string) => (f[k] ? { [k]: Number(f[k]) } : {});
                const date = (k: string) => (f[k] ? { [k]: new Date(f[k]).toISOString() } : {});
                publish.mutate({
                  profile, ...pick(place), ...(period ? { period_id: Number(period) } : {}), requires_subscription: f.requires_subscription === "on",
                  ...number("school_id"), ...number("cycle_weeks"), ...number("cycle_week"), ...date("publish_at"), ...date("expires_at"),
                });
              }}
            >
              <Field label="Audience">
                <select className={input} value={profile} onChange={(e) => { setProfile(e.target.value); setPlace({}); }}>
                  {doc.type.profiles.map(({ profile }) => <option key={profile} value={profile}>{AUDIENCES[profile]}</option>)}
                </select>
              </Field>
              <Field label="School ID (optional)"><input className={input} name="school_id" type="number" min={1} /></Field>
              <PlaceFields profile={profile} type={doc.type_code} level={doc.level} subject={doc.subject} value={place} onChange={setPlace} />
              {!!calendar.data?.length && (
                <Field label="Term or holiday (optional)">
                  <select className={input} value={period} onChange={(e) => setPeriod(e.target.value)}>
                    <option value="">Own dates</option>
                    {calendar.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
              )}
              {!period && (
                <>
                  <Field label="From (optional)"><input className={input} name="publish_at" type="datetime-local" /></Field>
                  <Field label="Until (optional)"><input className={input} name="expires_at" type="datetime-local" /></Field>
                </>
              )}
              <Field label="Repeat every (weeks, optional)"><input className={input} name="cycle_weeks" type="number" min={2} max={52} /></Field>
              <Field label="Show in week (optional)"><input className={input} name="cycle_week" type="number" min={1} max={52} /></Field>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="requires_subscription" /> Subscribers only</label>
              <button className={button} disabled={dirty || busy}>Publish</button>
            </form>
          ) : (
            <p className="text-sm text-slate-500">Publishing is switched off on this server.</p>
          )}
        </>
      )}
    </section>
  );
}

/** Approved documents released over time, checked before anything is published. */
export function PublishingSchedule() {
  const client = useQueryClient(), placeName = usePlaceName();
  const calendar = useQuery({ queryKey: ["academic-calendar"], queryFn: registryApi.calendar });
  const [f, setF] = useState({ level: "G10", subject: "", type: "", profiles: ["LS"], school_id: "", every: "WEEK", rotate_by: "SUBJECT", per_release: 1, keep: true, requires_subscription: false, period_id: "", publish_at: "", expires_at: "" });
  const subjects = useLevelSubjects(f.level);
  const [place, setPlace] = useState<Place>({});
  const body = () => ({
    ...(f.level ? { level: f.level } : {}), ...(f.subject.trim() ? { subject: f.subject.trim() } : {}), ...(f.type ? { type: f.type } : {}), ...(f.school_id ? { school_id: Number(f.school_id) } : {}),
    profiles: f.profiles, every: f.every, rotate_by: f.rotate_by, per_release: f.per_release, keep: f.keep, requires_subscription: f.requires_subscription, ...pick(place),
    ...(f.period_id ? { period_id: Number(f.period_id) } : { ...(f.publish_at ? { publish_at: new Date(f.publish_at).toISOString() } : {}), ...(f.expires_at ? { expires_at: new Date(f.expires_at).toISOString() } : {}) }),
  });
  const plan = useMutation({ mutationFn: () => registryApi.previewSchedule(body()) });
  const start = useMutation({ mutationFn: () => registryApi.startSchedule(body()), onSuccess: () => void client.invalidateQueries({ queryKey: ["library-documents"] }) });
  const cancel = useMutation({ mutationFn: (series: string) => registryApi.cancelSchedule(series), onSuccess: () => { start.reset(); plan.reset(); } });
  const reset = () => { plan.reset(); start.reset(); };
  const set = (change: Partial<typeof f>) => { setF({ ...f, ...change }); reset(); };
  const p = plan.data, date = (d: string) => new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
  return (
    <>
      <form className="space-y-3 rounded-xl border bg-white p-4" aria-label="Publishing schedule" onSubmit={(e) => { e.preventDefault(); plan.mutate(); }}>
        <p className="text-sm text-slate-600">Uses approved documents only.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Level"><select className={input} value={f.level} onChange={(e) => { set({ level: e.target.value, subject: "" }); setPlace({}); }}><option value="">All levels</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Subject (optional)"><select className={input} value={f.subject} onChange={(e) => set({ subject: e.target.value })}><option value="">All subjects</option>{subjects.data?.subjects?.map((s) => <option key={s.subject}>{s.subject}</option>)}</select></Field>
          <Field label="Content"><select className={input} value={f.type} onChange={(e) => { set({ type: e.target.value }); setPlace({}); }}><option value="">All content</option><Options of={TYPES} /></select></Field>
          <Field label="School ID (optional)"><input className={input} type="number" min={1} value={f.school_id} onChange={(e) => set({ school_id: e.target.value })} /></Field>
          <fieldset className="flex flex-wrap gap-x-4 text-sm sm:col-span-2">
            <legend className="text-xs font-medium">Audience</legend>
            {Object.entries(AUDIENCES).map(([k, label]) => (
              <label key={k} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={f.profiles.includes(k)} onChange={(e) => { set({ profiles: e.target.checked ? [...f.profiles, k] : f.profiles.filter((x) => x !== k) }); setPlace({}); }} />
                {label}
              </label>
            ))}
          </fieldset>
          {f.type && f.level && new Set(f.profiles.map((x) => WORKSPACE_OF[x])).size === 1 && <PlaceFields profile={f.profiles[0]} type={f.type} level={f.level} value={place} onChange={(v) => { setPlace(v); reset(); }} />}
          <Field label="Release"><select className={input} value={f.every} onChange={(e) => set({ every: e.target.value })}><Options of={{ ONCE: "Once", WEEK: "Every week", FORTNIGHT: "Every two weeks", MONTH: "Every month" }} /></select></Field>
          {f.every !== "ONCE" && (
            <>
              <Field label="Take turns by"><select className={input} value={f.rotate_by} onChange={(e) => set({ rotate_by: e.target.value })}><Options of={{ NONE: "No turns", SUBJECT: "Subject", GRADE: "Grade", COMPONENT: "Part of the workspace" }} /></select></Field>
              <Field label="Documents in each release"><input className={input} type="number" min={1} max={50} required value={f.per_release || ""} onChange={(e) => set({ per_release: Number(e.target.value) })} /></Field>
            </>
          )}
          <Field label="Term or holiday"><select className={input} value={f.period_id} onChange={(e) => set({ period_id: e.target.value })}><option value="">Own dates</option>{calendar.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          {!f.period_id && (
            <>
              <Field label="From (optional)"><input className={input} type="datetime-local" value={f.publish_at} onChange={(e) => set({ publish_at: e.target.value })} /></Field>
              <Field label="Until (optional)"><input className={input} type="datetime-local" value={f.expires_at} onChange={(e) => set({ expires_at: e.target.value })} /></Field>
            </>
          )}
          {f.every !== "ONCE" && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={f.keep} onChange={(e) => set({ keep: e.target.checked })} /> Keep earlier releases visible</label>}
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={f.requires_subscription} onChange={(e) => set({ requires_subscription: e.target.checked })} /> Subscribers only</label>
        </div>
        <button className={button} disabled={plan.isPending || !f.profiles.length}>Preview schedule</button>
        <Problem error={plan.error ?? start.error ?? cancel.error} text="This schedule could not be made." />
        {p && (
          <div role="status" className="space-y-2 text-sm">
            <ol className="divide-y rounded-lg border">
              {p.releases.map((r) => (
                <li key={r.release} className="p-3">
                  <p className="font-medium">{date(r.publish_at)}</p>
                  {r.items.map((i) => <p key={i.id} className="text-slate-600">{i.title} · {i.level} {i.subject} · {[...new Set(i.places.map(placeName))].join("; ")}</p>)}
                </li>
              ))}
              {!p.releases.length && <li className="p-3 text-slate-500">Nothing to release.</li>}
            </ol>
            {!!p.left.length && <p>{p.left.length} document(s) do not fit before the end date.</p>}
            {p.skipped.map((s) => <p key={s.id} className="text-xs text-slate-500">Left out {s.title}: {s.reason}</p>)}
            {!p.enabled && <p>Publishing is switched off on this server.</p>}
            {start.data?.series_id ? (
              <p>Scheduled. <button type="button" className={button} disabled={cancel.isPending} onClick={() => cancel.mutate(start.data.series_id!)}>Cancel this schedule</button></p>
            ) : (
              <button type="button" className={button} disabled={!p.enabled || !p.publications || start.isPending} onClick={() => start.mutate()}>Publish this schedule</button>
            )}
          </div>
        )}
      </form>
      <Upcoming />
      <Calendar periods={calendar.data ?? []} />
    </>
  );
}

function Upcoming() {
  const soon = useQuery({ queryKey: ["library-documents", "upcoming"], queryFn: registryApi.upcoming });
  if (!soon.data?.length) return null;
  return (
    <section className="rounded-xl border bg-white p-4">
      <h2 className="font-semibold">Publishing in the next 90 days</h2>
      <ul className="mt-2 divide-y text-sm">{soon.data.map((p) => <li key={p.id + p.publish_at + p.profile} className="py-2">{new Date(p.publish_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}: {p.title} <span className="text-xs text-slate-500">{p.level} {p.subject} · {AUDIENCES[p.profile]}</span></li>)}</ul>
    </section>
  );
}

export function CalendarSettings() {
  const calendar = useQuery({ queryKey: ["academic-calendar"], queryFn: registryApi.calendar });
  return calendar.error ? <Problem error={calendar.error} text="The calendar could not be loaded." /> : <Calendar periods={calendar.data ?? []} />;
}

function Calendar({ periods }: { periods: AcademicPeriod[] }) {
  const client = useQueryClient(), empty = { name: "", kind: "TERM" as AcademicPeriod["kind"], starts_on: "", ends_on: "" };
  const [form, setForm] = useState<Omit<AcademicPeriod, "id"> & { id?: number }>(empty);
  const refresh = () => { setForm(empty); void client.invalidateQueries({ queryKey: ["academic-calendar"] }); };
  const save = useMutation({ mutationFn: () => registryApi.savePeriod(form), onSuccess: refresh });
  const remove = useMutation({ mutationFn: registryApi.removePeriod, onSuccess: refresh });
  return (
    <section className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-semibold">Academic calendar</h2>
      <p className="text-sm text-slate-600">Enter the official dates. Publications for a period move when its dates change.</p>
      <ul className="divide-y rounded-lg border text-sm">
        {periods.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>{p.name} · {p.starts_on} to {p.ends_on}</span>
            <span className="flex gap-2">
              <button className={button} aria-label={`Edit ${p.name}`} onClick={() => setForm(p)}>Edit</button>
              <button className={button} aria-label={`Remove ${p.name}`} disabled={remove.isPending} onClick={() => remove.mutate(p.id)}>Remove</button>
            </span>
          </li>
        ))}
        {!periods.length && <li className="p-3 text-slate-500">No dates entered.</li>}
      </ul>
      <form className="grid gap-3 sm:grid-cols-2" aria-label="Academic period" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><input className={input} required minLength={3} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Kind"><select className={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as AcademicPeriod["kind"] })}><Options of={{ TERM: "School term", HOLIDAY: "Holiday", EXAM: "Examinations" }} /></select></Field>
        <Field label="First day"><input className={input} type="date" required value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} /></Field>
        <Field label="Last day"><input className={input} type="date" required value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} /></Field>
        <button className={button} disabled={save.isPending}>{form.id ? "Save dates" : "Add dates"}</button>
      </form>
      <Problem error={save.error ?? remove.error} text="The calendar could not be changed." />
    </section>
  );
}
