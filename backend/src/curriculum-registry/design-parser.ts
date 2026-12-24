import { cells, curriculumText, outcomeHeader, splitOutcomes } from "../question-bank/github-curriculum-parser";
import { compact } from "../question-bank/collection-tools";
import type { Guidance, GuidanceField } from "./alignment.policy";

export interface DesignSubStrand {
  strand: string; subStrand: string; number: string | null; outcomes: string[]; guidance: Guidance;
  firstPage: number | null; lastPage: number | null; problems: string[];
}
export interface ParsedDesign {
  title: string; year: string | null; draft: boolean; rightsNotice: boolean; pages: number;
  subStrands: DesignSubStrand[]; listed: string[]; missing: string[]; problems: string[];
}
type Column = "strand" | "sub" | "outcomes" | "learningExperiences" | "inquiryQuestions";
type Draft = Omit<DesignSubStrand, "outcomes"> & { outcomeText: string };

// Section labels as they appear in the English and Kiswahili designs.
const SECTIONS: [GuidanceField, RegExp][] = [
  ["coreCompetencies", /^(?:core[\s-]*)?compet(?:enc(?:y|ies)|en[ct]es?)\b[^:.∙•●]{0,30}|^core\s*compet\w*[^:.∙•●]{0,30}|^umilisi wa (?:kimsingi|msingi)[^:.∙•●]{0,30}/i],
  ["values", /^(?:link to )?(?:core )?values?\b(?: to be developed)?|^(?:uhusiano na )?maadili\b/i],
  ["pertinentIssues", /^(?:link to )?pertinent\b[^:.∙•●]{0,40}?issues?(?:\s*\(?PCIs?\)?)?|^(?:link to )?PCIs?\b|^masuala mtambuk[oa]\b/i],
  ["crossCurricular", /^links? to other (?:learning )?(?:activity |areas?|activit(?:y|ies)|subjects?|learning)+(?:\s*areas?)?|^uhusiano na (?:masomo|maeneo|shughuli) (?:ya ujifunzaji )?(?:mengine|nyingine)[^:.∙•●]{0,30}/i],
  ["supportActivities", /^(?:suggested )?(?:community service learning(?! project)|non-?\s?formal)[^:.∙•●]{0,60}?(?:through application|learning activit(?:y|ies)|activit(?:y|ies)|learning(?! through))/i],
  ["suggestedResources", /^resources?\s*(?=:)|^(?:suggested )?(?:teaching\s*\/\s*)?learning(?: resources?\b|\s*(?=:))|^nyenzo (?:za|zilizo)[^:.∙•●]{0,40}/i],
  ["assessmentGuidance", /^suggested assessment(?! rubric)(?: methods?)?\b|^assessment(?: methods?\b|\s*(?=:))|^(?:mbinu|njia) za (?:kutathmini|tathmini)[^:.∙•●]{0,30}/i],
];
const isRubric = (c: string[]) => c.filter((s) => /expectations?\b|matarajio/i.test(s) && s.length < 60).length > 1;
const isAppendix = (c: string[]) => c.some((s) => s.length < 90 && /assessment|tathmini|kutathmini/i.test(s)) && c.some((s) => s.length < 90 && /resources|nyenzo/i.test(s)) && c.some((s) => /^sub\s*-?\s*strand|^mada ndogo/i.test(s));
/** The first sub-strand number in a cell that starts with one. "4.0 Geometry 4.3 Similarity" is 4.3. */
const numberOf = (s: string) => {
  if (!/^\W*\d+(?:\.\d+)+/.test(s)) return null;
  const ids = [...s.slice(0, 120).matchAll(/(?<![\d.])\d+(?:\.\d+)+/g)].map((m) => m[0]);
  return ids.find((id) => !/\.0$/.test(id)) ?? ids[0];
};
const add = (a: string | undefined, b: string) => compact(`${a ?? ""} ${b}`);
const BULLET = /\s*[∙•●▪➢]\s*|\s+[-–]\s+(?=[A-Z])/;

/**
 * In text read from an online preview, a sub-strand heading can run into the strand column:
 * "1.0 Numbers 1.3 Fractions" beside an empty cell. The printed numbers show where it belongs.
 */
export function splitHeadings(strand: string, sub: string): [string, string] {
  const m = /^(\W*\d+(?:\.\s?\d+)*\.?\s+\D.*?)\s+((\d+(?:\.\s?\d+)+)(?![\d.]).*)$/.exec(strand);
  if (!m) return [strand, sub];
  const parent = /\d+(?:\.\s?\d+)*/.exec(m[1])![0].replace(/\s/g, "").replace(/\.0$/, ""), id = m[3].replace(/\s/g, "");
  if (!id.startsWith(`${parent}.`) || /\.0$/.test(id)) return [strand, sub];
  // The sub-strand cell already has this number: the strand column only repeats it.
  if (numberOf(sub.replace(/(\d\.) (?=\d)/g, "$1")) === id) return [m[1], sub];
  return numberOf(sub) ? [strand, sub] : [m[1], `${id} ${m[2].slice(m[3].length).trim()} ${sub}`.trim()];
}
const PREVIEW_HOURS = /\(?\s*(?:\b(\d{1,3})\s*(?:hrs?|hours?)\b|\bsaa\s*(\d{1,3}))\.?\s*\)?/i;

/** Column positions, or null. A conversion can merge two headings, so a five-column table with every heading is read by position. */
function columns(c: string[]): Column[] | null {
  if (!c.some(outcomeHeader) || c.some((s) => s.length > 130)) return null;
  const all = c.join(" ");
  const order: Column[] = ["strand", "sub", "outcomes", "learningExperiences", "inquiryQuestions"];
  if (!/strand|mada|theme/i.test(all) || !/sub\s*-?\s*(?:st|theme)|mada ndogo/i.test(all)) return null;
  if (c.length === 5 && /experience|shughuli/i.test(all) && /inquiry|dadisi/i.test(all)) return order;
  const kinds = c.map((s): Column | null =>
    outcomeHeader(s) ? "outcomes" : /^sub\s*-?\s*st|^mada ndogo/i.test(s) ? "sub" : /^-?\s*strand|^mada/i.test(s) ? "strand"
      : /experience|shughuli/i.test(s) ? "learningExperiences" : /inquiry|dadisi/i.test(s) ? "inquiryQuestions" : null);
  return kinds.every(Boolean) && new Set(kinds).size === kinds.length && kinds.includes("strand") && kinds.includes("sub") ? (kinds as Column[]) : null;
}

/** A page number stands alone at the foot of each page. Returns the page of every line. */
export function pageOfLine(lines: string[], marksLead = false) {
  const pages: (number | null)[] = Array(lines.length).fill(null);
  let last = 0, start = 0, highest = 0;
  // A converted PDF marks its own pages, which are exact.
  const marks = lines.flatMap((l, i) => { const m = /^<!-- page (\d+) -->$/.exec(l); return m ? [[i, Number(m[1])]] : []; });
  if (marks.length) {
    // Preview tables print the mark above the page, converted PDFs below it.
    if (marksLead) marks.forEach(([i, n], k) => pages.fill(n, i, marks[k + 1]?.[0]));
    else
    for (const [i, n] of marks) { pages.fill(n, start, i + 1); start = i + 1; }
    return { pages, count: marks[marks.length - 1][1] };
  }
  lines.forEach((line, i) => {
    const m = /^\W{0,4}(\d{1,3})\W{0,4}$/.exec(line.trim());
    const n = m && Number(m[1]);
    // A jump of more than a few pages is a stray number, not a footer.
    if (!n || n <= last || n > last + 6) return;
    pages.fill(n, start, i + 1);
    [last, start, highest] = [n, i + 1, n];
  });
  if (highest) pages.fill(highest + 1, start);
  return { pages, count: highest };
}

/**
 * Reads the tables of one KICD curriculum design. Nothing is written that is not in the
 * document: text that cannot be placed is reported as a problem and left out.
 */
export function parseDesign(markdown: string, { grade, pdfPages, preview = false }: { grade?: number; pdfPages?: [number, number]; preview?: boolean } = {}): ParsedDesign {
  const lines = markdown.split(/\r?\n/);
  const problems: string[] = [];
  const front = compact(curriculumText(lines.slice(0, 60).join("\n"))).slice(0, 6000);
  if (pdfPages) {
    const { pages } = pageOfLine(lines, preview), inside = pages.map((p) => p !== null && p >= pdfPages[0] && p <= pdfPages[1]);
    return finish(parseLines(lines.filter((_, i) => inside[i]), pages.filter((_, i) => inside[i]), problems, false, preview), front, pdfPages[1], problems);
  }
  if (grade) {
    const heading = (l: string) => /^\W*[A-Z][A-Za-z ]*\b(?:GRADE|GREDI YA)\s+([123])\W*$/.exec(l.trim())?.[1];
    const from = lines.findIndex((l) => heading(l) === String(grade));
    if (from < 0) throw Error(`The document has no section headed for Grade ${grade}.`);
    const next = lines.findIndex((l, i) => i > from && heading(l) && heading(l) !== String(grade));
    // Page numbers continue from the section before, so number the whole document first.
    const { pages, count } = pageOfLine(lines);
    return finish(parseLines(lines.slice(from, next < 0 ? undefined : next), pages.slice(from, next < 0 ? undefined : next), problems, true), front, count, problems);
  }
  const { pages, count } = pageOfLine(lines, preview);
  return finish(parseLines(lines, pages, problems, false, preview), front, count, problems);
}

function parseLines(lines: string[], pages: (number | null)[], problems: string[], oneGrade: boolean, preview = false) {
  const drafts: Draft[] = [], listed = new Map<string, string | null>(), seen = new Map<string, Draft>();
  let table: Column[] | null = null, now: Draft | null = null, section: GuidanceField | null = null;
  let rubric: string[] | null = null, rubricFrom = 0, rubricEnd = 0, appendix: { sub: number; assess: number; resources: number } | null = null;
  let appendixFor: Draft | null = null, strand = "", summary = true, stopped = false;
  const rubricRows: string[][] = [];
  // One rubric covers the sub-strands printed since the previous rubric.
  const closeRubric = () => {
    const text = rubricRows.map((c) => c.map((s, k) => (rubric && /expectation|matarajio/i.test(rubric[k]) ? `${rubric[k]}: ${s}` : s)).filter((s) => s && !/: $/.test(s)).join(" | ")).join("\n");
    if (text) for (const d of drafts.slice(rubricFrom, rubricEnd)) d.guidance.assessmentRubric = text;
    if (rubricRows.length) rubricFrom = rubricEnd;
    rubricRows.length = 0;
  };
  const note = (i: number, text: string) => { problems.push(`Line ${i + 1}: ${text}`); };

  lines.forEach((raw, i) => {
    if (stopped) return;
    const line = raw.trim();
    if (!line.startsWith("|")) return;
    const c = cells(line), filled = c.filter(Boolean);
    if (!filled.length || c.every((s) => /^[:\-\s]*$/.test(s))) return;
    const page = pages[i];

    const header = columns(c);
    if (header) { closeRubric(); table = header; summary = false; section = null; rubric = null; appendix = null; return; }
    if (isRubric(c)) {
      // A rubric repeats its heading when it continues on the next page.
      if (rubricEnd !== drafts.length || !rubric) closeRubric();
      rubric = c; rubricEnd = drafts.length; table = null; section = null;
      return;
    }
    if (isAppendix(c)) {
      closeRubric();
      appendix = { sub: c.findIndex((s) => /^sub\s*-?\s*strand|^mada ndogo/i.test(s)), assess: c.findIndex((s) => /assessment|tathmini/i.test(s)), resources: c.findIndex((s) => /resources|nyenzo/i.test(s)) };
      rubric = null; table = null; section = null;
      return;
    }
    if (summary) {
      // The list of strands, with lessons where the design gives them.
      const text = c.find((s) => numberOf(s) && !/\.0$/.test(numberOf(s)!));
      if (text) {
        const lessons = c.slice(c.indexOf(text) + 1).find((s) => /^\d{1,3}$/.test(s)) ?? null;
        const ids = [...text.matchAll(/\b\d+(?:\.\d+)+\b/g)].map((m) => m[0]).filter((n) => !n.endsWith(".0"));
        ids.forEach((id) => { if (!listed.has(id)) listed.set(id, ids.length === 1 ? lessons : null); });
      }
      return;
    }
    if (appendix) {
      const sub = c[appendix.sub] ?? "", id = numberOf(sub);
      if (c.length > Math.max(appendix.assess, appendix.resources)) {
        if (id) appendixFor = seen.get(id) ?? null;
        if (appendixFor) {
          if (c[appendix.assess]) appendixFor.guidance.assessmentGuidance = add(appendixFor.guidance.assessmentGuidance, c[appendix.assess]);
          if (c[appendix.resources]) appendixFor.guidance.suggestedResources = add(appendixFor.guidance.suggestedResources, c[appendix.resources]);
        }
      }
      return;
    }

    const labels = filled.map((s) => SECTIONS.find(([, re]) => re.test(s)));
    if (labels.some(Boolean) && filled.length <= 2 && (labels[0] || c.length <= 2)) {
      closeRubric(); rubric = null;
      filled.forEach((text, k) => {
        section = labels[k]?.[0] ?? section;
        const body = labels[k] ? text.replace(labels[k]![1], "").replace(/^[\s:()\-–s]*(?:\(?PCIs?\)?)?[\s:.\-–]*/i, "") : text;
        if (now && section) take(now, section, body, page);
      });
      return;
    }
    if (rubric) {
      if (c.length !== rubric.length) return;
      // A row split over two pages continues in the same cells.
      const last = rubricRows[rubricRows.length - 1];
      if (last && (!c[0] || /^[a-z(]/.test(c[0]))) c.forEach((s, k) => { last[k] = add(last[k], s); });
      else rubricRows.push(c);
      return;
    }
    if (section && (filled.length === 1 || c.length === 2)) { if (now) for (const text of filled) take(now, section, text, page); return; }
    if (!table) return;
    if (c.length !== table.length) {
      if (filled.length === 1 && !section) return;
      if (now) { now.problems.push(`Text on page ${page ?? "?"} could not be placed.`); }
      note(i, `a row has ${c.length} columns instead of ${table.length} and was left out.`);
      return;
    }
    const at = (k: Column) => (table!.includes(k) ? c[table!.indexOf(k)] : "");
    let printed: string | null = null;
    if (preview) {
      const put = (k: Column, v: string) => { if (table!.includes(k)) c[table!.indexOf(k)] = v; };
      const [a, b] = splitHeadings(at("strand"), at("sub").replace(/^(\W*\d+\.) (?=\d)/, "$1"));
      const h = PREVIEW_HOURS.exec(b);
      if (h) printed = `${h[1] ?? h[2]} hours`;
      put("strand", a); put("sub", h ? compact(b.replace(PREVIEW_HOURS, " ")) : b);
      put("outcomes", at("outcomes").replace(/(^|[\s,;.:])\(?([a-n])\s?\)\s*(?=\S)/g, "$1 $2) "));
    }
    const sub = at("sub"), out = at("outcomes"), id = numberOf(sub) ?? null;
    const opens = /by the end|should be able|kufikia mwisho|ifikapo mwisho|mwanafunzi aweze|(?:^|\s)a\s*[).]\s/i.test(out);
    if (preview && !sub && /by the end of the sub|kufikia mwisho wa mada/i.test(out) && now) now.problems.push(`A second list of outcomes on page ${page ?? "?"} has no heading of its own.`);
    const fresh = sub && opens && !(now && id && id === now.number);
    if (fresh) {
      section = null;
      if (at("strand") && !SECTIONS.some(([, re]) => re.test(at("strand")))) strand = tidy(at("strand"));
      if (oneGrade && id && seen.has(id) && drafts.length > 3) {
        // The transcription lost the next grade's heading. Its outcomes belong to an unknown grade.
        stopped = true; note(i, `numbering restarts at ${id} without a grade heading; the rest was left out.`);
        return;
      }
      const hours = /\(([^()]*\d[^()]*(?:hrs?|hours?|minutes?)\s*)\)/i.exec(sub)?.[1].trim();
      const lessons = /\(?\s*(\d{1,3})\s*(?:lessons?|vipindi)\b/i.exec(sub)?.[1] ?? /vipindi\s*(\d{1,3})/i.exec(sub)?.[1] ?? (id ? listed.get(id) : null);
      const [name, ...content] = tidy(sub.replace(/\(+\s*(?:\d+\s*)?\(?\s*\d+\s*(?:lessons?|vipindi)[^)]*\)*/gi, " ").replace(/\([^()]*\d[^()]*(?:hrs?|hours?|minutes?)\s*\)/gi, " ").replace(/\(\s*vipindi\s*\d+\s*\)/gi, " ")).split(BULLET);
      now = { strand, subStrand: compact(name).slice(0, 300), number: id, outcomeText: "", guidance: {}, firstPage: page, lastPage: page, problems: [] };
      if (content.length) now.guidance.keyContent = content.map((x) => x.trim()).filter(Boolean).join("; ");
      if (hours ?? printed) now.guidance.lessonAllocation = (hours ?? printed)!;
      else if (lessons) now.guidance.lessonAllocation = `${lessons} lessons`;
      if (preview) {
        const parent = /^\W*(\d+(?:\.\d+)*?)(?:\.0)?\.?(?![\d.])/.exec(strand)?.[1];
        if (id && parent && !id.startsWith(`${parent}.`)) now.problems.push("The sub-strand number does not belong to the strand printed beside it.");
        if (!id && parent && drafts.some((d) => d.number)) now.problems.push("The sub-strand has no number, so its heading may be incomplete.");
        if (!/(?:^|\s)a\)\s/i.test(at("outcomes"))) now.problems.push("The outcomes are not lettered in this copy, so words may be missing.");
      }
      if (!now.strand) now.problems.push("No strand is printed for this sub-strand.");
      drafts.push(now);
      if (id && !seen.has(id)) seen.set(id, now);
    } else if (!now) return;
    else if (sub && !id) now.guidance.keyContent = compact(`${now.guidance.keyContent ?? ""} ${sub.replace(/^[\s∙•●▪]+/, "")}`).replace(/\s*[∙•●▪]\s*/g, "; ");
    now.outcomeText = add(now.outcomeText, out);
    for (const k of ["learningExperiences", "inquiryQuestions"] as const) if (at(k)) now.guidance[k] = add(now.guidance[k], at(k));
    if (page) now.lastPage = Math.max(now.lastPage ?? page, page);
  });
  closeRubric();
  return { drafts, listed };
}
function take(d: Draft, field: GuidanceField, text: string, page: number | null) {
  if (text) d.guidance[field] = add(d.guidance[field], text);
  if (page) d.lastPage = Math.max(d.lastPage ?? page, page);
}
const tidy = (s: string) => compact(plain(s).replace(/^\W+(?=\d)/, "")).replace(/\s+([,.;:)])/g, "$1");
/** Markdown escapes such as "1\\." are not part of the text. */
const plain = (s: string) => s.replace(/\\([^\sA-Za-z\d])/g, "$1").replace(/\*:\*/g, ":");
const LEAD = /^.*?(?:should be able to|aweze(?: kufanya yafuatayo)?|be able to)\s*:?\s*/i;

const CUT = /\s(?:a|an|the|of|to|in|on|for|and|or|with|when|from|by|as|their|its|God[’']s)$/i;
const MIXED = /competenc|pertinent|learning outcome|\bPCIs?\b|\b(?:sub-?\s?strand|theme \d)/i;

/** A strand is printed again for every sub-strand and the copies differ in spacing or a lost letter. The usual spelling is kept. */
function strandNames(all: DesignSubStrand[]) {
  const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const number = (s: string) => /^(\d+)(?:\.0)?(?![\d.]*\d)/.exec(s)?.[1] ?? null;
  const groups = new Map<string, Map<string, number>>();
  for (const s of all) {
    const n = number(s.strand);
    if (!n || !letters(s.strand)) continue;
    const g = groups.get(n) ?? groups.set(n, new Map()).get(n)!;
    g.set(s.strand, (g.get(s.strand) ?? 0) + 1);
  }
  for (const s of all) {
    const usual = [...(groups.get(number(s.strand) ?? "") ?? [])].sort((a, b) => b[1] - a[1] || a[0].split(" ").length - b[0].split(" ").length)[0]?.[0];
    if (usual) {
      const [a, b] = [letters(s.strand), letters(usual)];
      if (a === b || a.startsWith(b) || b.startsWith(a) || a.replace(/the/g, "") === b.replace(/the/g, "")) s.strand = usual;
    }
    if (!letters(s.strand) || s.strand.length > 120 || MIXED.test(s.strand) || /[•∙●]/.test(s.strand)) s.problems.push("The strand heading is unclear in this copy.");
  }
}

function finish({ drafts, listed }: { drafts: Draft[]; listed: Map<string, string | null> }, front: string, pages: number, problems: string[]): ParsedDesign {
  const subStrands = drafts.map(({ outcomeText, ...d }): DesignSubStrand => {
    const outcomes = splitOutcomes(outcomeText)
      .map((o) => tidy(o.replace(LEAD, "")).replace(/[\s,;.]+$/, ""))
      .filter((o) => {
        if (o.length >= 8 && o.length <= 1200) return true;
        if (o) d.problems.push("An outcome was too short or too long to be read safely.");
        return false;
      });
    if (!outcomes.length) d.problems.push("No learning outcome could be read.");
    if (outcomes.some((o) => o.length < 16 || o.length > 420 || CUT.test(o) || /\. (?:The )?learner /i.test(o))) d.problems.push("An outcome looks cut off or mixed with other text.");
    if (!/\p{L}{3}/u.test(d.subStrand)) d.problems.push("The sub-strand heading could not be read.");
    if (d.subStrand.length > 160 || MIXED.test(d.subStrand)) d.problems.push("The sub-strand heading is mixed with other text.");
    for (const [k, v] of Object.entries(d.guidance)) d.guidance[k as GuidanceField] = plain(v).trim();
    return { ...d, outcomes: [...new Set(outcomes)] };
  });
  const found = new Set(subStrands.flatMap((s) => [...`${s.subStrand} ${s.guidance.keyContent ?? ""}`.matchAll(/\d+(?:\.\d+)+/g)].map((m) => m[0]).concat(s.number ?? [])));
  const covered = (id: string) => found.has(id) || [...found].some((f) => f.startsWith(`${id}.`) || id.startsWith(`${f}.`));
  strandNames(subStrands);
  const cover = front.split(/foreword|forew[oa]rd|dibaji|utangulizi/i)[0];
  return {
    title: front.split(/first published|all rights|haki zote|foreword/i)[0].slice(0, 300).trim(),
    year: (/(?:revised|first published)\s*(?:in\s*)?(20[12]\d)(?!.*revised)/i.exec(cover)?.[1] ?? [...cover.matchAll(/\b20[12]\d\b/g)].map((m) => m[0]).sort().pop()) ?? null,
    draft: /\bdraft\b/i.test(front), rightsNotice: /all rights reserved|haki zote zimehifadhiwa/i.test(front), pages,
    subStrands, listed: [...listed.keys()], missing: [...listed.keys()].filter((id) => !covered(id)), problems,
  };
}
