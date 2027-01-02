import { forwardRef, type ReactNode, type SVGProps } from "react";
import { RADIUS, dots } from "./braille";
import { PAGE, type Diagram, type Part, type XY } from "./diagrams";
import { POINT_SIZE, labelRect, labelText, leadLine, shapesOf, type Design } from "./rules";

const line = (s: XY[], close = false) => `M${s.map((p) => p.map((n) => n.toFixed(2)).join(" ")).join("L")}${close ? "Z" : ""}`;
const PRINT = ["#e9c46a", "#c98b5b", "#9aa5b1", "#6b7c8f", "#8ab17d", "#f4a261", "#7fb7d6", "#d98cb3"];

/** The textures as swell paper needs them: pure black raised marks on white. */
export function Textures({ id }: { id: string }) {
  const tile = (name: string, w: number, h: number, body: ReactNode, turn = 0) => (
    <pattern id={`${id}-${name}`} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={turn ? `rotate(${turn})` : undefined}>{body}</pattern>
  );
  return (
    <defs>
      {tile("solid", 4, 4, <rect width="4" height="4" fill="#111" />)}
      {tile("big-dots", 7, 7, <circle cx="3.5" cy="3.5" r="1.7" fill="#111" />)}
      {tile("small-dots", 3, 3, <circle cx="1.5" cy="1.5" r="0.6" fill="#111" />)}
      {tile("slanted-lines", 4.5, 4.5, <rect width="1.3" height="4.5" fill="#111" />, 45)}
      {tile("waves", 9, 5.5, <path d="M0 3Q2.25 0 4.5 3T9 3" fill="none" stroke="#111" strokeWidth="1.2" />)}
    </defs>
  );
}

export function Braille({ text, x, y }: { text: string; x: number; y: number }) {
  return <g>{dots(text).map((d, i) => <circle key={i} cx={x + d.x} cy={y + d.y} r={RADIUS} fill="#111" />)}</g>;
}

const DASH: Record<string, string | undefined> = { dashed: "8 4", dotted: "0.1 3.6" };
/** One part as it will be raised, or as flat print colour while nobody has chosen a texture for it. */
export function PartShape({ id, part, design, tint }: { id: string; part: Part; design: Design; tint: number }) {
  const c = design.parts[part.id], shapes = shapesOf(part, design.scale), raised = !!c.style;
  if (part.kind === "area") return (
    <>{shapes.map((s, i) => (
      <path key={i} d={line(s, true)} fill={!raised ? PRINT[tint % PRINT.length] : c.style === "smooth" ? "#fff" : `url(#${id}-${c.style!.replace(" ", "-")})`}
        stroke={raised ? "#111" : "none"} strokeWidth={raised ? 1.2 : 0} />
    ))}</>
  );
  if (part.kind === "line") return (
    <>{shapes.map((s, i) => (
      <g key={i} fill="none" strokeLinejoin="round" strokeLinecap={c.style === "dotted" ? "round" : "butt"}>
        {raised && design.gap >= 3 && <path d={line(s)} stroke="#fff" strokeWidth={8} />}
        <path d={line(s)} stroke={raised ? "#111" : PRINT[(tint + 3) % PRINT.length]} strokeWidth={!raised ? 1 : c.style === "thin" ? 0.9 : 2.2} strokeDasharray={raised ? DASH[c.style!] : undefined} />
      </g>
    ))}</>
  );
  return <>{shapes.map(([[x, y]], i) => <Symbol key={i} x={x} y={y} shape={c.style} tint={raised ? "#111" : PRINT[(tint + 4) % PRINT.length]} />)}</>;
}
function Symbol({ x, y, shape, tint }: { x: number; y: number; shape?: string; tint: string }) {
  const r = POINT_SIZE / 2;
  if (shape === "square") return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill={tint} />;
  if (shape === "triangle") return <path d={`M${x} ${y - r}L${x + r} ${y + r}H${x - r}Z`} fill={tint} />;
  return <circle cx={x} cy={y} r={r} fill={tint} />;
}

interface Props extends SVGProps<SVGSVGElement> {
  id: string; diagram: Diagram; design: Design; words?: boolean; picked?: string | null; children?: ReactNode; mirror?: boolean;
  partProps?: (p: Part) => SVGProps<SVGGElement>; labelProps?: (p: Part) => SVGProps<SVGGElement>;
}
/** The page at true size: one unit is one millimetre. */
export const Drawing = forwardRef<SVGSVGElement, Props>(function Drawing({ id, diagram, design, words, picked, children, mirror, partProps, labelProps, ...svg }, ref) {
  const kept = diagram.parts.filter((p) => design.parts[p.id].keep), order = { area: 0, line: 1, point: 2 } as const;
  const sorted = [...kept].sort((a, b) => order[a.kind] - order[b.kind]), cut = 16;
  return (
    <svg ref={ref} viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} {...svg}>
      <Textures id={id} />
      <rect width={PAGE.w} height={PAGE.h} fill="#fff" />
      <g transform={mirror ? `translate(${PAGE.w} 0) scale(-1 1)` : undefined}>
        {sorted.map((p) => (
          <g key={p.id} {...partProps?.(p)}>
            <PartShape id={id} part={p} design={design} tint={diagram.parts.indexOf(p)} />
          </g>
        ))}
        {design.gap > 0 && diagram.touching.map(([a]) => {
          const part = diagram.parts.find((p) => p.id === a)!, [, , br, bl] = shapesOf(part, design.scale)[0];
          return design.parts[a].keep && <path key={a} d={line([[bl[0] - 1, bl[1]], [br[0] + 1, br[1]]])} stroke="#fff" strokeWidth={design.gap} pointerEvents="none" />;
        })}
        {kept.filter((p) => p.label).map((p) => {
          const c = design.parts[p.id], r = labelRect(p, c), lead = c.lead && leadLine(p, c, design.scale);
          return (
            <g key={p.id} {...labelProps?.(p)}>
              {lead && <path d={line([lead.from, lead.to])} stroke="#111" strokeWidth={0.6} />}
              <rect x={r.x - 3} y={r.y - 3} width={r.w + 6} height={r.h + 6} rx={1.5} fill={picked === p.id ? "#f0f9d8" : "#fff"} stroke={picked === p.id ? "#5f7d00" : "none"} strokeWidth={0.8} />
              <Braille text={labelText(p, c)} x={c.x} y={c.y} />
              {words && <text x={r.x} y={r.y + r.h + 7.5} fontSize={5.4} fill="#476000" fontFamily="inherit" fontWeight={600} stroke="#fff" strokeWidth={1.6} paintOrder="stroke">{labelText(p, c)}</text>}
            </g>
          );
        })}
        {design.corner && <path d={`M${PAGE.w - cut} 0L${PAGE.w} ${cut}V0Z`} fill="#94a3b8" stroke="#475569" strokeWidth={0.6} strokeDasharray="2 1.4" />}
      </g>
      {children}
    </svg>
  );
});
