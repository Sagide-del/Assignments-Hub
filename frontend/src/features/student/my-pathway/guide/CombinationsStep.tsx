import { useMemo, useState } from "react";
import { BAND_LABEL, FitMark, NextBar, Panel, StepHeading, primary, secondary, usePhone, type Combination, type StepProps } from "./shared";

export function CombinationsStep({ guide, save, saving, next }: StepProps) {
  const [search, setSearch] = useState(""), [track, setTrack] = useState(""), [must, setMust] = useState(""), [limit, setLimit] = useState(20);
  const phone = usePhone(), shortlist = guide.saved.shortlist, by = useMemo(() => new Map(guide.combinations.map((c) => [c.code, c])), [guide.combinations]);
  const subjects = useMemo(() => [...new Set(guide.combinations.flatMap((c) => c.subjects))].sort(), [guide.combinations]);
  const words = search.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const found = guide.combinations.filter((c) => (!track || c.track === track) && (!must || c.subjects.includes(must)) && words.every((w) => `${c.code} ${c.subjects.join(" ")}`.toLowerCase().includes(w)));
  const set = (codes: string[]) => save({ shortlist: codes });
  const toggle = (code: string) => set(shortlist.includes(code) ? shortlist.filter((c) => c !== code) : [...shortlist, code]);
  const cards = (shortlist.length ? shortlist : guide.suggested).map((code) => by.get(code)).filter((c): c is Combination => Boolean(c));
  return (
    <div className="space-y-6">
      <StepHeading title={shortlist.length ? "Your shortlist" : "Three combinations to start from"}>
        {shortlist.length ? "Compare them side by side. The first one is your first choice." : cards.length ? "Three different directions that suit your answers so far. Shortlist up to three, or search the full list below." : "Answer the interest questions, add results or choose a career, and we will suggest three. You can also search the full list below."}
      </StepHeading>
      {cards.length ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {cards.map((c, i) => {
            const on = shortlist.includes(c.code);
            return (
              <Panel key={c.code} className={`flex flex-col p-4 sm:p-5 ${on && i === 0 ? "!border-[#4f6b00]" : ""}`}>
                <div className="flex items-center justify-between gap-2"><span className="rounded bg-[#101820] px-2 py-1 text-sm font-semibold tabular-nums text-white">{c.code}</span>{on ? <span className="text-sm font-semibold text-[#4f6b00]">{["First choice", "Second choice", "Third choice"][i]}</span> : null}</div>
                <p className="mt-3 text-base font-semibold leading-6 text-[#101820] lg:hidden">{c.subjects.join(", ")}</p>
                <ul className="mt-4 hidden space-y-0.5 text-lg font-semibold leading-7 text-[#101820] lg:block">{c.subjects.map((s) => <li key={s}>{s}</li>)}</ul>
                <p className="mt-1 text-sm text-slate-500 lg:mt-1.5">{c.pathway}, {c.track}</p>
                <dl className="mt-3 flex-1 lg:mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
                  <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 py-2.5 lg:block lg:py-3"><dt className="row-span-2 text-slate-500">Interest match</dt><dd className="lg:mt-1"><FitMark fit={c.fit} /></dd></div>
                  <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 py-2.5 lg:block lg:py-3"><dt className="row-span-2 text-slate-500">Grade 9 results behind it</dt><dd className="lg:mt-1 font-medium text-[#101820]">{c.band ? BAND_LABEL[c.band] : "No results yet"}</dd><Foundation row={c} /></div>
                  <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 py-2.5 lg:block lg:py-3"><dt className="row-span-2 text-slate-500">Careers it links to</dt><dd className="lg:mt-1 font-medium text-[#101820]">{c.opens.length ? c.opens.slice(0, 5).join(", ") : "Ask a teacher about careers for this set"}</dd></div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  {on && i > 0 ? <button type="button" className={`${secondary} flex-1`} disabled={saving} onClick={() => set([c.code, ...shortlist.filter((x) => x !== c.code)])}>Make first</button> : null}
                  <button type="button" className={`${on ? secondary : primary} flex-1`} disabled={saving} onClick={() => toggle(c.code)}>{on ? "Remove" : "Shortlist"}</button>
                </div>
              </Panel>
            );
          })}
        </div>
      ) : null}
      <div>
        <h3 className="text-base font-semibold text-[#101820]">All {guide.combinations.length} combinations</h3>
        <p className="mt-1 text-sm text-slate-600">Sorted by your interests, results and chosen careers, counted equally.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          <input type="search" className="field col-span-2 sm:col-span-1" aria-label="Search by subject or code" placeholder="Subject or code" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(20); }} />
          <select className="field" aria-label="Track" value={track} onChange={(e) => { setTrack(e.target.value); setLimit(20); }}><option value="">All tracks</option>{guide.pathways.map((p) => <optgroup key={p.name} label={p.name}>{p.tracks.map((t) => <option key={t}>{t}</option>)}</optgroup>)}</select>
          <select className="field" aria-label="Must include" value={must} onChange={(e) => { setMust(e.target.value); setLimit(20); }}><option value="">Any subject</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <Panel className="mt-4">
          <ul className="divide-y divide-slate-100">
            {found.slice(0, limit).map((c) => {
              const on = shortlist.includes(c.code);
              return (
                <li key={c.code} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5 lg:grid-cols-[4.5rem_minmax(0,1fr)_11rem_8rem_7rem] ${on ? "bg-[#f4f9e4]" : ""}`}>
                  <span className="flex items-center gap-3 text-sm font-semibold tabular-nums text-slate-600">{c.code}<span className="lg:hidden"><FitMark fit={c.fit} /></span></span>
                  <span className="col-start-1 text-[15px] font-semibold text-[#101820] lg:col-start-auto">{c.subjects.join(", ")}</span>
                  <span className="col-start-1 text-sm text-slate-500 lg:col-start-auto">{c.track}</span>
                  <span className="hidden lg:block"><FitMark fit={c.fit} /></span>
                  <button type="button" aria-label={`${on ? "Remove" : "Shortlist"} ${c.code}`} disabled={saving || (!on && shortlist.length >= 3)} onClick={() => toggle(c.code)} className={`${secondary} col-start-2 row-span-3 row-start-1 !px-3 lg:col-start-auto lg:row-span-1 lg:row-start-auto`}>{on ? "Remove" : "Shortlist"}</button>
                </li>
              );
            })}
            {!found.length ? <li className="px-6 py-8 text-center text-sm text-slate-500">No combination has all of these. Remove a filter to see more.</li> : null}
          </ul>
        </Panel>
        {found.length > limit ? <button type="button" className={`${secondary} mt-4`} onClick={() => setLimit(limit + 30)}>Show more ({found.length - limit} left)</button> : null}
        {shortlist.length >= 3 ? <p className="mt-3 text-sm text-slate-600">Your shortlist is full. Remove one to add another.</p> : null}
      </div>
      <p className="max-w-3xl text-sm leading-6 text-slate-500">Codes follow the 2026 list and can change each year, so confirm yours on the Ministry portal. We do not suggest religious subjects unless a career you chose links to them; search to find them.</p>
      <NextBar note={phone ? `${shortlist.length} of 3 shortlisted` : undefined} label="Next: my plan" onClick={next} />
    </div>
  );
}
function Foundation({ row }: { row: Combination }) {
  const fresh = row.new_subjects;
  if (!row.built_on.length && !fresh.length) return null;
  return <dd className="col-start-2 mt-0.5 text-slate-500">{[row.built_on.join(", "), fresh.length ? `${fresh.join(" and ")} may be new to you` : ""].filter(Boolean).join(". ")}</dd>;
}
