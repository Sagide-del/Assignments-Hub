import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Check, ClipboardCheck, RotateCcw } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeTopicApi, type Speciality, type TopicRow, type TraineeHome } from "../../../api/trainee-topic.api";
import { workspaceApi } from "../../../api/workspace.api";
import { useAuthStore } from "../../../store/auth.store";
import { primary } from "../use-own-documents";
import { SPECIALITY, STAGES, StageTrack, TOOLS, ToolArt, day, isDue, nextStage, stagePath } from "./words";

export function useTraineeHome(subject?: string) {
  const me = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: ["trainee-home", me, subject ?? ""], queryFn: () => traineeTopicApi.home(subject), placeholderData: (old) => old });
}
/** Links from before the workspace had its own pages. */
const MOVED: Record<string, string> = { documents: "documents", coach: "coach", study: "resources", practice: "practice", studio: "studio", career: "career", choices: "details" };

export function TraineeHomePage() {
  const [params, setParams] = useSearchParams(), moved = MOVED[params.get("section") ?? ""], home = useTraineeHome(params.get("subject") ?? undefined), [changing, setChanging] = useState(false);
  if (moved) return <Navigate to={`/trainee/${moved}`} replace />;
  if (home.isError) return <div className="rounded-lg border bg-white p-6"><p role="alert" className="text-sm">{apiErrorMessage(home.error, "Your workspace could not be loaded.")}</p><button className={`${primary} mt-4`} onClick={() => void home.refetch()}>Try again</button></div>;
  if (!home.data) return <p role="status" className="p-6 text-sm text-slate-600">Loading…</p>;
  if (!home.data.speciality || changing) return <ChooseSpeciality now={home.data.speciality} onDone={() => { setChanging(false); setParams({}, { replace: true }); window.scrollTo(0, 0); }} />;
  return <Workspace h={home.data} speciality={home.data.speciality} onSubject={(s) => setParams({ subject: s }, { replace: true })} onChange={() => { setChanging(true); window.scrollTo(0, 0); }} />;
}

function ChooseSpeciality({ now, onDone }: { now: Speciality | null; onDone: () => void }) {
  const client = useQueryClient(), name = useAuthStore((s) => s.user?.name)?.split(" ")[0], [picked, setPicked] = useState<Speciality | null>(now);
  const save = useMutation({ mutationFn: traineeTopicApi.choose, onSuccess: async () => { await client.invalidateQueries({ queryKey: ["trainee-home"] }); void client.invalidateQueries({ queryKey: ["trainee-profile"] }); void client.invalidateQueries({ queryKey: ["trainee-choices"] }); onDone(); } });
  return (
    <div className="max-w-4xl pb-24">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{now ? "Change your speciality" : `${name ? `${name}, what` : "What"} are you training to teach?`}</h1>
      <p className="mt-2 max-w-xl text-[15px] leading-7 text-slate-600">Your subjects and tools are arranged around this. Nothing is locked, and you can change it at any time without losing work.</p>
      <div role="radiogroup" aria-label="Speciality" className="mt-6 grid gap-3 sm:grid-cols-2">
        {(Object.keys(SPECIALITY) as Speciality[]).map((k) => { const s = SPECIALITY[k], on = picked === k; return (
          <button key={k} role="radio" aria-checked={on} onClick={() => setPicked(k)} className="flex flex-col overflow-hidden rounded-lg border-2 bg-white text-left transition-colors" style={{ borderColor: on ? s.colour : "#E2E8F0" }}>
            <span className="grid w-full grid-cols-3 px-2 py-3" style={{ background: s.tint }}>{s.tools.slice(0, 3).map((t) => <ToolArt key={t} tool={t} colour={s.colour} />)}</span>
            <span className="flex w-full flex-1 items-start gap-3 p-4"><span className="min-w-0 flex-1"><b className="text-base font-semibold">{s.name}</b><span className="mt-1 block text-sm leading-6 text-slate-600">{s.who}</span><span className="mt-2 block text-sm leading-6"><span className="text-slate-500">Starts with </span>{s.tools.slice(0, 3).map((t) => TOOLS[t].name).join(", ")}</span></span>
              <i className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2" style={on ? { background: s.colour, borderColor: s.colour } : { borderColor: "#CBD5E1" }}>{on && <Check size={15} color="#fff" strokeWidth={3} />}</i></span>
          </button>); })}
      </div>
      {save.error && <p role="alert" className="mt-4 text-sm text-red-700">{apiErrorMessage(save.error, "Your choice could not be saved.")}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3"><button className={`${primary} min-h-12 px-6`} disabled={!picked || save.isPending} onClick={() => (picked === now ? onDone() : save.mutate(picked!))}>{save.isPending ? "Opening…" : now ? "Use this speciality" : "Open my workspace"}</button>{now && <button className="min-h-12 px-3 text-sm font-medium underline" onClick={onDone}>Keep {SPECIALITY[now].short}</button>}</div>
    </div>
  );
}

function Workspace({ h, speciality, onSubject, onChange }: { h: TraineeHome; speciality: Speciality; onSubject: (s: string) => void; onChange: () => void }) {
  const me = useAuthStore((s) => s.user?.id), profile = useQuery({ queryKey: ["trainee-profile", me], queryFn: workspaceApi.trainee }), s = SPECIALITY[speciality];
  const due = h.topics.filter((t) => isDue(t.due)), focus = new Set(h.subjects.filter((x) => x.focus).map((x) => x.subject));
  const open = h.topics.filter((t) => t.started && t.done.length < 5).sort((a, b) => (b.touched ?? "").localeCompare(a.touched ?? ""))[0] ?? h.topics.filter((t) => !t.started).sort((a, b) => Number(focus.has(b.subject)) - Number(focus.has(a.subject)) || h.subjects.findIndex((x) => x.subject === a.subject) - h.subjects.findIndex((x) => x.subject === b.subject))[0];
  const meta = [profile.data?.institution, profile.data?.year_of_study && `Year ${profile.data.year_of_study}`].filter(Boolean).join(", "), exams = h.subjects.filter((x) => x.questions >= 24);
  return (
    <div className="space-y-10 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-slate-200 pb-4">
        <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{s.name}</h1>{meta && <p className="mt-1 text-sm text-slate-600">{meta}</p>}</div>
        <button className="min-h-11 text-sm font-medium underline underline-offset-4" onClick={onChange}>Change speciality</button>
      </header>

      <section aria-label="What to do next" className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        {open ? <Next t={open} colour={s.colour} tint={s.tint} /> : (
          <div className="rounded-lg border bg-white p-6"><h2 className="text-lg font-semibold">{h.topics.length ? "You have finished every topic that is ready" : "Topic lessons are being prepared"}</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-600">{h.topics.length ? "Keep them fresh with the reviews on this page, or test yourself in an exam." : "They will appear here as each one is checked and published. You can use the tools below and the curriculum now."}</p><Link className={`${primary} mt-5`} to={exams.length ? "/trainee/exams" : "/trainee/curriculum"}>{exams.length ? "Take an exam" : "Open the curriculum"}</Link></div>
        )}
        <div className="divide-y rounded-lg border bg-white">
          <div className="p-5"><h2 className="flex items-center gap-2 text-sm font-semibold"><RotateCcw size={17} style={{ color: s.colour }} />Due for review</h2>
            {due.length ? <ul className="mt-2">{due.slice(0, 3).map((t) => <li key={t.id}><Link className="flex min-h-11 items-center justify-between gap-3 text-[15px] hover:underline" to={stagePath(t.id, "MASTER")}>{t.topic}<ArrowRight size={16} className="shrink-0" /></Link></li>)}</ul> : <p className="mt-2 text-sm leading-6 text-slate-600">{h.topics.some((t) => t.due) ? `Nothing today. Next: ${day(h.topics.flatMap((t) => t.due ?? []).sort()[0])}.` : "When you finish a topic, it comes back here two days later so that you do not forget it."}</p>}</div>
          <div className="p-5"><h2 className="flex items-center gap-2 text-sm font-semibold"><ClipboardCheck size={17} style={{ color: s.colour }} />Examinations</h2>
            {exams.length ? <ul className="mt-2">{exams.slice(0, 3).map((x) => <li key={x.subject}><Link className="flex min-h-11 items-center justify-between gap-3 text-[15px] hover:underline" to={`/trainee/exams?subject=${encodeURIComponent(x.subject)}`}>{x.subject}<ArrowRight size={16} className="shrink-0" /></Link></li>)}</ul> : <p className="mt-2 text-sm leading-6 text-slate-600">The first exam will appear here when it is published.</p>}</div>
        </div>
      </section>

      <Course h={h} colour={s.colour} onSubject={onSubject} />

      <section aria-label="Tools"><h2 className="text-xl font-semibold tracking-tight">Your tools</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{s.tools.map((k) => <li key={k}><Link to={TOOLS[k].to} className="flex h-full flex-col overflow-hidden rounded-lg border bg-white hover:border-slate-400"><span className="py-3" style={{ background: s.tint }}><ToolArt tool={k} colour={s.colour} /></span><span className="p-3 sm:p-4"><b className="text-[15px] font-semibold leading-snug">{TOOLS[k].name}</b><span className="mt-1 block text-[13px] leading-5 text-slate-600">{TOOLS[k].line}</span></span></Link></li>)}</ul>
      </section>
      <p className="max-w-3xl text-xs leading-5 text-slate-500">{speciality === "TVET" ? "We do not hold the TVET trainer curriculum yet. These topics come from the teaching-skills subjects of KICD's Diploma in Teacher Education, so compare them with your own course outline. " : speciality === "SNE" ? "Topics follow KICD's Diploma in Teacher Education, including Inclusive Education and Kenyan Sign Language. We do not hold a separate SNE diploma curriculum yet, so compare them with your own course outline. " : "Topics follow the learning outcomes of KICD's Diploma in Teacher Education. "}Lessons and questions are original Assignment Hub practice. They are not KICD or KNEC publications.</p>
    </div>
  );
}

function Next({ t, colour, tint }: { t: TopicRow; colour: string; tint: string }) {
  const next = nextStage(t.done);
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-white">
      <div className="flex-1 p-5 sm:p-6"><p className="text-sm text-slate-600">{t.subject}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{t.topic}</h2><p className="mt-2 max-w-xl text-[15px] leading-7 text-slate-700">{t.aim}</p>
        <Link to={stagePath(t.id, next.key)} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-lg px-5 text-[15px] font-semibold text-white" style={{ background: colour }}>{t.started ? `Continue with ${next.name}` : "Start this topic"}<ArrowRight size={18} /></Link></div>
      <ol className="grid grid-cols-5 border-t text-center text-[10.5px] sm:text-[13px]" aria-label="Stages">{STAGES.map((s, i) => { const done = t.done.includes(s.key), now = s.key === next.key; return <li key={s.key} className={`border-l px-0.5 py-3 first:border-l-0 ${now ? "font-semibold" : "text-slate-600"}`} style={now ? { background: tint } : undefined}><span className="mx-auto mb-1.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold" style={done ? { background: colour, color: "#fff" } : { boxShadow: `inset 0 0 0 1.5px ${now ? colour : "#CBD5E1"}` }}>{done ? <Check size={14} strokeWidth={3} aria-label="Done" /> : i + 1}</span>{s.name}</li>; })}</ol>
    </div>
  );
}

function Course({ h, colour, onSubject }: { h: TraineeHome; colour: string; onSubject: (s: string) => void }) {
  const [all, setAll] = useState(false), rows = new Map(h.topics.map((t) => [t.id, t])), strands = [...new Set(h.course.map((c) => c.strand))], ready = h.course.filter((c) => c.id).length;
  const shown = h.subjects.filter((s) => s.focus || all || s.subject === h.subject);
  if (!h.subject) return <section className="rounded-lg border bg-white p-6 text-sm text-slate-600">Subjects will appear here when their learning outcomes are approved.</section>;
  return (
    <section aria-label="Your subjects"><h2 className="text-xl font-semibold tracking-tight">Your subjects</h2>
      <div className="mt-4 overflow-hidden rounded-lg border bg-white md:grid md:grid-cols-[250px_1fr]">
        <label className="block border-b p-4 text-sm font-medium md:hidden">Subject<select className="mt-1 block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3" value={h.subject} onChange={(e) => onSubject(e.target.value)}>{h.subjects.map((s) => <option key={s.subject} value={s.subject}>{s.subject}{s.ready ? ` (${s.ready} ready)` : ""}</option>)}</select></label>
        <nav aria-label="Subjects" className="hidden border-r bg-slate-50/70 py-2 md:block">{shown.map((s) => { const on = s.subject === h.subject; return <button key={s.subject} aria-current={on ? "true" : undefined} onClick={() => onSubject(s.subject)} className={`flex min-h-11 w-full items-center justify-between gap-2 border-l-[3px] py-2 pl-4 pr-3 text-left text-sm ${on ? "bg-white font-semibold" : "border-transparent hover:bg-white"}`} style={on ? { borderColor: colour } : undefined}><span>{s.subject}</span>{s.ready > 0 && <span className="shrink-0 text-xs font-medium tabular-nums text-slate-500">{s.ready} ready</span>}</button>; })}
          {h.subjects.some((s) => !s.focus) && <button className="min-h-11 px-[19px] text-sm font-medium underline" onClick={() => setAll(!all)}>{all ? "Show fewer" : "All diploma subjects"}</button>}</nav>
        <div className="min-w-0"><div className="border-b px-4 py-4 sm:px-6"><h3 className="text-lg font-semibold">{h.subject}</h3><p className="text-sm text-slate-600">{ready ? `${ready} of ${h.course.length} topics have a full lesson. For the others, open the learning outcomes.` : "No full lessons yet. You can read the learning outcomes now."}</p></div>
          <div className="max-h-[560px] overflow-y-auto">{strands.map((strand) => <div key={strand}><h4 className="sticky top-0 bg-slate-50 px-4 py-2 text-[13px] font-medium text-slate-600 sm:px-6">{strand}</h4><ul className="divide-y">{h.course.filter((c) => c.strand === strand).map((c) => { const t = c.id ? rows.get(c.id) : undefined; return <li key={c.topic}>{t ? <Link to={stagePath(t.id, nextStage(t.done).key)} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 hover:bg-slate-50 sm:px-6"><span className="text-[15px] font-medium">{c.topic}</span><span className="flex w-full items-center justify-between gap-3 sm:w-auto"><StageTrack done={t.done} colour={colour} /><span className="w-16 text-right text-sm font-semibold" style={{ color: colour }}>{t.done.length === 5 ? "Review" : t.started ? "Continue" : "Start"}</span></span></Link> : <Link to={`/trainee/curriculum?subject=${encodeURIComponent(h.subject!)}`} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2 text-[15px] text-slate-600 hover:bg-slate-50 sm:px-6"><span>{c.topic}</span><span className="flex shrink-0 items-center gap-1.5 text-[13px]"><BookOpen size={15} />Outcomes</span></Link>}</li>; })}</ul></div>)}</div>
        </div>
      </div>
    </section>
  );
}
