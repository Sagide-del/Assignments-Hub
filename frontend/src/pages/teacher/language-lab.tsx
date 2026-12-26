import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { languageLabApi, LEVEL_NAMES, SKILL_NAMES, type Submission, type TeacherActivity, type TeacherLevel } from "../../api/language-lab.api";
import { PageHeader } from "../../components/ui/Saas";
import { answerKey, LanguageWorksheet, printLanguageSheet, withoutAnswers } from "../../features/student/language-lab/LanguageWorksheet";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-50";
const dark = "inline-flex min-h-11 items-center rounded-xl bg-[#101820] px-4 text-sm font-semibold text-white disabled:opacity-50";
const card = "rounded-2xl border border-slate-200 bg-white p-5";

export default function TeacherLanguageLab() {
  const [tab, setTab] = useState<"WRITING" | "WORKSHEETS">("WRITING");
  const work = useQuery({ queryKey: ["language-lab-submissions"], queryFn: languageLabApi.submissions, retry: 1 }), activities = useQuery({ queryKey: ["language-lab-teacher"], queryFn: languageLabApi.teacherActivities, retry: 1 });
  const query = tab === "WRITING" ? work : activities, waiting = work.data?.filter((w) => w.status === "AWAITING_REVIEW").length ?? 0;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Language Lab" meta="Your language classes" />
      <div className="flex flex-wrap gap-2">{([["WRITING", `Learners’ writing${waiting ? ` (${waiting})` : ""}`], ["WORKSHEETS", "Activities and worksheets"]] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={tab === k ? dark : button}>{name}</button>)}</div>
      {query.isLoading ? <p role="status">Loading…</p> : query.isError ? <p role="alert" className={card}>{apiErrorMessage(query.error, "This page could not load.")} <button className="ml-2 underline" onClick={() => void query.refetch()}>Try again</button></p> : null}
      {tab === "WRITING" && work.data ? work.data.length ? work.data.map((w) => <Review key={`${w.id}-${w.status}`} w={w} />) : <p className={card}>No writing to read yet. When a learner in your classes finishes a writing activity, it appears here.</p> : null}
      {tab === "WORKSHEETS" && activities.data ? activities.data.length ? activities.data.map((a) => <Activity key={a.id} a={a} />) : <p className={card}>No checked activities for your grades and subjects yet.</p> : null}
    </div>
  );
}
function Activity({ a }: { a: TeacherActivity }) {
  const [open, setOpen] = useState(false), [problem, setProblem] = useState(""), blank = useRef<HTMLDivElement>(null), solved = useRef<HTMLDivElement>(null);
  const print = async (page: HTMLDivElement | null, title: string) => { setProblem(""); try { if (page) await printLanguageSheet(page, title); } catch { setProblem("The print view could not open. Please try again."); } };
  const props = { title: a.title, grade: a.grade, subject: a.subject, languageName: a.body.languageName, tag: a.body.languageTag, source: a.source, content: withoutAnswers(a.body) };
  return (
    <article className={card}>
      <p className="text-xs font-semibold text-[#526b10]">Grade {a.grade} · {a.subject} · {SKILL_NAMES[a.skill]}</p><h2 className="break-words text-lg font-semibold"><bdi>{a.title}</bdi></h2><p className="text-sm text-slate-700">{a.source.outcome}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide answers" : "See with answers"}</button>
        <button type="button" className={button} onClick={() => void print(blank.current, a.title)}><Printer size={16} aria-hidden="true" />Print worksheet</button>
        <button type="button" className={button} onClick={() => void print(solved.current, `${a.title} answers`)}><Printer size={16} aria-hidden="true" />Print answers</button>
      </div>
      {problem ? <p role="alert" className="mt-2 text-sm text-red-700">{problem}</p> : null}
      <div className="hidden" aria-hidden="true"><LanguageWorksheet ref={blank} {...props} /></div>
      <div className={open ? "mt-4 overflow-x-auto rounded-xl border border-slate-300 p-4" : "hidden"}><LanguageWorksheet ref={solved} {...props} answers={answerKey(a.body)} /></div>
    </article>
  );
}
function Review({ w }: { w: Submission }) {
  const client = useQueryClient(), [level, setLevel] = useState<TeacherLevel | "">(w.teacherLevel ?? ""), [comment, setComment] = useState(w.teacherComment ?? "");
  const save = useMutation({ mutationFn: () => languageLabApi.review(w.id, level as TeacherLevel, comment.trim()), onSuccess: () => client.invalidateQueries({ queryKey: ["language-lab-submissions"] }) });
  return (
    <article className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">{w.learner}{w.admissionNumber ? <span className="ml-2 text-sm font-normal text-slate-600">{w.admissionNumber}</span> : null}</h2><p className="text-sm font-semibold">{w.status === "REVIEWED" ? "Read" : "Waiting for you"}</p></div>
      <p className="text-sm text-slate-700">Grade {w.grade} {w.subject} · <bdi>{w.title}</bdi> · Attempt {w.attempt}{w.maxScore ? ` · Other questions: ${w.score} of ${w.maxScore}` : ""}</p>
      {w.writing.map((x, i) => (
        <div key={i} className="mt-4"><p className="font-semibold"><bdi>{x.prompt}</bdi></p><p dir="auto" className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 leading-8">{x.text}</p>
          <p className="mt-2 text-sm text-slate-700">The learner ticked: {x.checks.length ? x.checks.map((c) => x.checklist[c]).join("; ") : "nothing"}</p></div>
      ))}
      <div className="mt-4 grid gap-3">
        <label className="text-sm font-semibold">Level<select className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal sm:w-80" value={level} onChange={(e) => setLevel(e.target.value as TeacherLevel)}><option value="">Choose a level</option>{Object.entries(LEVEL_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm font-semibold">Comment for the learner<textarea dir="auto" rows={3} maxLength={1500} className="mt-1 block w-full rounded-xl border border-slate-300 p-3 text-base font-normal" value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        {save.isError ? <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "Your comment was not saved. Please try again.")}</p> : save.isSuccess ? <p role="status" className="text-sm">Saved. The learner can see it.</p> : null}
        <div><button type="button" className={dark} disabled={!level || comment.trim().length < 3 || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : w.status === "REVIEWED" ? "Save changes" : "Send to learner"}</button></div>
      </div>
    </article>
  );
}
