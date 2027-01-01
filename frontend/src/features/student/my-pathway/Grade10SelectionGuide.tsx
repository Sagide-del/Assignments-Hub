import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Check, Download } from "lucide-react";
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
  const nav = useRef<HTMLElement>(null), shownStep = params.get("step");
  // On a phone the steps scroll sideways; keep the current one in view.
  useEffect(() => { const bar = nav.current, on = bar?.querySelector<HTMLElement>("[aria-current]"); if (bar && on) bar.scrollLeft = on.offsetLeft - 16; }, [shownStep]);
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
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-semibold tracking-tight text-[#101820] sm:text-3xl">Grade 10 selection guide</h1><p className="mt-1.5 text-sm text-slate-600">Find the senior school subjects that fit you, then plan your schools. <button type="button" onClick={() => setAbout(true)} className="font-semibold text-[#4f6b00] underline underline-offset-2">How this works</button></p></div>
        <button type="button" className={secondary} disabled={report.isPending} onClick={() => report.mutate()}><Download className="h-4 w-4" aria-hidden="true" />{report.isPending ? "Preparing" : "Download report"}</button>
      </header>
      <nav ref={nav} aria-label="Guide steps" className="relative overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <ol className="flex min-w-max lg:grid lg:min-w-0 lg:grid-cols-5">
          {steps.map((s, n) => {
            const on = s.key === active;
            return (
              <li key={s.key} className="border-r border-slate-200 last:border-0">
                <button type="button" aria-current={on ? "step" : undefined} onClick={() => go(s.key)} className={`flex h-full w-full items-center gap-3 border-b-2 px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4f6b00] ${on ? "border-[#4f6b00] bg-[#f8fbef]" : "border-transparent hover:bg-slate-50"}`}>
                  <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${s.done ? "bg-[#b5e61d] text-[#101820]" : on ? "bg-[#101820] text-white" : "bg-slate-100 text-slate-600"}`}>{s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : n + 1}</span>
                  <span><span className="block text-sm font-semibold text-[#101820]">{s.name}</span><span className="block whitespace-nowrap text-xs text-slate-500">{s.state}</span></span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</p> : null}
      <p role="status" className="sr-only">{notice}</p>
      {active === "interests" ? <InterestStep {...props} /> : active === "results" ? <ResultsStep {...props} refresh={() => guide.refetch()} /> : active === "careers" ? <CareersStep {...props} /> : active === "combinations" ? <CombinationsStep {...props} /> : <PlanStep {...props} onDownload={() => report.mutate()} downloading={report.isPending} />}
      <AboutGuide open={about} onClose={() => setAbout(false)} />
    </div>
  );
}
