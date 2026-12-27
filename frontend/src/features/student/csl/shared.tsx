import type { CslLog, CslProjectStatus } from "../../../api/csl-logbook.api";

export const panel = "rounded-xl border border-slate-200 bg-white";
export const dark = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#101820] px-4 text-sm font-semibold text-white hover:bg-[#26333f] disabled:opacity-50";
export const outline = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#101820] hover:bg-slate-50 disabled:opacity-50";
export const field = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal text-[#101820] placeholder:text-slate-500 disabled:bg-slate-50 disabled:text-slate-700";

export const hoursText = (n: number) => new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 }).format(n);
export const dayText = (iso: string) => new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const LOG_STATUS: Record<CslLog["review_status"], { label: string; text: string; dot: string }> = {
  PENDING: { label: "Waiting for teacher", text: "text-amber-900", dot: "bg-amber-500" },
  APPROVED: { label: "Approved", text: "text-emerald-800", dot: "bg-emerald-600" },
  REJECTED: { label: "Sent back", text: "text-red-800", dot: "bg-red-600" },
};
export const PROJECT_STATUS: Record<CslProjectStatus, string> = {
  PLANNING: "Writing the plan",
  PLAN_SENT: "Plan with your teacher",
  ACTIVE: "Plan approved, doing the work",
  REPORT_SENT: "Report with your teacher",
  COMPLETE: "Finished",
};

export function Dot({ className }: { className: string }) {
  return <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${className}`} />;
}
export function Bar({ value }: { value: number }) {
  return <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-[#8ea60d]" style={{ width: `${Math.min(100, value)}%` }} /></span>;
}
export function Competencies({ log }: { log: CslLog }) {
  if (!log.competency_tags.length) return null;
  return <p className="text-sm text-slate-700"><b className="font-semibold">Competencies suggested by AI:</b> {log.competency_tags.join(", ")}</p>;
}
