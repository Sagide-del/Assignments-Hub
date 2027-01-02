import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Check, Hand, RotateCcw } from "lucide-react";
import { brailleSize } from "./braille";
import { Braille, Drawing } from "./Drawing";
import { PAGE, type Diagram, type XY } from "./diagrams";
import { labelRect, labelText, touches, type Design } from "./rules";
import { button, clock, primary, useStopwatch } from "../trainee/use-own-documents";

/** About the width of two fingertips. */
const TIP = 11;
/** Explore the finished design through a fingertip-sized window, and find each part without seeing the whole. */
export function TouchTest({ diagram, design, onDone }: { diagram: Diagram; design: Design; onDone: (text: string) => void }) {
  const targets = useMemo(() => diagram.parts.filter((p) => p.need && p.label && design.parts[p.id].keep), [diagram, design]);
  const [at, setAt] = useState<XY>([PAGE.w / 2, PAGE.h / 2]), [step, setStep] = useState(0), [wrong, setWrong] = useState(0), [say, setSay] = useState(""), [end, setEnd] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null), watch = useStopwatch();
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== "mouse" && e.type === "pointermove" && !e.buttons) return;
    const b = svg.current!.getBoundingClientRect(), lift = e.pointerType === "touch" ? 60 : 0;
    if (!watch.running && end === null) watch.start();
    setAt([Math.min(PAGE.w, Math.max(0, ((e.clientX - b.left) / b.width) * PAGE.w)), Math.min(PAGE.h, Math.max(0, ((e.clientY - lift - b.top) / b.height) * PAGE.h))]);
  };
  const nudge = (x: number, y: number) => { if (!watch.running && end === null) watch.start(); setAt(([a, b]) => [Math.min(PAGE.w, Math.max(0, a + x)), Math.min(PAGE.h, Math.max(0, b + y))]); };
  const target = targets[step];
  const claim = () => {
    const r = labelRect(target, design.parts[target.id]), onLabel = at[0] > r.x - 4 && at[0] < r.x + r.w + 4 && at[1] > r.y - 4 && at[1] < r.y + r.h + 4;
    if (!onLabel && !touches(target, design.scale, at, 6)) { setWrong(wrong + 1); return setSay("Not there. Keep your finger moving slowly and follow the edges."); }
    if (step + 1 < targets.length) { setStep(step + 1); return setSay(`Yes, that is the ${target.name}.`); }
    watch.pause(); setEnd(watch.seconds); setSay("");
    onDone(`Found all ${targets.length} parts by touch window in ${clock(watch.seconds)}, with ${wrong} wrong ${wrong === 1 ? "try" : "tries"}.`);
  };
  const again = () => { setStep(0); setWrong(0); setSay(""); setEnd(null); watch.reset(); };
  return (
    <section aria-label="Touch test" className="overflow-hidden rounded-2xl border bg-[#101820] text-white">
      <div className="flex items-center justify-between gap-3 p-4">
        {end === null ? (
          <div className="flex min-w-0 items-center gap-4">
            <p className="text-sm text-slate-300">Find the<span className="block text-xl font-semibold text-white">{target?.name}</span></p>
            {target && <svg viewBox={`-3 -3 ${brailleSize(labelText(target, design.parts[target.id])).w + 6} 11`} className="h-9 min-w-0 max-w-[32vw] shrink rounded bg-white" aria-label="Its braille label"><Braille text={labelText(target, design.parts[target.id])} x={0} y={0} /></svg>}
          </div>
        ) : <p className="text-lg font-semibold">All {targets.length} parts found in {clock(end)}, with {wrong} wrong {wrong === 1 ? "try" : "tries"}</p>}
        <p className="text-sm tabular-nums text-slate-300" role="timer">{clock(end ?? watch.seconds)}</p>
      </div>
      <Drawing ref={svg} id="touch" diagram={diagram} design={design} className="block w-full touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-[#B5E61D]" tabIndex={0} role="application"
        aria-label="Move the fingertip with the pointer or the arrow keys" onPointerMove={move} onPointerDown={move}
        onKeyDown={(e) => { const k = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (k) { e.preventDefault(); nudge(k[0], k[1]); } }}>
        {end === null && (
          <>
            <defs><mask id="tip"><rect width={PAGE.w} height={PAGE.h} fill="#fff" /><circle cx={at[0]} cy={at[1]} r={TIP} fill="#000" /></mask></defs>
            <rect width={PAGE.w} height={PAGE.h} fill="#1c2a38" mask="url(#tip)" />
            <circle cx={at[0]} cy={at[1]} r={TIP} fill="none" stroke="#B5E61D" strokeWidth={1.2} />
          </>
        )}
      </Drawing>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p role="status" className="min-w-0 flex-1 text-sm text-slate-200">{say || (end === null ? "You can only see what two fingertips would feel. Move around, then press the button when you are on it." : "If a part was hard to find, change its texture or its label and try again.")}</p>
        {end === null ? <button className={`${primary} !bg-[#B5E61D] !text-[#101820]`} onClick={claim}><Hand size={17} className="mr-2" />This is it</button>
          : <button className={`${button} text-[#101820]`} onClick={again}><RotateCcw size={16} className="mr-2" />Try again</button>}
      </div>
      <ol className="flex gap-1.5 px-4 pb-4" aria-label="Parts found">{targets.map((t, i) => <li key={t.id} className={`grid h-7 flex-1 place-items-center rounded ${i < step || end !== null ? "bg-[#B5E61D] text-[#101820]" : "bg-white/15"}`}>{(i < step || end !== null) && <Check size={15} aria-label={`${t.name} found`} />}</li>)}</ol>
    </section>
  );
}
