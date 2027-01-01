import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { Panel, StepHeading, Tick, primary, secondary, type School, type StepProps } from "./shared";

const SLOTS = [["C1", "former national"], ["C1", "former national"], ["C1", "former national"], ["C2", "former extra-county"], ["C2", "former extra-county"], ["C3", "former county"], ["C3", "former county"], ["C4", "former sub-county"]];
// Same order as NEXT_STEPS in backend/src/career/guide.content.ts, which prints them on the report.
const STEPS = ["Talk to one person who does a job on my list. Ask what they studied.", "Ask my subject teacher what Grade 10 work in this subject looks like.", "Try one real task: a project, club, farm, workshop, lab or performance.", "Talk through this report with my parent or guardian.", "Check my codes and schools on the Ministry selection portal.", "Look up the current entry subjects for my career with KUCCPS or the college."];
const PORTAL = "https://selection.education.go.ke/";

export function PlanStep({ guide, save, saving, onDownload, downloading }: StepProps & { onDownload: () => void; downloading: boolean }) {
  const s = guide.saved;
  const [schools, setSchools] = useState<School[]>(() => SLOTS.map((_, slot) => s.schools.find((x) => x.slot === slot) ?? { slot, name: "", code: "", confirmed: false }));
  const [text, setText] = useState({ learner_aspiration: s.learner_aspiration, family_hopes: s.family_hopes, family_questions: s.family_questions, review_date: s.review_date });
  const [steps, setSteps] = useState(s.steps_done);
  const edit = (slot: number, change: Partial<School>) => setSchools((old) => old.map((x) => (x.slot === slot ? { ...x, ...change } : x)));
  const store = (then?: () => void) => save({ schools: schools.filter((x) => x.name.trim() || x.code), steps_done: steps, ...text }, then);
  const area = (key: "learner_aspiration" | "family_hopes" | "family_questions", label: string, max: number) => <label className="block text-sm font-medium text-[#101820]">{label}<textarea rows={3} maxLength={max} className="field mt-1.5 font-normal" value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} /></label>;
  return (
    <div className="space-y-6">
      <StepHeading title="School and family plan">Fill in what you know. Your report prints blank lines for the rest, so you can finish it by hand.</StepHeading>
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6"><div><h3 className="text-base font-semibold text-[#101820]">My eight schools</h3><p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">In 2026 each learner chose three C1 schools, two C2, two C3 and one C4. Check whether this is still the rule in your year.</p></div><a className={secondary} href={PORTAL} target="_blank" rel="noreferrer">Ministry portal <ExternalLink className="h-4 w-4" aria-hidden="true" /></a></div>
        <ul className="divide-y divide-slate-100">
          {schools.map((school) => (
            <li key={school.slot} className="grid gap-3 px-4 py-3 sm:px-6 md:grid-cols-[11.5rem_minmax(0,1fr)_8.5rem_13rem] md:items-center">
              <p className="text-sm"><span className="font-semibold text-[#101820]">{SLOTS[school.slot][0]}</span> <span className="text-slate-500">{SLOTS[school.slot][1]}</span></p>
              <input className="field" maxLength={100} aria-label={`School ${school.slot + 1} name`} placeholder="School name" value={school.name} onChange={(e) => edit(school.slot, { name: e.target.value })} />
              <select className="field" aria-label={`School ${school.slot + 1} combination`} value={school.code} onChange={(e) => edit(school.slot, { code: e.target.value })}><option value="">Code</option>{[...new Set([...s.shortlist, ...(school.code ? [school.code] : [])])].map((c) => <option key={c}>{c}</option>)}</select>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-[#4f6b00]"><input type="checkbox" className="sr-only" checked={school.confirmed} onChange={(e) => edit(school.slot, { confirmed: e.target.checked })} /><Tick on={school.confirmed} />School says it teaches it</label>
            </li>
          ))}
        </ul>
        {!s.shortlist.length ? <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:px-6">Shortlist a combination first to choose its code here.</p> : null}
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="space-y-4 p-5 sm:p-6">
          <h3 className="text-base font-semibold text-[#101820]">Talk it over</h3>
          {area("learner_aspiration", "What I hope to do one day, in my own words", 500)}
          {area("family_hopes", "What our family hopes for", 500)}
          {area("family_questions", "Questions we still have", 700)}
          <label className="block text-sm font-medium text-[#101820]">We will talk again on<input type="date" className="field mt-1.5 font-normal" value={text.review_date} onChange={(e) => setText({ ...text, review_date: e.target.value })} /></label>
        </Panel>
        <Panel className="p-5 sm:p-6">
          <h3 className="text-base font-semibold text-[#101820]">My next steps</h3>
          <ul className="mt-3">{STEPS.map((step, i) => <li key={step}><label className="flex cursor-pointer gap-3 rounded-lg py-3 text-sm leading-6 text-slate-700 focus-within:ring-2 focus-within:ring-[#4f6b00]"><input type="checkbox" className="sr-only" checked={steps.includes(i)} onChange={() => setSteps(steps.includes(i) ? steps.filter((x) => x !== i) : [...steps, i])} /><Tick on={steps.includes(i)} />{step}</label></li>)}</ul>
        </Panel>
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
        <button type="button" className={secondary} disabled={saving} onClick={() => store()}>{saving ? "Saving" : "Save plan"}</button>
        <button type="button" className={primary} disabled={saving || downloading} onClick={() => store(onDownload)}><Download className="h-4 w-4" aria-hidden="true" />{downloading ? "Preparing" : "Save and download report"}</button>
      </div>
    </div>
  );
}
