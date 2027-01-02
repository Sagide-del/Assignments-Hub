import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "../../../components/ui/Saas";
import { useTraineeHome } from "./Home";
import { SPECIALITY, TOOLS, ToolArt, stagePath, type ToolKey } from "./words";

const PART: Partial<Record<ToolKey, string>> = { maps: "map", worksheets: "worksheet", audio: "listen" };
const UNIT = { cases: ["decision", "decisions"], clinic: ["question", "questions"], exercises: ["exercise", "exercises"], ideas: ["idea", "ideas"] } as const;
/** One tool across every topic that is ready. */
export function ToolPage() {
  const key = useParams().tool as ToolKey, tool = TOOLS[key], home = useTraineeHome();
  if (!tool?.stage) return <Navigate to="/trainee" replace />;
  const s = SPECIALITY[home.data?.speciality ?? "PRIMARY"], order = home.data?.subjects.map((x) => x.subject) ?? [], subjects = order.filter((x) => home.data!.topics.some((t) => t.subject === x));
  return (
    <div className="space-y-6 pb-12">
      <PageHeader title={tool.name} meta={tool.line} />
      {home.isError ? <p role="alert">This could not be loaded. <button className="underline" onClick={() => void home.refetch()}>Try again</button></p> : !home.data ? <p role="status">Loading…</p> : !subjects.length ? <div className="rounded-lg border bg-white p-8 text-center"><div className="mx-auto w-40"><ToolArt tool={key} colour={s.colour} /></div><p className="mt-3 text-sm text-slate-600">The first topics will appear here when they are published.</p></div>
        : subjects.map((subject) => <section key={subject} aria-label={subject}><h2 className="mb-2 text-base font-semibold">{subject}</h2><ul className="divide-y overflow-hidden rounded-lg border bg-white">{home.data!.topics.filter((t) => t.subject === subject).map((t) => <li key={t.id}><Link to={stagePath(t.id, tool.stage!, PART[key])} className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 sm:px-5"><span><b className="text-[15px] font-medium">{t.topic}</b>{tool.count && <span className="block text-sm text-slate-600">{t[tool.count]} {UNIT[tool.count][t[tool.count] === 1 ? 0 : 1]}{t.done.includes(tool.stage!) ? ", stage finished" : ""}</span>}</span><ArrowRight size={18} className="shrink-0" style={{ color: s.colour }} /></Link></li>)}</ul></section>)}
    </div>
  );
}
