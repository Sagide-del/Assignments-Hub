import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, ExternalLink } from "lucide-react";
import { ActionBar, Panel, StepHeading, Tick, primary, secondary, type Guide, type School, type StepProps } from "./shared";
import { SchoolDetails, SchoolPicker, useSchool } from "./SchoolPicker";

const SLOTS = [["C1", "former national"], ["C1", "former national"], ["C1", "former national"], ["C2", "former extra-county"], ["C2", "former extra-county"], ["C3", "former county"], ["C3", "former county"], ["C4", "former sub-county"]];
// Same order as NEXT_STEPS in backend/src/career/guide.content.ts, which prints them on the report.
const STEPS = ["Talk to one person who does a job on my list. Ask what they studied.", "Ask my subject teacher what Grade 10 work in this subject looks like.", "Try one real task: a project, club, farm, workshop, lab or performance.", "Talk through this report with my parent or guardian.", "Check my codes and schools on the Ministry selection portal.", "Look up the current entry subjects for my career with KUCCPS or the college."];
const PORTAL = "https://selection.education.go.ke/";

const link = "min-h-11 px-1 text-sm font-medium text-[#4f6b00] underline underline-offset-2 hover:text-[#101820]";

function SchoolRow({ school, guide, taken, place, onPlace, onEdit }: { school: School; guide: Guide; taken: string[]; place: { county: string; sub: string }; onPlace: (p: { county: string; sub: string }) => void; onEdit: (change: Partial<School>) => void }) {
  const [open, setOpen] = useState<"pick" | "details" | null>(null), info = useSchool(school.school_id).data, n = school.slot + 1, [cluster, was] = SLOTS[school.slot], blank = !school.name && !school.code, shortlist = guide.saved.shortlist;
  const subjects = (code: string) => (info?.offered.find((o) => o.code === code) ?? guide.combinations.find((c) => c.code === code))?.subjects.join(", ");
  const others = (info?.offered ?? []).filter((o) => !shortlist.includes(o.code)), known = Boolean(info?.offered.length), listed = info?.offered.some((o) => o.code === school.code);
  const option = (code: string) => <option key={code} value={code}>{code} {subjects(code)}{known && !info!.offered.some((o) => o.code === code) ? " (not on this school's list)" : ""}</option>;
  return (
    <li className={`space-y-3 px-4 sm:px-6 lg:py-4 ${school.name || school.code ? "py-4" : "py-2.5"}`}>
      <div className={`grid gap-3 lg:grid-cols-[10.5rem_minmax(0,1fr)_15rem_8.5rem] lg:items-start ${blank ? "grid-cols-[2.75rem_minmax(0,1fr)] items-center" : ""}`}>
        <p className="flex items-center gap-2 text-sm lg:pt-2"><span className="rounded bg-[#101820] px-2 py-1 text-sm font-semibold text-white">{cluster}</span> <span className={`whitespace-nowrap text-slate-500 lg:inline ${blank ? "hidden" : ""}`}>{was}</span></p>
        {school.name ? <div className="min-w-0">
          <p className="text-sm font-semibold text-[#101820] lg:pt-2.5">{school.name}</p>
          <p className="mt-0.5 text-sm text-slate-600">{school.school_id ? (info ? [[info.sub_county, `${info.county} County`].filter(Boolean).join(", "), info.gender, info.boarding].filter(Boolean).join(" · ") : "Loading details") : "Name typed in. Not checked against the list."}</p>
          <div className="-ml-1 flex flex-wrap gap-x-4">{info ? <button type="button" className={link} aria-expanded={open === "details"} onClick={() => setOpen(open === "details" ? null : "details")}>{open === "details" ? "Hide details" : <>Details<span className="hidden sm:inline"> and combinations</span></>}</button> : null}<button type="button" className={link} aria-label={`Change school ${n}`} onClick={() => setOpen("pick")}>Change</button><button type="button" className={link} aria-label={`Remove school ${n}`} onClick={() => { setOpen(null); onEdit({ name: "", school_id: undefined, confirmed: false }); }}>Remove</button></div>
        </div> : <button type="button" aria-expanded={open === "pick"} aria-label={`Choose school ${n}, ${cluster}`} className="field flex items-center justify-between gap-3 text-left text-sm text-slate-600 hover:border-slate-400" onClick={() => setOpen(open === "pick" ? null : "pick")}>Choose a {cluster} school<ChevronDown className={`h-4 w-4 shrink-0 transition ${open === "pick" ? "rotate-180" : ""}`} aria-hidden="true" /></button>}
        <div className={blank ? "hidden lg:block" : ""}><select className="field" aria-label={`School ${n} combination`} value={school.code} onChange={(e) => onEdit({ code: e.target.value })}><option value="">Choose a combination</option>{shortlist.length ? <optgroup label="My shortlist">{shortlist.map(option)}</optgroup> : null}{others.length ? <optgroup label="Also listed for this school">{others.map((o) => option(o.code))}</optgroup> : null}{school.code && !shortlist.includes(school.code) && !others.some((o) => o.code === school.code) ? option(school.code) : null}</select>
          {school.code && subjects(school.code) ? <p className="mt-1.5 text-sm text-slate-700">{subjects(school.code)}</p> : null}
          {school.code && known ? <p className={`mt-0.5 text-sm ${listed ? "text-[#4f6b00]" : "font-medium text-[#8a3b12]"}`}>{listed ? "On this school's 2026 list" : "Not on this school's 2026 list"}</p> : null}</div>
        <label className={`min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-[#4f6b00] lg:flex ${blank ? "hidden" : "flex"}`}><input type="checkbox" className="sr-only" checked={school.confirmed} onChange={(e) => onEdit({ confirmed: e.target.checked })} /><Tick on={school.confirmed} />The school confirmed it</label>
      </div>
      {open === "pick" ? <SchoolPicker cluster={cluster} was={was} label={`school ${n}`} taken={taken} shortlist={shortlist} place={place} onPlace={onPlace} onClose={() => setOpen(null)} onPick={(s) => { onEdit({ name: s.name, school_id: s.id, confirmed: false }); setOpen(null); }} onType={(name) => { onEdit({ name, school_id: undefined, confirmed: false }); setOpen(null); }} /> : null}
      {open === "details" && info ? <SchoolDetails school={info} shortlist={shortlist} combinations={guide.combinations} /> : null}
    </li>
  );
}

export function PlanStep({ guide, save, saving, onDownload, downloading }: StepProps & { onDownload: () => void; downloading: boolean }) {
  const s = guide.saved;
  const [schools, setSchools] = useState<School[]>(() => SLOTS.map((_, slot) => s.schools.find((x) => x.slot === slot) ?? { slot, name: "", code: "", confirmed: false }));
  const [text, setText] = useState({ learner_aspiration: s.learner_aspiration, family_hopes: s.family_hopes, family_questions: s.family_questions, review_date: s.review_date });
  const [steps, setSteps] = useState(s.steps_done);
  const [place, setPlace] = useState({ county: "", sub: "" });
  const edit = (slot: number, change: Partial<School>) => setSchools((old) => old.map((x) => (x.slot === slot ? { ...x, ...change } : x)));
  const patch = { schools: schools.filter((x) => x.name.trim() || x.code), steps_done: steps, ...text }, now = JSON.stringify(patch);
  // Saves by itself shortly after a change, and at once when the learner leaves the step, so nothing typed on a phone is lost.
  const kept = useRef(now), latest = useRef({ patch, now, save });
  latest.current = { patch, now, save };
  const store = (then?: () => void) => { kept.current = now; save(patch, then); };
  useEffect(() => { if (now === kept.current) return; const wait = setTimeout(() => { kept.current = now; latest.current.save(latest.current.patch); }, 1500); return () => clearTimeout(wait); }, [now]);
  useEffect(() => () => { const l = latest.current; if (l.now !== kept.current) { kept.current = l.now; l.save(l.patch); } }, []);
  const chosen = schools.filter((x) => x.name).length;
  const area = (key: "learner_aspiration" | "family_hopes" | "family_questions", label: string, max: number) => <label className="block text-sm font-medium text-[#101820]">{label}<textarea rows={3} maxLength={max} className="field mt-1.5 font-normal" value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} /></label>;
  return (
    <div className="space-y-6">
      <StepHeading title="School and family plan">Fill in what you know. Your report prints blank lines for the rest, so you can finish it by hand.</StepHeading>
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6"><div><h3 className="text-base font-semibold text-[#101820]">My eight schools <span className="ml-1 font-normal tabular-nums text-slate-500">{chosen} of 8</span></h3><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">In 2026 each learner chose three C1 schools, two C2, two C3 and one C4. Check whether this is still the rule in your year. Public schools only, from the Ministry of Education lists of June and December 2025.</p></div><a className={secondary} href={PORTAL} target="_blank" rel="noreferrer">Ministry portal <ExternalLink className="h-4 w-4" aria-hidden="true" /></a></div>
        <ul className="divide-y divide-slate-100">
          {schools.map((school) => <SchoolRow key={school.slot} school={school} guide={guide} taken={schools.flatMap((x) => (x.slot !== school.slot && x.school_id ? [x.school_id] : []))} place={place} onPlace={setPlace} onEdit={(change) => edit(school.slot, change)} />)}
        </ul>
        {!s.shortlist.length ? <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:px-6">Shortlist a combination first and it appears in every row.</p> : null}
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
      <ActionBar note={<span className="hidden sm:inline">Your plan saves as you go.</span>}>
        <button type="button" className={secondary} disabled={saving} onClick={() => store()}>{saving ? "Saving" : "Save plan"}</button>
        <button type="button" className={primary} disabled={saving || downloading} onClick={() => store(onDownload)}><Download className="h-4 w-4" aria-hidden="true" />{downloading ? "Preparing" : <span>Save and download<span className="hidden sm:inline"> report</span></span>}</button>
      </ActionBar>
    </div>
  );
}
