import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, apiErrorMessage } from "../../../../api/axios";
import { ActionBar, Panel, StepHeading, primary, type Result, type StepProps } from "./shared";

const AREAS = ["Mathematics", "English", "Kiswahili", "Integrated Science", "Pre-Technical Studies", "Agriculture and Nutrition", "Social Studies", "Creative Arts and Sports", "Religious Education"];
const LEVELS = [["EE1", "Exceeding"], ["EE2", "Exceeding"], ["ME1", "Meeting"], ["ME2", "Meeting"], ["AE1", "Approaching"], ["AE2", "Approaching"], ["BE1", "Below"], ["BE2", "Below"]] as const;

export function ResultsStep({ guide, next, refresh }: StepProps & { refresh: () => Promise<unknown> }) {
  const [rows, setRows] = useState<Record<string, Result>>(() => Object.fromEntries(guide.results.map((r) => [r.subject, r])));
  const [error, setError] = useState("");
  const store = useMutation({
    mutationFn: async () => { await api.put("/career/kjsea-results", { results: Object.values(rows) }); await refresh(); },
    onSuccess: next, onError: (e) => setError(apiErrorMessage(e, "Your results were not saved. Check your connection and try again.")),
  });
  const pick = (subject: string, level: string) => setRows((old) => {
    const copy = { ...old };
    if (copy[subject]?.performance_level === level) delete copy[subject]; else copy[subject] = { subject, performance_level: level };
    return copy;
  });
  const names = [...AREAS, ...Object.keys(rows).filter((s) => !AREAS.includes(s))];
  return (
    <div className="space-y-5">
      <StepHeading title="Your Grade 9 results">Tap the level on your KJSEA or school report for each learning area. Leave out any you do not have yet. Tap again to clear it.</StepHeading>
      <Panel className="divide-y divide-slate-100">
        {names.map((subject) => {
          const entry = rows[subject];
          return (
            <div key={subject} role="group" aria-label={subject} className="grid gap-3 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px] font-medium text-[#101820] lg:justify-start"><span>{subject}</span>{typeof entry?.percentage === "number" ? <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-sm font-semibold">{entry.percentage}%</span> : null}{entry?.performance_level ? <span className="text-sm font-normal text-slate-500">{LEVELS.find(([l]) => l === entry.performance_level)?.[1]} expectation</span> : null}</p>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8 sm:gap-1 lg:w-[460px]">
                {LEVELS.map(([level, meaning]) => <button key={level} type="button" aria-pressed={entry?.performance_level === level} aria-label={`${level}, ${meaning.toLowerCase()} expectation`} onClick={() => pick(subject, level)} className={`min-h-11 rounded-md border text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4f6b00] ${entry?.performance_level === level ? "border-[#101820] bg-[#101820] text-white" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}>{level}</button>)}
              </div>
            </div>
          );
        })}
      </Panel>
      <p className="text-sm text-slate-500">EE is exceeding expectation, ME is meeting, AE is approaching and BE is below. Level 1 is the higher half of each.</p>
      {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
      <ActionBar note={`${Object.keys(rows).length} entered`}><button type="button" className={primary} disabled={store.isPending} onClick={() => store.mutate()}>{store.isPending ? "Saving" : "Save and continue"}</button></ActionBar>
    </div>
  );
}
