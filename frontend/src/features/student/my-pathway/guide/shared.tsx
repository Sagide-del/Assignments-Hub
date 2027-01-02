import { useSyncExternalStore, type ReactNode } from "react";
import { Check } from "lucide-react";

export type Fit = "BEST" | "GREAT" | "GOOD" | "LOW" | null;
export type TypeKey = "R" | "I" | "A" | "S" | "E" | "C";
export type Result = { subject: string; percentage?: number; performance_level?: string };
export type Career = { id: string; name: string; route: string; subjects: string[]; fit: Fit };
export type Combination = {
  code: string; pathway: string; track: string; subjects: string[]; fit: Fit; opens: string[];
  band: "EXCEEDING" | "MEETING" | "APPROACHING" | "BELOW" | null; built_on: string[]; new_subjects: string[];
};
export type School = { slot: number; name: string; code: string; confirmed: boolean; school_id?: string };
export const FINDER = "https://selection-placement.kemis.go.ke/schools";
export type Guide = {
  items: string[]; types: Record<TypeKey, { name: string; plain: string; meaning: string }>; results: Result[];
  interests: { answered: number; total: number; complete: boolean; clear: boolean; scores: Record<TypeKey, number>; order: TypeKey[] };
  careers: Career[]; combinations: Combination[]; suggested: string[]; pathways: { name: string; combinations: number; tracks: string[]; fit: Fit }[];
  saved: { answers: number[]; careers: string[]; shortlist: string[]; schools: School[]; steps_done: number[]; learner_aspiration: string; family_hopes: string; family_questions: string; review_date: string };
};
export type GuidePatch = Partial<Guide["saved"]>;
export type StepProps = { guide: Guide; save: (patch: GuidePatch, then?: () => void) => void; saving: boolean; next: () => void };

export const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f6b00]";
export const primary = `${button} bg-[#101820] text-white hover:bg-[#24313d]`;
export const secondary = `${button} border border-slate-300 bg-white text-[#101820] hover:border-slate-400 hover:bg-slate-50`;
export const FIT_LABEL = { BEST: "Best fit", GREAT: "Great fit", GOOD: "Some fit", LOW: "Low fit" } as const;
export const BAND_LABEL = { EXCEEDING: "Exceeding expectation", MEETING: "Meeting expectation", APPROACHING: "Approaching expectation", BELOW: "Below expectation" } as const;
const FIT_LEVEL = { BEST: 4, GREAT: 3, GOOD: 2, LOW: 1 } as const;

/** Words carry the meaning; the four small bars only repeat it. */
export function FitMark({ fit }: { fit: Fit }) {
  if (!fit) return <span className="text-sm text-slate-500">Not measured yet</span>;
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-[#101820]">
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((n) => <span key={n} style={{ height: 4 + n * 3 }} className={`w-1 rounded-sm ${n <= FIT_LEVEL[fit] ? "bg-[#4f6b00]" : "bg-slate-200"}`} />)}
      </span>
      {FIT_LABEL[fit]}
    </span>
  );
}
export function StepHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="max-w-2xl"><h2 className="text-lg font-semibold tracking-tight text-[#101820] sm:text-xl">{title}</h2>{children ? <p className="mt-1.5 text-sm leading-6 text-slate-600">{children}</p> : null}</div>;
}
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-slate-200 bg-white ${className}`}>{children}</section>;
}
export function Tick({ on }: { on: boolean }) {
  return <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? "border-[#4f6b00] bg-[#b5e61d] text-[#101820]" : "border-slate-400 bg-white"}`}>{on ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}</span>;
}
/** The step's main buttons. On a phone they stay at the bottom of the screen while the page scrolls. */
export function ActionBar({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0 md:pt-5">
      <p className="text-sm text-slate-600 tabular-nums">{note}</p><div className="flex gap-2 sm:gap-3">{children}</div>
    </div>
  );
}
export function NextBar({ label, onClick, note, disabled }: { label: string; onClick: () => void; note?: string; disabled?: boolean }) {
  return <ActionBar note={note}><button type="button" className={primary} onClick={onClick} disabled={disabled}>{label}</button></ActionBar>;
}
const PHONE = "(max-width: 767px)";
export function usePhone() {
  return useSyncExternalStore((change) => { const m = window.matchMedia(PHONE); m.addEventListener("change", change); return () => m.removeEventListener("change", change); }, () => window.matchMedia(PHONE).matches, () => false);
}
