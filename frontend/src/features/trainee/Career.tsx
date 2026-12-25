import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";
import { CV, CV_FIELDS, DAY, INTERVIEW, LETTER, LETTERS, PACK, QUESTIONS, cvBody, letterBody, readCv, type LetterForm, type Question, type Values } from "./own-documents";
import { DocumentText } from "./PublishedDocuments";
import { button, clock, field, primary, useDraft, useOwnDocuments, useStopwatch } from "./use-own-documents";

const PARTS = [["cv", "CV"], ["letters", "Letters"], ["interview", "Interview practice"], ["checklist", "Checklist"]] as const;

/** Preparing to find work. Everything is written from what the person types; nothing is sent to an AI service. */
export function Career() {
  const [part, setPart] = useState<(typeof PARTS)[number][0]>("cv");
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Interview and career</h2>
        <p className="mt-1 text-sm text-slate-600">Prepare your papers and practise your answers. Private to you.</p>
      </div>
      <nav aria-label="Career tools" className="flex flex-wrap gap-2">
        {PARTS.map(([key, label]) => <button key={key} aria-current={part === key ? "page" : undefined} className={`min-h-11 rounded-lg border px-4 text-sm font-medium ${part === key ? "border-[#101820] bg-slate-100" : "bg-white"}`} onClick={() => setPart(key)}>{label}</button>)}
      </nav>
      {part === "cv" ? <CvBuilder /> : part === "letters" ? <LetterWriter /> : part === "interview" ? <InterviewPractice /> : <Checklist />}
    </div>
  );
}

function Problem({ error }: { error: unknown }) {
  return error ? <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, "That did not work. Please try again.")}</p> : null;
}
const useProfile = () => { const me = useAuthStore((s) => s.user?.id); return useQuery({ queryKey: ["trainee-profile", me], queryFn: workspaceApi.trainee }); };

/** Saves first, so the file always matches what is on the screen. */
function SaveAndDownload({ ready, save, title }: { ready: boolean; save: () => Promise<string>; title: string }) {
  const [saved, setSaved] = useState(false);
  const run = useMutation({ mutationFn: async (format?: "pdf" | "word") => { setSaved(false); const id = await save(); setSaved(true); if (format) await workspaceApi.downloadOwn(id, format, title, true); } });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primary} disabled={!ready || run.isPending} onClick={() => run.mutate(undefined)}>{run.isPending ? "Working…" : "Save"}</button>
        <button type="button" className={button} disabled={!ready || run.isPending} onClick={() => run.mutate("pdf")}>Save and get PDF</button>
        <button type="button" className={button} disabled={!ready || run.isPending} onClick={() => run.mutate("word")}>Save and get Word</button>
        {saved && !run.isPending && <span role="status" className="text-sm">Saved in My documents</span>}
      </div>
      <Problem error={run.error} />
    </div>
  );
}

type CvState = { id?: string; name: string; values: Values };
function CvBuilder() {
  const { list, save } = useOwnDocuments(CV), profile = useProfile();
  const [cv, setCv] = useDraft<CvState>("cv", { id: undefined, name: "", values: {} });
  const load = useMutation({ mutationFn: workspaceApi.document, onSuccess: (d) => setCv({ id: d.id, ...readCv(d.body) }) });
  // Starts from the account's own details; never replaces anything typed.
  const p = profile.data;
  useEffect(() => {
    if (!p) return;
    setCv((c) => (c.id || c.name || Object.values(c.values).some(Boolean) ? c : { ...c, name: p.name, values: { contact: ["Phone: ", `Email: ${p.email ?? ""}`, "Town and county: "].join("\n"), ...(p.institution ? { education: `- Diploma in Teacher Education, ${p.institution}` } : {}) } }));
  }, [p, setCv]);
  const set = (key: string, v: string) => setCv((c) => ({ ...c, values: { ...c.values, [key]: v } }));
  const body = cvBody(cv.name, cv.values);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form aria-label="CV" className="space-y-4 rounded-xl border bg-white p-4" onSubmit={(e) => e.preventDefault()}>
        {list.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b pb-3">
            {list.map((d) => <button key={d.id} type="button" className={button} disabled={load.isPending} onClick={() => window.confirm("Open this saved CV? Changes you have not saved will be lost.") && load.mutate(d.id)}>Open {d.title}</button>)}
            {cv.id && <button type="button" className={button} onClick={() => setCv({ ...cv, id: undefined })}>Use as a new CV</button>}
          </div>
        )}
        <Problem error={load.error} />
        <p className="text-sm text-slate-600">Write only what is true and what you can show. Leave a part empty to hide it. You do not need to include your ID number, religion or marital status.</p>
        <label className="block text-sm font-medium">Full name<input className={field} maxLength={120} value={cv.name} onChange={(e) => { const name = e.target.value; setCv((c) => ({ ...c, name })); }} /></label>
        {CV_FIELDS.map((f) => <label key={f.key} className="block text-sm font-medium">{f.label}<textarea className={field} rows={f.rows ?? 3} maxLength={3000} placeholder={f.hint} value={cv.values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} /></label>)}
        <SaveAndDownload ready={!!cv.name.trim()} title={`CV ${cv.name}`} save={async () => { const d = await save.mutateAsync({ id: cv.id, type_code: "PORTFOLIO_TEMPLATES", title: CV + cv.name.trim(), body }); setCv((c) => ({ ...c, id: d.id })); return d.id; }} />
      </form>
      <section aria-label="CV preview" className="self-start rounded-xl border bg-white p-6"><DocumentText body={body} /></section>
    </div>
  );
}

const EMPTY: LetterForm = { kind: "job", name: "", contact: "", date: "", to: "", place: "", post: "", source: "", areas: "", experience: "", why: "" };
type LetterState = { id?: string; form: LetterForm; text: string; edited: boolean };
function LetterWriter() {
  const { save } = useOwnDocuments(LETTER), profile = useProfile(), p = profile.data;
  const [state, setState] = useDraft<LetterState>("letter", { id: undefined, form: { ...EMPTY, date: new Date().toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" }) }, text: "", edited: false });
  useEffect(() => { if (p) setState((s) => (s.text ? s : { ...s, form: { ...s.form, name: s.form.name || p.name, contact: s.form.contact || (p.email ?? "") } })); }, [p, setState]);
  const f = state.form, set = (d: Partial<LetterForm>) => setState((s) => ({ ...s, form: { ...s.form, ...d } }));
  const label = LETTERS.find(([k]) => k === f.kind)![1], needsPost = f.kind !== "practice", needsAreas = f.kind === "job" || f.kind === "practice";
  const box = (key: keyof LetterForm, text: string, hint = "", rows = 1) => <label className="block text-sm font-medium">{text}{rows > 1 ? <textarea className={field} rows={rows} maxLength={1500} placeholder={hint} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} /> : <input className={field} maxLength={200} placeholder={hint} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />}</label>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form aria-label="Letter details" className="space-y-4 rounded-xl border bg-white p-4" onSubmit={(e) => { e.preventDefault(); if (!state.edited || window.confirm("Write the letter again? Your changes to the text will be replaced.")) setState({ ...state, text: letterBody(f), edited: false }); }}>
        <label className="block text-sm font-medium">Letter<select className={field} value={f.kind} onChange={(e) => { const kind = e.target.value; setState((s) => ({ ...s, id: undefined, form: { ...s.form, kind } })); }}>{LETTERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {box("name", "Your name")}
        {box("contact", "Your phone, email and address", "One per line", 3)}
        {box("date", "Date")}
        {box("to", "Addressed to", "The Head Teacher")}
        {box("place", "School or organisation")}
        {needsPost && box("post", "Position", "Primary school teacher")}
        {f.kind === "job" && box("source", "Where you saw it", "in the notice of 3 January")}
        {needsAreas && box("areas", "Learning areas", "Mathematics and Science and Technology")}
        {box("experience", f.kind === "reference" ? "How they know you" : "Your best example, in your own words", "During teaching practice I…", 4)}
        {box("why", f.kind === "thanks" ? "Something you discussed" : "Why this school or role", "", 3)}
        <button className={primary}>Write my letter</button>
      </form>
      <section aria-label="Your letter" className="space-y-3 self-start rounded-xl border bg-white p-4">
        {state.text ? (
          <>
            <p className="text-sm text-slate-600">Read it aloud and change it until it sounds like you. Fill anything in [brackets].</p>
            <label className="block text-sm font-medium">Letter text<textarea className={field} rows={24} maxLength={20000} value={state.text} onChange={(e) => setState({ ...state, text: e.target.value, edited: true })} /></label>
            {/\[[^\]]+\]/.test(state.text) && <p role="status" className="text-sm text-amber-800">Some details in [brackets] are still missing.</p>}
            <SaveAndDownload ready={!!state.text.trim()} title={label} save={async () => { const d = await save.mutateAsync({ id: state.id, type_code: "PORTFOLIO_TEMPLATES", title: `${LETTER}${label}${f.place.trim() ? `, ${f.place.trim()}` : ""}`, body: state.text }); setState((s) => ({ ...s, id: d.id })); return d.id; }} />
            <button type="button" className={button} onClick={() => (window.confirm("Start another letter? Text you have not saved will be lost.")) && setState({ ...state, id: undefined, text: "", edited: false, form: { ...f, to: "", place: "", post: "", source: "", why: "" } })}>Start another letter</button>
          </>
        ) : <p className="text-sm text-slate-600">Fill in the details, then choose Write my letter. You can change every word before saving.</p>}
      </section>
    </div>
  );
}

const GROUPS = [...new Set(QUESTIONS.map((q) => q.group))], ANSWER_SECONDS = 120;
const pick = (group: string): Question[] => {
  const from = QUESTIONS.filter((q) => !group || q.group === group).map((q) => ({ q, n: Math.random() })).sort((a, b) => a.n - b.n).map(({ q }) => q);
  return from.slice(0, 5);
};
function InterviewPractice() {
  const { save } = useOwnDocuments(INTERVIEW), watch = useStopwatch();
  const [group, setGroup] = useState(""), [set, setSet] = useState<Question[]>([]), [at, setAt] = useState(0), [answers, setAnswers] = useState<string[]>([]), [tip, setTip] = useState(false);
  const q = set[at], speech = typeof window !== "undefined" && "speechSynthesis" in window, left = ANSWER_SECONDS - watch.seconds;
  useEffect(() => () => { if (speech) window.speechSynthesis.cancel(); }, [speech]);
  const go = (n: number) => { if (speech) window.speechSynthesis.cancel(); setAt(n); setTip(false); watch.reset(); };
  const start = () => { save.reset(); setSet(pick(group)); setAnswers([]); go(0); };
  const written = useMemo(() => set.map((s, i) => `## ${s.q}\n${answers[i]?.trim() || "Answered aloud only."}\n\nTip: ${s.tip}`).join("\n\n"), [set, answers]);
  if (!set.length)
    return (
      <section aria-label="Interview practice" className="space-y-4 rounded-xl border bg-white p-4">
        <p className="text-sm text-slate-600">Five questions, two minutes each. Answer aloud first, then write the main points. For stories, say the situation, what you did, and what changed.</p>
        <label className="block text-sm font-medium">Questions about<select className={field} value={group} onChange={(e) => setGroup(e.target.value)}><option value="">A mix, like a real interview</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
        <button className={primary} onClick={start}>Start practice</button>
      </section>
    );
  if (!q)
    return (
      <section aria-label="Interview practice" className="space-y-4 rounded-xl border bg-white p-4">
        <h3 className="font-semibold">Well done. Check your answers.</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm"><li>Did you answer the question that was asked?</li><li>Did you give a real example?</li><li>Did you finish within two minutes?</li></ul>
        <DocumentText body={written} />
        <Problem error={save.error} />
        <div className="flex flex-wrap items-center gap-2">
          <button className={primary} disabled={save.isPending || save.isSuccess} onClick={() => save.mutate({ type_code: "SELF_ASSESSMENTS", title: `${INTERVIEW}${new Date().toLocaleDateString("en-KE")}`, body: written })}>{save.isPending ? "Saving…" : "Save my answers"}</button>
          <button className={button} onClick={start}>Practise again</button>
          <button className={button} onClick={() => setSet([])}>Finish</button>
          {save.isSuccess && <span role="status" className="text-sm">Saved in My documents</span>}
        </div>
      </section>
    );
  return (
    <section aria-label="Interview practice" className="space-y-4 rounded-xl border bg-white p-4">
      <p className="text-xs text-slate-500">Question {at + 1} of {set.length} · {q.group}</p>
      <h3 className="text-xl font-semibold">{q.q}</h3>
      <div className="flex flex-wrap items-center gap-2">
        {speech && <button className={button} onClick={() => { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(q.q)); }}>Read it to me</button>}
        {watch.running ? <button className={button} onClick={watch.pause}>Stop the clock</button> : <button className={button} onClick={watch.start}>{watch.seconds ? "Continue" : "Start answering"}</button>}
        <span role="timer" className={`text-lg font-semibold tabular-nums ${left < 0 ? "text-red-700" : ""}`}>{left < 0 ? `+${clock(-left)}` : clock(left)}</span>
      </div>
      <label className="block text-sm font-medium">Main points of my answer<textarea className={field} rows={5} maxLength={3000} value={answers[at] ?? ""} onChange={(e) => { const text = e.target.value; setAnswers((a) => { const next = [...a]; next[at] = text; return next; }); }} /></label>
      {tip ? <p className="rounded-lg bg-slate-50 p-3 text-sm">{q.tip}</p> : <button className={button} onClick={() => setTip(true)}>Show a tip</button>}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {at > 0 && <button className={button} onClick={() => go(at - 1)}>Back</button>}
        <button className={primary} onClick={() => go(at + 1)}>{at + 1 < set.length ? "Next question" : "See my answers"}</button>
      </div>
    </section>
  );
}

function Checklist() {
  const me = useAuthStore((s) => s.user?.id), key = `trainee-career-checklist:${me}`;
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "[]"); } catch { return []; } });
  const toggle = (item: string) => { const next = done.includes(item) ? done.filter((d) => d !== item) : [...done, item]; setDone(next); try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage is blocked */ } };
  const part = (title: string, items: string[]) => (
    <section aria-label={title} className="rounded-xl border bg-white p-4">
      <h3 className="font-semibold">{title} <span className="text-sm font-normal text-slate-500">{items.filter((i) => done.includes(i)).length} of {items.length}</span></h3>
      <ul className="mt-2">{items.map((i) => <li key={i}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={done.includes(i)} onChange={() => toggle(i)} />{i}</label></li>)}</ul>
    </section>
  );
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">These are commonly asked for. Always follow the advert: employers differ. Never pay anyone for a job or an interview.</p>
      <div className="grid gap-4 md:grid-cols-2">{part("Papers to have ready", PACK)}{part("Before the interview", DAY)}</div>
      <p className="text-xs text-slate-500">Ticks are kept on this device only.</p>
    </div>
  );
}
