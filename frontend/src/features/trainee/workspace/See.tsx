import { useLayoutEffect, useRef, useState } from "react";
import type { OpenTopic, Spot } from "../../../api/trainee-topic.api";

/** Places on the classroom plan, which is 720 by 470. */
const PLACE: Record<Spot, [number, number]> = { BOARD: [300, 30], TEACHER: [420, 92], LEARNER: [212, 196], NEIGHBOUR: [300, 196], DESK: [548, 110], WINDOW: [694, 236], DOOR: [40, 420], MATERIALS: [600, 404], FLOOR: [256, 392] };
const desk = (x: number, y: number, fill = "#fff") => <g key={`${x}-${y}`}><rect x={x} y={y} width="72" height="34" rx="4" fill={fill} stroke="#A9B5C0" strokeWidth="1.5" /><circle cx={x + 36} cy={y + 50} r="12" fill={fill} stroke="#A9B5C0" strokeWidth="1.5" /></g>;
/** One classroom drawn from above. Each topic says what happens at which place. */
export function Scene({ scene, colour, tint }: { scene: OpenTopic["scene"]; colour: string; tint: string }) {
  const [at, setAt] = useState(0), now = scene.spots[at], places = new Set(scene.spots.map((s) => s.at));
  return (
    <section aria-label="In the classroom" className="overflow-hidden rounded-lg border bg-white">
      <div className="p-5 sm:px-6"><h2 className="text-lg font-semibold">In the classroom</h2><p className="mt-1 text-sm leading-6 text-slate-600">{scene.caption}</p></div>
      <div className="grid border-t lg:grid-cols-[1.5fr_1fr]">
        <div className="bg-[#EEF2F5] p-2 sm:p-4"><svg viewBox="0 0 720 470" className="w-full" role="group" aria-label="Plan of a classroom, seen from above">
          <rect x="14" y="14" width="692" height="442" fill="#fff" /><path d="M14 14h692v442H92M14 372V14" fill="none" stroke="#101820" strokeWidth="7" strokeLinejoin="round" /><path d="M14 372a78 78 0 0 1 78 84" fill="none" stroke="#A9B5C0" strokeWidth="1.5" strokeDasharray="5 5" /><path d="M14 456 92 456" stroke="#A9B5C0" strokeWidth="5" />
          <rect x="200" y="20" width="200" height="14" rx="2" fill="#2F4A3F" />{[150, 268].map((y) => <rect key={y} x="700" y={y} width="12" height="86" fill="#BFE0F2" stroke="#101820" strokeWidth="1.5" />)}
          <rect x="500" y="84" width="96" height="46" rx="4" fill="#F4ECDD" stroke="#A9B5C0" strokeWidth="1.5" /><rect x="520" y="380" width="160" height="50" rx="4" fill="#F4ECDD" stroke="#A9B5C0" strokeWidth="1.5" />{[534, 566, 626, 654].map((x, i) => <rect key={x} x={x} y={i % 2 ? 392 : 396} width="18" height={i % 2 ? 24 : 16} rx="2" fill="#D9C9A6" />)}
          {[0, 1].flatMap((row) => [0, 1, 2].flatMap((pair) => [0, 1].map((side) => { const x = 130 + pair * 190 + side * 88, y = 178 + row * 104, who = row || pair ? "" : side ? "NEIGHBOUR" : "LEARNER"; return desk(x + (side ? 0 : 10), y, who && places.has(who as Spot) ? tint : "#fff"); })))}
          <circle cx="420" cy="92" r="17" fill={places.has("TEACHER") ? tint : "#fff"} stroke="#A9B5C0" strokeWidth="1.5" />
          {scene.spots.map((s, i) => { const [x, y] = PLACE[s.at], on = i === at; return <g key={s.at} role="button" tabIndex={0} aria-pressed={on} aria-label={`${i + 1}. ${s.action}`} className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-[#101820]" onClick={() => setAt(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAt(i); } }}><circle cx={x} cy={y} r="34" fill="transparent" /><circle cx={x} cy={y} r={on ? 27 : 23} fill={on ? colour : "#fff"} stroke={colour} strokeWidth="3.5" /><text x={x} y={y + 9} textAnchor="middle" fontSize="25" fontWeight="700" fill={on ? "#fff" : colour}>{i + 1}</text></g>; })}
        </svg></div>
        <div className="flex flex-col p-5 sm:p-6 lg:border-l" aria-live="polite"><p className="text-sm font-semibold" style={{ color: colour }}>{at + 1} of {scene.spots.length}</p><p className="mt-2 text-lg font-medium leading-7">{now.action}</p><p className="mt-3 text-[15px] leading-7 text-slate-700"><b className="font-semibold text-slate-900">Why it works. </b>{now.why}</p>
          <div className="mt-auto flex gap-2 pt-5"><button className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-40" disabled={!at} onClick={() => setAt(at - 1)}>Previous</button><button className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-40" disabled={at === scene.spots.length - 1} onClick={() => setAt(at + 1)}>Next</button></div></div>
      </div>
    </section>
  );
}

/** From what a teacher sees, through the barrier, to what a teacher can do. Shared items appear once, with a line to each barrier. */
export function BarrierMap({ map, colour, tint }: { map: OpenTopic["map"]; colour: string; tint: string }) {
  const [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), [lines, setLines] = useState<{ d: string; row: number }[]>([]), signs = [...new Set(map.flatMap((m) => m.signs))], approaches = [...new Set(map.flatMap((m) => m.approaches))];
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const draw = () => {
      const base = el.getBoundingClientRect(), side = (key: string) => { const r = el.querySelector(`[data-node="${CSS.escape(key)}"]`)?.getBoundingClientRect(); return r && { l: r.left - base.left, r: r.right - base.left, y: r.top - base.top + r.height / 2 }; };
      const curve = (a: ReturnType<typeof side>, b: ReturnType<typeof side>, row: number) => (a && b ? [{ row, d: `M${a.r} ${a.y}C${(a.r + b.l) / 2} ${a.y} ${(a.r + b.l) / 2} ${b.y} ${b.l} ${b.y}` }] : []);
      setLines(map.flatMap((m, row) => [...m.signs.flatMap((s) => curve(side(`s${s}`), side(`b${row}`), row)), ...m.approaches.flatMap((a) => curve(side(`b${row}`), side(`a${a}`), row))]));
    };
    draw(); const watch = new ResizeObserver(draw); watch.observe(el); return () => watch.disconnect();
  }, [map]);
  const node = (key: string, text: string, rows: number[]) => <button key={key} data-node={key} onClick={() => setAt(rows.includes(at) ? at : rows[0])} className="w-full rounded-md border bg-white px-3 py-2.5 text-left text-sm leading-5 transition-colors" style={rows.includes(at) ? { borderColor: colour, background: tint } : undefined}>{text}</button>;
  const rowsOf = (text: string, key: "signs" | "approaches") => map.flatMap((m, i) => (m[key].includes(text) ? [i] : [])), m = map[at];
  return (
    <section id="map" aria-label="Revision map" className="rounded-lg border bg-white">
      <div className="border-b p-5 sm:px-6"><h2 className="text-lg font-semibold">Revision map</h2><p className="mt-1 text-sm text-slate-600">Choose a barrier and follow its lines. Cover one side and say the other from memory.</p></div>
      <div ref={box} className="relative hidden grid-cols-[1fr_1fr_1fr] gap-x-16 p-6 md:grid">
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">{[...lines].sort((a, b) => Number(a.row === at) - Number(b.row === at)).map((l, i) => <path key={i} d={l.d} fill="none" stroke={l.row === at ? colour : "#DCE2E8"} strokeWidth={l.row === at ? 2.5 : 1.5} />)}</svg>
        <div className="relative flex flex-col justify-center gap-3"><h3 className="text-sm font-semibold">What you may see</h3>{signs.map((s) => node(`s${s}`, s, rowsOf(s, "signs")))}</div>
        <div className="relative flex flex-col justify-center gap-5"><h3 className="text-sm font-semibold">The barrier</h3>{map.map((x, i) => <button key={x.barrier} data-node={`b${i}`} aria-pressed={i === at} onClick={() => setAt(i)} className="w-full rounded-md border-2 px-3 py-4 text-left text-[15px] font-semibold leading-5" style={i === at ? { background: colour, borderColor: colour, color: "#fff" } : { borderColor: "#CBD5E1", background: "#fff" }}>{x.barrier}</button>)}</div>
        <div className="relative flex flex-col justify-center gap-3"><h3 className="text-sm font-semibold">What you can do</h3>{approaches.map((a) => node(`a${a}`, a, rowsOf(a, "approaches")))}</div>
      </div>
      <div className="p-4 md:hidden"><div className="space-y-2">{map.map((x, i) => <div key={x.barrier}><button aria-expanded={i === at} onClick={() => setAt(i)} className="min-h-12 w-full rounded-md border-2 px-3 py-2 text-left text-[15px] font-semibold" style={i === at ? { background: colour, borderColor: colour, color: "#fff" } : { borderColor: "#CBD5E1" }}>{x.barrier}</button>{i === at && <div className="ml-4 space-y-3 border-l-2 py-3 pl-4 text-[15px] leading-6" style={{ borderColor: colour }}><div><h3 className="text-sm font-semibold">What you may see</h3><ul>{m.signs.map((s) => <li key={s}>{s}</li>)}</ul></div><div><h3 className="text-sm font-semibold">What you can do</h3><ul>{m.approaches.map((s) => <li key={s}>{s}</li>)}</ul></div></div>}</div>)}</div></div>
    </section>
  );
}
