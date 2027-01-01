import { useEffect, useRef } from "react";
import { X } from "lucide-react";

const SOURCES: [string, string][] = [
  ["O*NET Interest Profiler and its test reports", "https://www.onetcenter.org/IP.html"],
  ["How O*NET matches interests to occupations", "https://www.onetcenter.org/reports/Mini-IP_Linking.html"],
  ["Nye, Su, Rounds and Drasgow (2012): interests and performance, 60 studies", "https://journals.sagepub.com/doi/10.1177/1745691612449021"],
  ["Low, Yoon, Roberts and Rounds (2005): how stable interests are from age 12", "https://pubmed.ncbi.nlm.nih.gov/16187855/"],
  ["Whiston and others (2017): which career help works", "https://econbiz.de/Record/effectiveness-of-career-choice-interventions-a-meta-analytic-replication-and-extension-whiston-susan/10011720945"],
  ["OECD (2021): indicators of teenage career readiness", "https://www.oecd.org/en/publications/indicators-of-teenage-career-readiness_cec854f8-en.html"],
  ["Placement weights: KJSEA 60%, school-based 20%, KPSEA 20%", "https://eastleighvoice.co.ke/education/431411/how-knec-will-use-grade-nine-results-to-determine-senior-school-placement"],
  ["The 2026 rule of eight schools", "https://eastleighvoice.co.ke/education/398160/grade-10-selection-grade-9-learners-get-eight-senior-school-choices"],
];
export function AboutGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  const h = "pt-5 text-sm font-semibold text-[#101820]", p = "mt-1.5 text-sm leading-6 text-slate-600";
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="about-guide" className="m-auto max-h-[85vh] w-[min(42rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-0 backdrop:bg-black/40">
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4"><h2 id="about-guide" className="text-xl font-semibold tracking-tight text-[#101820]">How this guide works</h2><button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        <h3 className={h}>Interests</h3><p className={p}>You answer the 60 questions of the O*NET® Interest Profiler Short Form, a free tool from the U.S. Department of Labor, word for word. When people took it twice, their scores agreed strongly (average .82, where 1 is a perfect match).</p>
        <h3 className={h}>Careers</h3><p className={p}>Your six scores are compared with the published scores of each occupation. Best fit means a correlation of .729 or more, and great fit .608 or more. These are O*NET’s own cut-offs.</p>
        <h3 className={h}>Combinations</h3><p className={p}>We chose which Kenyan subjects link to each career. A combination’s match is the average of its three closest careers. The list is then sorted by interests, Grade 9 results and chosen careers, counted equally, with a small lift for sets that keep more matching careers open.</p>
        <h3 className={h}>What it cannot do</h3><p className={p}>The questions were written and tested in the United States, and have not yet been tested with Kenyan learners. Some jobs may be unfamiliar; choose “Unsure” for those. Interests can change at your age. This guide does not decide placement, and no result here means you cannot do a subject.</p>
        <h3 className={h}>Where the combinations come from</h3><p className={p}>511 combinations from a 2026 list that names the Ministry’s KEMIS portal as its source. 60 of them were also copied directly from the Ministry portal, and all 60 agree. Confirm your code on the portal before you select.</p>
        <h3 className={h}>Sources</h3><ul className="mt-1.5 space-y-1.5 text-sm">{SOURCES.map(([name, href]) => <li key={href}><a href={href} target="_blank" rel="noreferrer" className="text-[#4f6b00] underline underline-offset-2">{name}</a></li>)}</ul>
        <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">This page includes information from the O*NET Career Exploration Tools (<a className="underline" href="https://creativecommons.org/licenses/by-nd/4.0/" target="_blank" rel="noreferrer">CC BY-ND 4.0</a>) and the <a className="underline" href="https://www.onetcenter.org/database.html" target="_blank" rel="noreferrer">O*NET 31.1 Database</a> (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>) by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). O*NET® is a trademark of USDOL/ETA. USDOL/ETA has not approved, endorsed or tested this guide.</p>
      </div>
    </dialog>
  );
}
