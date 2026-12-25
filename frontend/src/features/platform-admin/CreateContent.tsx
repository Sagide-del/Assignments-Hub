import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { registryApi, type BatchRequest } from "../../api/curriculum-registry.api";
import { questionBankAdminApi } from "../../api/question-bank.api";
import { PageHeader } from "../../components/ui/Saas";
import { CurriculumPicker } from "../academic/CurriculumPicker";
import { EMPTY, type Selection } from "../academic/selection";
import { DocumentText } from "../trainee/PublishedDocuments";
import { TYPES, usePlaces } from "./CurriculumContent";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-5 text-sm font-semibold disabled:opacity-40";
const main = "inline-flex min-h-11 items-center justify-center rounded-lg bg-[#101820] px-5 text-sm font-semibold text-white disabled:opacity-40";
const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
/** Who reads it, and the accounts it is published to. */
const READERS = { LEARNER: ["Learners", ["LS", "LI"]], TEACHER: ["Teachers", ["TS", "TI"]], TRAINEE: ["Teacher trainees", ["DT"]] } as const;
type Reader = keyof typeof READERS;
const QUESTIONS = ["PRACTICE_QUESTIONS", "ASSIGNMENTS"];
const Problem = ({ error, text }: { error: unknown; text: string }) => (error ? <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, text)}</p> : null);

/** One page from a choice of topic to something customers can open: generate, read, publish. */
export function CreateContent() {
  const client = useQueryClient();
  const [picked, setPicked] = useState<Selection>({ ...EMPTY }), [reader, setReader] = useState<Reader>("LEARNER"), [type, setType] = useState("LEARNER_NOTES"), [count, setCount] = useState(1);
  const [queued, setQueued] = useState<string[]>([]);
  const trainee = picked.level === "DTE", who: Reader = trainee ? "TRAINEE" : reader === "TRAINEE" ? "LEARNER" : reader;
  const places = usePlaces(), offered = Object.keys(TYPES).filter((t) => places.data?.components.some((c) => c.workspace === who && c.types.includes(t)));
  const kind = offered.includes(type) ? type : offered[0] ?? "", questions = QUESTIONS.includes(kind);
  const request: BatchRequest = {
    level: picked.level, subject: picked.subject, strand: picked.strand || undefined, subStrand: picked.subStrand || undefined, resourceType: kind,
    difficulty: "MIXED", quantity: 1, total: count, profile: READERS[who][1][0], again: true, budget_usd: 1000,
  };
  const ready = !!picked.level && !!picked.subject && !!kind && count >= 1 && count <= (questions ? 60 : 10);
  const plan = useQuery({ queryKey: ["create-plan", request], queryFn: () => registryApi.planBatch(request), enabled: ready, retry: false, staleTime: 30_000 });
  const p = ready ? plan.data : undefined, budget = p?.estimate.budget_needed_usd ?? 0;
  const start = useMutation({
    mutationFn: () => registryApi.startBatch({ ...request, budget_usd: budget }),
    onSuccess: (r) => { setQueued(r.queued); void client.invalidateQueries({ queryKey: ["curriculum-batches"] }); },
  });
  const jobs = useQuery({
    queryKey: ["curriculum-batches"], queryFn: registryApi.batches, enabled: queued.length > 0,
    refetchInterval: (q) => (!q.state.data || q.state.data.some((j) => queued.includes(j.id) && ["QUEUED", "RUNNING"].includes(j.status)) ? 4_000 : false),
  });
  const mine = (jobs.data ?? []).filter((j) => queued.includes(j.id)), busy = queued.length > 0 && (!mine.length || mine.some((j) => ["QUEUED", "RUNNING"].includes(j.status)));
  const made = mine.flatMap((j) => j.result?.documentIds ?? []), asked = mine.flatMap((j) => j.result?.questionIds ?? []);
  const waiting = useQuery({ queryKey: ["library-documents", "create-waiting"], queryFn: () => registryApi.documents({ page: 1, stage: "AWAITING_REVIEW" }) });
  const earlier = (waiting.data?.items ?? []).filter((d) => !made.includes(d.id));
  return (
    <div className="space-y-5">
      <PageHeader title="Create & publish" meta="Choose a topic, generate, read it, then publish." />
      <form className="space-y-4 rounded-xl border bg-white p-4" onSubmit={(e) => { e.preventDefault(); setQueued([]); start.mutate(); }}>
        <CurriculumPicker value={picked} onChange={setPicked} depth="parts" />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">For
            <select className={input} value={who} disabled={trainee} onChange={(e) => setReader(e.target.value as Reader)}>
              {(Object.keys(READERS) as Reader[]).filter((r) => (r === "TRAINEE") === trainee).map((r) => <option key={r} value={r}>{READERS[r][0]}</option>)}
            </select>
          </label>
          <label className="block text-sm">What to make
            <select className={input} value={kind} onChange={(e) => { setType(e.target.value); setCount(QUESTIONS.includes(e.target.value) ? 10 : 1); }}>
              {offered.map((t) => <option key={t} value={t}>{TYPES[t]}</option>)}
            </select>
          </label>
          <label className="block text-sm">How many
            <input className={input} type="number" min={1} max={questions ? 60 : 10} required value={count || ""} onChange={(e) => setCount(Number(e.target.value))} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className={main} disabled={!p?.enabled || !p.jobs.length || start.isPending || busy}>{busy ? "Writing…" : "Generate"}</button>
          {p?.enabled && !!p.jobs.length && <span className="text-sm text-slate-600">About ${p.estimate.cost_usd.toFixed(2)} of AI credit, never more than ${budget.toFixed(2)}.</span>}
          {ready && plan.isFetching && !p && <span role="status" className="text-sm text-slate-500">Checking…</span>}
        </div>
        {p && !p.enabled && <p className="text-sm text-amber-900">AI writing is switched off on the server. <Link className="underline" to="/platform/ai-status">See what is missing</Link>.</p>}
        {p?.enabled && !p.jobs.length && <p className="text-sm text-amber-900">The curriculum design does not give enough detail for this. Choose another sub-strand or content type.</p>}
        {ready && <Problem error={plan.error} text="This choice could not be checked." />}
        <Problem error={start.error ?? jobs.error} text="Generation could not start." />
      </form>
      {busy && <p role="status" className="rounded-xl border bg-white p-4 text-sm">Writing now. This usually takes a minute or two. You may leave; it is saved when it finishes.</p>}
      {mine.filter((j) => ["FAILED", "PAUSED"].includes(j.status)).map((j) => <p key={j.id} role="alert" className="rounded-xl border bg-white p-4 text-sm text-red-700">{j.input.subStrand || j.input.subject}: {j.error ?? "This could not be written."}</p>)}
      {made.map((id) => <Draft key={id} id={id} shown />)}
      {!busy && !!asked.length && <Questions key={asked.join()} ids={asked} title={`${picked.subject}: ${picked.subStrand || picked.strand || "Practice"}`} learners={who === "LEARNER"} />}
      {!!earlier.length && (
        <section aria-label="Waiting to be published" className="space-y-3">
          <h2 className="font-semibold">Saved, waiting to be published ({(waiting.data?.total ?? 0) - made.length})</h2>
          {earlier.map((d) => <Draft key={d.id} id={d.id} title={`${d.title} · ${d.level} ${d.subject} · ${d.type.label}`} />)}
          <Link className={button} to="/platform/curriculum-registry?tab=documents&stage=">Open the content library</Link>
        </section>
      )}
    </div>
  );
}

function Draft({ id, title, shown = false }: { id: string; title?: string; shown?: boolean }) {
  const client = useQueryClient(), [open, setOpen] = useState(shown), [kept, setKept] = useState("");
  const query = useQuery({ queryKey: ["library-documents", id], queryFn: () => registryApi.document(id), enabled: open }), doc = query.data;
  const publish = useMutation({
    mutationFn: async () => {
      setKept("");
      if (doc!.review_status !== "APPROVED") {
        const { kept: [fault] } = await registryApi.reviewDocuments([{ id, updated_at: doc!.updated_at }]);
        if (fault) { setKept(fault.reason); return false; }
      }
      const meant = doc!.provenance?.intended_profile, readers = Object.values(READERS).find(([, profiles]) => (profiles as readonly string[]).includes(meant ?? ""))?.[1] ?? [];
      const there = doc!.publications.map((x) => x.profile);
      for (const profile of readers) if (doc!.type.profiles.some((x) => x.profile === profile) && !there.includes(profile)) await registryApi.publishDocument(id, { profile });
      return true;
    },
    onSettled: () => void client.invalidateQueries({ queryKey: ["library-documents", id] }),
  });
  return (
    <article className="space-y-3 rounded-xl border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="min-w-0 flex-1 break-words font-semibold">{doc?.title ?? title ?? "Loading…"}</h3>
        {!shown && <button className={button} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Read"}</button>}
      </div>
      <Problem error={query.error} text="This document could not be opened." />
      {open && doc && (
        <>
          <div className="max-h-96 overflow-y-auto rounded-lg border p-4"><DocumentText body={doc.body} /></div>
          {publish.data ? <p role="status" className="text-sm font-semibold text-emerald-800">Published. Customers can open it now.</p> : (
            <div className="flex flex-wrap gap-3">
              <button className={main} disabled={publish.isPending} onClick={() => publish.mutate()}>{publish.isPending ? "Publishing…" : "Approve and publish"}</button>
              <Link className={button} to={`/platform/curriculum-registry?tab=documents&stage=&open=${id}`}>Edit</Link>
              <span className="self-center text-xs text-slate-500">Already saved in the content library.</span>
            </div>
          )}
          {kept && <p role="alert" className="text-sm text-red-700">Not published: {kept} Press Edit to correct it.</p>}
          <Problem error={publish.error} text="This could not be published." />
        </>
      )}
    </article>
  );
}

function Questions({ ids, title, learners }: { ids: number[]; title: string; learners: boolean }) {
  const query = useQuery({ queryKey: ["created-questions", ids], queryFn: () => Promise.all(ids.map((id) => questionBankAdminApi.get(id))) });
  const publish = useMutation({
    mutationFn: async () => {
      const waiting = (query.data ?? []).filter((q) => q.status !== "APPROVED").map((q) => q.id);
      if (waiting.length) await questionBankAdminApi.bulkApprove({ scope: "IDS", ids: waiting });
      const now = await Promise.all(ids.map((id) => questionBankAdminApi.get(id))), good = now.filter((q) => q.status === "APPROVED" && !q.publishedAssignmentId).map((q) => q.id);
      if (learners && good.length) await questionBankAdminApi.publish({ questionIds: good, title });
      return { good: good.length, left: ids.length - good.length };
    },
  });
  return (
    <section className="space-y-3 rounded-xl border bg-white p-4 text-sm" aria-label="New questions">
      <h3 className="font-semibold">{ids.length} question(s), saved in the question bank</h3>
      <Problem error={query.error} text="The questions could not be loaded." />
      <ol className="max-h-96 list-decimal space-y-3 overflow-y-auto pl-6">
        {query.data?.map((q) => (
          <li key={q.id}>
            <p className="whitespace-pre-wrap">{q.questionText}</p>
            {Array.isArray(q.options) && <ul className="ml-4 list-disc">{q.options.map((o) => <li key={String(o)}>{String(o)}</li>)}</ul>}
            {q.correctAnswer && <p className="text-emerald-800">Answer: {q.correctAnswer}</p>}
          </li>
        ))}
      </ol>
      {publish.data ? (
        <p role="status" className="font-semibold text-emerald-800">
          {publish.data.good} approved{learners ? " and published to independent learners" : ""}. Schools with question bank access can assign them.{!!publish.data.left && ` ${publish.data.left} need correcting in the question bank.`}
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button className={main} disabled={!query.data || publish.isPending} onClick={() => publish.mutate()}>{publish.isPending ? "Publishing…" : "Approve and publish"}</button>
          <Link className={button} to="/platform/question-bank">Edit in the question bank</Link>
        </div>
      )}
      <Problem error={publish.error} text="These questions could not be published." />
    </section>
  );
}
