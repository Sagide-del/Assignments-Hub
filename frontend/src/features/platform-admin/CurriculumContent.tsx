import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { registryApi, type BatchRequest, type LibraryDocumentDetail } from "../../api/curriculum-registry.api";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const LEVELS = ["G10", "G11", "G12", "G7", "G8", "G9", "G4", "G5", "G6", "G1", "G2", "G3", "PP1", "PP2", "DTE"];
const AUDIENCES: Record<string, string> = {
  LS: "School learners",
  LI: "Independent learners",
  TS: "School teachers",
  TI: "Independent teachers",
  DT: "Teacher trainees",
};
const TYPES: Record<string, string> = {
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
const publicationText: Record<string, string> = {
  PUBLISHED: "Published",
  DRAFT: "Draft",
  SUPERSEDED: "Older curriculum",
  UNCONFIRMED: "Not confirmed",
};
const statusText = { DRAFT: "Needs review", APPROVED: "Approved", REJECTED: "Rejected" };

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

export function BatchGeneration() {
  const client = useQueryClient();
  const [form, setForm] = useState<BatchRequest>({
    level: "G10", subject: "", strand: "", subStrand: "", resourceType: "PRACTICE_QUESTIONS", difficulty: "MIXED", quantity: 10, profile: "LS", budget_usd: 5,
  });
  const jobs = useQuery({
    queryKey: ["curriculum-batches"],
    queryFn: registryApi.batches,
    refetchInterval: (q) => (q.state.data?.some((j) => ["QUEUED", "RUNNING"].includes(j.status)) ? 10_000 : false),
  });
  const request = () => ({
    ...form,
    subject: form.subject.trim(),
    strand: form.strand?.trim() || undefined,
    subStrand: form.subStrand?.trim() || undefined,
  });
  const plan = useMutation({ mutationFn: () => registryApi.planBatch(request()) });
  const start = useMutation({
    mutationFn: () => registryApi.startBatch(request()),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["curriculum-batches"] }),
  });
  const set = (change: Partial<BatchRequest>) => {
    setForm({ ...form, ...change });
    plan.reset();
    start.reset();
  };
  const p = plan.data;
  return (
    <>
      <p className="text-sm text-slate-600">
        Uses approved outcomes only. Questions go to the question bank and documents to Generated documents; both wait
        for review.
      </p>
      <form
        className="space-y-3 rounded-xl border bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          plan.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Level">
            <select className={input} value={form.level} onChange={(e) => set({ level: e.target.value })}>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Subject">
            <input className={input} required minLength={2} maxLength={120} value={form.subject} onChange={(e) => set({ subject: e.target.value })} />
          </Field>
          <Field label="Strand (optional)">
            <input className={input} maxLength={300} value={form.strand} onChange={(e) => set({ strand: e.target.value })} />
          </Field>
          <Field label="Sub-strand (optional)">
            <input className={input} maxLength={300} value={form.subStrand} onChange={(e) => set({ subStrand: e.target.value })} />
          </Field>
          <Field label="Content">
            <select className={input} value={form.resourceType} onChange={(e) => set({ resourceType: e.target.value })}>
              <Options of={TYPES} />
            </select>
          </Field>
          <Field label="Audience">
            <select className={input} value={form.profile} onChange={(e) => set({ profile: e.target.value })}>
              <Options of={AUDIENCES} />
            </select>
          </Field>
          <Field label="Difficulty">
            <select className={input} value={form.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
              <Options of={{ MIXED: "Mixed", EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" }} />
            </select>
          </Field>
          <Field label="Quantity for each sub-strand">
            <input className={input} type="number" min={1} max={60} required value={form.quantity} onChange={(e) => set({ quantity: Number(e.target.value) })} />
          </Field>
          <Field label="Budget (US dollars)">
            <input className={input} type="number" min={0.01} max={1000} step={0.01} required value={form.budget_usd || ""} onChange={(e) => set({ budget_usd: Number(e.target.value) })} />
          </Field>
        </div>
        <button className={button} disabled={plan.isPending}>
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
            </p>
            {p.within_budget === false && <p className="text-red-700">This is above the budget.</p>}
            {p.skipped.map((s) => (
              <p key={s.strand + s.subStrand} className="text-xs text-slate-500">
                Skipped {s.subStrand}: the design does not give {s.missing.map((m) => m.replace(/([A-Z])/g, " $1").toLowerCase()).join(", ")}.
              </p>
            ))}
            {!p.enabled && <p>Batch generation is switched off on this server.</p>}
            <button type="button" className={button} disabled={!p.enabled || !p.jobs.length || !p.within_budget || start.isPending || start.isSuccess} onClick={() => start.mutate()}>
              Start generation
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
      <ul className="divide-y rounded-xl border bg-white text-sm">
        {jobs.data?.map((j) => (
          <li key={j.id} className="p-3">
            {j.input.level} · {j.input.subject} · {j.input.subStrand || "Whole selection"} · {TYPES[j.input.resourceType] ?? j.input.resourceType}
            <p className="mt-1 text-xs text-slate-500">
              {j.status.toLowerCase()}
              {j.result?.count != null && ` · ${j.result.count} saved`}
              {!!j.result?.duplicates && ` · ${j.result.duplicates} duplicate(s) dropped`}
              {!!j.result?.cost_usd && ` · $${j.result.cost_usd.toFixed(2)}`}
              {j.error && ` · ${j.error}`}
            </p>
          </li>
        ))}
        {!jobs.data?.length && <li className="p-3 text-slate-500">{jobs.isLoading ? "Loading…" : "No jobs yet."}</li>}
      </ul>
    </>
  );
}

export function GeneratedDocuments() {
  const [status, setStatus] = useState("DRAFT");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["library-documents", status, page],
    queryFn: () => registryApi.documents({ page, ...(status ? { status } : {}) }),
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
      <Field label="Status">
        <select className={`${input} max-w-xs`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>
          <Options of={statusText} />
        </select>
      </Field>
      <Problem error={query.error} text="The documents could not be loaded." />
      <ul className="divide-y rounded-xl border bg-white text-sm">
        {query.data?.items.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="break-words font-medium">{d.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {d.level} · {d.subject} · {d.type.label} · {statusText[d.review_status]}
                {d._count.publications > 0 && " · Has publication settings"}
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
  const dirty = title !== doc.title || body !== doc.body;
  const busy = save.isPending || review.isPending || publish.isPending || remove.isPending;
  return (
    <section className="space-y-4 rounded-xl border bg-white p-4">
      <p className="text-sm text-slate-500">
        {doc.level} · {doc.subject} · {doc.type.label} · {statusText[doc.review_status]}
      </p>
      <Field label="Title">
        <input className={input} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Text">
        <textarea className={input} rows={16} maxLength={50000} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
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
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={!dirty || busy} onClick={() => save.mutate()}>Save changes</button>
        <button className={button} disabled={dirty || busy || doc.review_status === "APPROVED"} onClick={() => review.mutate("APPROVED")}>Approve</button>
        <button className={button} disabled={dirty || busy || doc.review_status === "REJECTED"} onClick={() => review.mutate("REJECTED")}>Reject</button>
      </div>
      {doc.review_status === "APPROVED" && <p className="text-xs text-slate-500">Saving changes removes approval and publication.</p>}
      <Problem error={save.error ?? review.error ?? publish.error ?? remove.error} text="This could not be saved." />
      {doc.review_status === "APPROVED" && (
        <>
          <h2 className="font-semibold">Publication</h2>
          <ul className="divide-y rounded-lg border text-sm">
            {doc.publications.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  {AUDIENCES[p.profile]}
                  {p.school_id && ` · school ${p.school_id}`}
                  {p.requires_subscription && " · subscribers"} · from {new Date(p.publish_at).toLocaleString("en-KE")}
                  {p.expires_at && ` until ${new Date(p.expires_at).toLocaleString("en-KE")}`}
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
                  profile: f.profile, requires_subscription: f.requires_subscription === "on",
                  ...number("school_id"), ...number("cycle_weeks"), ...number("cycle_week"), ...date("publish_at"), ...date("expires_at"),
                });
              }}
            >
              <Field label="Audience">
                <select className={input} name="profile">
                  {doc.type.profiles.map(({ profile }) => <option key={profile} value={profile}>{AUDIENCES[profile]}</option>)}
                </select>
              </Field>
              <Field label="School ID (optional)"><input className={input} name="school_id" type="number" min={1} /></Field>
              <Field label="From (optional)"><input className={input} name="publish_at" type="datetime-local" /></Field>
              <Field label="Until (optional)"><input className={input} name="expires_at" type="datetime-local" /></Field>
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
