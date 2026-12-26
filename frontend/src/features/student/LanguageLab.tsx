import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Printer, RotateCcw } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { languageLabApi, SKILL_NAMES, statusOf, type ActivityDetail, type Answers, type LabSubject, type Work } from "../../api/language-lab.api";
import { useAuthStore } from "../../store/auth.store";
import { LanguageWorksheet, printLanguageSheet } from "./language-lab/LanguageWorksheet";
import { Listening, SignVideo } from "./language-lab/Listening";
import { LabHome } from "./language-lab/LabHome";
import { directionOf, firstUnanswered, isAnswered } from "./language-lab/language";
import { QuestionCard } from "./language-lab/QuestionCard";
import { ChangedElsewhere, SaveQueue } from "./language-lab/save-queue";
import { SkillIcon } from "./language-lab/SkillIcon";

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:opacity-50";
const dark = `${base} bg-[#101820] text-white`, outline = `${base} border border-slate-300 bg-white text-slate-900`;
const card = "rounded-xl border border-slate-200 bg-white p-5";

function Problem({ error, retry, back }: { error: unknown; retry: () => void; back?: () => void }) {
  return (
    <div role="alert" className={`${card} text-sm text-slate-800`}>
      <p>{apiErrorMessage(error, "This page could not load. Check your connection.")}</p>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={outline} onClick={retry}>Try again</button>{back ? <button type="button" className={outline} onClick={back}>All activities</button> : null}</div>
    </div>
  );
}

export default function LanguageLab() {
  const userId = useAuthStore((s) => s.user?.id), [params, setParams] = useSearchParams();
  const overview = useQuery({ queryKey: ["language-lab", userId], queryFn: languageLabApi.overview, staleTime: 0, refetchOnWindowFocus: false });
  const activity = params.get("activity");
  const go = useCallback((next: Record<string, string>) => { setParams(next); window.scrollTo({ top: 0 }); }, [setParams]);
  if (overview.isLoading) return <p role="status" className="p-6 text-sm text-slate-600">Loading the Language Lab…</p>;
  if (overview.isError || !overview.data) return <Problem error={overview.error} retry={() => void overview.refetch()} />;
  const lab = overview.data;
  const subject = lab.subjects.find((s) => (activity ? s.activities.some((a) => a.id === activity) : s.subject === params.get("subject"))) ?? lab.subjects.find((s) => s.next?.reason === "RESUME") ?? lab.subjects.find((s) => s.activities.length) ?? lab.subjects[0];
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {activity ? <ActivityPage key={activity} id={activity} grade={lab.grade} subject={subject} onBack={() => go(subject ? { subject: subject.subject } : {})} onOpen={(id) => go({ activity: id })} />
        : <LabHome lab={lab} subject={subject} onSubject={(s) => go({ subject: s })} onOpen={(id) => go({ activity: id })} />}
    </div>
  );
}

function ActivityPage({ id, grade, subject, onBack, onOpen }: { id: string; grade: number; subject?: LabSubject; onBack: () => void; onOpen: (id: string) => void }) {
  const userId = useAuthStore((s) => s.user?.id);
  const query = useQuery({ queryKey: ["language-lab-activity", userId, id], queryFn: () => languageLabApi.activity(id), staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false, retry: (n, e) => n < 2 && ![403, 404].includes(statusOf(e) ?? 0) });
  const [round, setRound] = useState(0);
  if (query.isLoading) return <p role="status" className="p-6 text-sm text-slate-600">Loading the activity…</p>;
  if (query.isError || !query.data) return <Problem error={query.error} retry={() => void query.refetch()} back={onBack} />;
  return <Activity key={round} detail={query.data} grade={grade} subject={subject} onBack={onBack} onOpen={onOpen} onReload={async () => { await query.refetch(); setRound((n) => n + 1); }} />;
}

function Activity({ detail, grade, subject, onBack, onOpen, onReload }: { detail: ActivityDetail; grade: number; subject?: LabSubject; onBack: () => void; onOpen: (id: string) => void; onReload: () => Promise<void> }) {
  const client = useQueryClient(), userId = useAuthStore((s) => s.user?.id);
  // A finished attempt is shown first. "Try again" starts an empty one and keeps the old result.
  const [done, setDone] = useState<Work | null>(detail.work ? null : detail.last);
  const [answers, setAnswers] = useState<Answers>(detail.work?.answers ?? {});
  const [content, setContent] = useState(detail.work?.content ?? detail.content);
  const [saved, setSaved] = useState<"none" | "saving" | "saved" | "failed" | "changed">(detail.work ? "saved" : "none");
  const [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [missing, setMissing] = useState<number | null>(null), [message, setMessage] = useState("");
  const latest = useRef(answers), heading = useRef<HTMLHeadingElement>(null), sheet = useRef<HTMLDivElement>(null), edits = useRef(0);
  const makeQueue = useCallback((work: Work | null) => new SaveQueue({
    start: () => languageLabApi.start(detail.id), save: languageLabApi.save, submit: languageLabApi.submit, status: statusOf,
    latest: async (workId) => { const now = await languageLabApi.activity(detail.id); return [now.work, now.last].find((w) => w?.id === workId) ?? null; },
  }, work), [detail.id]);
  const queue = useRef<SaveQueue>();
  queue.current ??= makeQueue(detail.work);
  const tag = detail.languageTag, shown = done?.content ?? content, young = grade <= 3;
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  // The list shows started work, so it is read again after a visit that changed something.
  useEffect(() => () => { if (edits.current) void client.invalidateQueries({ queryKey: ["language-lab", userId] }); }, [client, userId]);

  const save = useCallback(async () => {
    const edit = edits.current;
    setSaved("saving");
    try {
      await queue.current!.save(latest.current);
      if (edit === edits.current) { setDirty(false); setSaved("saved"); }
    } catch (e) { setSaved(e instanceof ChangedElsewhere ? "changed" : "failed"); }
  }, []);
  // Saves two seconds after the last change. A failed save is tried again with the next change, or by hand.
  useEffect(() => {
    if (!dirty || done || saved === "changed") return;
    const timer = window.setTimeout(() => void save(), 2000);
    return () => window.clearTimeout(timer);
  }, [answers, dirty, done, save]); // eslint-disable-line react-hooks/exhaustive-deps

  const unsaved = dirty && !done;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => unsaved && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Your latest answers are not saved yet. Leave without them?")) blocker.proceed(); else blocker.reset();
  }, [blocker]);

  const change = (id: string, value: unknown) => {
    edits.current++;
    latest.current = { ...latest.current, [id]: value };
    setAnswers(latest.current); setDirty(true); setMissing(null); setMessage("");
  };
  const finish = async () => {
    const at = firstUnanswered(content.items, latest.current);
    setMissing(at);
    if (at !== null) { setMessage(`Answer question ${at + 1} first.`); document.getElementById(`question-${content.items[at].id}`)?.focus(); return; }
    setBusy(true); setMessage("");
    try {
      const work = await queue.current!.submit(latest.current);
      setDone(work); setDirty(false);
      void client.invalidateQueries({ queryKey: ["language-lab", userId] });
      requestAnimationFrame(() => { window.scrollTo({ top: 0 }); heading.current?.focus(); });
    } catch (e) {
      if (e instanceof ChangedElsewhere) setSaved("changed"); else setMessage(apiErrorMessage(e, "Your work was not sent. It is still on this page. Please try again."));
    } finally { setBusy(false); }
  };
  const again = () => {
    queue.current = makeQueue(null); latest.current = {}; edits.current++;
    setAnswers({}); setContent(detail.content); setDone(null); setDirty(false); setSaved("none"); setMissing(null); setMessage("");
    requestAnimationFrame(() => { window.scrollTo({ top: 0 }); heading.current?.focus(); });
  };
  const print = async () => {
    try { if (sheet.current) await printLanguageSheet(sheet.current, detail.title); } catch { setMessage("The print view could not open. Please try again."); }
  };
  const next = useMemo(() => subject?.next && subject.next.id !== detail.id ? subject.activities.find((a) => a.id === subject.next!.id) : undefined, [subject, detail.id]);
  const written = shown.items.some((q) => q.type === "WRITE"), spoken = shown.items.some((q) => ["SPEAK", "SIGN"].includes(q.type));
  const status = { none: "", saving: "Saving…", saved: dirty ? "Not saved yet" : "Saved", failed: "Not saved. Check your connection.", changed: "" }[saved] || (dirty ? "Not saved yet" : "");
  const source = !!(shown.passage || shown.listening || shown.video), given = done?.answers ?? answers;
  const answered = shown.items.filter((q) => isAnswered(q, given[q.id])).length;
  const jump = (q: string) => { const el = document.getElementById(`question-${q}`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "center" }); };
  const steps = (
    <ol aria-label="Go to a question" className="flex flex-wrap gap-1.5">
      {shown.items.map((q, i) => {
        const r = done?.results?.[q.id], has = isAnswered(q, given[q.id]);
        const look = r ? (r.correct ? "border-emerald-700 bg-emerald-700 text-white" : r.points ? "border-amber-500 bg-amber-100 text-amber-950" : "border-rose-300 bg-rose-50 text-rose-900") : has ? "border-[#101820] bg-[#101820] text-white" : "border-slate-300 bg-white text-slate-800";
        const say = r ? (r.correct ? "correct" : r.points ? "partly correct" : "not yet correct") : has ? "answered" : "not answered";
        return <li key={q.id}><button type="button" aria-label={`Question ${i + 1}, ${say}`} onClick={() => jump(q.id)} className={`h-9 min-w-9 rounded-lg border px-2 text-sm font-semibold tabular-nums ${look}`}>{i + 1}</button></li>;
      })}
    </ol>
  );
  return (
    <article className="space-y-5 [&_button]:scroll-mb-28 [&_input]:scroll-mb-28 [&_select]:scroll-mb-28 [&_textarea]:scroll-mb-28">
      <header className="border-b border-slate-300 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:text-[#101820]" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />All activities</button>
          <button type="button" className={outline} onClick={() => void print()}><Printer size={16} aria-hidden="true" />{done ? "Print with answers" : "Print worksheet"}</button>
        </div>
        <div className="mt-2 flex items-start gap-3">
          <SkillIcon skill={detail.skill} />
          <div className="min-w-0">
            <p className="text-sm text-slate-700">Grade {detail.grade} · {detail.subject}{detail.languageName && detail.languageName !== detail.subject ? ` · ${detail.languageName}` : ""} · {SKILL_NAMES[detail.skill]}</p>
            <h1 ref={heading} tabIndex={-1} className="break-words text-2xl font-semibold tracking-tight text-[#101820] outline-none"><bdi>{detail.title}</bdi></h1>
          </div>
        </div>
        <p className={`mt-3 leading-7 text-slate-800 ${young ? "text-lg" : ""}`}>{shown.instructions}</p>
        {young ? <p className="mt-1 text-sm text-slate-700">Ask a grown-up to read with you.</p> : null}
        <details className="mt-2 max-w-3xl text-sm text-slate-700"><summary className="cursor-pointer font-semibold">What this practises</summary>
          <p className="mt-2 leading-6">{detail.source.outcome}</p><p className="mt-1">Strand: {detail.source.strand}. Sub-strand: {detail.source.subStrand}.</p>
          <p className="mt-1">Curriculum: {detail.source.title ?? "Curriculum design"}, version {detail.source.version}{detail.source.pages ? `, page ${detail.source.pages}` : ""}. This is practice, not an official assessment.</p>
          {detail.source.ai ? <p className="mt-1">Written with AI and checked automatically. If something looks wrong, tell your teacher.</p> : null}
        </details>
      </header>

      {done ? (
        <section aria-label="Your result" className={`${card} grid gap-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-center`}>
          {done.maxScore ? <ScoreRing score={done.score ?? 0} max={done.maxScore} /> : null}
          <div className="min-w-0">
            <div role="status">
              <h2 className="text-xl font-semibold text-[#101820]">{done.maxScore ? `${done.score} of ${done.maxScore} marks` : "Activity finished"}</h2>
              {written ? <p className="mt-1 text-sm leading-6 text-slate-700">Writing marks are for length, the words asked for and sentences. Compare your meaning with the example.</p> : null}
              {spoken ? <p className="mt-1 text-sm leading-6 text-slate-700">You checked your own speaking or signing. It has no marks.</p> : null}
            </div>
            <div className="mt-3">{steps}</div>
            <p className="mt-4 border-l-4 border-l-[#a3bd12] pl-3 leading-7 text-slate-800"><b>Next step:</b> <bdi>{done.next}</bdi></p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={next ? outline : dark} onClick={again}><RotateCcw size={16} aria-hidden="true" />Try again</button>
              {next ? <button type="button" className={dark} onClick={() => onOpen(next.id)}>Next: <bdi>{next.title}</bdi><ArrowRight size={16} aria-hidden="true" /></button> : null}
            </div>
          </div>
        </section>
      ) : null}
      {saved === "changed" ? (
        <section role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-5 text-slate-900">
          <p className="font-semibold">This activity was changed in another tab or device.</p><p className="mt-1">Your answers on this page were not saved over it. Copy anything you need, then load the latest copy.</p>
          <button type="button" className={`${outline} mt-3`} onClick={() => { setDirty(false); void onReload(); }}>Load the latest copy</button>
        </section>
      ) : null}

      <div className={source ? "grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : "max-w-3xl"}>
        {source ? (
          <div role="region" aria-label="Read, listen and watch" tabIndex={0} className="min-w-0 space-y-4 rounded-xl lg:sticky lg:top-4 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto">
            {shown.passage ? (
              <section aria-label="Reading passage" className={card}>
                <div lang={tag ?? undefined} dir={directionOf(tag)}>
                  {shown.passage.title ? <h2 className="text-lg font-semibold text-[#101820]">{shown.passage.title}</h2> : null}
                  <p className={`mt-2 whitespace-pre-wrap text-[#101820] ${young ? "text-xl leading-10" : "text-[1.0625rem] leading-8"}`}>{shown.passage.text}</p>
                </div>
                {shown.passage.source ? <p className="mt-3 text-sm text-slate-600">{shown.passage.source}</p> : null}
              </section>
            ) : null}
            {shown.listening ? <Listening text={shown.listening.text} tag={tag} languageName={detail.languageName} /> : null}
            {shown.video ? <SignVideo {...shown.video} /> : null}
          </div>
        ) : null}
        <div className="min-w-0 space-y-4">
          {shown.items.map((q, i) => <QuestionCard key={`${done?.id ?? "now"}-${q.id}`} question={q} number={i + 1} tag={tag} value={given[q.id]} onChange={(v) => change(q.id, v)} result={done?.results?.[q.id]} finished={!!done} missing={missing === i} />)}
          {done ? null : <p className="text-sm text-slate-700">Your marks and the answers appear as soon as you finish.</p>}
        </div>
      </div>

      {done ? null : (
        <section aria-label="Your work" className="sticky bottom-0 z-20 -mx-4 border-t border-slate-300 bg-white px-4 py-3 md:mx-0 md:rounded-t-xl md:border-x">
          {message ? <p role="alert" className="mb-2 text-sm font-semibold text-red-700">{message}</p> : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="hidden sm:block">{steps}</div>
            <p className="text-sm tabular-nums text-slate-800">{answered} of {shown.items.length} answered</p>
            <p role="status" className={`text-sm ${saved === "failed" ? "font-semibold text-red-700" : "text-slate-700"}`}>{status}</p>
            <div className="ml-auto flex gap-2">
              {dirty && saved !== "changed" ? <button type="button" className={outline} disabled={saved === "saving"} onClick={() => void save()}>Save now</button> : null}
              <button type="button" className={dark} disabled={busy || saved === "changed"} onClick={() => void finish()}>{busy ? "Sending…" : "Finish"}</button>
            </div>
          </div>
        </section>
      )}
      <div className="hidden" aria-hidden="true"><LanguageWorksheet ref={sheet} title={detail.title} grade={detail.grade} subject={detail.subject} languageName={detail.languageName} tag={tag} source={detail.source} content={shown} answers={done?.results} /></div>
    </article>
  );
}

function ScoreRing({ score, max }: { score: number; max: number }) {
  const part = Math.round((score / max) * 100);
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-28 w-28 justify-self-center">
      <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="11" />
      {part ? <circle cx="60" cy="60" r="50" fill="none" stroke="#8ea60d" strokeWidth="11" strokeLinecap="round" pathLength="100" strokeDasharray={`${part} 100`} transform="rotate(-90 60 60)" /> : null}
      <text x="60" y="69" textAnchor="middle" fontSize="27" fontWeight="600" fill="#101820">{part}%</text>
    </svg>
  );
}
