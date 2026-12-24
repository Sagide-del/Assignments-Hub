import type { DesignSubStrand } from "./design-parser";

/** One line of the checklist that comes with a pack of tables read from KICD's online previews. */
export interface PackEntry {
  level: string; subject: string; listing: string; official: string; preview: string; file: string | null;
  title: string; pages?: [number, number]; draft: boolean; note: string;
}
interface ManifestFile { file: string; title: string; url: string; draftDetected: boolean }

export function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  for (const m of text.replace(/^\uFEFF/, "").matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows[rows.length - 1].push(m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]);
    if (m[3] !== ",") { if (m.index + m[0].length >= text.length || !m[3]) break; rows.push([]); }
  }
  const [head, ...body] = rows.filter((r) => r.some(Boolean));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export function packEntries(csv: string, manifest: ManifestFile[]): PackEntry[] {
  const files = new Map(manifest.map((m) => [m.file, m]));
  const rows = readCsv(csv), uses = new Map<string, number>();
  for (const r of rows) uses.set(r["Package file"], (uses.get(r["Package file"]) ?? 0) + 1);
  return rows.map((r) => {
    const m = files.get(r["Package file"]), range = /^(\d+)\D+(\d+)$/.exec(r.Pages);
    if (m && m.url !== r.Preview) throw Error(`${r["KICD listing"]}: the checklist and the manifest name different documents.`);
    // A document shared by several subjects or grades is read by its page range.
    const shared = uses.get(r["Package file"])! > 1;
    if (m && shared && !range) throw Error(`${r["KICD listing"]}: a shared document needs a page range.`);
    return {
      level: r.Level, subject: r.Subject, listing: r["KICD listing"], official: r.Index, preview: r.Preview, file: m?.file ?? null,
      title: (m?.title ?? "").replace(/\s*-\s*Google Drive$/, "").replace(/\.pdf$/i, "").trim(), draft: !!m?.draftDetected || r.Note === "Draft", note: r.Note,
      ...(shared && range && m ? { pages: [Number(range[1]), Number(range[2])] as [number, number] } : {}),
    };
  });
}

/** Names already used in the registry. Keeping them keeps one course, and its reviews, for each subject. */
export function registrySubject(level: string, subject: string) {
  if (level !== "DTE" && subject === "Indigenous Language") return "Indigenous Languages";
  if (/^G[789]$/.test(level) && subject === "Creative Arts and Sports") return "Creative Arts";
  if (/^G[123]$/.test(level) && subject === "Mathematical Activities") return "Mathematics";
  return subject;
}

const flat = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
export const outcomeKey = flat;
const titleKey = (s: string) => flat(s.replace(/\(\d+\)\s*$/, ""));
export const sameTitle = (a: string, b: string) => titleKey(a) === titleKey(b);
/** A title without its number. */
export const bare = (s: string) => flat(s.replace(/\d+(?:\.\s?\d+)+\.?/g, " "));

type Pairs = Map<string, number>;
export const pairs = (s: string) => { const m: Pairs = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
/** 1 for the same letters in the same order, 0 for nothing in common. Spacing and punctuation do not count. */
export function likeness(a: { t: string; p: Pairs }, b: { t: string; p: Pairs }) {
  if (a.t === b.t) return 1;
  if (a.t.length < 2 || b.t.length < 2) return 0;
  let both = 0;
  for (const [k, n] of a.p) both += Math.min(n, b.p.get(k) ?? 0);
  return Math.min(0.999, (2 * both) / (a.t.length + b.t.length - 2));
}
const prepared = (t: string) => ({ t, p: pairs(t) });
const SAME = 0.95, REWORDED = 0.72;

export interface Staged { strand: string; name: string; number: string | null; outcomes: string[]; problems: string[] }
export interface Conflict { subStrand: string; reworded: { staged: string; incoming: string }[]; stagedOnly: string[] }
export interface Reconciled { add: DesignSubStrand[]; duplicates: number; cleaner: string[]; conflicts: Conflict[]; notInPack: string[] }

/**
 * Compares a design with the copy of the same edition that is already staged. Outcomes that are
 * already there are counted and dropped. Outcomes that are new are kept. Where the two copies
 * word an outcome differently, the staged one stays and a reviewer is told.
 */
export function reconcile(staged: Staged[], incoming: DesignSubStrand[]): Reconciled {
  const old = staged.map((s) => ({ s, name: prepared(bare(s.name)), outcomes: s.outcomes.map((o) => prepared(flat(o))) }));
  const neu = incoming.map((s) => ({ s, name: prepared(bare(s.subStrand)), outcomes: s.outcomes.map((o) => prepared(flat(o))) }));
  const scores: { i: number; j: number; score: number }[] = [];
  neu.forEach((n, i) => old.forEach((o, j) => {
    const name = likeness(n.name, o.name), number = !!n.s.number && n.s.number === o.s.number;
    const found = n.outcomes.filter((a) => o.outcomes.some((b) => likeness(a, b) >= REWORDED)).length / Math.max(1, n.outcomes.length);
    if (found >= 0.5 || (name >= 0.8 && (number || found > 0)) || (number && name >= 0.5)) scores.push({ i, j, score: 2 * found + name + (number ? 0.5 : 0) });
  }));
  const match = new Map<number, number>(), used = new Set<number>();
  for (const { i, j } of scores.sort((a, b) => b.score - a.score)) if (!match.has(i) && !used.has(j)) { match.set(i, j); used.add(j); }

  const out: Reconciled = { add: [], duplicates: 0, cleaner: [], conflicts: [], notInPack: old.filter((_, j) => !used.has(j)).map((o) => o.s.name) };
  neu.forEach((n, i) => {
    const j = match.get(i);
    if (j === undefined) { out.add.push(n.s); return; }
    const o = old[j];
    if (o.s.problems.length && !n.s.problems.length && n.s.outcomes.length) { out.add.push(n.s); out.cleaner.push(n.s.subStrand); return; }
    const fresh: string[] = [], reworded: Conflict["reworded"] = [], seen = new Set<number>();
    n.outcomes.forEach((a, k) => {
      const best = o.outcomes.map((b, x) => ({ x, v: likeness(a, b) })).sort((p, q) => q.v - p.v)[0] ?? { x: -1, v: 0 };
      if (best.v >= SAME) { out.duplicates++; seen.add(best.x); }
      else if (best.v >= REWORDED) { reworded.push({ staged: o.s.outcomes[best.x], incoming: n.s.outcomes[k] }); seen.add(best.x); }
      else fresh.push(n.s.outcomes[k]);
    });
    const stagedOnly = o.s.outcomes.filter((_, x) => !seen.has(x));
    if (reworded.length || stagedOnly.length) out.conflicts.push({ subStrand: o.s.name, reworded, stagedOnly });
    if (fresh.length) out.add.push({ ...n.s, strand: o.s.strand || n.s.strand, subStrand: o.s.name, outcomes: fresh, problems: [...n.s.problems, "The copy staged earlier lacks these outcomes. Compare both before approving."] });
  });
  return out;
}

/** The same sub-strand printed twice in one document is kept once. */
export function withoutRepeats(all: DesignSubStrand[]) {
  const seen = new Set<string>();
  let repeats = 0;
  const kept = all.map((s) => ({
    ...s, outcomes: s.outcomes.filter((o) => { const k = `${flat(s.strand)}|${flat(s.subStrand)}|${flat(o)}`; if (seen.has(k)) { repeats++; return false; } seen.add(k); return true; }),
  }));
  return { kept: kept.filter((s, i) => s.outcomes.length || !all[i].outcomes.length), repeats };
}

/** Numbers skipped by a design's own numbering: 1.1, 1.2, 1.4 skips 1.3. */
export function numberGaps(numbers: (string | null)[]) {
  const children = new Map<string, Set<number>>();
  for (const id of numbers) {
    if (!id) continue;
    const parts = id.split(".").map(Number);
    parts.forEach((n, i) => { const k = parts.slice(0, i).join("."); (children.get(k) ?? children.set(k, new Set()).get(k)!).add(n); });
  }
  return [...children].flatMap(([parent, ns]) => {
    const max = Math.max(...ns);
    return max > 60 ? [] : Array.from({ length: max }, (_, i) => i + 1).filter((n) => !ns.has(n)).map((n) => (parent ? `${parent}.${n}` : `${n}.0`));
  });
}
