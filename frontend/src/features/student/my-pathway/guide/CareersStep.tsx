import { useState } from "react";
import { usePhone, FitMark, NextBar, Panel, StepHeading, Tick, secondary, type StepProps } from "./shared";

export function CareersStep({ guide, save, saving, next }: StepProps) {
  const [search, setSearch] = useState(""), [all, setAll] = useState(false);
  const phone = usePhone(), chosen = guide.saved.careers, words = search.trim().toLowerCase();
  const found = guide.careers.filter((c) => !words || [c.name, ...c.subjects].join(" ").toLowerCase().includes(words));
  const list = [...found.filter((c) => chosen.includes(c.id)), ...found.filter((c) => !chosen.includes(c.id))];
  const shown = all || words ? list : list.slice(0, 15);
  const toggle = (id: string) => save({ careers: chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id] });
  return (
    <div className="space-y-5">
      <StepHeading title="Careers to explore">Choose up to three you want to keep open. {guide.interests.clear ? "The list starts with the closest matches to your interests, but you can choose any." : "Finish the interest questions to sort this list by what you enjoy."}</StepHeading>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search careers or subjects" placeholder="Search a career or subject" className="field max-w-sm" />
        <p className="hidden text-sm font-medium text-slate-600 md:block">{chosen.length} of 3 chosen</p>
      </div>
      <Panel>
        <ul className="divide-y divide-slate-100">
          {shown.map((career) => {
            const on = chosen.includes(career.id);
            return (
              <li key={career.id}>
                <button type="button" role="checkbox" aria-checked={on} disabled={saving || (!on && chosen.length >= 3)} onClick={() => toggle(career.id)} className={`grid w-full grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 px-4 py-3.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4f6b00] disabled:cursor-not-allowed sm:px-6 md:grid-cols-[auto_14rem_minmax(0,1fr)_7.5rem] md:items-center ${on ? "bg-[#f4f9e4]" : "hover:bg-slate-50"}`}>
                  <Tick on={on} />
                  <span><span className="block text-[15px] font-semibold text-[#101820]">{career.name}</span><span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">{career.route}<span className="md:hidden"><FitMark fit={career.fit} /></span></span></span>
                  <span className="col-start-2 text-sm text-slate-600 md:col-start-auto">{career.subjects.join(", ")}</span>
                  <span className="hidden md:block"><FitMark fit={career.fit} /></span>
                </button>
              </li>
            );
          })}
          {!shown.length ? <li className="px-6 py-8 text-center text-sm text-slate-500">No career matches “{search}”. Try a subject, such as Biology.</li> : null}
        </ul>
      </Panel>
      {!words && !all && list.length > shown.length ? <button type="button" className={secondary} onClick={() => setAll(true)}>Show all {list.length} careers</button> : null}
      <p className="text-sm leading-6 text-slate-500">The subjects are our guide to what helps. Entry rules for the first CBE group are not published yet, so check with KUCCPS or the college.</p>
      <NextBar note={phone ? `${chosen.length} of 3 chosen` : undefined} label="Next: my combinations" onClick={next} />
    </div>
  );
}
