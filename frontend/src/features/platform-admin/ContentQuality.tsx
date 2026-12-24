import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { registryApi, type BatchRequest, type QualityFinding } from "../../api/curriculum-registry.api";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const usd = (n: number) => `$${n.toFixed(2)}`;

/** Results of the checks that need no AI. */
export function Findings({ of }: { of?: QualityFinding[] }) {
  if (!of) return null;
  if (!of.length) return <p className="text-sm text-emerald-700">Automatic checks found nothing. Read it before you approve it.</p>;
  return <ul className="space-y-1 text-sm">{of.map((f) => <li key={f.message} className={f.severity === "PROBLEM" ? "text-red-700" : "text-amber-800"}>{f.severity === "PROBLEM" ? "Must fix: " : "Check: "}{f.message}</li>)}</ul>;
}

/** Rejects a draft and asks for another version. */
export function WriteAgain({ kind, id, onDone }: { kind: "QUESTION" | "DOCUMENT"; id: string; onDone: () => void }) {
  const [note, setNote] = useState(""), [budget, setBudget] = useState(0.1);
  const again = useMutation({ mutationFn: () => registryApi.regenerate({ kind, id, note: note.trim(), budget_usd: budget }), onSuccess: onDone });
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Ask for a new version</summary>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); again.mutate(); }}>
        <label className="block text-xs font-medium">What to change<textarea className={input} required minLength={5} maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label className="block text-xs font-medium">Budget (US dollars)<input className={input} type="number" min={0.01} max={5} step={0.01} required value={budget || ""} onChange={(e) => setBudget(Number(e.target.value))} /></label>
        <p className="text-xs text-slate-500">This rejects the current draft and makes one paid AI request.</p>
        <button className={button} disabled={again.isPending || again.isSuccess}>{again.isSuccess ? "Requested" : "Reject and write again"}</button>
        {again.error && <p role="alert" className="text-red-700">{apiErrorMessage(again.error, "A new version could not be requested.")}</p>}
      </form>
    </details>
  );
}

/** The first small set of resources, with what each still needs. */
export function Pilot({ onPick }: { onPick: (r: Omit<BatchRequest, "budget_usd">) => void }) {
  const [open, setOpen] = useState(false), pilot = useQuery({ queryKey: ["curriculum-pilot"], queryFn: registryApi.pilot, enabled: open });
  const t = pilot.data?.totals;
  return (
    <details className="rounded-xl border bg-white p-4" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">First pilot</summary>
      {pilot.error && <p role="alert" className="mt-2 text-sm text-red-700">{apiErrorMessage(pilot.error, "The pilot could not be checked.")}</p>}
      {open && pilot.isLoading && <p role="status" className="mt-2 text-sm">Checking…</p>}
      {t && (
        <>
          <p className="mt-2 text-sm">{t.resources} of {t.asked} resources can be written now, in {t.ai_requests} AI requests. Expected cost {usd(t.expected_usd)}, at most {usd(t.highest_usd)}.{!pilot.data!.prices.confirmed && " Prices are not confirmed with the provider."}</p>
          <ul className="mt-2 divide-y text-sm">
            {pilot.data!.items.map((i) => (
              <li key={i.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{i.request.level} {i.request.subject}: {i.label}<span className="block text-xs text-slate-500">{i.missing ?? (i.ready ? `Ready. ${i.already_saved ? `${i.already_saved} already saved.` : ""}` : `Only ${i.resources + i.already_saved} can be written.`)}</span></span>
                <button type="button" className={button} disabled={!i.resources} aria-label={`Prepare ${i.request.subject}, ${i.label}`} onClick={() => onPick(i.request)}>Prepare</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

const FIELDS: Record<string, string> = { coreCompetencies: "core competencies", values: "values", pertinentIssues: "contemporary issues", learningExperiences: "learning experiences", inquiryQuestions: "inquiry questions", assessmentGuidance: "assessment guidance" };
const PUBLICATION: Record<string, string> = { PUBLISHED: "published", DRAFT: "draft", SUPERSEDED: "older curriculum", UNCONFIRMED: "status not confirmed" };
/** What a reviewer needs before deciding on one subject. */
export function SubjectBrief({ fingerprint, course }: { fingerprint: string; course: string }) {
  const q = useQuery({ queryKey: ["curriculum-registry", "brief", fingerprint, course], queryFn: () => registryApi.reviewBrief(fingerprint, course) }), b = q.data;
  if (q.error) return <p role="alert" className="text-sm text-red-700">{apiErrorMessage(q.error, "The summary could not be loaded.")}</p>;
  if (!b) return <p role="status" className="text-sm">Loading…</p>;
  const partial = b.opens.filter((o) => o.sub_strands < o.of);
  return (
    <section aria-label="Review summary" className="space-y-3 rounded-xl border bg-white p-4 text-sm">
      <h2 className="font-semibold">{b.level} {b.subject}</h2>
      <p>{b.outcomes} outcomes in {b.sub_strands} sub-strands. {b.approved} approved, {b.ready} ready to approve. {b.assessment} have assessment information.</p>
      <ul className="list-disc pl-5">
        {b.sources.map((s) => <li key={s.id}>{s.title ?? "Untitled source"}{s.version ? `, ${s.version}` : ""} ({s.publication ? PUBLICATION[s.publication] ?? s.publication : "status not confirmed"}): {s.outcomes} outcomes, permission {s.rights ? "recorded" : "not recorded"}, {s.status === "APPROVED" ? "approved" : "not approved yet"}</li>)}
      </ul>
      {b.missing.length ? <p>Not printed in the design: {b.missing.map((m) => `${FIELDS[m.field] ?? m.field} (${m.outcomes} outcomes)`).join(", ")}.</p> : <p>Every outcome has its main details.</p>}
      <p>After approval these can be prepared: {b.opens.filter((o) => o.sub_strands).map((o) => o.label).join(", ") || "nothing yet"}.</p>
      {partial.some((o) => o.sub_strands) && <p>Some cover only part of the subject: {partial.filter((o) => o.sub_strands).map((o) => `${o.label} (${o.sub_strands} of ${o.of})`).join(", ")}.</p>}
    </section>
  );
}

/** Checks the drafts on this page of the question bank and shows the outcome each one names. */
export function useQuestionChecks(ids: number[]) {
  const client = useQueryClient(), run = useMutation({ mutationFn: () => registryApi.checkQuestions(ids), onSuccess: () => void client.invalidateQueries({ queryKey: ["question-quality"] }) });
  return { run, of: (id: number) => run.data?.items.find((i) => i.id === id) };
}
