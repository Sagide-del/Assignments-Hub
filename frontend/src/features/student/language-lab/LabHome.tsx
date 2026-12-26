import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronRight, Search } from "lucide-react";
import { SKILL_NAMES, type ActivityCard, type LabSubject, type Overview, type Skill } from "../../../api/language-lab.api";
import { PageHeader } from "../../../components/ui/Saas";
import { SkillIcon, skillBar } from "./SkillIcon";

const panel = "rounded-xl border border-slate-200 bg-white";
const NEXT = { RESUME: "Carry on where you stopped", START: "Your next activity", AGAIN: "Worth trying again" };
type Status = "ALL" | "NEW" | "STARTED" | "FINISHED";
const STATUS: [Status, string][] = [["ALL", "All"], ["NEW", "New"], ["STARTED", "Started"], ["FINISHED", "Finished"]];
const statusOf = (a: ActivityCard): Status => (a.progress.started ? "STARTED" : a.progress.completed ? "FINISHED" : "NEW");
const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

function gap(s: LabSubject, grade: number) {
  if (s.coverage === "NO_ACTIVITIES") return ["The first activities are being prepared", `Grade ${grade} ${s.subject} activities are added here automatically. Look again soon.`];
  if (s.coverage === "AWAITING_REVIEW") return ["Not ready yet", `${s.subject} is in the Grade ${grade} curriculum, but we do not have its learning outcomes yet. Activities will appear after that.`];
  return ["Not available", `We do not hold a Grade ${grade} curriculum for ${s.subject} yet.`];
}
function Bar({ value, colour = "bg-[#101820]" }: { value: number; colour?: string }) {
  return <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className={`block h-full rounded-full ${colour}`} style={{ width: `${value}%` }} /></span>;
}

export function LabHome({ lab, subject, onSubject, onOpen }: { lab: Overview; subject?: LabSubject; onSubject: (s: string) => void; onOpen: (id: string) => void }) {
  if (!lab.active) return <><PageHeader title="Language Lab" meta={`Grade ${lab.grade}`} /><section className={`${panel} p-5`}><h2 className="font-semibold">An active subscription is needed</h2><p className="mt-1 text-slate-700">The Language Lab opens when your school’s or your own subscription is active. Your earlier work is kept.</p></section></>;
  return (
    <>
      <header className="space-y-4">
        <div className="flex flex-wrap items-baseline gap-x-3"><h1 className="text-2xl font-semibold tracking-tight text-[#101820]">Language Lab</h1><p className="text-sm text-slate-600">Grade {lab.grade}</p></div>
        <nav aria-label="Languages" className="flex gap-6 overflow-x-auto border-b border-slate-300">
          {lab.subjects.map((s) => (
            <button key={s.subject} type="button" aria-current={s === subject ? "true" : undefined} onClick={() => onSubject(s.subject)} className={`-mb-px flex min-h-12 shrink-0 items-center gap-2 border-b-2 text-sm font-semibold focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[#101820] ${s === subject ? "border-[#101820] text-[#101820]" : "border-transparent text-slate-600 hover:text-[#101820]"}`}>
              {s.subject}{s.optional ? <span className="font-normal">(optional)</span> : null}
              {s.activities.length ? <span className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums ${s === subject ? "bg-[#101820] text-white" : "bg-slate-200 text-slate-800"}`}>{s.completed}/{s.activities.length}</span> : null}
            </button>
          ))}
        </nav>
      </header>
      {!subject ? <section className={`${panel} p-5`}><p>No language subjects are recorded for you. Ask your teacher to check your subjects.</p></section> : subject.coverage !== "READY" ? (
        <section className={`${panel} px-5 py-12 text-center`}><h2 className="text-lg font-semibold text-[#101820]">{gap(subject, lab.grade)[0]}</h2><p className="mx-auto mt-2 max-w-md leading-7 text-slate-700">{gap(subject, lab.grade)[1]}</p></section>
      ) : <Course key={subject.subject} subject={subject} onOpen={onOpen} />}
      {lab.earlier.length ? (
        <details className={`${panel} px-5 py-4`}>
          <summary className="cursor-pointer text-sm font-semibold text-[#101820]">Earlier work ({lab.earlier.length})</summary>
          <p className="mt-2 text-sm text-slate-600">Work you finished in activities that are no longer open to you.</p>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">{lab.earlier.map((w) => <li key={w.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b><bdi>{w.title}</bdi></b>, Grade {w.grade} {w.subject}</span>{w.maxScore ? <span className="tabular-nums">{w.score} of {w.maxScore}</span> : null}</li>)}</ul>
        </details>
      ) : null}
    </>
  );
}

function Course({ subject, onOpen }: { subject: LabSubject; onOpen: (id: string) => void }) {
  const [status, setStatus] = useState<Status>("ALL"), [skill, setSkill] = useState<Skill | null>(null), [find, setFind] = useState("");
  const all = subject.activities, next = all.find((a) => a.id === subject.next?.id);
  const words = find.trim().toLowerCase();
  const shown = all.filter((a) => (status === "ALL" || statusOf(a) === status) && (!skill || a.skill === skill) && (!words || `${a.title} ${a.strand} ${a.subStrand}`.toLowerCase().includes(words)));
  const strands = [...new Set(shown.map((a) => a.strand))], skills = [...new Set(all.map((a) => a.skill))];
  const clear = () => { setStatus("ALL"); setSkill(null); setFind(""); };
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_288px]">
      <div className="min-w-0 space-y-5">
        {next ? (
          <section aria-label="Next activity" className={`${panel} flex flex-wrap items-center gap-4 border-l-4 border-l-[#a3bd12] p-4`}>
            <SkillIcon skill={next.skill} />
            <div className="min-w-0 flex-1 basis-48"><p className="text-xs font-semibold text-[#526b10]">{NEXT[subject.next!.reason]}</p><h2 className="break-words text-lg font-semibold leading-snug text-[#101820]"><bdi>{next.title}</bdi></h2><p className="text-sm text-slate-600">{SKILL_NAMES[next.skill]} · {next.questions} questions</p></div>
            <button type="button" onClick={() => onOpen(next.id)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#101820] px-5 text-sm font-semibold text-white hover:bg-[#26333f] sm:w-auto">{subject.next!.reason === "RESUME" ? "Carry on" : "Open"}<ArrowRight size={16} aria-hidden="true" /></button>
          </section>
        ) : <section className={`${panel} flex items-center gap-3 p-4`}><CheckCircle2 className="shrink-0 text-emerald-700" aria-hidden="true" /><p>You have finished every {subject.subject} activity here. You can open any of them again.</p></section>}

        <section aria-label={`${subject.subject} activities`} className={`${panel} overflow-hidden`}>
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3">
            <div role="group" aria-label="Show" className="flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-1">
              {STATUS.map(([id, label]) => {
                const n = id === "ALL" ? all.length : all.filter((a) => statusOf(a) === id).length;
                return <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)} className={`min-h-9 shrink-0 rounded-md px-3 text-sm font-semibold ${status === id ? "bg-white text-[#101820] shadow-sm" : "text-slate-700 hover:text-[#101820]"}`}>{label} <span className="font-normal tabular-nums">{n}</span></button>;
              })}
            </div>
            {all.length > 5 ? (
              <label className="relative min-w-0 flex-1 basis-44"><Search size={16} aria-hidden="true" className="absolute left-3 top-3.5 text-slate-500" />
                <input type="search" aria-label="Find an activity" placeholder="Find an activity" value={find} onChange={(e) => setFind(e.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-[#101820] placeholder:text-slate-600" /></label>
            ) : null}
          </div>
          {strands.map((strand) => {
            const whole = all.filter((a) => a.strand === strand);
            return (
              <div key={strand}>
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700"><h2 className="font-semibold text-slate-800">{strand}</h2><span className="shrink-0 tabular-nums">{whole.filter((a) => a.progress.completed).length} of {whole.length} finished</span></div>
                <ul className="divide-y divide-slate-100 border-b border-slate-200">{shown.filter((a) => a.strand === strand).map((a) => <li key={a.id}><Row a={a} onOpen={onOpen} /></li>)}</ul>
              </div>
            );
          })}
          {shown.length ? null : <div className="px-5 py-10 text-center"><p className="font-semibold text-[#101820]">No activities match</p><button type="button" onClick={clear} className="mt-2 min-h-11 text-sm font-semibold underline">Show all of them</button></div>}
        </section>
      </div>

      <aside aria-label="Your progress" className={`${panel} divide-y divide-slate-200 lg:sticky lg:top-4`}>
        <div className="p-4">
          <h2 className="text-sm font-semibold text-[#101820]">Your progress</h2>
          <p className="mt-3 flex items-baseline gap-2"><span className="text-3xl font-semibold tabular-nums tracking-tight text-[#101820]">{share(subject.completed, all.length)}%</span><span className="text-sm text-slate-700">{subject.completed} of {all.length} activities</span></p>
          <div className="mt-2"><Bar value={share(subject.completed, all.length)} colour="bg-[#8ea60d]" /></div>
          <p className="mt-3 text-xs leading-5 text-slate-700">These activities practise {subject.covered} of the {subject.outcomes} learning outcomes for this subject.</p>
        </div>
        <div className="p-2">
          <h2 className="px-2 pb-1 pt-2 text-sm font-semibold text-[#101820]">Skills</h2>
          <ul>
            {skills.map((s) => {
              const mine = all.filter((a) => a.skill === s), done = mine.filter((a) => a.progress.completed).length;
              return (
                <li key={s}><button type="button" aria-pressed={skill === s} aria-label={`${SKILL_NAMES[s]}: ${done} of ${mine.length} finished. Show only these.`} onClick={() => setSkill(skill === s ? null : s)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left ${skill === s ? "bg-slate-200" : "hover:bg-slate-50"}`}>
                  <SkillIcon skill={s} small /><span className="min-w-0 flex-1"><span className="mb-1 flex justify-between text-sm text-[#101820]"><span>{SKILL_NAMES[s]}</span><span className="tabular-nums text-slate-700">{done}/{mine.length}</span></span><Bar value={share(done, mine.length)} colour={skillBar(s)} /></span>
                </button></li>
              );
            })}
          </ul>
          {skill ? <button type="button" onClick={() => setSkill(null)} className="min-h-11 px-2 text-sm font-semibold underline">Show every skill</button> : null}
        </div>
      </aside>
    </div>
  );
}

function Row({ a, onOpen }: { a: ActivityCard; onOpen: (id: string) => void }) {
  const p = a.progress, state = statusOf(a), best = p.best?.max ? p.best : null;
  const tone = { NEW: "text-slate-700", STARTED: "text-amber-900", FINISHED: "text-emerald-800" }[state as "NEW"];
  const dot = { NEW: "border border-slate-400 bg-white", STARTED: "bg-amber-500", FINISHED: "bg-emerald-600" }[state as "NEW"];
  return (
    <button type="button" onClick={() => onOpen(a.id)} className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-left hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[#101820] sm:grid-cols-[auto_minmax(0,1fr)_6rem_6.5rem_auto] sm:gap-x-4">
      <SkillIcon skill={a.skill} />
      <span className="min-w-0"><span className="block break-words font-semibold leading-snug text-[#101820]"><bdi>{a.title}</bdi></span><span className="block text-sm text-slate-600">{SKILL_NAMES[a.skill]} · {a.subStrand} · {a.questions} questions</span></span>
      <span className={`col-start-2 mt-1 flex items-center gap-2 text-sm font-medium sm:col-start-auto sm:mt-0 ${tone}`}><span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />{state === "NEW" ? "New" : state === "STARTED" ? "Started" : "Finished"}{best ? <span className="font-normal text-slate-700 sm:hidden">· Best {best.score} of {best.max}</span> : null}</span>
      <span className="hidden sm:block">{best ? <><span className="mb-1 block text-sm tabular-nums text-[#101820]">Best {best.score} of {best.max}</span><Bar value={share(best.score, best.max)} /></> : null}</span>
      <ChevronRight size={18} aria-hidden="true" className="col-start-3 row-start-1 text-slate-500 group-hover:text-[#101820] sm:col-start-auto sm:row-start-auto" />
    </button>
  );
}
