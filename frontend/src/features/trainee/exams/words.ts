import type { Level, State, Sure, Verdict } from "../../../api/trainee-exam.api";

export const LEVEL: Record<Level, string> = { REMEMBER: "Remember", UNDERSTAND: "Understand", APPLY: "Apply", ANALYZE: "Analyse", EVALUATE: "Judge", CREATE: "Create" };
export const SURE: [Sure, string][] = [["GUESS", "Guessing"], ["FAIRLY", "Fairly sure"], ["CERTAIN", "Certain"]];
export const STATE: Record<State, { label: string; tone: string; bar: string }> = {
  SECURE: { label: "Secure", tone: "bg-[#eef7d3] text-[#3d5200]", bar: "bg-[#5f7d00]" },
  GROWING: { label: "Growing", tone: "bg-sky-50 text-sky-900", bar: "bg-sky-600" },
  WEAK: { label: "Needs work", tone: "bg-amber-50 text-amber-900", bar: "bg-amber-500" },
  UNKNOWN: { label: "Too few answers", tone: "bg-slate-50 text-slate-500", bar: "bg-slate-300" },
};
export const VERDICT: Record<Verdict, { label: string; tone: string }> = {
  KNOWN: { label: "Right", tone: "bg-[#eef7d3] text-[#3d5200]" },
  LUCKY: { label: "Right, but guessed", tone: "bg-sky-50 text-sky-900" },
  MISTAKEN: { label: "Certain, but wrong", tone: "bg-red-50 text-red-800" },
  PART: { label: "Partly right", tone: "bg-amber-50 text-amber-900" },
  GAP: { label: "Not yet", tone: "bg-amber-50 text-amber-900" },
  BLANK: { label: "No answer", tone: "bg-slate-100 text-slate-600" },
};
