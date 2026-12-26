import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { languageLabApi, SKILL_NAMES, type ActivityInput, type AdminActivity, type Skill } from "../../api/language-lab.api";
import { PageHeader } from "../../components/ui/Saas";
import { answerKey, LanguageWorksheet, printLanguageSheet, withoutAnswers } from "../student/language-lab/LanguageWorksheet";
import { blankBody, blankQuestion, bodyToDraft, draftToBody, TYPE_HELP, type DraftBody, type DraftQuestion } from "./language-lab-draft";

const button = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-50";
const dark = "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#101820] px-4 text-sm font-semibold text-white disabled:opacity-50";
const input = "mt-1 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-base font-normal text-[#101820]";
const label = "block text-sm font-semibold text-slate-800", card = "rounded-2xl border border-slate-200 bg-white p-5";
const STATUS = { DRAFT: "Being checked", APPROVED: "Live", WITHDRAWN: "Hidden" };
const failed = (e: unknown) => apiErrorMessage(e, "That did not work. Please try again.");

export function LanguageLabStudio() {
  const [params, setParams] = useSearchParams(), client = useQueryClient();
  const grade = Number(params.get("grade")) || 0, subject = params.get("subject") ?? "";
  const [notice, setNotice] = useState(""), [report, setReport] = useState<{ title: string; reason?: string }[]>([]), [editing, setEditing] = useState<AdminActivity | "new" | null>(null);
  const coverage = useQuery({ queryKey: ["language-lab-admin", "coverage"], queryFn: languageLabApi.coverage });
  const refresh = () => client.invalidateQueries({ queryKey: ["language-lab-admin"] });
  const importing = useMutation({
    mutationFn: async (file: File) => {
      let parsed: unknown;
      try { parsed = JSON.parse(await file.text()); } catch { throw Error("This is not a Language Lab file."); }
      const rows = Array.isArray(parsed) ? parsed : (parsed as { activities?: unknown })?.activities;
      if (!Array.isArray(rows) || !rows.length) throw Error("This file has no activities.");
      const all: { title: string; added: boolean; reason?: string }[] = [];
      for (let i = 0; i < rows.length; i += 50) all.push(...(await languageLabApi.importAll(rows.slice(i, i + 50) as ActivityInput[])).results);
      return all;
    },
    onSuccess: (all) => { setNotice(`${all.filter((r) => r.added).length} added and live, ${all.filter((r) => !r.added).length} left out.`); setReport(all.filter((r) => !r.added)); },
    onError: (e) => { setReport([]); setNotice(e instanceof Error && !("response" in e) ? e.message : failed(e)); },
    onSettled: () => void refresh(),
  });
  const open = (g: number, s: string) => { setEditing(null); setNotice(""); setParams({ grade: String(g), subject: s }); };
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="Language Lab" meta="AI writes, checks and publishes activities by itself. You do not have to approve anything." actions={
        <label className={`${button} cursor-pointer focus-within:ring-2 focus-within:ring-[#101820]`}>{importing.isPending ? "Adding…" : "Add from a file"}<input type="file" accept=".json,application/json" className="sr-only" disabled={importing.isPending} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) importing.mutate(file); }} /></label>} />
      {notice ? <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm font-semibold">{notice}</p> : null}
      {report.length ? <details open className={card}><summary className="cursor-pointer text-sm font-semibold">Left out</summary><ul className="mt-2 space-y-1 text-sm">{report.map((r, i) => <li key={i}><b>{r.title}</b>: {r.reason}</li>)}</ul></details> : null}
      {!grade || !subject ? <><Writer /><Coverage query={coverage} onOpen={open} /></> : (
        <>
          <button type="button" className={button} onClick={() => { setEditing(null); setParams({}); }}>All grades</button>
          {editing ? <Editor key={editing === "new" ? "new" : editing.id} grade={grade} subject={subject} activity={editing === "new" ? null : editing} onClose={(message) => { setEditing(null); if (message) { setNotice(message); void refresh(); } }} />
            : <Activities grade={grade} subject={subject} onEdit={setEditing} onNotice={(m) => { setNotice(m); void refresh(); }} />}
        </>
      )}
    </div>
  );
}

function Writer() {
  const query = useQuery({ queryKey: ["language-lab-admin", "writer"], queryFn: languageLabApi.writer, refetchInterval: 60_000 }), w = query.data;
  if (query.isError) return <p role="alert" className={card}>{failed(query.error)} <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>;
  if (!w) return <p role="status">Loading…</p>;
  const full = w.limit_usd - w.spent_usd < 0.05;
  return (
    <section aria-label="Automatic writer" className={card}>
      <h2 className="text-lg font-semibold">{!w.on ? "Automatic writing is off" : full ? "This month’s limit is reached" : w.waiting ? `Writing now: ${w.waiting} in line` : "Automatic writing is on"}</h2>
      <p className="mt-1 text-sm text-slate-700">{w.written} written so far. This month: ${w.spent_usd.toFixed(2)} of ${w.limit_usd.toFixed(2)}. {full ? "It starts again next month." : "A second AI check must reach the same answers before an activity goes live."}</p>
      {w.last_problem ? <details className="mt-2 text-sm text-slate-700"><summary className="cursor-pointer font-semibold">Last activity that was not published</summary><p className="mt-1 break-words">{w.last_problem.error}</p></details> : null}
    </section>
  );
}

function Coverage({ query, onOpen }: { query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof languageLabApi.coverage>>>>; onOpen: (g: number, s: string) => void }) {
  if (query.isLoading) return <p role="status">Loading…</p>;
  if (query.isError) return <p role="alert">{failed(query.error)} <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>;
  return (
    <section className="relative overflow-x-auto rounded-2xl border border-slate-200 bg-white" tabIndex={0} aria-label="Coverage by grade and subject">
      <table className="w-full min-w-[620px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-700"><tr>{["Grade", "Subject", "Outcomes", "Live activities", "Hidden", ""].map((h) => <th key={h} scope="col" className="px-4 py-3">{h || <span className="sr-only">Open</span>}</th>)}</tr></thead>
        <tbody>{query.data!.map((r) => <tr key={r.grade + r.subject} className="border-t border-slate-100"><td className="px-4 py-2">{r.grade}</td><th scope="row" className="px-4 py-2 font-semibold">{r.subject}</th><td className="px-4 py-2">{r.outcomes || "None yet"}</td><td className="px-4 py-2">{r.approved}</td><td className="px-4 py-2">{r.withdrawn}</td><td className="px-4 py-2"><button type="button" className={button} aria-label={`Open Grade ${r.grade} ${r.subject}`} onClick={() => onOpen(r.grade, r.subject)}>Open</button></td></tr>)}</tbody>
      </table>
      {query.data!.length ? null : <p className="p-5">No language subject is in the curriculum registry yet.</p>}
    </section>
  );
}

function Activities({ grade, subject, onEdit, onNotice }: { grade: number; subject: string; onEdit: (a: AdminActivity | "new") => void; onNotice: (m: string) => void }) {
  const query = useQuery({ queryKey: ["language-lab-admin", "list", grade, subject], queryFn: () => languageLabApi.activities(grade, subject) });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Grade {grade} {subject}</h2><button type="button" className={dark} onClick={() => onEdit("new")}>New activity</button></div>
      {query.isLoading ? <p role="status">Loading…</p> : query.isError ? <p role="alert">{failed(query.error)} <button className="underline" onClick={() => void query.refetch()}>Try again</button></p> : null}
      {query.data?.length === 0 ? <p className={card}>No activities yet. The automatic writer adds them, or you can write one.</p> : null}
      {query.data?.map((a) => <Item key={`${a.id}-${a.version}-${a.status}`} a={a} onEdit={() => onEdit(a)} onNotice={onNotice} />)}
    </section>
  );
}
function Item({ a, onEdit, onNotice }: { a: AdminActivity; onEdit: () => void; onNotice: (m: string) => void }) {
  const [open, setOpen] = useState(false), [note, setNote] = useState("");
  const sheet = useRef<HTMLDivElement>(null);
  const decide = useMutation({ mutationFn: (action: "APPROVE" | "WITHDRAW") => languageLabApi.decide(a.id, { action, version: a.version, ...(action === "WITHDRAW" && note.trim() ? { note: note.trim() } : {}) }), onSuccess: (_, action) => onNotice(action === "APPROVE" ? `“${a.title}” is live again.` : `“${a.title}” is hidden from learners.`) });
  return (
    <article className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-xs font-semibold text-[#526b10]">{SKILL_NAMES[a.skill]} · {STATUS[a.status]}{a.outdated ? " · Not shown: its learning outcome changed" : ""}</p><h3 className="break-words text-lg font-semibold"><bdi>{a.title}</bdi></h3><p className="text-sm text-slate-700">{a.source?.outcome ?? "The learning outcome changed. Edit this activity and choose one again."}</p>{a.source?.ai ? <p className="text-sm text-slate-600">Written with AI</p> : null}{a.review_note ? <p className="text-sm text-slate-600">Note: {a.review_note}</p> : null}</div>
        <div className="flex gap-2"><button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "View"}</button><button type="button" className={button} onClick={onEdit}>Edit</button></div>
      </div>
      {open ? (
        <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
          {a.source ? <div className="overflow-x-auto rounded-xl border border-slate-300 p-4"><LanguageWorksheet ref={sheet} title={a.title} grade={a.grade} subject={a.subject} languageName={a.body.languageName} tag={a.body.languageTag} source={a.source} content={withoutAnswers(a.body)} answers={answerKey(a.body)} /></div> : null}
          <p className="text-sm"><b>Next step shown after finishing:</b> {a.body.next}</p>
          {a.source ? <button type="button" className={button} onClick={() => sheet.current && void printLanguageSheet(sheet.current, `${a.title} answers`)}>Print with answers</button> : null}
          {a.status !== "APPROVED" && !a.outdated ? <button type="button" className={dark} disabled={decide.isPending} onClick={() => decide.mutate("APPROVE")}>Show to learners</button> : null}
          {a.status !== "WITHDRAWN" ? <div className="flex flex-wrap items-end gap-3"><label className={`${label} min-w-0 flex-1`}>Reason (optional)<input className={input} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label><button type="button" className={button} disabled={decide.isPending} onClick={() => decide.mutate("WITHDRAW")}>Hide from learners</button></div> : null}
          {decide.isError ? <p role="alert" className="text-sm text-red-700">{failed(decide.error)}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

function Editor({ grade, subject, activity, onClose }: { grade: number; subject: string; activity: AdminActivity | null; onClose: (message?: string) => void }) {
  const outcomes = useQuery({ queryKey: ["language-lab-admin", "outcomes", grade, subject], queryFn: () => languageLabApi.outcomes(grade, subject) });
  const [title, setTitle] = useState(activity?.title ?? ""), [skill, setSkill] = useState<Skill>(activity?.skill ?? "READING"), [outcomeId, setOutcomeId] = useState("");
  const [body, setBody] = useState<DraftBody>(() => (activity ? bodyToDraft(activity.body) : blankBody()));
  const [touched, setTouched] = useState(false);
  const groups = outcomes.data?.sub_strands ?? [];
  useEffect(() => { // The saved outcome, found again by its wording.
    if (activity?.source && !outcomeId) for (const g of groups) { const at = g.outcomes.indexOf(activity.source.outcome); if (at >= 0 && g.sub_strand === activity.source.subStrand) setOutcomeId(g.ids[at]); }
  }, [groups.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: async () => { const data: ActivityInput = { grade, subject, skill, title: title.trim(), outcomeId, body: draftToBody(body) }; return activity ? languageLabApi.update(activity.id, activity.version, data) : languageLabApi.create(data); },
    onSuccess: () => onClose("Saved. Learners can open it now."),
  });
  const set = (patch: Partial<DraftBody>) => { setTouched(true); setBody({ ...body, ...patch }); };
  const setItem = (i: number, patch: Partial<DraftQuestion>) => set({ items: body.items.map((q, x) => (x === i ? { ...q, ...patch } : q)) });
  const text = (name: string, key: Exclude<keyof DraftBody, "items">, rows = 0) => <label className={label}>{name}{rows ? <textarea dir="auto" rows={rows} className={input} value={body[key]} onChange={(e) => set({ [key]: e.target.value })} /> : <input dir="auto" className={input} value={body[key]} onChange={(e) => set({ [key]: e.target.value })} />}</label>;
  return (
    <form className={`${card} space-y-4`} onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h2 className="text-xl font-semibold">{activity ? "Edit activity" : "New activity"}: Grade {grade} {subject}</h2>
      {activity?.status === "APPROVED" ? <p className="rounded-xl bg-amber-50 p-3 text-sm">Learners see your change as soon as you save it. Finished work keeps the old wording.</p> : null}
      <label className={label}>Learning outcome
        <select required className={input} value={outcomeId} onChange={(e) => { setTouched(true); setOutcomeId(e.target.value); }}>
          <option value="">{outcomes.isLoading ? "Loading…" : groups.length ? "Choose an outcome" : "No outcome for this subject yet"}</option>
          {groups.map((g) => <optgroup key={g.strand + g.sub_strand} label={`${g.strand}: ${g.sub_strand}`}>{g.outcomes.map((o, i) => <option key={g.ids[i]} value={g.ids[i]}>{o}</option>)}</optgroup>)}
        </select>
      </label>
      {outcomes.isError ? <p role="alert" className="text-sm text-red-700">{failed(outcomes.error)}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Title<input required dir="auto" className={input} maxLength={160} value={title} onChange={(e) => { setTouched(true); setTitle(e.target.value); }} /></label>
        <label className={label}>Skill<select className={input} value={skill} onChange={(e) => { setTouched(true); setSkill(e.target.value as Skill); }}>{Object.entries(SKILL_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {/indigenous/i.test(subject) ? <div className="grid gap-4 sm:grid-cols-2">{text("Language, for example Dholuo", "languageName")}{text("Language code, for example luo (optional)", "languageTag")}</div> : null}
      {text("Instructions", "instructions", 2)}
      {text("Passage title (optional)", "passageTitle")}{text("Passage", "passage", 6)}{text("Where the passage comes from (optional)", "passageSource")}
      {skill === "LISTENING" || body.listening ? text("Words to listen to", "listening", 4) : null}
      {skill === "SIGNING" || body.videoUrl ? <>{text("Video address (https)", "videoUrl")}{text("Description of the video", "videoDescription", 3)}</> : null}
      {body.items.map((q, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border border-slate-300 p-4"><legend className="px-1 text-sm font-semibold">Question {i + 1}</legend>
          <label className={label}>Type<select className={input} value={q.type} onChange={(e) => setItem(i, { type: e.target.value as DraftQuestion["type"] })}>{Object.entries(TYPE_HELP).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}</select></label>
          <label className={label}>Question<textarea dir="auto" rows={2} className={input} value={q.prompt} onChange={(e) => setItem(i, { prompt: e.target.value })} /></label>
          <label className={label}>{TYPE_HELP[q.type][1]}<textarea dir="auto" rows={4} className={input} value={q.lines} onChange={(e) => setItem(i, { lines: e.target.value })} /></label>
          {["WRITE", "SPEAK", "SIGN"].includes(q.type) ? null : <label className={label}>Why this is the answer<textarea dir="auto" rows={2} className={input} value={q.explanation} onChange={(e) => setItem(i, { explanation: e.target.value })} /></label>}
          {q.type === "WRITE" ? <label className={label}>About how many words (optional)<input inputMode="numeric" className={input} value={q.words} onChange={(e) => setItem(i, { words: e.target.value.replace(/\D/g, "") })} /></label> : null}
          {q.type === "WRITE" ? <><label className={label}>Words the learner must use, one on each line (optional)<textarea dir="auto" rows={2} className={input} value={q.include} onChange={(e) => setItem(i, { include: e.target.value })} /></label><label className={label}>Example answer (optional)<textarea dir="auto" rows={3} className={input} value={q.model} onChange={(e) => setItem(i, { model: e.target.value })} /></label></> : null}
          <label className={label}>Hint (optional)<input dir="auto" className={input} value={q.hint} onChange={(e) => setItem(i, { hint: e.target.value })} /></label>
          {body.items.length > 1 ? <button type="button" className={button} onClick={() => set({ items: body.items.filter((_, x) => x !== i) })}>Remove question {i + 1}</button> : null}
        </fieldset>
      ))}
      <button type="button" className={button} disabled={body.items.length >= 20} onClick={() => set({ items: [...body.items, blankQuestion()] })}>Add a question</button>
      {text("Next step for the learner", "next", 2)}
      {save.isError ? <p role="alert" className="text-sm font-semibold text-red-700">{failed(save.error)}</p> : null}
      <div className="flex flex-wrap gap-3"><button className={dark} disabled={save.isPending || !outcomeId || !title.trim()}>{save.isPending ? "Saving…" : "Save and publish"}</button><button type="button" className={button} onClick={() => { if (!touched || window.confirm("Leave without saving?")) onClose(); }}>Cancel</button></div>
    </form>
  );
}
