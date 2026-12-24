import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DESIGN_SNAPSHOT, DesignImportService } from "./design-import.service";
import { numberGaps, packEntries, readCsv, reconcile, registrySubject, withoutRepeats } from "./design-pack";
import { parseDesign, splitHeadings } from "./design-parser";
import { CurriculumReviewService } from "./review.service";

// Every curriculum text here is an INVENTED TEST FIXTURE.
const HEAD = "| Strand | Sub Strand | Specific Learning Outcomes | Suggested Learning Experiences | Suggested Key Inquiry Questions |";
const row = (strand: string, sub: string, outcomes: string[]) =>
  `${HEAD}\n| ${strand} | ${sub} | By the end of the sub strand, the learner should be able to: ${outcomes.map((o, i) => `${"abcdef"[i]})${o}`).join(", ")}. | The learner tries the fixture task. | Why a fixture? |`;
const sub = (subStrand: string, outcomes: string[], extra: object = {}) =>
  ({ strand: "1.0 Fixture", subStrand, number: /^[\d.]+/.exec(subStrand)?.[0] ?? null, outcomes, guidance: {}, firstPage: 1, lastPage: 1, problems: [] as string[], ...extra });
const staged = (name: string, outcomes: string[], problems: string[] = []) => ({ strand: "1.0 Fixture", name, number: /^[\d.]+/.exec(name)?.[0] ?? null, outcomes, problems });

describe("Tables read from an online preview", () => {
  it("puts a heading back in its own column only where the printed numbers prove it", () => {
    expect(splitHeadings("1.0 Fixtures 1.3 Folding", "")).toEqual(["1.0 Fixtures", "1.3 Folding"]);
    expect(splitHeadings("2.2 Fixtures 2.2.1 Careful", "Folding: Paper")).toEqual(["2.2 Fixtures", "2.2.1 Careful Folding: Paper"]);
    expect(splitHeadings("1.2 Fixtures 1.2.1Quick", "Folding")).toEqual(["1.2 Fixtures", "1.2.1 Quick Folding"]);
    for (const same of [["1.0 Fixtures", "1.3 Folding"], ["1.0 Fixtures 2.3 Folding", ""], ["Fixtures of 2024", "Folding"], ["1.0 Fixtures 1.3 Folding", "1.4 Cutting"]] as [string, string][])
      expect(splitHeadings(...same)).toEqual(same);
  });
  it("starts a new sub-strand for a misplaced heading, and marks what it cannot prove", () => {
    const text = ["<!-- page 1 -->", row("1.0 Fixtures", "1.1 Cutting (3 hours)", ["cut a fixture square", "name the fixture edges"]), "<!-- page 2 -->", row("1.0 Fixtures 1.2 Folding", "", ["fold a fixture square", "describe the fixture fold"]),
      "<!-- page 3 -->", row("1.0 Fixtures", "2.4 Gluing", ["glue two fixture squares", "test the fixture joint"])].join("\n");
    const [a, b, c] = parseDesign(text, { preview: true }).subStrands;
    expect(a).toMatchObject({ subStrand: "1.1 Cutting", outcomes: ["cut a fixture square", "name the fixture edges"], guidance: { lessonAllocation: "3 hours" }, problems: [] });
    expect(b).toMatchObject({ strand: "1.0 Fixtures", subStrand: "1.2 Folding", number: "1.2", firstPage: 2, problems: [] });
    expect(c.problems).toEqual([expect.stringMatching(/does not belong/)]);
  });
  it("finds skipped numbers and repeated rows", () => {
    expect(numberGaps(["1.1", "1.2", "1.4", "3.1"])).toEqual(["2.0", "1.3"]);
    const twice = withoutRepeats([sub("1.1 Cutting", ["cut a fixture"]), sub("1.1 Cutting", ["cut a fixture"]), sub("1.2 Folding", ["cut a fixture"])]);
    expect([twice.repeats, twice.kept.length]).toEqual([1, 2]);
  });
  it("reads the checklist and refuses one that disagrees with the manifest", () => {
    expect(readCsv('\uFEFFa,b\r\n"x, ""y""",z\r\n1,\r\n')).toEqual([{ a: 'x, "y"', b: "z" }, { a: "1", b: "" }]);
    const csv = (preview: string, pages: string) => `Level,Subject,KICD listing,Index,Preview,Pages,Package file,Note\nG1,A,L1,i,${preview},${pages},tables/1.md,\nG2,A,L2,i,${preview},3–4,tables/1.md,`;
    const manifest = [{ file: "tables/1.md", title: "Fixture.pdf - Google Drive", url: "u", draftDetected: false }];
    expect(packEntries(csv("u", "1–2"), manifest).map((e) => [e.title, e.pages])).toEqual([["Fixture", [1, 2]], ["Fixture", [3, 4]]]);
    expect(() => packEntries(csv("other", "1–2"), manifest)).toThrow(/different documents/);
    expect(() => packEntries(csv("u", "—"), manifest)).toThrow(/page range/);
    expect([registrySubject("G8", "Creative Arts and Sports"), registrySubject("G11", "Core Mathematics"), registrySubject("DTE", "Indigenous Language")]).toEqual(["Creative Arts", "Core Mathematics", "Indigenous Language"]);
  });
  it("adds only what the staged copy lacks and reports different wording", () => {
    const r = reconcile(
      [staged("1.1 Cutting", ["cut a fixture square neatly", "name the four fixture edges in order", "value sharp fixture tools"]), staged("1.2 Folding", ["fold a fix"], ["cut off"]), staged("1.9 Old", ["polish an antique brass fixture"])],
      [sub("1.1. Cutting", ["cut a fixture  square, neatly", "name the four fixture edges in any order", "store leftover paper for another day"]), sub("1.2 Folding", ["fold a fixture square"]), sub("1.3 Gluing", ["glue two pieces of card together"])],
    );
    expect(r.duplicates).toBe(1);
    expect(r.conflicts).toEqual([{ subStrand: "1.1 Cutting", reworded: [{ staged: "name the four fixture edges in order", incoming: "name the four fixture edges in any order" }], stagedOnly: ["value sharp fixture tools"] }]);
    expect(r.add.map((s) => [s.subStrand, s.outcomes, s.problems.length])).toEqual([["1.1 Cutting", ["store leftover paper for another day"], 1], ["1.2 Folding", ["fold a fixture square"], 0], ["1.3 Gluing", ["glue two pieces of card together"], 0]]);
    expect([r.cleaner, r.notInPack]).toEqual([["1.2 Folding"], ["1.9 Old"]]);
  });
});

const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
(DATABASE ? describe : describe.skip)("Importing a pack", () => {
  let db: PrismaClient;
  afterAll(() => db?.$disconnect());
  it("compares with the staged edition, keeps its reviews, and repeats without adding anything", async () => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
    const designs = new DesignImportService(db as any), reviews = new CurriculumReviewService(db as any), f = { fingerprint: DESIGN_SNAPSHOT };
    const tag = randomUUID().slice(0, 8), subject = `Fixture ${tag}`, course = `G10-fixture-${tag}`, blocked = `Blocked ${tag}`, dir = mkdtempSync(join(tmpdir(), "pack-"));
    const first = await designs.importSupplied(
      { buffer: Buffer.from(row("1.0 Fixtures", "1.1 Cutting", ["cut a fixture square", "name the fixture edges"]).replace(/\)(?=[a-z])/g, ") ")), originalname: "f.md" },
      { level: "G10", subject, version: "2025", publication: "UNCONFIRMED", usageNote: "Invented fixture for a test database." } as any);
    const school = await db.school.create({ data: { name: "Pack", code: `PK${tag}` } }), admin = await db.user.create({ data: { name: "Admin", role: "PLATFORM_ADMIN", schoolId: school.id } });
    const outcome = await db.curriculumImportCandidate.findFirstOrThrow({ where: { ...f, course } });
    await reviews.decide({ ...f, type: "CANDIDATE", id: outcome.id, action: "REJECT", reason: "Fixture decision", expectedVersion: 0 } as any, admin as any);

    mkdirSync(join(dir, "tables"));
    writeFileSync(join(dir, "tables/1.md"), ["<!-- page 1 -->", row("1.0 Fixtures", "1.1 Cutting", ["cut a fixture square", "name the fixture edges"]), "<!-- page 2 -->", row("1.0 Fixtures 1.2 Folding", "", ["fold a draft fixture", "describe the fixture fold"])].join("\n"));
    writeFileSync(join(dir, "manifest.json"), JSON.stringify([{ file: "tables/1.md", title: `Fixture ${tag} Grade 10 - July 2025.pdf - Google Drive`, url: `https://example.test/${tag}`, draftDetected: false }]));
    writeFileSync(join(dir, "list.csv"), `Level,Subject,KICD listing,Index,Preview,Pages,Package file,Note\nG10,${subject},Grade 10 ${subject},https://example.test,https://example.test/${tag},1–2,tables/1.md,Unverified\nG10,${blocked},Grade 10 ${blocked},https://example.test,https://example.test/b,—,Missing,Preview blocked (403)\n`);
    const before = await db.curriculumReview.findMany({ orderBy: { id: "asc" } }), run = () => designs.importPack(dir, join(dir, "list.csv"));
    expect(await run()).toMatchObject({ failed: [], results: [{ state: "IMPORTED", read: 4, duplicates: 2, added: 2, subStrands: 1, conflicts: 0, flagged: 0 }, { state: "BLOCKED", staged: 0 }] });
    expect((await run()).results.map((r) => r.state)).toEqual(["SKIPPED", "BLOCKED"]);

    expect(await db.curriculumReview.findMany({ orderBy: { id: "asc" } })).toEqual(before);
    const stored = await db.curriculumImportCandidate.findMany({ where: { ...f, course }, orderBy: { action_hint: "asc" } });
    expect(stored.map((c) => c.action_hint)).toEqual(["cut a fixture square", "describe the fixture fold", "fold a draft fixture", "name the fixture edges"]);
    const edition = await db.curriculumImportEdition.findFirstOrThrow({ where: { ...f, id: { not: first.edition }, ranges: { some: { course } } } });
    expect(edition).toMatchObject({ version: "2025", publication: "UNCONFIRMED", source_state: "KICD_PREVIEW" });
    expect(await db.curriculumImportDocument.findFirst({ where: { ...f, id: edition.document } })).toMatchObject({ preview_url: `https://example.test/${tag}` });
    expect(await db.curriculumImportIssue.count({ where: { ...f, source_area: `G10 ${subject}`, id: { contains: "-draft" } } })).toBe(0);
    expect(await db.curriculumImportIssue.count({ where: { ...f, source_area: `G10 ${blocked}` } })).toBe(1);
  });
});
