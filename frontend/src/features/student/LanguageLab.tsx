import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBlocker, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, Printer, RotateCcw } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { languageLabApi, LEVEL_NAMES, SKILL_NAMES, statusOf, type ActivityCard, type ActivityDetail, type Answers, type LabSubject, type Overview, type Work } from "../../api/language-lab.api";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";
import { LanguageWorksheet, printLanguageSheet } from "./language-lab/LanguageWorksheet";
import { Listening, SignVideo } from "./language-lab/Listening";
import { directionOf, firstUnanswered } from "./language-lab/language";
import { QuestionCard } from "./language-lab/QuestionCard";
import { ChangedElsewhere, SaveQueue } from "./language-lab/save-queue";

const base = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-50";
const dark = `${base} bg-[#101820] text-white`, outline = `${base} border border-slate-300 bg-white text-slate-900`;
const card = "rounded-2xl border border-slate-200 bg-white p-5";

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
    <div className="mx-auto max-w-5xl space-y-5">
      {activity ? <ActivityPage key={activity} id={activity} grade={lab.grade} subject={subject} onBack={() => go(subject ? { subject: subject.subject } : {})} onOpen={(id) => go({ activity: id })} />
        : <Home lab={lab} subject={subject} onSubject={(s) => go({ subject: s })} onOpen={(id) => go({ activity: id })} />}
    </div>
  );
}

const NEXT = { RESUME: "Carry on where you stopped", START: "Your next activity", AGAIN: "Worth trying again" };
function gap(s: LabSubject, grade: number) {
  if (s.coverage === "NO_ACTIVITIES") return ["No activities yet", `The Grade ${grade} ${s.subject} learning outcomes are approved. Activities for them are still being written and checked.`];
  if (s.coverage === "AWAITING_REVIEW") return ["Waiting for curriculum review", `${s.subject} is in the Grade ${grade} curriculum, but its learning outcomes have not been checked yet. Activities will appear after that.`];
  return ["Not available", `We do not hold a Grade ${grade} curriculum for ${s.subject} yet.`];
}

function Home({ lab, subject, onSubject, onOpen }: { lab: Overview; subject?: LabSubject; onSubject: (s: string) => void; onOpen: (id: string) => void }) {
  if (!lab.active) return <><PageHeader title="Language Lab" meta={`Grade ${lab.grade}`} /><section className={card}><h2 className="font-semibold">An active subscription is needed</h2><p className="mt-1 text-slate-700">The Language Lab opens when your school’s or your own subscription is active. Your earlier work is kept.</p></section></>;
  const next = subject?.activities.find((a) => a.id === subject.next?.id), strands = subject ? [...new Set(subject.activities.map((a) => a.strand))] : [];
  return (
    <>
      <PageHeader title="Language Lab" meta={`Grade ${lab.grade}`} />
      <nav aria-label="Languages" className="flex flex-wrap gap-2">
        {lab.subjects.map((s) => (
          <button key={s.subject} type="button" aria-current={s === subject ? "true" : undefined} onClick={() => onSubject(s.subject)} className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${s === subject ? "border-[#101820] bg-[#101820] text-white" : "border-slate-300 bg-white text-slate-800"}`}>
            {s.subject}{s.optional ? <span className="ml-1 font-normal">(optional)</span> : null}
          </button>
        ))}
      </nav>
      {!subject ? <section className={card}><p>No language subjects are recorded for you. Ask your teacher to check your subjects.</p></section> : subject.coverage !== "READY" ? (
        <section className={card}><h2 className="text-lg font-semibold text-[#101820]">{gap(subject, lab.grade)[0]}</h2><p className="mt-1 leading-7 text-slate-700">{gap(subject, lab.grade)[1]}</p></section>
      ) : (
        <>
          {next ? (
            <section aria-label="Next activity" className="rounded-2xl bg-[#101820] p-5 text-white sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
              <div><p className="text-sm font-semibold text-[#d9ec7a]">{NEXT[subject.next!.reason]}</p><h2 className="mt-1 text-xl font-semibold"><bdi>{next.title}</bdi></h2><p className="mt-1 text-sm text-slate-300">{SKILL_NAMES[next.skill]} · {next.questions} questions</p></div>
              <button type="button" onClick={() => onOpen(next.id)} className={`${base} mt-4 w-full shrink-0 bg-[#d9ec7a] text-[#101820] sm:mt-0 sm:w-auto`}>{subject.next!.reason === "RESUME" ? "Carry on" : "Open"}<ArrowRight size={16} aria-hidden="true" /></button>
            </section>
          ) : <section className={`${card} flex items-center gap-3`}><CheckCircle2 className="shrink-0 text-emerald-700" aria-hidden="true" /><p>You have finished every {subject.subject} activity here. You can open any of them again.</p></section>}
          <section aria-label={`${subject.subject} activities`} className="space-y-4">
            <p className="text-sm text-slate-700">{subject.completed} of {subject.activities.length} activities finished. They cover {subject.covered} of the {subject.outcomes} approved learning outcomes for this subject.</p>
            {strands.map((strand) => (
              <div key={strand} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <h2 className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-800">{strand}</h2>
                <ul className="divide-y divide-slate-100">{subject.activities.filter((a) => a.strand === strand).map((a) => <li key={a.id}><Row a={a} onOpen={onOpen} /></li>)}</ul>
              </div>
            ))}
          </section>
        </>
      )}
      {lab.earlier.length ? (
        <details className={card}>
          <summary className="cursor-pointer font-semibold text-[#101820]">Earlier work ({lab.earlier.length})</summary>
          <p className="mt-2 text-sm text-slate-600">Work you finished in activities that are no longer open to you.</p>
          <ul className="mt-3 space-y-2 text-sm">{lab.earlier.map((w) => <li key={w.id}><b><bdi>{w.title}</bdi></b>, Grade {w.grade} {w.subject}{w.maxScore ? `, ${w.score} of ${w.maxScore}` : ""}{w.teacherLevel ? `, ${LEVEL_NAMES[w.teacherLevel]}` : ""}{w.teacherComment ? <span className="block text-slate-700">Teacher: {w.teacherComment}</span> : null}</li>)}</ul>
        </details>
      ) : null}
    </>
  );
}
function Row({ a, onOpen }: { a: ActivityCard; onOpen: (id: string) => void }) {
  const p = a.progress, state = [p.started ? "Started" : "", p.completed ? "Finished" : p.started ? "" : "New", p.best ? `Best ${p.best.score} of ${p.best.max}` : "", p.awaitingReview ? "With your teacher" : p.teacherLevel ? `Teacher: ${LEVEL_NAMES[p.teacherLevel]}` : ""].filter(Boolean).join(" · ");
  return (
    <button type="button" onClick={() => onOpen(a.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50">
      <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#526b10]">{SKILL_NAMES[a.skill]}</span><span className="block break-words font-semibold text-[#101820]"><bdi>{a.title}</bdi></span><span className="block text-sm text-slate-600">{a.subStrand}</span><span className="block text-sm text-slate-800">{state}</span></span>
      <ArrowRight size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
    </button>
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
  const written = shown.items.some((q) => q.type === "WRITE"), open = shown.items.some((q) => ["WRITE", "SPEAK", "SIGN"].includes(q.type));
  const status = { none: "", saving: "Saving…", saved: dirty ? "Not saved yet" : "Saved", failed: "Not saved. Check your connection.", changed: "" }[saved] || (dirty ? "Not saved yet" : "");
  return (
    <article className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={outline} onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />All activities</button>
        <button type="button" className={outline} onClick={() => void print()}><Printer size={16} aria-hidden="true" />{done ? "Print with answers" : "Print worksheet"}</button>
      </div>
      <header className={card}>
        <p className="text-sm font-semibold text-[#526b10]">Grade {detail.grade} · {detail.subject}{detail.languageName && detail.languageName !== detail.subject ? ` · ${detail.languageName}` : ""} · {SKILL_NAMES[detail.skill]}</p>
        <h1 ref={heading} tabIndex={-1} className="mt-1 break-words text-2xl font-semibold text-[#101820] outline-none sm:text-3xl"><bdi>{detail.title}</bdi></h1>
        <p className={`mt-2 leading-7 text-slate-800 ${young ? "text-lg" : ""}`}>{shown.instructions}</p>
        {young ? <p className="mt-2 text-sm text-slate-700">Ask a grown-up to read with you.</p> : null}
        <details className="mt-3 text-sm text-slate-700"><summary className="cursor-pointer font-semibold">What this practises</summary>
          <p className="mt-2 leading-6">{detail.source.outcome}</p><p className="mt-1">Strand: {detail.source.strand}. Sub-strand: {detail.source.subStrand}.</p>
          <p className="mt-1">Curriculum: {detail.source.title ?? "Curriculum design"}, version {detail.source.version}{detail.source.pages ? `, page ${detail.source.pages}` : ""}. This is practice, not an official assessment.</p>
        </details>
      </header>

      {done ? (
        <section aria-label="Your result" role="status" className="rounded-2xl border border-slate-300 bg-slate-50 p-5">
          <h2 className="text-xl font-semibold text-[#101820]">{done.maxScore ? `${done.score} of ${done.maxScore} correct` : "Activity finished"}</h2>
          {open ? <p className="mt-1 text-slate-800">{done.status === "REVIEWED" ? `Your teacher read your writing: ${LEVEL_NAMES[done.teacherLevel!]}.` : done.status === "AWAITING_REVIEW" ? "Your writing is with your teacher. It is not part of the score." : `${written ? "Your writing was" : "This part was"} checked by you. It is not part of the score.`}</p> : null}
          {done.teacherComment ? <p className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-3"><b>Teacher:</b> {done.teacherComment}</p> : null}
          <p className="mt-3 leading-7 text-slate-800"><b>Next step:</b> <bdi>{done.next}</bdi></p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={next ? outline : dark} onClick={again}><RotateCcw size={16} aria-hidden="true" />Try again</button>
            {next ? <button type="button" className={dark} onClick={() => onOpen(next.id)}>Next: <bdi>{next.title}</bdi><ArrowRight size={16} aria-hidden="true" /></button> : null}
          </div>
        </section>
      ) : null}
      {saved === "changed" ? (
        <section role="alert" className="rounded-2xl border border-amber-400 bg-amber-50 p-5 text-slate-900">
          <p className="font-semibold">This activity was changed in another tab or device.</p><p className="mt-1">Your answers on this page were not saved over it. Copy anything you need, then load the latest copy.</p>
          <button type="button" className={`${outline} mt-3`} onClick={() => { setDirty(false); void onReload(); }}>Load the latest copy</button>
        </section>
      ) : null}

      {shown.passage ? (
        <section aria-label="Reading passage" className={card}>
          <div lang={tag ?? undefined} dir={directionOf(tag)}>
            {shown.passage.title ? <h2 className="text-lg font-semibold text-[#101820]">{shown.passage.title}</h2> : null}
            <p className={`mt-2 whitespace-pre-wrap text-[#101820] ${young ? "text-xl leading-10" : "text-lg leading-9"}`}>{shown.passage.text}</p>
          </div>
          {shown.passage.source ? <p className="mt-3 text-sm text-slate-600">{shown.passage.source}</p> : null}
        </section>
      ) : null}
      {shown.listening ? <Listening text={shown.listening.text} tag={tag} languageName={detail.languageName} /> : null}
      {shown.video ? <SignVideo {...shown.video} /> : null}
      {shown.items.map((q, i) => <QuestionCard key={`${done?.id ?? "now"}-${q.id}`} question={q} number={i + 1} tag={tag} value={(done?.answers ?? answers)[q.id]} onChange={(v) => change(q.id, v)} result={done?.results?.[q.id]} finished={!!done} missing={missing === i} />)}

      {done ? null : (
        <div className="space-y-3">
          {written ? <p className="text-sm text-slate-700">{detail.teacherReview ? "Your writing goes to your teacher when you finish." : "You check your own writing with the list above."}</p> : null}
          {message ? <p role="alert" className="font-semibold text-red-700">{message}</p> : null}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={dark} disabled={busy || saved === "changed"} onClick={() => void finish()}>{busy ? "Sending…" : "Finish"}</button>
            {dirty && saved !== "changed" ? <button type="button" className={outline} disabled={saved === "saving"} onClick={() => void save()}>Save now</button> : null}
            <p role="status" className={`text-sm ${saved === "failed" ? "font-semibold text-red-700" : "text-slate-700"}`}>{status}</p>
          </div>
        </div>
      )}
      <div className="hidden" aria-hidden="true"><LanguageWorksheet ref={sheet} title={detail.title} grade={detail.grade} subject={detail.subject} languageName={detail.languageName} tag={tag} source={detail.source} content={shown} answers={done?.results} /></div>
    </article>
  );
}
