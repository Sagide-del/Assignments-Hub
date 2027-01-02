import { build } from "esbuild";

const load = async (file) => {
  const { outputFiles } = await build({ entryPoints: [new URL(`../src/features/sne/${file}.ts`, import.meta.url).pathname], bundle: true, format: "esm", write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
};
export const { toCells, brailleSize } = await load("braille");
export const { DIAGRAMS } = await load("diagrams"), R = await load("rules");

const known = new Map();
/** Finds a design that passes, so no trainee is ever given an impossible task. */
export function solve(d, age = "older") {
  const key = d.id + age;
  if (!known.has(key)) known.set(key, find(d, age));
  return structuredClone(known.get(key));
}
function find(d, age) {
  const design = { ...R.printCopy(d), age, gap: 3, corner: true, note: "A simple picture of the main parts only." };
  const textures = ["solid", "small dots", "slanted lines", "big dots"];
  const touching = (id) => d.touching.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  for (const p of d.parts) {
    const c = design.parts[p.id]; c.keep = p.need;
    c.style = p.kind === "area" ? textures.find((t) => p.group ? t === "solid" : !touching(p.id).some((o) => design.parts[o].style === t)) : p.kind === "line" ? "thick" : ["circle", "square"][d.parts.filter((q) => q.kind === "point" && q.need).indexOf(p)] ?? "circle";
  }
  for (const scale of [0.9, 0.8, 1, 0.7]) {
    design.scale = scale;
    const named = d.parts.filter((p) => p.need && p.label);
    for (const p of named) design.parts[p.id].x = -500 - 100 * named.indexOf(p);
    const ok = named.every((p) => {
      const bad = () => R.check(d, design).findings.some((f) => f.part === p.id && f.level === "fix" || (/^(hit|cross)-/.test(f.id) && named.some((o) => f.part === o.id && design.parts[o.id].x > 0)));
      for (const lead of [false, true]) for (let y = 10; y < 196; y += 4) for (let x = 10; x < 285 - brailleSize(p.name).w; x += 4) {
        Object.assign(design.parts[p.id], { x, y, lead });
        if (!bad()) return true;
      }
      return false;
    });
    if (ok && !R.check(d, design).findings.some((f) => f.level === "fix")) return design;
  }
  return null;
}

