import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "crypto";
import { readFile } from "fs/promises";
import { join } from "path";
import { PrismaService } from "../prisma/prisma.service";
import juniorAndSenior from "../question-bank/github-curriculum.manifest.json";
import { outcomeKey, PackEntry, packEntries, numberGaps, reconcile, registrySubject, sameTitle, withoutRepeats } from "./design-pack";
import { pageOfLine, ParsedDesign, parseDesign } from "./design-parser";
import { pdfToDesignMarkdown } from "./design-pdf";
import other from "./design-sources.json";
import { DesignUploadDto } from "./registry.dto";

const sha = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
/** All designs share one snapshot, so adding a document later never detaches earlier reviews. */
export const DESIGN_SNAPSHOT = sha("assignment-hub:curriculum-designs:1");
const RAW = `https://raw.githubusercontent.com/${other.repository}/${other.commit}/`;
const BLOB = `https://github.com/${other.repository}/blob/${other.commit}/`;
const TRANSCRIPTION = "A volunteer's text copy of a KICD design. KICD holds all rights to the text. Compare it with KICD's current design before approving it; KICD shows some current designs as drafts.";
const DOWNLOAD = "Downloaded from KICD's website. KICD holds all rights to the text.";
const PREVIEW = "Tables read from KICD's online preview and supplied by the platform owner. KICD holds all rights to the text and has switched off downloading, so confirm permission before approving it. Competencies, values, issues and rubrics are not in this copy.";
const HOSTS = ["kicd.ac.ke", "raw.githubusercontent.com"];
const MAX_BYTES = 25 * 1024 * 1024;

export type Publication = "PUBLISHED" | "DRAFT" | "SUPERSEDED" | "UNCONFIRMED";
export interface DesignSource {
  id: string; level: string; subject: string; sha256: string; version: string | null; publication: Publication;
  origin: "KICD_DOWNLOAD" | "TRANSCRIPTION" | "SUPPLIED" | "KICD_PREVIEW"; url: string; official: string; usageNote: string; title: string;
  fetchFrom?: string; grade?: number; pdfPages?: [number, number]; pathway?: string | null; track?: string | null;
}

// Pathways as listed in the "List of subjects at senior school" table of the designs.
const PATHWAY: Record<string, string> = {
  "Fine Arts": "Arts & Sports Science", "Literature in English": "Social Sciences", "Fasihi ya Kiswahili": "Social Sciences",
  Arabic: "Social Sciences", "Christian Religious Education": "Social Sciences", "Business Studies": "Social Sciences",
  English: "Core subject", Kiswahili: "Core subject", "Core Mathematics": "Core subject", "Essential Mathematics": "Core subject", "Community Service Learning": "Core subject",
  "Physical Education": "Offered to all learners", ICT: "Offered to all learners",
  ...Object.fromEntries(["Sports and Recreation", "Music and Dance", "Theatre and Film"].map((s) => [s, "Arts & Sports Science"])),
  ...Object.fromEntries(["Indigenous Languages", "French", "German", "Mandarin", "Islamic Religious Education", "Hindu Religious Education", "History and Citizenship", "Geography"].map((s) => [s, "Social Sciences"])),
  ...Object.fromEntries(["Biology", "Chemistry", "Physics", "General Science", "Agriculture", "Computer Studies", "Home Science", "Aviation", "Building Construction", "Electricity", "Metalwork",
    "Power Mechanics", "Woodwork", "Media Technology", "Marine & Fisheries Technology"].map((s) => [s, "STEM"])),
};
const senior = (level: string) => ["G10", "G11", "G12"].includes(level);
const STAGE: Record<string, string> = { PP: "Pre-primary", G1: "Lower primary", G4: "Upper primary", G7: "Junior school", G10: "Senior school", DTE: "Teacher education" };
const LEVELS = ["PP1", "PP2", ...Array.from({ length: 12 }, (_, i) => `G${i + 1}`), "DTE"];
export function stageOf(level: string) {
  const n = Number(/^G(\d+)$/.exec(level)?.[1] ?? 0);
  return level === "DTE" ? STAGE.DTE : !n ? STAGE.PP : n < 4 ? STAGE.G1 : n < 7 ? STAGE.G4 : n < 10 ? STAGE.G7 : STAGE.G10;
}
/** Senior school first, then junior, primary, pre-primary and teacher education. */
const priority = (level: string) => ["Senior school", "Junior school", "Upper primary", "Lower primary", "Pre-primary", "Teacher education"].indexOf(stageOf(level));

const place = (level: string, subject: string) => ({
  pathway: senior(level) ? PATHWAY[subject] ?? null : null, track: senior(level) && subject === "Aviation" ? "Technical Studies" : null,
});
const median = (n: number[]) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)] ?? 0;

export function designSources(): DesignSource[] {
  const name = (path: string) => path.split("/").pop()!.replace(/\.(md|pdf)$/, "");
  const mirrored = juniorAndSenior.files.map((f): DesignSource => {
    const level = f.grade.replace("Grade ", "G");
    return {
      id: f.id, level, subject: f.subject, sha256: f.sha256, version: f.revision, publication: "UNCONFIRMED", origin: "TRANSCRIPTION", url: f.sourceUrl,
      official: f.officialDirectory, usageNote: TRANSCRIPTION, title: name(f.path), fetchFrom: RAW + encodeURI(f.path), ...place(level, f.subject),
    };
  });
  const more = other.files.map((f: any): DesignSource => ({
    id: f.id, level: f.level, subject: f.subject, sha256: f.sha256, version: f.version, publication: f.publication ?? "UNCONFIRMED",
    origin: f.url ? "KICD_DOWNLOAD" : "TRANSCRIPTION", url: f.url ?? BLOB + encodeURI(f.path), official: f.official,
    usageNote: f.url ? DOWNLOAD : TRANSCRIPTION, title: name(f.url ?? f.path), fetchFrom: f.url ?? RAW + encodeURI(f.path),
    grade: f.grade, pdfPages: f.pdfPages, ...place(f.level, f.subject),
  }));
  return [...mirrored, ...more].sort((a, b) => priority(a.level) - priority(b.level) || LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.subject.localeCompare(b.subject));
}
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const courseId = (level: string, subject: string) => `${level}-${slug(subject)}`;
const editionId = (s: Pick<DesignSource, "id" | "sha256">) => `${s.id}-${s.sha256.slice(0, 12)}`;

/**
 * Reads curriculum designs into the registry. Each subject is one transaction: a run that stops
 * continues where it left off, and a design already imported is skipped, so repeating is safe.
 * Everything arrives unreviewed. Source text is fetched when needed and is not kept in the repository.
 */
@Injectable()
export class DesignImportService {
  private readonly log = new Logger(DesignImportService.name);
  constructor(private readonly db: PrismaService) {}

  private async imported() {
    const rows = await this.db.curriculumImportSourceRange.findMany({ where: { fingerprint: DESIGN_SNAPSHOT }, select: { course: true, edition: true } });
    return new Set(rows.map((r) => `${r.course}|${r.edition}`));
  }
  private key = (s: DesignSource) => `${courseId(s.level, s.subject)}|${editionId(s)}`;

  async status() {
    const done = await this.imported();
    return designSources().map((s) => ({
      level: s.level, subject: s.subject, title: s.title, version: s.version, publication: s.publication, origin: s.origin,
      url: s.url, course: courseId(s.level, s.subject), imported: done.has(this.key(s)),
    }));
  }

  /** Imports the next few designs. Call it again until nothing remains. */
  async importNext(filter: { level?: string; limit?: number } = {}) {
    const done = await this.imported();
    const waiting = designSources().filter((s) => (!filter.level || s.level === filter.level) && !done.has(this.key(s)));
    const imported = [], failed: { level: string; subject: string; reason: string }[] = [], files = new Map<string, Promise<Buffer>>(), texts = new Map<string, Promise<string>>();
    for (const s of waiting.slice(0, filter.limit ?? 5)) {
      try {
        if ((await this.staged(courseId(s.level, s.subject))).some((x) => x.origin === "KICD_PREVIEW" && x.version === s.version))
          throw Error("The preview tables of this edition are already staged, so this copy would repeat them. Import the listed designs before a pack.");
        if (!files.has(s.id)) files.set(s.id, this.load(s));
        const data = await files.get(s.id)!;
        if (!texts.has(s.id)) texts.set(s.id, this.text(data));
        imported.push(await this.store(s, await texts.get(s.id)!));
      } catch (e) {
        // One unreadable document must not stop the others.
        failed.push({ level: s.level, subject: s.subject, reason: e instanceof Error ? e.message.slice(0, 300) : "Unknown error" });
      }
    }
    if (imported.length) await this.record(imported);
    return { imported, failed, remaining: waiting.length - imported.length };
  }

  /** A design that an administrator is allowed to use, for subjects without an open source. */
  async importSupplied(file: { buffer: Buffer; originalname: string }, dto: DesignUploadDto) {
    const digest = sha(file.buffer), pages = dto.pdfPages?.split("-").map(Number) as [number, number] | undefined;
    if (pages && (pages[0] < 1 || pages[1] < pages[0])) throw new BadRequestException("The page range is not valid.");
    const source: DesignSource = {
      id: `up-${digest.slice(0, 20)}`, sha256: digest, level: dto.level, subject: dto.subject.trim(), version: dto.version.trim(), publication: dto.publication,
      origin: "SUPPLIED", url: dto.sourceUrl ?? "", official: dto.sourceUrl ?? "", usageNote: dto.usageNote.trim(), title: file.originalname.slice(0, 200),
      pdfPages: pages, pathway: dto.pathway?.trim() || null, track: dto.track?.trim() || null,
    };
    if ((await this.imported()).has(this.key(source))) throw new BadRequestException("This document is already imported for this subject.");
    let result;
    try { result = await this.store(source, await this.text(file.buffer)); }
    catch (e) { throw new BadRequestException(e instanceof Error ? e.message : "The document could not be read."); }
    await this.record([result]);
    return result;
  }

  /**
   * Imports tables read from KICD's previews: a folder with a checklist (CSV), manifest.json and the tables.
   * Every design is compared with the staged copy of the same edition, so only what is missing is added.
   * Repeating it skips what is done. Nothing is approved, and existing rows and reviews are never changed.
   */
  async importPack(dir: string, checklist: string) {
    const entries = packEntries(await readFile(checklist, "utf8"), JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")));
    const done = await this.imported(), read = new Map<string, string>();
    const parsed = [];
    for (const e of entries) {
      if (!e.file) { parsed.push({ e, design: null, repeats: 0 }); continue; }
      if (!/^[\w-]+(?:\/[\w-]+)*\.md$/.test(e.file)) throw Error("The manifest names a file outside the pack.");
      if (!read.has(e.file)) read.set(e.file, await readFile(join(dir, e.file), "utf8"));
      const design = parseDesign(read.get(e.file)!, { pdfPages: e.pages, preview: true }), { kept, repeats } = withoutRepeats(design.subStrands);
      // These copies have no cover page, so "draft" can only be a word in an outcome. The checklist says which are drafts.
      parsed.push({ e, design: { ...design, draft: false, subStrands: kept }, repeats });
    }
    const results = [], failed: { level: string; subject: string; reason: string }[] = [];
    for (const { e, design, repeats } of parsed) {
      const subject = registrySubject(e.level, e.subject), course = courseId(e.level, subject), row = { level: e.level, subject: e.subject, course };
      try {
        if (!design) {
          await this.note(`${course}-preview-blocked`, `${e.level} ${subject}`, `KICD's preview of ${e.listing} could not be opened: ${e.note}.`, "Obtain the design from KICD. Any staged text for it comes from another copy.");
          results.push({ ...row, state: "BLOCKED" as const, staged: await this.db.curriculumImportCandidate.count({ where: { fingerprint: DESIGN_SNAPSHOT, course } }) });
          continue;
        }
        const data = read.get(e.file!)!, before = await this.staged(course);
        const year = /\b20[12]\d\b/.exec(e.title)?.[0] ?? before.find((x) => sameTitle(x.title, e.title))?.version ?? null;
        const source: DesignSource = {
          id: `kp-${sha(e.preview).slice(0, 20)}`, sha256: sha(data), level: e.level, subject, version: year, publication: e.draft ? "DRAFT" : "UNCONFIRMED",
          origin: "KICD_PREVIEW", url: e.preview, official: e.official, usageNote: PREVIEW, title: e.title, pdfPages: e.pages, ...place(e.level, subject),
        };
        if (done.has(this.key(source))) { results.push({ ...row, state: "SKIPPED" as const }); continue; }
        // Only the same edition is compared. Another year is another edition and is kept whole.
        const same = before.filter((x) => year && x.version === year), r = reconcile(same.flatMap((x) => x.subStrands), design.subStrands);
        const alike = parsed.filter((p) => p.design && p.e.subject === e.subject && p.e.level !== e.level);
        const extra = this.packIssues(source, e, design, r, before.filter((x) => x.version !== year).map((x) => x.version), alike.map((p) => ({ level: p.e.level, design: p.design! })));
        const stored = await this.store(source, data, { ...design, subStrands: r.add, missing: [], listed: [] }, extra);
        results.push({ ...row, state: "IMPORTED" as const, read: design.subStrands.reduce((n, x) => n + x.outcomes.length, 0), added: stored.outcomes, subStrands: stored.subStrands, duplicates: r.duplicates + repeats, conflicts: r.conflicts.length, flagged: stored.incomplete });
      } catch (error) {
        failed.push({ level: e.level, subject: e.subject, reason: error instanceof Error ? error.message.slice(0, 300) : "Unknown error" });
      }
    }
    const added = results.flatMap((x) => (x.state === "IMPORTED" ? [{ subStrands: x.subStrands, outcomes: x.added }] : []));
    if (added.length) await this.record(added);
    return { results, failed };
  }

  private async staged(course: string) {
    const f = { fingerprint: DESIGN_SNAPSHOT };
    const ranges = await this.db.curriculumImportSourceRange.findMany({ where: { ...f, course }, select: { edition: true } });
    const editions = await this.db.curriculumImportEdition.findMany({ where: { ...f, id: { in: ranges.map((r) => r.edition) } } });
    const subs = await this.db.curriculumImportSubStrand.findMany({ where: { ...f, course }, orderBy: { ordinal: "asc" } });
    const outcomes = await this.db.curriculumImportCandidate.findMany({ where: { ...f, course }, orderBy: { ordinal: "asc" }, select: { sub_strand: true, action_hint: true } });
    const of = new Map<string, string[]>();
    for (const o of outcomes) if (o.sub_strand) (of.get(o.sub_strand) ?? of.set(o.sub_strand, []).get(o.sub_strand)!).push(o.action_hint);
    return editions.map((e) => ({
      title: e.drive_title ?? "", version: e.version, origin: e.source_state,
      subStrands: subs.filter((s) => s.edition === e.id).map((s) => ({ strand: s.strand, name: s.name, number: s.number, problems: s.problems, outcomes: of.get(s.id) ?? [] })),
    }));
  }

  private packIssues(s: DesignSource, e: PackEntry, d: ParsedDesign, r: ReturnType<typeof reconcile>, others: (string | null)[], alike: { level: string; design: ParsedDesign }[]) {
    const at = `${courseId(s.level, s.subject)}-${editionId(s)}`, area = `${s.level} ${s.subject}`, count = d.subStrands.length;
    const issue = (kind: string, concern: string, resolution: string) => ({ id: `${at}-${kind}`, source_area: area, concern: concern.slice(0, 2000), resolution });
    const gaps = numberGaps(d.subStrands.map((x) => x.number)), titled = /grade?i?\s*(\d{1,2})\b(?!\s*-\s*\d\b)/i.exec(e.title)?.[1];
    const usual = median(alike.filter((x) => stageOf(x.level) === stageOf(s.level)).map((x) => x.design.subStrands.length));
    const mine = new Set(d.subStrands.flatMap((x) => x.outcomes.map(outcomeKey)));
    const copies = alike.filter((x) => { const o = x.design.subStrands.flatMap((y) => y.outcomes); return o.length > 10 && o.filter((y) => mine.has(outcomeKey(y))).length > 0.6 * o.length; });
    return [
      ...(gaps.length ? [issue("gaps", `The numbering skips ${gaps.join(", ")}. The text may be missing, or numbered differently in the design.`, "Check these numbers in the KICD preview.")] : []),
      ...(usual && count < 0.6 * usual ? [issue("short", `Only ${count} sub-strands were read; other grades of this subject have about ${usual}.`, "Compare with the KICD preview and add what is missing.")] : []),
      ...(titled && e.level !== `G${titled}` && !e.pages ? [issue("grade", `Listed for ${e.level}, but the file is named "${e.title}".`, "Confirm the grade before approving the edition.")] : []),
      ...copies.map((x) => issue(`same-${x.level}`, `Most outcomes are the same as in ${x.level} ${s.subject}.`, "Check that KICD published the right document for both grades.")),
      ...(others.length ? [issue("edition", `Another edition of this subject is staged (${others.map((v) => v ?? "year unknown").join(", ")}).`, "Approve the current edition only.")] : []),
      ...(r.cleaner.length ? [issue("cleaner", `A clearer copy was added for: ${r.cleaner.join("; ")}.`, "Approve the clearer copy and reject the earlier one.")] : []),
      ...(r.notInPack.length ? [issue("absent", `Staged earlier but not found in KICD's preview: ${r.notInPack.join("; ")}.`, "Check whether the headings differ or the preview text is incomplete.")] : []),
      ...r.conflicts.map((c, i) => issue(`conflict-${i + 1}`,
        `${c.subStrand}: ${[...c.reworded.map((x) => `staged "${x.staged}", preview "${x.incoming}"`), ...c.stagedOnly.map((x) => `only in the staged copy "${x}"`)].join("; ")}.`,
        "Compare with the KICD preview and correct the staged outcome if needed.")),
    ];
  }

  private async note(id: string, source_area: string, concern: string, resolution: string) {
    await this.db.curriculumImportSnapshot.createMany({ data: [{ fingerprint: DESIGN_SNAPSHOT }], skipDuplicates: true });
    await this.db.curriculumImportIssue.createMany({ data: [{ fingerprint: DESIGN_SNAPSHOT, id, source_area, concern, resolution }], skipDuplicates: true });
  }

  private async load(s: DesignSource): Promise<Buffer> {
    const prepared = s.origin === "TRANSCRIPTION" ? await readFile(join(process.cwd(), "dist/curriculum-data", `${s.id}.md`)).catch(() => null) : null;
    if (prepared && sha(prepared) === s.sha256) return prepared;
    const url = new URL(s.fetchFrom!);
    if (url.protocol !== "https:" || !HOSTS.includes(url.hostname)) throw Error("The source address is not allowed.");
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000), redirect: "error" });
    if (!response.ok) throw Error(`The source answered ${response.status}.`);
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) throw Error("The source is too large.");
    const data = Buffer.from(await response.arrayBuffer());
    if (sha(data) !== s.sha256) throw Error("The document has changed since it was checked. Check the new edition before importing it.");
    return data;
  }

  private async text(data: Buffer) {
    if (data.subarray(0, 5).toString("latin1") !== "%PDF-") return data.toString("utf8");
    const { markdown, characters } = await pdfToDesignMarkdown(data);
    if (characters < 500) throw Error("This PDF holds page images without readable text.");
    return markdown;
  }

  /** Only complete sub-strands are stored; an unreadable document is refused rather than half recorded. */
  async store(s: DesignSource, markdown: string, compared?: ParsedDesign, notes: ReturnType<DesignImportService["issues"]> = []) {
    const design = compared ?? parseDesign(markdown, { grade: s.grade, pdfPages: s.pdfPages });
    const readable = design.subStrands.filter((x) => x.outcomes.length);
    if (!readable.length && !compared) throw Error("No sub-strand with learning outcomes could be read from this document.");
    const f = { fingerprint: DESIGN_SNAPSHOT }, course = courseId(s.level, s.subject), edition = editionId(s);
    const issues = [...this.issues(s, design), ...notes];
    const lines = markdown.split(/\r?\n/), { pages, count } = pageOfLine(lines, s.origin === "KICD_PREVIEW");
    const numbered = [...new Set(readable.map((x) => x.firstPage))];
    const pageText = (n: number | null) => sha(n === null ? markdown : lines.filter((_, i) => pages[i] === n).join("\n"));

    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum-designs'))`;
      const again = await tx.curriculumImportSourceRange.count({ where: { ...f, course, edition } });
      if (again) throw Error("This document was imported a moment ago by another run.");
      const skipDuplicates = true;
      await tx.curriculumImportSnapshot.createMany({ data: [f], skipDuplicates });
      await tx.curriculumImportLevel.createMany({ data: LEVELS.map((code, i) => ({ ...f, code, stage: stageOf(code), sort_order: i + 1 })), skipDuplicates });
      await tx.curriculumImportSubject.createMany({ data: [{ ...f, id: slug(s.subject), label: s.subject, domain: s.level === "DTE" ? "Teacher education" : "School" }], skipDuplicates });
      await tx.curriculumImportCourse.createMany({ data: [{ ...f, id: course, level: s.level, subject: slug(s.subject), pathway: s.pathway, track: s.track }], skipDuplicates });
      await tx.curriculumImportDocument.createMany({ data: [{ ...f, id: s.id, preview_url: s.url }], skipDuplicates });
      if (s.official) await tx.curriculumImportListing.createMany({
        data: [{ ...f, id: `${s.id}-${course}`, source_url: s.official, source_label: `${s.level} ${s.subject}`, category: stageOf(s.level), document: s.id }], skipDuplicates,
      });
      await tx.curriculumImportEdition.createMany({
        data: [{
          ...f, id: edition, document: s.id, drive_title: s.title, pages: count || null, preview_hash: s.sha256, source_state: s.origin,
          version: s.version, publication: s.publication, usage_note: s.usageNote,
        }], skipDuplicates,
      });
      await tx.curriculumImportPage.createMany({
        data: numbered.map((n) => ({ ...f, edition, page_no: n ?? 1, kind: n === null ? "UNNUMBERED" : "TABLE", text_hash: pageText(n) })), skipDuplicates,
      });
      const known = readable.flatMap((x) => (x.firstPage ? [x.firstPage, x.lastPage ?? x.firstPage] : []));
      await tx.curriculumImportSourceRange.create({ data: { ...f, course, edition, first_page: known.length ? Math.min(...known) : s.pdfPages?.[0] ?? 1, last_page: known.length ? Math.max(...known) : s.pdfPages?.[1] ?? null } });
      const subId = (i: number) => `${course}-${edition}-${i + 1}`;
      await tx.curriculumImportSubStrand.createMany({
        data: readable.map((x, i) => ({
          ...f, id: subId(i), course, edition, ordinal: i + 1, number: x.number, strand: x.strand, name: x.subStrand, guidance: x.guidance as Prisma.InputJsonObject,
          first_page: x.firstPage, last_page: x.lastPage, problems: x.problems,
        })),
      });
      await tx.curriculumImportCandidate.createMany({
        data: readable.flatMap((x, i) => x.outcomes.map((outcome, k) => ({
          ...f, id: `${subId(i)}-${k + 1}`, course, edition, sub_strand: subId(i), page_no: x.firstPage ?? 1, ordinal: (i + 1) * 100 + k, action_hint: outcome, source_fingerprint: sha(outcome),
        }))),
      });
      await tx.curriculumImportIssue.createMany({ data: issues.map((x) => ({ ...f, ...x })), skipDuplicates });
    }, { timeout: 60_000, maxWait: 30_000 });
    return {
      level: s.level, subject: s.subject, course, edition, strands: new Set(readable.map((x) => x.strand)).size, subStrands: readable.length,
      outcomes: readable.reduce((n, x) => n + x.outcomes.length, 0), incomplete: readable.filter((x) => x.problems.length).length, missing: design.missing,
    };
  }

  private issues(s: DesignSource, d: ParsedDesign) {
    const at = `${courseId(s.level, s.subject)}-${editionId(s)}`, area = `${s.level} ${s.subject}`;
    const unread = d.subStrands.filter((x) => !x.outcomes.length).map((x) => x.subStrand);
    const draft = d.draft && s.publication !== "DRAFT";
    return [
      ...(d.missing.length ? [{ id: `${at}-missing`, source_area: area, concern: `The document lists sub-strands it does not contain: ${d.missing.join(", ")}.`.slice(0, 2000), resolution: "Obtain the complete design. Nothing was filled in." }] : []),
      ...(unread.length ? [{ id: `${at}-unread`, source_area: area, concern: `No outcomes could be read for: ${unread.join("; ")}.`.slice(0, 2000), resolution: "Read these in the source and enter them by hand." }] : []),
      ...(d.problems.length ? [{ id: `${at}-rows`, source_area: area, concern: `${d.problems.length} table row(s) could not be placed. ${d.problems.slice(0, 5).join(" ")}`.slice(0, 2000), resolution: "Compare these sub-strands with the source." }] : []),
      ...(draft ? [{ id: `${at}-draft`, source_area: area, concern: "The document calls itself a draft.", resolution: "Confirm its status before approving the edition." }] : []),
      ...(s.publication === "SUPERSEDED" ? [{ id: `${at}-old`, source_area: area, concern: `This ${s.version} edition was revised later.`, resolution: "Replace it with the current design when a permitted copy is available." }] : []),
    ];
  }

  private async record(imported: { subStrands: number; outcomes: number }[]) {
    const counts = { designs: imported.length, sub_strands: imported.reduce((n, x) => n + x.subStrands, 0), outcomes: imported.reduce((n, x) => n + x.outcomes, 0) };
    await this.db.curriculumImportRun.create({ data: { fingerprint: DESIGN_SNAPSHOT, counts } });
    this.log.log(`Imported ${counts.designs} curriculum designs: ${counts.sub_strands} sub-strands, ${counts.outcomes} outcomes, all unreviewed.`);
  }
}
