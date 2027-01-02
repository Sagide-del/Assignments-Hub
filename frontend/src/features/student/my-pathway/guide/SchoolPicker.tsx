import { useDeferredValue, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MapPin, Search, X } from "lucide-react";
import { api } from "../../../../api/axios";
import { FINDER, secondary, usePhone, type Combination } from "./shared";

type Brief = { id: string; name: string; county: string; sub_county: string; cluster: string; gender: string; boarding: string; special: boolean; combinations: number | null };
export type SchoolInfo = Brief & { knec_code: string | null; location: string | null; constituency: string | null; ward: string | null; postal: string | null; offered: { code: string; subjects: string[] }[]; page: string | null };
const HOUR = 3_600_000;
const where = (s: Brief) => [s.sub_county, `${s.county} County`].filter(Boolean).join(", ");
const kind = (s: Brief) => [s.gender, s.boarding].filter(Boolean).join(", ");

export const useSchool = (id?: string) => useQuery({ queryKey: ["school", id], enabled: Boolean(id), staleTime: HOUR, queryFn: async () => (await api.get<SchoolInfo>(`/career/schools/${id}`)).data });

export function SchoolPicker({ cluster, was, label, taken, shortlist, place, onPlace, onPick, onType, onClose }: {
  cluster: string; was: string; label: string; taken: string[]; shortlist: string[]; place: { county: string; sub: string }; onPlace: (p: { county: string; sub: string }) => void;
  onPick: (s: { id: string; name: string }) => void; onType: (name: string) => void; onClose: () => void;
}) {
  const phone = usePhone();
  // On a phone the picker fills the screen, so the page behind it must not scroll.
  useEffect(() => { if (!phone) return; const before = document.body.style.overflow, back = document.activeElement as HTMLElement | null; document.body.style.overflow = "hidden"; document.getElementById("school-picker-title")?.focus(); return () => { document.body.style.overflow = before; if (back?.isConnected) back.focus({ preventScroll: true }); }; }, [phone]);
  const [q, setQ] = useState(""), [teaches, setTeaches] = useState(""), [typed, setTyped] = useState("");
  const places = useQuery({ queryKey: ["school-places"], staleTime: HOUR, queryFn: async () => (await api.get<{ places: Record<string, Record<string, string[]>>; listed: Record<string, number> }>("/career/schools/places")).data });
  const counties = places.data?.places[cluster] ?? {}, county = counties[place.county] ? place.county : "", sub = county && counties[county].includes(place.sub) ? place.sub : "";
  const search = useDeferredValue(q.trim());
  const params = { cluster, ...(county && { county }), ...(sub && { sub_county: sub }), ...(search && { q: search }), ...(teaches && { teaches }) };
  const list = useQuery({ queryKey: ["schools", params], staleTime: HOUR, placeholderData: (old) => old, queryFn: async () => (await api.get<{ total: number; schools: Brief[] }>("/career/schools", { params })).data });
  const listed = places.data?.listed[cluster] ?? 0;
  return (
    <div role={phone ? "dialog" : "group"} aria-modal={phone || undefined} aria-label={`Choose ${label}`} className="fixed inset-0 z-50 max-md:!m-0 flex flex-col bg-white p-4 md:static md:z-auto md:block md:rounded-xl md:border md:border-slate-300 md:bg-[#f8faf9]" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="mb-3 flex items-center justify-between gap-3 md:hidden"><div><h3 id="school-picker-title" tabIndex={-1} className="text-lg font-semibold text-[#101820] outline-none">Choose a {cluster} school</h3><p className="text-sm text-slate-500">{was.charAt(0).toUpperCase() + was.slice(1)} schools</p></div><button type="button" className={`${secondary} !px-3`} aria-label="Close" onClick={onClose}><X className="h-5 w-5" aria-hidden="true" /></button></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[13rem_13rem_minmax(0,1fr)_auto]">
        <label className="text-sm font-medium text-[#101820]">County<select aria-label="County" className="field mt-1 font-normal" value={county} onChange={(e) => onPlace({ county: e.target.value, sub: "" })}><option value="">All counties</option>{Object.keys(counties).sort().map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm font-medium text-[#101820]">Sub-county<select aria-label="Sub-county" className="field mt-1 font-normal" disabled={!county} value={sub} onChange={(e) => onPlace({ county, sub: e.target.value })}><option value="">{county ? "All sub-counties" : phone ? "All" : "Choose a county first"}</option>{(counties[county] ?? []).map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="order-first col-span-2 text-sm font-medium text-[#101820] lg:order-none lg:col-span-1">School name or KNEC code<span className="relative mt-1 block"><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" /><input type="search" aria-label="School name or KNEC code" autoFocus={!phone} maxLength={80} className="field font-normal" style={{ paddingLeft: "2.25rem" }} value={q} onChange={(e) => setQ(e.target.value)} /></span></label>
        <button type="button" className={`${secondary} self-end max-md:!hidden`} onClick={onClose}><X className="h-4 w-4" aria-hidden="true" />Close</button>
      </div>
      {listed && shortlist.length ? <label className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-700"><span className="max-md:hidden">Show only schools listed for</span><span className="md:hidden">Listed for</span><select className="field font-normal" style={{ width: "auto" }} aria-label="Show only schools listed for" value={teaches} onChange={(e) => setTeaches(e.target.value)}><option value="">Any combination</option>{shortlist.map((c) => <option key={c}>{c}</option>)}</select>{teaches ? <span className="text-slate-500">We hold combination lists for {listed} {cluster} schools, so others are hidden.</span> : null}</label> : null}
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white md:max-h-80">
        {list.isError ? <div role="alert" className="flex flex-wrap items-center gap-3 p-4 text-sm text-slate-700">The school list did not load.<button type="button" className={secondary} onClick={() => list.refetch()}>Try again</button></div>
          : !list.data ? <p role="status" className="p-4 text-sm text-slate-500">Loading schools</p>
          : !list.data.total ? <p role="status" className="p-4 text-sm text-slate-600">No {cluster} school matches. Check the spelling, or choose another county.</p>
          : <ul className="divide-y divide-slate-100">{list.data.schools.map((s) => {
            const used = taken.includes(s.id);
            return <li key={s.id}><button type="button" disabled={used} onClick={() => onPick(s)} className="grid w-full gap-x-4 gap-y-0.5 px-4 py-3 text-left transition hover:bg-[#f3f8e4] focus-visible:bg-[#f3f8e4] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4f6b00] disabled:cursor-not-allowed disabled:bg-white disabled:opacity-55 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center">
              <span><span className="block text-sm font-semibold text-[#101820]">{s.name}</span><span className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />{where(s)}</span></span>
              <span className="text-sm text-slate-600 sm:text-right">{used ? "Already chosen" : <>{kind(s)}{s.combinations ? <span className="block text-slate-500">{s.combinations} combinations</span> : null}</>}</span>
            </button></li>;
          })}</ul>}
      </div>
      {list.data && list.data.total > list.data.schools.length ? <p className="mt-2 text-sm text-slate-500">Showing {list.data.schools.length} of {list.data.total.toLocaleString()}. Choose a county or type a name to see the rest.</p> : null}
      <details className="mt-3 border-t border-slate-200"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-[#4f6b00] underline underline-offset-2">My school is not on the list</summary><form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onType(typed.trim()); }}>
        <label className="min-w-0 flex-1 basis-40 text-sm text-slate-700">Type its name<input className="field mt-1" maxLength={100} value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
        <button type="submit" className={secondary} disabled={!typed.trim()}>Use this name</button>
      </form></details>
    </div>
  );
}

export function SchoolDetails({ school, shortlist, combinations }: { school: SchoolInfo; shortlist: string[]; combinations: Combination[] }) {
  const pathway = (code: string) => combinations.find((c) => c.code === code)?.pathway ?? ({ ST: "STEM", SS: "Social Sciences", AS: "Arts & Sports Science" } as Record<string, string>)[code.slice(0, 2)];
  const groups = [...new Set(school.offered.map((o) => pathway(o.code)))];
  const facts: [string, string | null][] = [["Cluster", school.cluster], ["County", school.county], ["Sub-county", school.sub_county || null], ["Location", school.location], ["Constituency", school.constituency], ["Ward", school.ward], ["Learners", school.gender], ["Boarding or day", school.boarding], ["Disability support", school.special ? "Listed by the Ministry" : null], ["KNEC code", school.knec_code], ["Postal address", school.postal]];
  return (
    <div className="rounded-xl border border-slate-200 bg-[#f8faf9] p-4">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sm text-slate-500">{k}</dt><dd className="text-sm font-medium text-[#101820]">{v}</dd></div>)}</dl>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{school.postal ? "The postal address comes from an older school record, so check it before you write. " : ""}We do not have a phone number or email we can vouch for. Ask your teacher or the sub-county education office.</p>
      {school.offered.length ? <div className="mt-4 border-t border-slate-200 pt-4">
        <h4 className="text-sm font-semibold text-[#101820]">{school.offered.length} combinations listed for this school</h4>
        {groups.map((g) => { const rows = school.offered.filter((o) => pathway(o.code) === g); return <details key={g} className="mt-2 rounded-lg border border-slate-200 bg-white" open={rows.some((o) => shortlist.includes(o.code))}><summary className="cursor-pointer px-4 py-3 text-sm font-medium text-[#101820]">{g} <span className="font-normal text-slate-500">{rows.length}</span></summary><ul className="grid border-t border-slate-100 px-4 py-2 md:grid-cols-2 md:gap-x-8">{rows.map((o) => <li key={o.code} className="flex gap-3 py-1.5 text-sm"><span className="w-16 shrink-0 font-semibold text-[#4f6b00]">{o.code}</span><span className="text-slate-700">{o.subjects.join(", ")}{shortlist.includes(o.code) ? <span className="ml-2 rounded bg-[#e6f5b5] px-1.5 py-0.5 font-medium text-[#101820]">on my shortlist</span> : null}</span></li>)}</ul></details>; })}
        <p className="mt-3 text-sm text-slate-500">Ministry portal list as recorded by Shule Zote on 28 November 2026. {school.page ? <a className="font-medium text-[#4f6b00] underline" href={school.page} target="_blank" rel="noreferrer">See the school's page</a> : null}</p>
      </div> : <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 pt-4 text-sm text-slate-600">We do not hold this school's combination list yet.<a className="inline-flex items-center gap-1.5 font-medium text-[#4f6b00] underline" href={FINDER} target="_blank" rel="noreferrer">Look it up on the Ministry school finder<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a></p>}
    </div>
  );
}
