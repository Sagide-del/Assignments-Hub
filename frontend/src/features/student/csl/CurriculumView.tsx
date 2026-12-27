import { ExternalLink } from "lucide-react";
import type { CslCurriculum, CslLog } from "../../../api/csl-logbook.api";
import { panel } from "./shared";

export function CurriculumView({ curriculum, logs, onLog }: { curriculum: CslCurriculum; logs: CslLog[]; onLog: (no: string) => void }) {
  return (
    <div className="space-y-4">
      {curriculum.strands.map((s, i) => (
        <section key={s.title} aria-labelledby={`strand-${i}`} className={`${panel} overflow-hidden`}>
          <h2 id={`strand-${i}`} className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-[#101820]">{i + 1}. {s.title}</h2>
          <ul className="divide-y divide-slate-100">
            {s.subStrands.map((x) => {
              const mine = logs.filter((l) => l.sub_strand === x.no && l.review_status !== "REJECTED"), ok = mine.filter((l) => l.review_status === "APPROVED").length;
              return (
                <li key={x.no} className="flex flex-wrap items-start gap-x-4 px-4 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <h3 className="font-semibold leading-snug text-[#101820]"><span className="mr-2 font-normal tabular-nums text-slate-600">{x.no}</span>{x.title}</h3>
                    {x.outcomes.length ? <details className="mt-1 text-sm text-slate-700"><summary className="cursor-pointer">{x.outcomes.length} learning outcomes</summary><ul className="mt-1 list-disc space-y-1 pl-5 leading-6">{x.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></details> : <p className="mt-0.5 text-sm text-slate-600">Page {x.page} of the KICD design</p>}
                  </div>
                  <p className="flex-1 py-3 text-sm tabular-nums leading-5 text-slate-700 sm:flex-none sm:py-0">{mine.length ? `${mine.length} ${mine.length === 1 ? "activity" : "activities"}, ${ok} approved` : "No activity yet"}</p>
                  <button type="button" onClick={() => onLog(x.no)} className="min-h-11 text-sm font-semibold text-[#101820] underline underline-offset-4 sm:-my-2" aria-label={`Log an activity for ${x.title}`}>Log activity</button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-sm leading-6 text-slate-700">Topics are from <a href={curriculum.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#101820] underline underline-offset-4">{curriculum.source.title}<ExternalLink size={13} aria-hidden="true" className="ml-1 inline" /></a>. Assignment Hub is not endorsed by KICD. Your class teacher decides what you have achieved.</p>
    </div>
  );
}
