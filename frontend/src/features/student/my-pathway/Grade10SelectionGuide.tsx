import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Check, CircleHelp, Download } from "lucide-react";
import { api, apiErrorMessage } from "../../../api/axios";
import { useAuthStore } from "../../../store/auth.store";
import { EmptyState } from "../../../components/ui/Saas";
import { AboutGuide } from "./guide/AboutGuide";
import { CareersStep } from "./guide/CareersStep";
import { CombinationsStep } from "./guide/CombinationsStep";
import { InterestStep } from "./guide/InterestStep";
import { PlanStep } from "./guide/PlanStep";
import { ResultsStep } from "./guide/ResultsStep";
import { secondary, type Guide, type GuidePatch } from "./guide/shared";

const KEYS = ["interests", "results", "careers", "combinations", "plan"] as const;
type Key = (typeof KEYS)[number];

export function Grade10SelectionGuide() {
  const user = useAuthStore((state) => state.user), client = useQueryClient(), [params, setParams] = useSearchParams();
  const grade = Number(user?.grade?.match(/\d+/)?.[0]), key = ["grade10-guide", user?.id];
  const [start, setStart] = useState<Key | null>(null), [about, setAbout] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  useEffect(() => { if (!notice) return; const hide = setTimeout(() => setNotice(""), 2500); return () => clearTimeout(hide); }, [notice]);
  const guide = useQuery({ queryKey: key, queryFn: () => api.get<Guide>("/career/guide").then((r) => r.data), enabled: grade === 9, staleTime: 300000 });
  const store = useMutation({
    mutationFn: (patch: GuidePatch) => api.put<Guide>("/career/guide", patch).then((r) => r.data),
    onMutate: () => { setError(""); setNotice(""); },
    onSuccess: (data) => { client.setQueryData(key, data); setNotice("Saved"); },
    onError: (e) => setError(apiErrorMessage(e, "That was not saved. Check your connection and try again.")),
  });
  const report = useMutation({
    mutationFn: () => api.get<Blob>("/career/decision-brief.pdf", { responseType: "blob" }).then((r) => r.data),
    onMutate: () => setError(""),
    onSuccess: (blob) => { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "grade-10-selection-report.pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); },
    onError: () => setError("The report could not be prepared. Please try again."),
  });
  if (grade !== 9) return <EmptyState title="This guide is for Grade 9 learners choosing senior school subjects." />;
  if (guide.isPending) return <div aria-busy="true" aria-label="Loading your guide" className="space-y-5"><div className="h-9 w-72 animate-pulse rounded bg-slate-200" /><div className="h-14 animate-pulse rounded-xl bg-slate-100" /><div className="h-96 animate-pulse rounded-xl bg-slate-100" /></div>;
  if (guide.isError || !guide.data) return <div className="space-y-4"><EmptyState title="Your guide could not be loaded." /><button type="button" className={secondary} onClick={() => void guide.refetch()}>Try again</button></div>;
  const data = guide.data, saved = data.saved, i = data.interests;
  const steps: { key: Key; name: string; state: string; done: boolean }[] = [
    { key: "interests", name: "Interests", state: i.complete ? "Done" : i.answered ? `${i.answered} of ${i.total}` : "10 minutes", done: i.complete },
    { key: "results", name: "Results", state: data.results.length ? `${data.results.length} entered` : "Not added", done: data.results.length > 0 },
    { key: "careers", name: "Careers", state: saved.careers.length ? `${saved.careers.length} chosen` : "None chosen", done: saved.careers.length > 0 },
    { key: "combinations", name: "Combinations", state: saved.shortlist.length ? `${saved.shortlist.length} shortlisted` : "None yet", done: saved.shortlist.length > 0 },
    { key: "plan", name: "Plan", state: saved.schools.length ? `${saved.schools.length} of 8 schools` : "Not started", done: saved.schools.length === 8 },
  ];
  // Chosen once when the guide opens, so finishing a step never moves the learner away from its result.
  const opening = start ?? steps.find((s) => !s.done)?.key ?? "combinations";
  if (!start) setStart(opening);
  const asked = params.get("step") as Key, active = KEYS.includes(asked) ? asked : opening;
  const go = (step: Key) => { setError(""); setNotice(""); setParams({ step }); window.scrollTo({ top: 0 }); };
  const props = { guide: data, saving: store.isPending, next: () => go(KEYS[Math.min(KEYS.indexOf(active) + 1, KEYS.length - 1)]), save: (patch: GuidePatch, then?: () => void) => store.mutate(patch, { onSuccess: () => then?.() }) };
  return (
    <div className="mx-auto max-w-6xl space-y-4 md:space-y-6 md:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-2 md:flex-nowrap md:items-end md:gap-4">
        <div className="contents md:block"><h1 className="min-w-0 flex-1 !text-lg leading-6 font-semibold tracking-tight text-[#101820] md:!text-3xl">Grade 10 selection guide</h1><p className={`order-last basis-full text-sm md:mt-1.5 text-slate-600 md:block ${active === "interests" ? "" : "hidden"}`}>Find the senior school subjects that fit you, then plan your schools. <button type="button" onClick={() => setAbout(true)} className="hidden font-semibold md:inline text-[#4f6b00] underline underline-offset-2">How this works</button></p></div>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" className={`${secondary} !px-3 md:!hidden`} aria-label="How this works" onClick={() => setAbout(true)}><CircleHelp className="h-5 w-5" aria-hidden="true" /></button>
          <button type="button" className={`${secondary} !px-3 md:!px-4`} aria-label={report.isPending ? "Preparing the report" : "Download report"} disabled={report.isPending} onClick={() => report.mutate()}><Download className={`h-5 w-5 md:h-4 md:w-4 ${report.isPending ? "animate-pulse" : ""}`} aria-hidden="true" /><span className="hidden md:inline">{report.isPending ? "Preparing" : "Download report"}</span></button>
        </div>
      </header>
      <nav aria-label="Guide steps" className="sticky top-[61px] z-20 -mx-4 md:top-0 md:-mx-6 md:px-6 flex items-center justify-between gap-2 border-y border-slate-200 bg-white px-4 py-1.5 lg:static lg:!mx-0 lg:block lg:rounded-xl lg:border lg:p-0">
        {steps.filter((s) => s.key === active).map((s) => <p key={s.key} aria-hidden="true" className="min-w-0 lg:hidden"><span className="block text-sm font-semibold text-[#101820]">{s.name}</span><span className="block truncate text-sm text-slate-500">{s.state}</span></p>)}
        <ol className="flex shrink-0 lg:grid lg:grid-cols-5 lg:overflow-hidden lg:rounded-xl">
          {steps.map((s, n) => {
            const on = s.key === active;
            return (
              <li key={s.key} className="relative lg:border-r lg:border-slate-200 lg:last:border-0">{n ? <span aria-hidden="true" className={`absolute right-1/2 top-1/2 h-0.5 w-full -translate-y-1/2 lg:hidden ${steps[n - 1].done ? "bg-[#b5e61d]" : "bg-slate-200"}`} /> : null}
                <button type="button" aria-current={on ? "step" : undefined} aria-label={`${s.name}, ${s.state}`} onClick={() => go(s.key)} className={`relative z-[1] grid h-11 w-10 place-items-center text-left transition lg:flex lg:h-full lg:w-full lg:items-center lg:gap-3 lg:border-b-2 lg:px-3 lg:py-3 lg:px-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4f6b00] ${on ? "lg:border-[#4f6b00] lg:bg-[#f8fbef]" : "lg:border-transparent lg:hover:bg-slate-50"}`}>
                  <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${on ? "ring-2 ring-[#101820] ring-offset-2 lg:ring-0 lg:ring-offset-0" : ""} ${s.done ? "bg-[#b5e61d] text-[#101820]" : on ? "bg-[#101820] text-white" : "bg-slate-100 text-slate-600"}`}>{s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : n + 1}</span>
                  <span className="hidden min-w-0 lg:block"><span className="block text-sm font-semibold text-[#101820]">{s.name}</span><span className="block truncate text-xs text-slate-500">{s.state}</span></span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</p> : null}
      <p role="status" className={notice ? "pointer-events-none fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#101820] px-4 py-2.5 text-sm font-semibold text-white shadow-lg md:bottom-8" : "sr-only"}>{notice ? <Check className="h-4 w-4 text-[#b5e61d]" strokeWidth={3} aria-hidden="true" /> : null}{notice}</p>
      {active === "interests" ? <InterestStep {...props} /> : active === "results" ? <ResultsStep {...props} refresh={() => guide.refetch()} /> : active === "careers" ? <CareersStep {...props} /> : active === "combinations" ? <CombinationsStep {...props} /> : <PlanStep {...props} onDownload={() => report.mutate()} downloading={report.isPending} />}
      <AboutGuide open={about} onClose={() => setAbout(false)} />
    </div>
  );
}
