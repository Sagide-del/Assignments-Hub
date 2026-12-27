import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { CslCurriculum, CslLog } from "../../../api/csl-logbook.api";
import { Competencies, Dot, LOG_STATUS, dayText, hoursText, outline, panel } from "./shared";

type Show = "ALL" | CslLog["review_status"];
const SHOW: [Show, string][] = [["ALL", "All"], ["PENDING", "Waiting"], ["APPROVED", "Approved"], ["REJECTED", "Sent back"]];

export function ActivityLog({ logs, curriculum, onAdd, onCorrect }: { logs: CslLog[]; curriculum?: CslCurriculum; onAdd: () => void; onCorrect: (log: CslLog) => void }) {
  const [show, setShow] = useState<Show>("ALL"), [find, setFind] = useState(""), [open, setOpen] = useState<string | null>(null);
  const topics = new Map(curriculum?.strands.flatMap((s) => s.subStrands.map((x) => [x.no, `${x.no} ${x.title}`] as const)));
  const topicOf = (l: CslLog) => (l.sub_strand ? topics.get(l.sub_strand) ?? "" : "");
  const words = find.trim().toLowerCase();
  const shown = logs.filter((l) => (show === "ALL" || l.review_status === show) && (!words || `${l.activity_name} ${l.description} ${topicOf(l)}`.toLowerCase().includes(words)));
  if (!logs.length) return (
    <section className={`${panel} px-5 py-12 text-center`}>
      <h2 className="font-semibold text-[#101820]">No activities yet</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-700">Log each activity on the day you do it: what you did, for how long, and what you learned. Your teacher then approves the hours.</p>
      <button type="button" onClick={onAdd} className={`${outline} mt-4`}>Log your first activity</button>
    </section>
  );
  return (
    <section aria-label="Activities" className={`${panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3">
        <div role="group" aria-label="Show" className="flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-1">
          {SHOW.map(([id, label]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={`min-h-9 shrink-0 rounded-md px-3 text-sm font-semibold ${show === id ? "bg-white text-[#101820] shadow-sm" : "text-slate-700 hover:text-[#101820]"}`}>{label} <span className="font-normal tabular-nums">{id === "ALL" ? logs.length : logs.filter((l) => l.review_status === id).length}</span></button>)}
        </div>
        {logs.length > 5 ? (
          <label className="relative min-w-0 flex-1 basis-44"><Search size={16} aria-hidden="true" className="absolute left-3 top-3.5 text-slate-500" />
            <input type="search" aria-label="Find an activity" placeholder="Find an activity" value={find} onChange={(e) => setFind(e.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-[#101820] placeholder:text-slate-600" /></label>
        ) : null}
      </div>
      <ul className="divide-y divide-slate-100">
        {shown.map((l) => {
          const s = LOG_STATUS[l.review_status], on = open === l.id;
          return (
            <li key={l.id}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : l.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 px-4 py-3 text-left hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[#101820] sm:grid-cols-[minmax(0,1fr)_10rem_4.5rem_auto]">
                <span className="min-w-0"><span className="block font-semibold leading-snug text-[#101820] [overflow-wrap:anywhere]">{l.activity_name}</span><span className="block text-sm text-slate-600">{dayText(l.activity_date)}{topicOf(l) ? ` · ${topicOf(l)}` : ""}</span></span>
                <span className={`col-start-1 row-start-2 mt-1 flex items-center gap-2 text-sm font-medium sm:col-start-auto sm:row-start-auto sm:mt-0 ${s.text}`}><Dot className={s.dot} />{s.label}</span>
                <span className="text-right text-sm font-semibold tabular-nums text-[#101820]">{hoursText(l.hours_logged)} h</span>
                <ChevronDown size={18} aria-hidden="true" className={`text-slate-500 ${on ? "rotate-180" : ""}`} />
              </button>
              {on ? (
                <div className="space-y-3 border-t border-slate-100 bg-slate-50 px-4 py-4">
                  {l.rejection_comment ? <div className="border-l-4 border-l-red-600 pl-3 text-sm text-slate-900"><p><b className="font-semibold">Your teacher said:</b> {l.rejection_comment}</p><button type="button" onClick={() => onCorrect(l)} className={`${outline} mt-2`}>Correct and send again</button></div> : null}
                  <p className="max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-800 [overflow-wrap:anywhere]">{l.description}</p>
                  {l.photo_url ? <img src={l.photo_url} alt={`Evidence for ${l.activity_name}`} loading="lazy" className="max-h-56 max-w-full rounded-lg object-contain" /> : null}
                  {l.photo_unavailable ? <p className="text-sm text-amber-900">The photo cannot be shown right now. Try again later.</p> : null}
                  <Competencies log={l} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {shown.length ? null : <div className="px-5 py-10 text-center"><p className="font-semibold text-[#101820]">No activities match</p><button type="button" onClick={() => { setShow("ALL"); setFind(""); }} className="mt-2 min-h-11 text-sm font-semibold underline">Show all of them</button></div>}
    </section>
  );
}
