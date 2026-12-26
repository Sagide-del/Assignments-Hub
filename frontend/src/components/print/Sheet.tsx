import type { ReactNode } from "react";
import { INK, LIME, tint } from "./sheet-theme";

/** The parts every printed worksheet shares: logo, coloured title, numbers and footer. */
export const Rule = ({ width }: { width: number | string }) => <span className="inline-block border-b border-slate-500" style={{ width }}>&nbsp;</span>;
export const Num = ({ n, accent }: { n: number | string; accent: string }) => <span className="mr-2 inline-grid shrink-0 place-items-center rounded-full font-bold text-white" style={{ background: accent, width: 24, height: 24, fontSize: 12 }}>{n}</span>;
export const Box = ({ accent, letter }: { accent: string; letter?: string }) => <span className="mr-2 inline-grid shrink-0 place-items-center rounded font-bold" style={{ border: `1.5px solid ${accent}`, color: accent, width: 18, height: 18, fontSize: 10 }}>{letter}</span>;

export function SheetHeader({ accent, kicker, title, instructions, answers, heading: H = "h2" }: { accent: string; kicker: string; title: string; instructions: string; answers?: boolean; heading?: "h1" | "h2" }) {
  return (
    <>
      <div className="flex items-center justify-between gap-5">
        <svg viewBox="64 376 1336 332" width="164" height="41" role="img" aria-label="Assignment Hub" className="shrink-0"><image href="/logo.webp" width="1448" height="1086" /></svg>
        {answers ? <b className="rounded-full px-4 py-1 text-xs" style={{ background: LIME, color: INK }}>Answers</b> : <span className="whitespace-nowrap text-xs">Name <Rule width={165} /> &nbsp;Class <Rule width={55} /> &nbsp;Date <Rule width={70} /></span>}
      </div>
      <div className="relative mt-2.5 overflow-hidden rounded-2xl py-3.5 pl-5 text-white" style={{ background: accent, paddingRight: 130 }}>
        <svg viewBox="0 0 130 120" className="absolute right-0 top-0 h-full" width="130" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
          <path d="M70 6l34 20v40L70 86 36 66V26z" fill="#fff" fillOpacity=".14" /><path d="M112 58l26 15v31l-26 15-26-15V73z" fill={LIME} /><path d="M118-16l22 13v26l-22 13-22-13V-3z" fill="#fff" fillOpacity=".22" /><circle cx="70" cy="46" r="9" fill={LIME} />
        </svg>
        <p className="text-xs font-bold">{kicker}</p>
        <H className="mt-0.5 break-words text-2xl font-bold leading-tight"><bdi>{title}</bdi></H>
        <p className="mt-1 text-sm">{instructions}</p>
      </div>
    </>
  );
}
export const SheetFooter = ({ children }: { children?: ReactNode }) => (
  <div data-keep className="mt-3 pt-2 text-[10px] leading-4" style={{ borderTop: `4px solid ${LIME}`, breakInside: "avoid", breakBefore: "avoid" }}>
    <div className="flex justify-between gap-4 text-xs font-bold" style={{ color: INK }}><span>assignmenthub.co.ke</span><span>Learn with understanding.</span></div>
    {children ? <p className="mt-1 text-slate-700">{children}</p> : null}
  </div>
);
export const panel = (accent: string) => ({ border: `1.5px solid ${tint(accent, 0.35)}` });
export const washed = (accent: string) => ({ background: tint(accent, 0.09) });
