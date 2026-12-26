import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { languageLabApi, SKILL_NAMES, type TeacherActivity } from "../../api/language-lab.api";
import { PageHeader } from "../../components/ui/Saas";
import { answerKey, LanguageWorksheet, printLanguageSheet, withoutAnswers } from "../../features/student/language-lab/LanguageWorksheet";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-50";
const card = "rounded-2xl border border-slate-200 bg-white p-5";

export default function TeacherLanguageLab() {
  const query = useQuery({ queryKey: ["language-lab-teacher"], queryFn: languageLabApi.teacherActivities, retry: 1 });
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Language Lab" meta="Activities for your classes. Learners’ work is marked automatically, so there is nothing for you to mark here." />
      {query.isLoading ? <p role="status">Loading…</p> : query.isError ? <p role="alert" className={card}>{apiErrorMessage(query.error, "This page could not load.")} <button className="ml-2 underline" onClick={() => void query.refetch()}>Try again</button></p> : null}
      {query.data ? query.data.length ? query.data.map((a) => <Activity key={a.id} a={a} />) : <p className={card}>The first activities for your grades and subjects are being prepared. Look again soon.</p> : null}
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
