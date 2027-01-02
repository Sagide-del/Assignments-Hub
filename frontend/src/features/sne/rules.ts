import { brailleSize } from "./braille";
import { PAGE, type Diagram, type Part, type XY } from "./diagrams";

/**
 * Checks for a raised diagram. The measurements are facts taken from "Guidelines and Standards for Tactile Graphics, 2022"
 * (Braille Authority of North America); the section number is given with each one so a trainee can read the source.
 */
export const SOURCE = "Guidelines and Standards for Tactile Graphics, 2022, Braille Authority of North America";
export const AREAS = ["smooth", "solid", "big dots", "small dots", "slanted lines", "waves"] as const;
export const LINES = ["thick", "thin", "dashed", "dotted"] as const;
export const POINTS = ["circle", "triangle", "square"] as const;
export const STYLES = { area: AREAS, line: LINES, point: POINTS } as const;
export const MATERIALS: Record<string, string> = {
  smooth: "Leave the paper bare", solid: "A cut piece of carton", "big dots": "Dry beans or drops of thick glue", "small dots": "Sand or fine sawdust on glue",
  "slanted lines": "Lengths of string, side by side", waves: "Corrugated carton with the top sheet peeled off",
  thick: "Sisal string or rope", thin: "Sewing thread or thin yarn", dashed: "Pieces of matchstick with the heads removed", dotted: "Pin holes pushed through from the back",
  circle: "A bottle top or button", triangle: "A carton triangle", square: "A carton square",
};
export const AGES = [["young", "Grade 2 and below", 3], ["older", "Grade 3 and above", 5]] as const;

export interface Choice { keep: boolean; style?: string; label: "word" | "key"; x: number; y: number; lead: boolean }
export interface Design { age: (typeof AGES)[number][0]; scale: number; gap: number; corner: boolean; note: string; parts: Record<string, Choice> }
export type Level = "fix" | "improve";
export interface Finding { id: string; level: Level; part?: string; title: string; detail: string; section: string }

/** The print picture, before anybody has thought about touch. */
export const printCopy = (d: Diagram): Design => ({
  age: "older", scale: 0.8, gap: 0, corner: false, note: "",
  parts: Object.fromEntries(d.parts.map((p) => [p.id, { keep: true, label: "word", x: p.label?.[0] ?? 0, y: p.label?.[1] ?? 0, lead: false }])),
});

const CENTRE: XY = [115, 110];
export const place = ([x, y]: XY, scale: number): XY => [CENTRE[0] + (x - CENTRE[0]) * scale, CENTRE[1] + (y - CENTRE[1]) * scale];
export const shapesOf = (p: Part, scale: number) => p.shapes.map((s) => s.map((q) => place(q, scale)));
export const POINT_SIZE = 7;
export const labelText = (p: Part, c: Choice) => (c.label === "key" && p.key ? p.key : p.name);

export interface Rect { x: number; y: number; w: number; h: number }
export const labelRect = (p: Part, c: Choice): Rect => ({ x: c.x, y: c.y, ...brailleSize(labelText(p, c)) });
const toRect = ([x, y]: XY, r: Rect) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
const between = (a: Rect, b: Rect) => Math.hypot(Math.max(a.x - b.x - b.w, 0, b.x - a.x - a.w), Math.max(a.y - b.y - b.h, 0, b.y - a.y - a.h));
/** Points about a millimetre apart along every edge. */
const edges = new WeakMap<Part, Map<number, XY[]>>();
export function edge(p: Part, scale: number): XY[] {
  const known = edges.get(p) ?? new Map<number, XY[]>();
  if (!edges.has(p)) edges.set(p, known);
  if (!known.has(scale)) known.set(scale, trace(p, scale));
  return known.get(scale)!;
}
const trace = (p: Part, scale: number): XY[] => shapesOf(p, scale).flatMap((s) => {
  if (p.kind === "point") return Array.from({ length: 16 }, (_, i): XY => [s[0][0] + Math.cos((i * Math.PI) / 8) * (POINT_SIZE / 2), s[0][1] + Math.sin((i * Math.PI) / 8) * (POINT_SIZE / 2)]);
  const all = p.kind === "area" ? [...s, s[0]] : s;
  return all.slice(1).flatMap((b, i) => {
    const a = all[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])));
    return Array.from({ length: n + 1 }, (_, k): XY => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
});
const inside = ([x, y]: XY, poly: XY[]) => poly.reduce((on, [ax, ay], i) => {
  const [bx, by] = poly[(i + 1) % poly.length];
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on;
}, false);
export const touches = (p: Part, scale: number, at: XY, reach = 0) =>
  (p.kind === "area" && shapesOf(p, scale).some((s) => inside(at, s))) || edge(p, scale).some((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) <= reach);
const corners = (r: Rect): XY[] => [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]];

/** The lead line: from 3 mm beside the label to the nearest edge of its part. */
export function leadLine(p: Part, c: Choice, scale: number): { from: XY; to: XY; length: number } {
  const r = labelRect(p, c), to = edge(p, scale).reduce((best, q) => (toRect(q, r) < toRect(best, r) ? q : best));
  const near: XY = [Math.min(Math.max(to[0], r.x), r.x + r.w), Math.min(Math.max(to[1], r.y), r.y + r.h)];
  const full = Math.hypot(to[0] - near[0], to[1] - near[1]) || 1, t = Math.min(1, 3 / full);
  const from: XY = [near[0] + (to[0] - near[0]) * t, near[1] + (to[1] - near[1]) * t];
  return { from, to, length: Math.max(0, full - 3) };
}

export function check(d: Diagram, design: Design): { findings: Finding[]; passed: string[] } {
  const out: Finding[] = [], { scale } = design, kept = d.parts.filter((p) => design.parts[p.id].keep), name = (id: string) => d.parts.find((p) => p.id === id)!.name;
  const style = (id: string) => design.parts[id].style, limit = AGES.find(([k]) => k === design.age)![2];
  const passed: string[] = [], rule = (title: string, found: Finding[]) => { if (found.length) out.push(...found); else passed.push(title); };

  rule("Nothing extra is left in", kept.filter((p) => !p.need).map((p) => ({ id: `extra-${p.id}`, level: "fix", part: p.id, title: `Leave out the ${p.name}`, detail: p.why, section: "2.5" })));
  rule("Everything the learner needs is there", d.parts.filter((p) => p.need && !design.parts[p.id].keep).map((p) => ({ id: `lost-${p.id}`, level: "fix", part: p.id, title: `Put back ${p.name}`, detail: p.why, section: "2.8" })));
  rule("Every part has its own feel", kept.filter((p) => !style(p.id)).map((p) => ({ id: `bare-${p.id}`, level: "fix", part: p.id, title: `Choose how ${p.name} will feel`, detail: "Colour means nothing to a finger. Give it a texture, line or shape.", section: "2.22" })));
  rule("Areas that touch feel different", d.touching.filter(([a, b]) => design.parts[a].keep && design.parts[b].keep && style(a) && style(a) === style(b)).map(([a, b]) => ({ id: `same-${a}`, level: "fix", part: b, title: `${name(a)} and ${name(b)} feel the same`, detail: "They sit side by side, so a finger would read them as one area.", section: "2.11" })));
  const groups = [...new Set(kept.map((p) => p.group).filter(Boolean))] as string[];
  rule("The same thing always feels the same", groups.flatMap((g): Finding[] => {
    const used = new Set(kept.filter((p) => p.group === g).map((p) => style(p.id)).filter(Boolean));
    return used.size > 1 ? [{ id: `group-${g}`, level: "fix", title: "Give every bar the same texture", detail: "They all show rainfall. Different textures suggest different things.", section: "2.18" }] : [];
  }));
  rule(`No more than ${limit} of each kind of texture`, (["area", "line", "point"] as const).flatMap((k): Finding[] => {
    const n = new Set(kept.filter((p) => p.kind === k).map((p) => style(p.id)).filter(Boolean)).size;
    return n > limit ? [{ id: `many-${k}`, level: "fix", title: `Too many ${k} textures`, detail: `You used ${n}. Use ${limit} or fewer for this learner.`, section: design.age === "young" ? "11.4.2" : "3.2.2" }] : [];
  }));
  if (d.touching.length) rule("There is a clear space between areas", design.gap >= 3 ? [] : [{ id: "gap", level: "fix", title: "Leave a space between areas", detail: `It is ${design.gap} mm. A finger needs about 3 mm to feel where one area ends.`, section: "2.11" }]);
  if (d.narrow) rule(`${d.narrow.name} are wide enough`, d.narrow.mm * scale >= 10 ? [] : [{ id: "narrow", level: "fix", title: `${d.narrow.name} are too thin`, detail: `They are ${(d.narrow.mm * scale).toFixed(0)} mm wide. Make the drawing larger until they are at least 10 mm.`, section: "6.6" }]);

  const named = kept.filter((p) => p.label && p.need), rects = named.map((p) => ({ p, r: labelRect(p, design.parts[p.id]) }));
  rule("Labels are the right distance from their parts", rects.flatMap(({ p, r }): Finding[] => {
    const c = design.parts[p.id], points = edge(p, scale), gap = Math.min(...points.map((q) => toRect(q, r)));
    if (p.kind === "area" && shapesOf(p, scale).some((s) => corners(r).every((q) => inside(q, s)))) return [];
    if (c.lead) {
      const { length } = leadLine(p, c, scale);
      return length < 19.5 || length > 38 ? [{ id: `lead-${p.id}`, level: "fix", part: p.id, title: `The lead line for ${p.name} is ${length < 19.5 ? "too short" : "too long"}`, detail: `It is ${length.toFixed(0)} mm. Aim for 20 to 38 mm${length < 19.5 ? ", or remove it and move the label close" : ""}.`, section: "3.4.3.5" }] : [];
    }
    return gap < 2.9 || gap > 6.1 ? [{ id: `far-${p.id}`, level: "fix", part: p.id, title: `Move the label for ${p.name}`, detail: gap < 2.9 ? `It is ${gap.toFixed(0)} mm away, which is too close. Aim for 3 to 6 mm.` : `It is ${gap.toFixed(0)} mm away. Aim for 3 to 6 mm, or add a lead line.`, section: "3.4.3.12" }] : [];
  }));
  rule("Labels do not run into anything", rects.flatMap(({ p, r }, i): Finding[] => {
    // Raised lines have width, so the clear space is measured from a little beyond their centre.
    const blocks = (o: Part) => edge(o, scale).some((q) => toRect(q, r) < 4) || (o.kind === "area" && shapesOf(o, scale).some((s) => corners(r).some((q) => inside(q, s))));
    const other = rects.find((o, j) => j > i && between(o.r, r) < 3)?.p ?? kept.find((o) => o.id !== p.id && blocks(o));
    return other ? [{ id: `hit-${p.id}`, level: "fix", part: p.id, title: `The label for ${p.name} is too close to ${other.name}`, detail: "Leave at least 3 mm of bare paper around braille.", section: "3.4.3.12" }] : [];
  }));
  rule("Each label clearly belongs to one part", rects.flatMap(({ p, r }): Finding[] => {
    const c = design.parts[p.id], far = (o: Part) => Math.min(...edge(o, scale).map((q) => toRect(q, r)));
    if (c.lead) {
      const { from, to } = leadLine(p, c, scale), along = Array.from({ length: 21 }, (_, i): XY => [from[0] + ((to[0] - from[0]) * i) / 20, from[1] + ((to[1] - from[1]) * i) / 20]);
      const crossed = kept.find((o) => o.id !== p.id && along.some((q) => touches(o, scale, q, 2))) ?? rects.find((o) => o.p.id !== p.id && along.some((q) => toRect(q, o.r) < 2))?.p;
      return crossed ? [{ id: `cross-${p.id}`, level: "fix", part: p.id, title: `The lead line for ${p.name} runs into ${crossed.name}`, detail: "A finger following the line would stop at the wrong part. Take a clear route.", section: "" }] : [];
    }
    const own = far(p), nearer = named.find((o) => o.id !== p.id && far(o) <= own);
    return nearer && own <= 6.1 ? [{ id: `near-${p.id}`, level: "fix", part: p.id, title: `The label for ${p.name} could belong to ${nearer.name}`, detail: `It is just as close to ${nearer.name}. Move it to the other side, or add a lead line.`, section: "" }] : [];
  }));
  const areas = kept.filter((p) => p.kind === "area" && !p.group && style(p.id)), twin = areas.find((p, i) => areas.some((o, j) => j < i && style(o.id) === style(p.id)));
  rule("Different things feel different", twin && new Set(areas.map((p) => style(p.id))).size < limit ? [{ id: "twin", level: "improve", part: twin.id, title: `${twin.name} feels the same as another part`, detail: "The labels tell them apart, but a different texture would be quicker to read.", section: "2.18" }] : []);
  rule("Everything fits on the page", kept.some((p) => edge(p, scale).some(([x, y]) => x < 8 || y < 8 || x > PAGE.w - 8 || y > PAGE.h - 8)) || rects.some(({ r }) => r.x < 8 || r.y < 8 || r.x + r.w > PAGE.w - 8 || r.y + r.h > PAGE.h - 8)
    ? [{ id: "page", level: "fix", title: "Part of the drawing is off the page", detail: "Make it smaller or move the label.", section: "3.4" }] : []);
  rule("Full words are used where they fit", named.filter((p) => design.parts[p.id].label === "key").map((p) => ({ id: `key-${p.id}`, level: "improve", part: p.id, title: `Could ${p.name} be a full word?`, detail: "A key makes the reader stop and look somewhere else. Use one only when the word does not fit.", section: "2.17" })));
  rule("The top of the page can be found by touch", design.corner ? [] : [{ id: "corner", level: "fix", title: "Mark the top of the page", detail: "Cut off the top right corner, so the reader knows which way up it goes.", section: "2.23" }]);
  rule("A reading note tells the learner what changed", design.note.trim().length >= 20 ? [] : [{ id: "note", level: "improve", title: "Write a short reading note", detail: "Say what the picture shows and what you left out, in words the learner knows.", section: "2.14" }]);
  return { findings: out, passed };
}
