import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { guidanceGaps, unsuitable } from "./alignment.policy";
import { CurriculumAutoApproveService } from "./auto-approve.service";
import { DESIGN_SNAPSHOT, DesignImportService } from "./design-import.service";
import { CurriculumEligibilityService } from "./eligibility.service";
import { CurriculumReviewService, rightsHolder } from "./review.service";
import { compareOutcomes, findSubStrand, sameSubStrand, settledProblems, SUPPLEMENT_COLUMNS, supplementEntries } from "./supplement.policy";
import { SupplementService } from "./supplement.service";

// Every curriculum text here is an INVENTED TEST FIXTURE.
const csv = (rows: Partial<Record<(typeof SUPPLEMENT_COLUMNS)[number], string>>[]) =>
  [SUPPLEMENT_COLUMNS.join(","), ...rows.map((r) => SUPPLEMENT_COLUMNS.map((c) => `"${(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
const line = { level: "G10", subject: "Fixture", number: "1.1", sub_strand: "Cutting", source: "Fixture design", pages: "3", origin: "KICD" };

describe("Supplementary curriculum information", () => {
  it("gathers one entry per sub-strand and reports faulty lines without importing them", () => {
    const { entries, faults } = supplementEntries(csv([
      { ...line, field: "values", text: "Care" }, { ...line, field: "outcomes", text: "a) cut a fixture square\nb) name the edges", settles: "x-gaps|y" },
      { ...line, field: "values", text: "Again" }, { ...line, field: "mood", text: "x" }, { ...line, field: "values", text: "x", origin: "BLOG" }, { ...line, field: "values", text: "x", pages: "" },
    ]));
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ fields: { values: { text: "Care" } }, outcomes: ["cut a fixture square", "name the edges"], settles: ["x-gaps", "y"] });
    expect(faults).toEqual([expect.stringMatching(/given twice/), expect.stringMatching(/unknown field/), expect.stringMatching(/no recorded permission/), expect.stringMatching(/pages missing/)]);
  });
  it("never guesses which sub-strand is meant", () => {
    const all = [["1", "1.1", "1.1 Cutting"], ["2", "1.2", "1.2 Folding"], ["3", "1.2", "1.2 Gluing"]].map(([id, number, name]) => ({ id, edition: "e", number, name }));
    const find = (number: string | null, title: string, record: string | null = null) => { const r = findSubStrand(all, { number, title, record }); return typeof r === "string" ? r : r.id; };
    expect([find("1.1", "Cutting"), find("1.2", ""), find("1.2", "Gluing"), find("1.1", "Painting"), find("9.9", "Cutting"), find(null, "", "3"), find(null, "", "4")]).toEqual(["1", "AMBIGUOUS", "3", "TITLE_DIFFERS", "NOT_FOUND", "3", "NOT_FOUND"]);
    const same = (a: string, b: string) => sameSubStrand({ number: a.split(" ")[0], name: a }, { number: b.split(" ")[0], name: b });
    expect([same("1.3 Imitative speaking", "1.5 Imitative speaking"), same("1.6 Imitative speaking", "1.6 Reading aloud"), same("1.1 Cutting", "1.1 Cutting (3 lessons)")]).toEqual([false, false, true]);
  });
  it("corrects, adds and sets aside without repeating an outcome", () => {
    const r = compareOutcomes([{ id: "1", text: "cut a fixture  square." }, { id: "2", text: "name the four fixture" }, { id: "3", text: "page 14 heading" }], ["cut a fixture square", "name the four fixture edges in order", "store the leftover paper safely"]);
    expect(r).toEqual({ kept: 1, reworded: [{ id: "2", from: "name the four fixture", to: "name the four fixture edges in order" }], added: ["store the leftover paper safely"], surplus: [{ id: "3", text: "page 14 heading" }] });
  });
  it("settles a heading problem only with a heading, and a list problem only with the full list", () => {
    const problems = ["The sub-strand heading could not be read.", "An outcome looks cut off or mixed with other text."], heading = { strand: { text: "s", replace: false }, subStrand: { text: "t", replace: false } };
    expect(settledProblems(problems, { fields: heading, outcomes: null })).toEqual([problems[0]]);
    expect(settledProblems(problems, { fields: {}, outcomes: ["cut a square"] })).toEqual([problems[1]]);
  });
  it("offers observation instead of written examinations in pre-primary only", () => {
    expect([unsuitable("EXAMINATIONS", "PP1"), unsuitable("MARKING_GUIDES", "PP2")]).toEqual([expect.stringMatching(/observation/), expect.stringMatching(/observation/)]);
    expect([unsuitable("ASSESSMENT_RUBRICS", "PP1"), unsuitable("PRACTICAL_ACTIVITY", "PP2"), unsuitable("EXAMINATIONS", "G1"), unsuitable("MOCK_EXAMINATIONS", "DTE")]).toEqual([null, null, null, null]);
    expect([guidanceGaps("EXAMINATIONS", {}).required, guidanceGaps("EXAMINATIONS", { assessmentRubric: "x" }).required]).toEqual([["assessmentGuidance"], []]);
  });
  it("keeps what an assessment text covers without calling it missing", () => {
    const { entries, faults } = supplementEntries(csv([{ ...line, field: "assessment_rubric", text: "Cuts: always | often" }, { ...line, field: "assessment_scope", text: "Printed once for the whole strand." }]));
    expect([entries[0].fields.assessmentScope.text, faults]).toEqual(["Printed once for the whole strand.", []]);
    expect(Object.values(guidanceGaps("EXAMINATIONS", {})).flat()).not.toContain("assessmentScope");
  });
  it("uses KICD's own copy of an approved outcome instead of repeating it from a transcription", async () => {
    const row = (source_state: string, subStrand: string, outcome: string, version = "2025") => ({ fingerprint: "f", course: "c", source_subject: "Fixture", source_state, subStrand, outcome, edition_details: { version } });
    const rows = [row("TRANSCRIPTION", "1.1 Cutting", "Cut a square."), row("KICD_PREVIEW", "1.1 Cutting: paper", "cut a square"), row("TRANSCRIPTION", "1.1 Cutting", "name the edges"), row("TRANSCRIPTION", "1.1 Cutting", "cut a square", "2024"), row("TRANSCRIPTION", "1.2 Folding", "cut a square")];
    const found = await new CurriculumEligibilityService({ $queryRaw: async () => rows, curriculumImportCourse: { findMany: async () => [{ id: "fixture", subject_ref: { label: "Fixture" } }] } } as any).approved({ audience: "SCHOOL", level: "G10", subject: "Fixture" } as any);
    expect(found.map((o) => [o.subStrand, o.outcome, (o.edition_details as any).version])).toEqual([["1.1 Cutting: paper", "cut a square", "2025"], ["1.1 Cutting", "name the edges", "2025"], ["1.1 Cutting", "cut a square", "2024"], ["1.2 Folding", "cut a square", "2025"]]);
    expect(found[0]).not.toHaveProperty("source_state");
  });
  it("asks the right holder for permission", () =>
    expect(["KICD_PREVIEW", "KICD_DOWNLOAD", "TRANSCRIPTION", "SUPPLIED"].map(rightsHolder)).toEqual(["KICD", "KICD", "TRANSCRIBER", "OWNER"]));
});

const DATABASE = process.env.CURRICULUM_REVIEW_TEST_DATABASE_URL;
(DATABASE ? describe : describe.skip)("Supplements, rights and shared review", () => {
  let db: PrismaClient;
  beforeAll(() => {
    const url = new URL(DATABASE!);
    if (url.hostname !== "127.0.0.1" || !/^\/curriculum_\w*test$/.test(url.pathname)) throw Error("Use a disposable local curriculum_*test database");
    db = new PrismaClient({ datasources: { db: { url: DATABASE! } } });
  });
  afterAll(() => db?.$disconnect());
  it("adds information once, keeps people's decisions, and approves only what is checked and permitted", async () => {
    const designs = new DesignImportService(db as any), reviews = new CurriculumReviewService(db as any), supplements = new SupplementService(db as any), f = { fingerprint: DESIGN_SNAPSHOT };
    const tag = randomUUID().slice(0, 8), subject = `Extra ${tag}`, course = `G10-extra-${tag}`;
    const table = (sub: string, outcomes: string) => `| Strand | Sub Strand | Specific Learning Outcomes | Suggested Learning Experiences | Suggested Key Inquiry Questions |\n| 1.0 Fixtures | ${sub} | By the end of the sub strand, the learner should be able to: ${outcomes}. | The learner tries fixture task ${tag}. | Why a fixture? |`;
    const { edition } = await designs.importSupplied(
      { buffer: Buffer.from([table("1.1 Cutting", "a) cut a fixture square, b) name the four fixture, c) value sharp fixture tools"), table("1.2 Folding", "a) fold a fixture square, b) describe the fixture fold")].join("\n\n")), originalname: "f.md" },
      { level: "G10", subject, version: "2025", publication: "UNCONFIRMED", usageNote: "Invented fixture for a test database." } as any);
    const school = await db.school.create({ data: { name: "Extra", code: `SX${tag}` } }), admin = (await db.user.create({ data: { name: "Admin", role: "PLATFORM_ADMIN", schoolId: school.id } })) as any;
    const candidates = () => db.curriculumImportCandidate.findMany({ where: { ...f, course }, include: { review: { include: { events: true } } }, orderBy: { ordinal: "asc" } });
    const original = await candidates(), tools = original.find((c) => /value sharp/.test(c.action_hint))!;
    await reviews.decide({ ...f, type: "CANDIDATE", id: tools.id, action: "REJECT", reason: "Fixture decision", expectedVersion: 0 } as any, admin);

    const at = { level: "G10", subject, source: "Fixture design", url: "https://example.test/f", origin: "ORGANISATION" };
    const file = csv([
      { ...at, number: "1.1", sub_strand: "Cutting", pages: "3-4", field: "outcomes", text: "a) cut a fixture square\nb) name the four fixture edges\nc) store the leftover paper safely\nd) value sharp fixture tools" },
      { ...at, number: "1.1", sub_strand: "Cutting", pages: "3-4", field: "community_service", text: "Teach a neighbour." },
      { ...at, number: "1.1", sub_strand: "Cutting", pages: "3-4", field: "learning_experiences", text: "Something else." },
      { ...at, number: "1.3", sub_strand: "Gluing", pages: "5", field: "strand", text: "1.0 Fixtures" }, { ...at, number: "1.3", sub_strand: "Gluing", pages: "5", field: "sub_strand_title", text: "1.3 Gluing" },
      { ...at, number: "1.3", sub_strand: "Gluing", pages: "5", field: "outcomes", text: "glue two fixture squares\ntest the fixture joint" },
      { ...at, number: "7.7", sub_strand: "Unknown", pages: "5", field: "values", text: "Care" },
    ]);
    const trial = await supplements.import(file, admin, false);
    expect(trial.results.map((r) => r.state)).toEqual(["APPLIED", "ADDED", "NOT_FOUND"]);
    expect(await candidates()).toHaveLength(original.length);
    const done = await supplements.import(file, admin, true);
    expect(done.results[0]).toMatchObject({ fields: ["communityService"], conflicts: ["learningExperiences"], reworded: 1, added: 1, removed: 0, reviewed: 1 });
    expect((await supplements.import(file, admin, true)).results.map((r) => r.state)).toEqual(["ALREADY_IMPORTED", "ALREADY_IMPORTED", "NOT_FOUND"]);

    const now = await candidates(), text = (c: (typeof now)[number]) => (c.review?.details as any)?.outcome ?? c.action_hint;
    expect(now).toHaveLength(original.length + 3);
    expect(now.filter((c) => c.review?.status !== "REJECTED").map(text)).toEqual(expect.arrayContaining(["cut a fixture square", "name the four fixture edges", "store the leftover paper safely", "glue two fixture squares"]));
    expect(now.find((c) => c.id === tools.id)!.review).toMatchObject({ status: "REJECTED", reason: "Fixture decision", version: 1 });
    expect(now.some((c) => c.review?.status === "APPROVED")).toBe(false);
    const fixed = now.find((c) => text(c) === "name the four fixture edges")!;
    expect([fixed.action_hint, fixed.review!.status, fixed.review!.events.map((e) => e.action)]).toEqual(["name the four fixture", "PENDING", ["CORRECT"]]);
    const added = await db.curriculumSupplement.findFirstOrThrow({ where: { ...f, sub_strand: fixed.sub_strand! } });
    await expect(db.curriculumSupplement.update({ where: { id: added.id }, data: { note: "changed" } })).rejects.toThrow();

    // Permission says nothing about academic quality, and quality says nothing about permission.
    const scope = { ...f, course, action: "APPROVE" as const, sources: "yes" as const }, count = () => reviews.subjectCount(scope as any);
    expect(await count()).toMatchObject({ ready: 0, excluded: { RIGHTS_NOT_RECORDED: 7 } });
    expect(await reviews.subjectCount({ ...scope, held: "yes" } as any)).toMatchObject({ ready: 0, excluded: { RIGHTS_NOT_RECORDED: 7 } });
    await expect(reviews.decide({ ...f, type: "EDITION", id: edition, action: "CONFIRM_RIGHTS", rightsHolder: "KICD", rightsScope: "All online resources", reason: "A letter is on file", expectedVersion: 0 } as any, admin)).rejects.toThrow(/owner/);
    await reviews.decide({ ...f, type: "EDITION", id: edition, action: "CONFIRM_RIGHTS", rightsHolder: "OWNER", rightsScope: "This fixture only", reason: "The organisation wrote it", expectedVersion: 0 } as any, admin);
    expect(await db.curriculumReview.findFirstOrThrow({ where: { ...f, edition_id: edition } })).toMatchObject({ status: "PENDING", rights_confirmed: true, details: { rightsHolder: "OWNER" } });
    expect(await reviews.subjectCount({ ...scope, sources: undefined } as any)).toMatchObject({ ready: 0, excluded: { SOURCE_NOT_APPROVED: 7 } });
    // A shared decision leaves out what a person must look at: no assessment information, a single reading, or a draft source.
    expect(await count()).toMatchObject({ ready: 0, excluded: { NO_ASSESSMENT: 7 } });
    const rubric = (number: string, sub_strand: string, note = "") => ({ ...at, number, sub_strand, pages: "6", field: "assessment_rubric", text: `Rubric for ${sub_strand}`, note });
    await supplements.import(csv([rubric("1.1", "Cutting"), rubric("1.2", "Folding"), rubric("1.3", "Gluing", "Read once; no second copy was available to compare it with.")]), admin, true);
    expect(await count()).toMatchObject({ ready: 5, excluded: { READ_ONCE: 2 } });
    expect((await reviews.batches(f.fingerprint, "G10")).find((b) => b.course === course)).toMatchObject({ subject, ready: 5, waiting: 7, excluded: { READ_ONCE: 2 } });
    await db.curriculumReview.updateMany({ where: { ...f, edition_id: edition }, data: { details: { rightsHolder: "OWNER", publication: "DRAFT" } } });
    expect(await count()).toMatchObject({ ready: 0, excluded: { DRAFT_SOURCE: 7 } });
    // The platform owner may accept every document held, drafts and single readings included. Permission and open problems still count.
    expect(await reviews.subjectCount({ ...scope, held: "yes" } as any)).toMatchObject({ ready: 7, excluded: {} });
    expect(await reviews.subjectCount({ ...scope, sources: undefined, held: "yes" } as any)).toMatchObject({ ready: 0, excluded: { SOURCE_NOT_APPROVED: 7 } });
    // Without the setting a start approves nothing.
    const auto = new CurriculumAutoApproveService(db as any, reviews), run = jest.spyOn(auto, "run").mockResolvedValue(undefined);
    auto.onApplicationBootstrap();
    expect(run).not.toHaveBeenCalled();
    await db.curriculumReview.updateMany({ where: { ...f, edition_id: edition }, data: { details: { rightsHolder: "OWNER" } } });
    const open = await count();
    expect(open).toMatchObject({ ready: 5, waiting: 7, strands: [{ name: "1.0 Fixtures", ready: 5 }] });
    expect(await reviews.subjectCount({ ...f, level: "G10", edition, strand: "2.0 Other", action: "APPROVE", sources: "yes" } as any)).toMatchObject({ ready: 0, waiting: 0 });
    await expect(reviews.decideSubject({ ...scope, expected: 7, reason: "Read against the fixture" } as any, admin)).rejects.toThrow(/now covers 5/);
    expect(await reviews.decideSubject({ ...scope, expected: 5, reason: "Read against the fixture" } as any, admin)).toMatchObject({ outcomes: 5, editions: 1, subjects: 1 });
    // Approving the source does not let the rest through a second shared decision.
    expect(await reviews.subjectCount({ ...scope, sources: undefined } as any)).toMatchObject({ ready: 0, waiting: 2, excluded: { READ_ONCE: 2 } });
    expect((await supplements.import(csv([{ ...at, number: "1.2", sub_strand: "Folding", pages: "9", field: "values", text: "Care" }]), admin, true)).results[0].state).toBe("APPROVED_ALREADY");

    // Losing the permission ends the source's approval, so nothing from it can be used.
    const held = await db.curriculumReview.findFirstOrThrow({ where: { ...f, edition_id: edition } });
    await reviews.decide({ ...f, type: "EDITION", id: edition, action: "WITHDRAW_RIGHTS", reason: "Permission ended", expectedVersion: held.version } as any, admin);
    expect(await db.curriculumReview.findFirstOrThrow({ where: { ...f, edition_id: edition } })).toMatchObject({ status: "WITHDRAWN", rights_confirmed: false });
  }, 60_000);
  it("completes KICD's own copy beside a transcription and never teaches an outcome twice", async () => {
    const tag = randomUUID().slice(0, 8), subject = `Copies ${tag}`, course = `G10-copies-${tag}`, f = { fingerprint: DESIGN_SNAPSHOT }, url = `https://example.test/${tag}`;
    const school = await db.school.create({ data: { name: "Copies", code: `CX${tag}` } }), admin = (await db.user.create({ data: { name: "Admin", role: "PLATFORM_ADMIN", schoolId: school.id } })) as any;
    const supplements = new SupplementService(db as any), reviews = new CurriculumReviewService(db as any);
    const { edition: supplied } = await new DesignImportService(db as any).importSupplied(
      { buffer: Buffer.from(`| Strand | Sub Strand | Specific Learning Outcomes |\n| 1.0 Fixtures | 1.1 Cutting | By the end of the sub strand, the learner should be able to: a) cut a fixture square, b) name the fixture edges. |\n\n${tag}`), originalname: "t.md" },
      { level: "G10", subject, version: "2025", publication: "UNCONFIRMED", usageNote: "Invented fixture for a test database." } as any);
    // The two copies a real subject has: somebody's transcription, and KICD's own document. Imported rows are never edited, so both are created here.
    const old = await db.curriculumImportEdition.findFirstOrThrow({ where: { ...f, id: supplied } });
    const document = await db.curriculumImportDocument.findFirstOrThrow({ where: { ...f, id: old.document } });
    const range = await db.curriculumImportSourceRange.findFirstOrThrow({ where: { ...f, course } });
    const kicd = `${supplied}-kicd`;
    await db.curriculumImportDocument.create({ data: { ...document, id: `${tag}-kicd`, preview_url: url } as any });
    await db.curriculumImportEdition.create({ data: { ...old, id: kicd, document: `${tag}-kicd`, source_state: "KICD_PREVIEW" } as any });
    await db.curriculumImportSourceRange.create({ data: { ...range, edition: kicd } as any });

    const row = { level: "G10", subject, source: "KICD fixture", url, origin: "KICD", number: "1.1", sub_strand: "Cutting", pages: "4" };
    const file = csv([{ ...row, field: "strand", text: "1.0 Fixtures" }, { ...row, field: "sub_strand_title", text: "1.1 Cutting" }, { ...row, field: "outcomes", text: "cut a fixture square\nname the fixture edges" }, { ...row, field: "values", text: "Care" }]);
    expect((await supplements.import(file, admin, true)).results).toMatchObject([{ state: "ADDED", added: 2 }]);
    expect((await supplements.import(file, admin, true)).results).toMatchObject([{ state: "ALREADY_IMPORTED" }]);
    // The same printed number again: other outcomes make it another sub-strand, the same outcomes under another title stay a question.
    const again = (title: string, outcomes: string) => csv([{ ...row, sub_strand: title, pages: "9", field: "strand", text: "1.0 Fixtures" }, { ...row, sub_strand: title, pages: "9", field: "sub_strand_title", text: `1.1 ${title}` }, { ...row, sub_strand: title, pages: "9", field: "outcomes", text: outcomes }]);
    expect((await supplements.import(again("Painting", "paint a fixture wall\nclean the fixture brushes"), admin, false)).results).toMatchObject([{ state: "ADDED", added: 2 }]);
    expect((await supplements.import(again("Painting", "cut a fixture square\nname the fixture edges"), admin, false)).results).toMatchObject([{ state: "TITLE_DIFFERS" }]);
    expect((await supplements.import(again("Cutting", "cut a fixture circle\nname the fixture curves"), admin, false)).results).toMatchObject([{ state: "ADDED", removed: 0 }]);
    const rows = await db.curriculumImportCandidate.findMany({ where: { ...f, course } });
    expect(rows.map((r) => r.edition).sort()).toEqual([supplied, supplied, kicd, kicd].sort());
    expect(await db.curriculumReview.count({ where: { ...f, candidate_id: { in: rows.map((r) => r.id) } } })).toBe(0);
  }, 60_000);
});
